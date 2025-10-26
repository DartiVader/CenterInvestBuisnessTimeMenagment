from pydantic import BaseModel, Field
from typing import List, Tuple, Optional


class ClientData(BaseModel):
    """Данные клиента из CSV"""
    id: int
    address: str
    latitude: float
    longitude: float
    work_start: str  # "09:00"
    work_end: str  # "18:00"
    lunch_start: Optional[str] = None  # "13:00"
    lunch_end: Optional[str] = None  # "14:00"
    client_level: str  # "VIP" или "Standart"

    class Config:
        json_schema_extra = {
            "example": {
                "id": 1,
                "address": "г. Ростов-на-Дону, ул. Большая Садовая, д. 14",
                "latitude": 47.221532,
                "longitude": 39.704423,
                "work_start": "09:00",
                "work_end": "18:00",
                "lunch_start": "13:00",
                "lunch_end": "14:00",
                "client_level": "VIP"
            }
        }


class ClientRequest(BaseModel):
    """Запрос на оптимизацию маршрута"""
    clients: List[ClientData] = Field(..., min_items=1)


class RouteStep(BaseModel):
    """Шаг маршрута"""
    step_number: int  # Номер шага (1, 2, 3...)
    from_address: str  # Адрес начальной точки
    to_address: str  # Адрес конечной точки
    from_coords: Tuple[float, float]  # (долгота, широта)
    to_coords: Tuple[float, float]  # (долгота, широта)
    travel_time_seconds: float  # Время в пути (сек)
    visit_time_seconds: float  # Время посещения (сек)
    arrival_time: str  # Время прибытия "HH:MM"
    departure_time: str  # Время отправления "HH:MM"
    client_level: str  # "VIP" или "Standart"
    is_lunch_break: bool = False  # Был ли обеденный перерыв перед этим шагом


class OptimizedRouteResponse(BaseModel):
    """Ответ с оптимальным маршрутом"""
    optimal_route: List[int]  # Порядок ID клиентов [1, 3, 2]
    route_steps: List[RouteStep]  # Подробные шаги

    # Времена
    total_travel_time: float  # Общее время в пути (сек)
    total_visit_time: float  # Общее время посещений (сек)
    total_time: float  # Общее время маршрута (сек)

    # Координаты
    coordinates: List[Tuple[float, float]]  # Координаты в порядке маршрута

    # Информация об оптимизации
    used_strategy: str  # "greedy" или "beam_search"
    route_cost: float  # Стоимость маршрута от TSP модели

    # Статистика
    vip_clients_count: int  # Кол-во VIP клиентов
    standard_clients_count: int  # Кол-во стандартных клиентов

    class Config:
        json_schema_extra = {
            "example": {
                "optimal_route": [1, 3, 2],
                "route_steps": [
                    {
                        "step_number": 1,
                        "from_address": "Склад",
                        "to_address": "г. Ростов-на-Дону, ул. Большая Садовая, д. 14",
                        "from_coords": [39.70, 47.22],
                        "to_coords": [39.70, 47.22],
                        "travel_time_seconds": 300,
                        "visit_time_seconds": 900,
                        "arrival_time": "09:05",
                        "departure_time": "09:20",
                        "client_level": "VIP",
                        "is_lunch_break": False
                    }
                ],
                "total_travel_time": 1200,
                "total_visit_time": 2700,
                "total_time": 3900,
                "coordinates": [[39.70, 47.22], [39.71, 47.23]],
                "used_strategy": "beam_search",
                "route_cost": 45.5,
                "vip_clients_count": 1,
                "standard_clients_count": 2
            }
        }


class DistanceMatrixResponse(BaseModel):
    """Ответ с матрицей расстояний (для отладки)"""
    matrix: List[List[float]]  # Матрица времени (минуты)
    client_ids: List[int]  # Соответствие индекса к ID
    matrix_size: str  # "5x5"

    class Config:
        json_schema_extra = {
            "example": {
                "matrix": [
                    [0.0, 5.0, 8.0],
                    [6.0, 0.0, 5.0],
                    [8.0, 4.0, 0.0]
                ],
                "client_ids": [1, 2, 3],
                "matrix_size": "3x3"
            }
        }