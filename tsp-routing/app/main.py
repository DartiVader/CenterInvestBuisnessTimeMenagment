import logging
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Tuple
from app.config import settings
from app.models import (
    ClientRequest,
    OptimizedRouteResponse,
    DistanceMatrixResponse
)
from app.services.csv_parser import csv_parser
from app.services.docker_matrix import DockerMatrixService
from app.services.tsp_optimizer import TSPOptimizer
from app.services.timeline import TimelineBuilder


# Логирование
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# FastAPI приложение
app = FastAPI(
    title="TSP Routing Optimizer",
    description="API для оптимизации маршрутов доставки",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Инициализация сервисов
docker_matrix_service = DockerMatrixService(settings.docker_routing_url)
tsp_optimizer = TSPOptimizer(settings.tsp_model_url, settings.tsp_timeout)


# ============================================================
# Вспомогательные функции
# ============================================================
async def _optimize_route_internal(clients_list) -> OptimizedRouteResponse:
    """
    Внутренняя функция оптимизации маршрута
    Используется для /optimize-route и /optimize-from-csv
    """
    try:
        # Этап 1: Получаем матрицу расстояний от Docker
        logger.info(f"📊 Этап 1: Получение матрицы расстояний...")
        matrix, client_ids = await docker_matrix_service.get_distance_matrix(clients_list)

        # Создаем mapping ID -> индекс в матрице
        client_id_to_index = {cid: idx for idx, cid in enumerate(client_ids)}

        # Этап 2: Оптимизируем маршрут через TSP модель
        logger.info(f"📊 Этап 2: Оптимизация маршрута...")
        tour, cost, strategy = await tsp_optimizer.optimize(clients_list, matrix)

        # ДЕБАГ: Логируем tour для диагностики
        logger.info(f"🔍 Tour от TSP модели: {tour}, тип элементов: {type(tour[0]) if tour else 'None'}")

        # Этап 3: Строим временную шкалу
        logger.info(f"📊 Этап 3: Построение временной шкалы...")
        route_steps = TimelineBuilder.build(clients_list, tour, matrix, client_id_to_index)

        # Подготавливаем координаты в порядке маршрута
        # ИСПРАВЛЕНИЕ: Используем client_id_to_index для преобразования ID в индексы
        coordinates = []
        for client_id in tour:
            client_index = client_id_to_index[client_id]
            client = clients_list[client_index]
            coordinates.append((float(client.longitude), float(client.latitude)))

        # Вычисляем общие времена
        total_travel_time = sum(step.travel_time_seconds for step in route_steps)
        total_visit_time = sum(step.visit_time_seconds for step in route_steps)
        total_time = total_travel_time + total_visit_time

        # Статистика по уровню клиентов
        vip_count = sum(1 for c in clients_list if c.client_level.upper() == "VIP")
        standard_count = len(clients_list) - vip_count

        logger.info(f"✅ Маршрут оптимизирован успешно")
        logger.info(f"   Tour: {tour}")
        logger.info(f"   Cost: {cost:.1f}")
        logger.info(f"   Strategy: {strategy}")
        logger.info(f"   Total time: {total_time / 3600:.2f} часов")

        return OptimizedRouteResponse(
            optimal_route=tour,
            route_steps=route_steps,
            total_travel_time=total_travel_time,
            total_visit_time=total_visit_time,
            total_time=total_time,
            coordinates=coordinates,
            used_strategy=strategy,
            route_cost=cost,
            vip_clients_count=vip_count,
            standard_clients_count=standard_count
        )

    except Exception as e:
        logger.error(f"❌ Ошибка оптимизации: {e}", exc_info=True)
        raise HTTPException(status_code=400, detail=str(e))

async def optimize(
        self,
        clients: List,
        matrix: List[List[float]]
) -> Tuple[List[int], float, str]:
    """
    Оптимизирует маршрут
    Возвращает: (tour, cost, strategy)
    """
    logger.info(f"🎯 Начинаем оптимизацию маршрута для {len(clients)} клиентов")

    # Этап 1: Применяем VIP бонусы
    enhanced_matrix = self._apply_vip_bonuses(clients, matrix)

    # Этап 2: Отправляем в TSP модель
    tour_greedy, cost_greedy = await self._call_tsp_strategy(
        clients, enhanced_matrix, "greedy"
    )

    tour_bs, cost_bs = await self._call_tsp_strategy(
        clients, enhanced_matrix, "bs"
    )

    # Этап 3: Выбираем лучший маршрут и преобразуем в ID клиентов
    def convert_to_client_ids(tour_indices, clients):
        """Преобразует индексы точек в ID клиентов"""
        if tour_indices is None:
            return None
        # TSP модель возвращает индексы точек (0,1,2,...), преобразуем в ID клиентов
        client_ids = []
        for idx in tour_indices:
            client = clients[idx]
            # Получаем ID в зависимости от типа клиента
            if hasattr(client, 'id'):
                client_ids.append(client.id)
            elif isinstance(client, dict) and 'id' in client:
                client_ids.append(client['id'])
            else:
                # Если не можем получить ID, используем индекс
                client_ids.append(idx)
        return client_ids

    # Проверяем доступность стратегий
    if cost_greedy is not None and cost_bs is not None:
        if cost_greedy <= cost_bs:
            final_tour = convert_to_client_ids(tour_greedy, clients)
            logger.info(f"✅ Выбран Greedy маршрут (cost: {cost_greedy:.1f}), tour: {final_tour}")
            return final_tour, cost_greedy, "greedy"
        else:
            final_tour = convert_to_client_ids(tour_bs, clients)
            logger.info(f"✅ Выбран Beam Search маршрут (cost: {cost_bs:.1f}), tour: {final_tour}")
            return final_tour, cost_bs, "beam_search"
    elif cost_greedy is not None:
        final_tour = convert_to_client_ids(tour_greedy, clients)
        logger.info(f"✅ Выбран Greedy маршрут (cost: {cost_greedy:.1f}), tour: {final_tour}")
        return final_tour, cost_greedy, "greedy"
    elif cost_bs is not None:
        final_tour = convert_to_client_ids(tour_bs, clients)
        logger.info(f"✅ Выбран Beam Search маршрут (cost: {cost_bs:.1f}), tour: {final_tour}")
        return final_tour, cost_bs, "beam_search"
    else:
        # ИСПРАВЛЕНИЕ: Возвращаем fallback вместо исключения
        logger.warning("🤖 TSP модель недоступна, использую fallback алгоритм")
        return self._fallback_optimization(clients, enhanced_matrix)




# ============================================================
# Endpoints
# ============================================================

@app.get("/health")
async def health_check():
    """Проверка статуса приложения"""
    return {
        "status": "ok",
        "docker_url": settings.docker_routing_url,
        "tsp_url": settings.tsp_model_url
    }


@app.post("/optimize-route", response_model=OptimizedRouteResponse)
async def optimize_route(request: ClientRequest):
    """
    Оптимизирует маршрут для списка клиентов

    Входные данные:
    - clients: Список клиентов с координатами и рабочим временем

    Выходные данные:
    - OptimizedRouteResponse с оптимальным маршрутом и временной шкалой
    """
    logger.info(f"🚀 Запрос /optimize-route для {len(request.clients)} клиентов")

    if len(request.clients) < 2:
        raise HTTPException(status_code=400, detail="Минимум 2 клиента требуется")

    return await _optimize_route_internal(request.clients)


@app.post("/optimize-from-csv", response_model=OptimizedRouteResponse)
async def optimize_from_csv(file: UploadFile = File(...)):
    """
    Оптимизирует маршрут из CSV файла

    CSV должен содержать колонки:
    - Номер объекта
    - Адрес объекта
    - Географическая широта
    - Географическая долгота
    - Время начала рабочего дня
    - Время окончания рабочего дня
    - Время начала обеда
    - Время окончания обеда
    - Уровень клиента

    Выходные данные:
    - OptimizedRouteResponse с оптимальным маршрутом
    """
    logger.info(f"🚀 Запрос /optimize-from-csv с файлом: {file.filename}")

    try:
        # Читаем CSV файл
        csv_content = await file.read()
        csv_text = csv_content.decode('utf-8')

        logger.info(f"📄 CSV файл прочитан ({len(csv_text)} байт)")

        # Парсим CSV
        clients_list = csv_parser.parse(csv_text)

        if len(clients_list) < 2:
            raise HTTPException(status_code=400, detail="Минимум 2 клиента требуется в CSV")

        logger.info(f"✅ CSV распарсен: {len(clients_list)} клиентов")

        # Оптимизируем маршрут
        return await _optimize_route_internal(clients_list)

    except ValueError as e:
        logger.error(f"❌ Ошибка парсинга CSV: {e}")
        raise HTTPException(status_code=400, detail=f"Ошибка CSV: {str(e)}")
    except Exception as e:
        logger.error(f"❌ Ошибка обработки файла: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/distance-matrix", response_model=DistanceMatrixResponse)
async def get_distance_matrix(request: ClientRequest):
    """
    Получает матрицу расстояний (для отладки)

    Входные данные:
    - clients: Список клиентов

    Выходные данные:
    - DistanceMatrixResponse с матрицей времени между точками
    """
    logger.info(f"🔍 Запрос /distance-matrix для {len(request.clients)} клиентов")

    try:
        matrix, client_ids = await docker_matrix_service.get_distance_matrix(request.clients)

        return DistanceMatrixResponse(
            matrix=matrix,
            client_ids=client_ids,
            matrix_size=f"{len(matrix)}x{len(matrix[0])}"
        )

    except Exception as e:
        logger.error(f"❌ Ошибка получения матрицы: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# Запуск приложения
# ============================================================

if __name__ == "__main__":
    import uvicorn

    logger.info(f"🚀 Запуск TSP Routing API")
    logger.info(f"   Host: {settings.app_host}")
    logger.info(f"   Port: {settings.app_port}")
    logger.info(f"   Docker URL: {settings.docker_routing_url}")
    logger.info(f"   TSP URL: {settings.tsp_model_url}")

    uvicorn.run(
        app,
        host=settings.app_host,
        port=settings.app_port,
        log_level="info"
    )