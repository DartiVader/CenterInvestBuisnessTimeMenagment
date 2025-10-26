import httpx
import logging
from typing import List, Tuple, Optional

from app.config import settings
from app.constants import VIP_TIME_BONUS, MIN_TRAVEL_TIME

logger = logging.getLogger(__name__)


class TSPOptimizer:
    """
    Оптимизация маршрута с помощью TSP модели
    """

    def __init__(self, tsp_model_url: str, timeout: int):
        self.tsp_model_url = tsp_model_url
        self.timeout = timeout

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

    def _apply_vip_bonuses(self, clients: List, matrix: List[List[float]]) -> List[List[float]]:
        """
        Применяет VIP бонусы: минус 2 минуты (120 секунд) для VIP клиентов
        """
        n = len(clients)
        enhanced = [[0.0] * n for _ in range(n)]

        vip_applied = 0
        for i in range(n):
            for j in range(n):
                time_minutes = matrix[i][j]

                # Если целевой клиент VIP - уменьшаем время
                if i != j:
                    client_j = clients[j]
                    client_level = self._get_client_level(client_j)
                    if client_level.upper() == "VIP":
                        time_seconds = time_minutes * 60
                        time_seconds = max(time_seconds - VIP_TIME_BONUS, MIN_TRAVEL_TIME)
                        time_minutes = time_seconds / 60
                        vip_applied += 1
                        client_i_id = self._get_client_id(clients[i])
                        client_j_id = self._get_client_id(clients[j])
                        logger.debug(
                            f"   👑 {client_i_id}→{client_j_id} (VIP): {matrix[i][j]:.1f}м → {time_minutes:.1f}м")

                enhanced[i][j] = time_minutes

        logger.info(f"👑 VIP бонусы применены ({vip_applied} переходов)")
        return enhanced

    def _get_client_level(self, client) -> str:
        """Безопасно получает уровень клиента"""
        if hasattr(client, 'client_level'):
            return client.client_level
        elif isinstance(client, dict) and 'client_level' in client:
            return client['client_level']
        else:
            return "Standart"

    def _get_client_id(self, client):
        """Безопасно получает ID клиента"""
        if hasattr(client, 'id'):
            return client.id
        elif isinstance(client, dict) and 'id' in client:
            return client['id']
        else:
            return "unknown"

    async def _call_tsp_strategy(
            self,
            clients: List,
            matrix: List[List[float]],
            strategy: str
    ) -> Tuple[List[int], Optional[float]]:
        """
        Вызывает TSP модель с определенной стратегией
        Возвращает: (tour, cost)
        """
        logger.info(f"🔍 Вызов TSP стратегии '{strategy}' для {len(clients)} клиентов")

        points = []
        for i, client in enumerate(clients):
            lat, lon = self._get_client_coordinates(client)
            point_data = [float(lon), float(lat)]
            points.append(point_data)

        payload = {
            "points": points,
            "decode_strategy": strategy
        }

        if strategy == "bs":
            payload["width"] = 5

        logger.info(f"   🤖 URL TSP модели: {self.tsp_model_url}/solve")
        logger.info(f"   Таймаут: {self.timeout} сек")

        try:
            async with httpx.AsyncClient(timeout=float(self.timeout)) as http_client:
                # Сначала пробуем health check
                try:
                    health_response = await http_client.get(f"{self.tsp_model_url}/health", timeout=5.0)
                    logger.info(f"   🏓 Health check: {health_response.status_code}")
                except Exception as health_error:
                    logger.warning(f"   ⚠️ Health check failed: {health_error}")
                    return None, None

                # Затем основной запрос
                response = await http_client.post(
                    f"{self.tsp_model_url}/solve",
                    json=payload,
                    timeout=float(self.timeout)
                )

            logger.info(f"   📡 Ответ от TSP модели: статус {response.status_code}")

            if response.status_code != 200:
                error_text = response.text[:200] if response.text else "No error text"
                logger.warning(f"   ⚠️ Стратегия '{strategy}' вернула ошибку: {response.status_code}")
                logger.warning(f"   Текст ошибки: {error_text}")
                return None, None

            data = response.json()
            tour = data.get("tour")
            cost = data.get("cost")

            logger.info(f"   ✅ Стратегия '{strategy}': tour={tour}, cost={cost:.1f}")
            return tour, cost

        except httpx.ConnectError as e:
            logger.error(f"   ❌ Ошибка подключения к TSP модели: {e}")
            return None, None
        except httpx.TimeoutException as e:
            logger.error(f"   ❌ Таймаут подключения к TSP модели: {e}")
            return None, None
        except Exception as e:
            logger.error(f"   ❌ Ошибка при вызове стратегии '{strategy}': {e}")
            return None, None

    def _fallback_optimization(self, clients: List, matrix: List[List[float]]) -> Tuple[List[int], float, str]:
        """
        Простой алгоритм ближайшего соседа как fallback
        """
        n = len(clients)
        if n == 0:
            return [], 0.0, "fallback_empty"

        visited = [False] * n
        tour_indices = [0]  # Начинаем с первой точки
        visited[0] = True
        total_cost = 0.0

        current = 0
        for _ in range(n - 1):
            next_point = None
            min_distance = float('inf')

            for j in range(n):
                if not visited[j] and matrix[current][j] < min_distance:
                    min_distance = matrix[current][j]
                    next_point = j

            if next_point is not None:
                tour_indices.append(next_point)
                visited[next_point] = True
                total_cost += min_distance
                current = next_point

        # Добавляем возврат к началу для полного цикла
        total_cost += matrix[current][0]

        # Преобразуем в ID клиентов
        tour = []
        for idx in tour_indices:
            client = clients[idx]
            if hasattr(client, 'id'):
                tour.append(client.id)
            elif isinstance(client, dict) and 'id' in client:
                tour.append(client['id'])
            else:
                tour.append(idx)

        logger.info(f"✅ Fallback алгоритм: tour={tour}, cost={total_cost:.1f}")
        return tour, total_cost, "fallback_nearest_neighbor"

    def _get_client_coordinates(self, client) -> Tuple[float, float]:
        """Безопасно получает координаты клиента"""
        client_id = self._get_client_id(client)

        # Проверяем все возможные варианты
        coordinates = None

        if hasattr(client, 'latitude') and hasattr(client, 'longitude'):
            if client.latitude is not None and client.longitude is not None:
                coordinates = (float(client.latitude), float(client.longitude))

        elif isinstance(client, dict):
            if 'latitude' in client and 'longitude' in client:
                if client['latitude'] is not None and client['longitude'] is not None:
                    coordinates = (float(client['latitude']), float(client['longitude']))
            elif 'lat' in client and 'lon' in client:
                if client['lat'] is not None and client['lon'] is not None:
                    coordinates = (float(client['lat']), float(client['lon']))

        if coordinates:
            logger.debug(f"✅ Получены координаты для клиента {client_id}: {coordinates}")
            return coordinates

        # Если координаты не найдены
        error_msg = f"❌ Не удалось получить координаты для клиента {client_id}. "
        error_msg += "Доступные атрибуты: "
        if hasattr(client, '__dict__'):
            error_msg += str(client.__dict__)
        else:
            error_msg += str(client)

        logger.error(error_msg)
        raise ValueError(error_msg)