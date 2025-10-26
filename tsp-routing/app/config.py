from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Конфигурация приложения из .env"""

    # Docker контейнер маршрутизации (получает матрицу времени от Yandex)
    docker_routing_url: str = "http://localhost:3000"

    # Yandex API ключ для Docker контейнера
    yandex_api_key: str = "a13e03e8-b512-484b-82c4-df50c2e425bd"

    # TSP модель для оптимизации маршрута
    tsp_model_url: str = "http://localhost:8001"
    tsp_timeout: int = 120

    # FastAPI
    app_host: str = "0.0.0.0"
    app_port: int = 8000

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()