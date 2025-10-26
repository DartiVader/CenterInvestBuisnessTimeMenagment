# ============================================================
# services/docker_matrix.py - ИСПРАВЛЕННАЯ ВЕРСИЯ
# ============================================================
import httpx
import logging
import pandas as pd
import numpy as np
from typing import List, Tuple, Dict, Optional

logger = logging.getLogger(__name__)


class DockerMatrixService:
    """
    Получение матрицы расстояний из Docker контейнера

    ВАЖНО: Docker контейнер на localhost:3000 принимает ТОЛЬКО этот формат:
    {
        "points": [
            {"id": 1, "lat": 47.22, "lng": 39.70},
            {"id": 2, "lat": 47.23, "lng": 39.71}
        ],
        "yandexApiKey": "a13e03e8-b512-484b-82c4-df50c2e425bd"
    }
    """

    def __init__(self, docker_url: str, yandex_api_key: str = None):
        self.docker_url = docker_url
        # Используем значение по умолчанию из переменной окружения или hardcoded
        self.yandex_api_key = yandex_api_key or "a13e03e8-b512-484b-82c4-df50c2e425bd"
        self.timeout = 1200  # 10 минут

    async def get_distance_matrix(self, clients: List) -> Tuple[List[List[float]], List[int]]:
        """
        Получает матрицу расстояний из Docker контейнера

        Возвращает: (matrix, client_ids)
        """
        logger.info(f"📤 Отправляю {len(clients)} точек на Docker")

        try:
            # ⚠️ КРИТИЧНО: Правильный формат для Docker контейнера
            points = [
                {
                    'id': int(client.id),
                    'lat': float(client.latitude),
                    'lng': float(client.longitude)
                }
                for client in clients
            ]

            logger.debug(f"📍 Точки: {points}")
            logger.debug(f"🔑 API ключ: {self.yandex_api_key[:10]}...")

            # Формируем ТОЧНЫЙ payload для Docker
            payload = {
                'points': points,
                'yandexApiKey': self.yandex_api_key
            }

            logger.info(f"📡 Отправляю на {self.docker_url}/calculate-routes")
            logger.debug(f"   Payload: {payload}")

            async with httpx.AsyncClient(timeout=float(self.timeout)) as http_client:
                response = await http_client.post(
                    f"{self.docker_url}/calculate-routes",
                    json=payload,
                    timeout=float(self.timeout)
                )

            logger.info(f"📥 Ответ Docker: {response.status_code}")
            logger.debug(f"   Text: {response.text[:200]}")

            if response.status_code == 400:
                error_text = response.text
                logger.error(f"❌ Docker вернул 400: {error_text}")
                # Попробуем распарсить JSON ошибку
                try:
                    error_data = response.json()
                    raise Exception(f"Docker ошибка 400: {error_data.get('error', error_text)}")
                except:
                    raise Exception(f"Docker ошибка 400: {error_text}")

            if response.status_code == 500:
                logger.error(f"❌ Docker вернул 500: {response.text}")
                raise Exception("Docker сервер вернул ошибку 500")

            if response.status_code != 200:
                logger.error(f"❌ Неожиданный статус: {response.status_code}")
                raise Exception(f"Docker ошибка: {response.status_code}")

            data = response.json()

            if not data.get('success'):
                error_msg = data.get('error', 'Неизвестная ошибка')
                logger.error(f"❌ Docker вернул ошибку: {error_msg}")
                raise Exception(f"Docker ошибка: {error_msg}")

            routes = data.get('routes', [])
            logger.info(f"✅ Получено {len(routes)} маршрутов")

            # Преобразуем routes в матрицу
            matrix, client_ids = self._build_matrix_from_routes(routes, points)

            logger.info(f"✅ Матрица {len(matrix)}x{len(matrix[0])} построена")
            return matrix, client_ids

        except Exception as e:
            logger.error(f"❌ Ошибка при запросе к Docker: {e}")
            raise

    def _build_matrix_from_routes(
            self,
            routes: List[Dict],
            points: List[Dict]
    ) -> Tuple[List[List[float]], List[int]]:
        """
        Строит матрицу времени из список маршрутов
        """
        # Получаем отсортированные ID точек
        point_ids = sorted([p['id'] for p in points])
        n = len(point_ids)

        logger.info(f"📊 Строю матрицу {n}x{n}")
        logger.debug(f"   IDs: {point_ids}")

        # Создаем маппинг ID -> индекс
        id_to_index = {pid: idx for idx, pid in enumerate(point_ids)}

        # Инициализируем матрицу с NaN
        matrix = [[np.nan] * n for _ in range(n)]

        # Диагональ = 0
        for i in range(n):
            matrix[i][i] = 0.0

        # Заполняем матрицу из маршрутов
        successful = 0
        failed = 0

        for route in routes:
            from_id = route.get('from')
            to_id = route.get('to')
            status = route.get('status')

            if from_id not in id_to_index or to_id not in id_to_index:
                logger.warning(f"   ⚠️  Неизвестные ID: {from_id} -> {to_id}")
                continue

            if status == 'success':
                # ⚠️ ВАЖНО: Использовать durationInTraffic (время с пробками)
                duration_minutes = route.get('durationInTraffic') or route.get('duration', 0)

                from_idx = id_to_index[from_id]
                to_idx = id_to_index[to_id]

                matrix[from_idx][to_idx] = float(duration_minutes)
                successful += 1

                logger.debug(f"   ✅ {from_id}->{to_id}: {duration_minutes} мин")

            elif status == 'error':
                failed += 1
                error = route.get('error', 'Неизвестная ошибка')
                logger.debug(f"   ❌ {from_id}->{to_id}: {error}")

        logger.info(f"📊 Успешно: {successful}, Ошибок: {failed}")

        # Заполняем NaN большими числами (недостижимые маршруты)
        for i in range(n):
            for j in range(n):
                if i != j and np.isnan(matrix[i][j]):
                    matrix[i][j] = 1000.0
                    logger.debug(f"   ⚠️  NaN заменен на 1000 для [{i}][{j}]")

        # Конвертируем в List[List[float]]
        final_matrix = [[float(val) for val in row] for row in matrix]

        # Выводим пример
        if n > 0:
            logger.debug(f"   Пример матрицы (первые {min(3, n)}x{min(3, n)}):")
            for i in range(min(3, n)):
                row_str = " ".join(f"{final_matrix[i][j]:6.1f}" for j in range(min(3, n)))
                logger.debug(f"      [{row_str}]")

        return final_matrix, point_ids


# ============================================================
# Тестирование
# ============================================================

if __name__ == '__main__':
    import asyncio


    async def test():
        service = DockerMatrixService('http://localhost:3000')

        # Mock ClientData
        class MockClient:
            def __init__(self, id, lat, lng):
                self.id = id
                self.latitude = lat
                self.longitude = lng

        clients = [
            MockClient(1, 47.221532, 39.704423),
            MockClient(2, 47.228945, 39.718762),
            MockClient(3, 47.235671, 39.689543),
        ]

        try:
            matrix, client_ids = await service.get_distance_matrix(clients)
            print(f"\n✅ Матрица получена!")
            print(f"   Client IDs: {client_ids}")
            print(f"   Matrix size: {len(matrix)}x{len(matrix[0])}")
            print(f"\n   Матрица:")
            for i, row in enumerate(matrix):
                print(f"      {client_ids[i]}: {[f'{v:.1f}' for v in row]}")
        except Exception as e:
            print(f"❌ Ошибка: {e}")


    print("🧪 Тестирование DockerMatrixService")
    print("Убедитесь, что Docker контейнер запущен на http://localhost:3000")
    print()
    asyncio.run(test())