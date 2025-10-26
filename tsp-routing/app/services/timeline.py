import logging
from datetime import datetime, timedelta
from typing import List

from app.models import RouteStep
from app.constants import (
    WORK_START_TIME, WORK_END_TIME,
    LUNCH_START_TIME, LUNCH_END_TIME,
    VISIT_DURATION_MINUTES, MAX_WORK_HOURS
)

logger = logging.getLogger(__name__)


class TimelineBuilder:
    """
    Строит временную шкалу маршрута с проверкой ограничений
    """

    @staticmethod
    def build(
            clients: List,
            tour: List[int],
            matrix: List[List[float]],
            client_id_to_index: dict
    ) -> List[RouteStep]:
        """
        Строит маршрут с временной шкалой

        Параметры:
        - clients: список ClientData
        - tour: список ID клиентов в порядке посещения
        - matrix: матрица времени между точками (В МИНУТАХ из Docker контейнера)
        - client_id_to_index: mapping ID -> индекс в матрице

        Возвращает: List[RouteStep]
        """
        logger.info(f"🕐 Строю временную шкалу для маршрута: {tour}")

        # Начальное время
        current_time = datetime.strptime(WORK_START_TIME, "%H:%M")
        start_time = current_time

        route_steps = []
        step_number = 0
        work_time_seconds = 0  # Время работы без обеда

        for i in range(len(tour) - 1):
            from_id = tour[i]
            to_id = tour[i + 1]

            # Получаем индексы в матрице
            from_idx = client_id_to_index.get(from_id)
            to_idx = client_id_to_index.get(to_id)

            if from_idx is None or to_idx is None:
                logger.error(f"❌ Не найден индекс для ID {from_id} или {to_id}")
                raise ValueError(f"Invalid client ID: {from_id} or {to_id}")

            from_client = clients[from_idx]
            to_client = clients[to_idx]

            step_number += 1

            # Время в пути (матрица в минутах, конвертируем в секунды)
            travel_time_seconds = matrix[from_idx][to_idx] * 60
            travel_duration = timedelta(seconds=travel_time_seconds)

            # Время прибытия
            arrival_time = current_time + travel_duration
            logger.info(f"\n📍 Шаг {step_number}: {from_client.id} → {to_client.id}")
            logger.info(f"   ⏱️  Время пути: {travel_time_seconds / 60:.1f} мин")
            logger.info(f"   🕒 Отправление: {current_time.strftime('%H:%M')}")
            logger.info(f"   🕒 Прибытие: {arrival_time.strftime('%H:%M')}")

            # Проверка обеденного перерыва ВОДИТЕЛЯ
            lunch_start = datetime.strptime(LUNCH_START_TIME, "%H:%M")
            lunch_end = datetime.strptime(LUNCH_END_TIME, "%H:%M")
            is_lunch_break = False

            # Если прибытие попадает на обед - переносим время
            if lunch_start.time() <= arrival_time.time() < lunch_end.time():
                wait_seconds = (lunch_end - arrival_time).total_seconds()
                arrival_time = lunch_end
                is_lunch_break = True
                logger.info(f"   🍽️  Обеденный перерыв, ожидание: {wait_seconds / 60:.1f} мин")

            # Проверка рабочих часов КЛИЕНТА
            client_work_start = datetime.strptime(to_client.work_start, "%H:%M")
            client_work_end = datetime.strptime(to_client.work_end, "%H:%M")

            # Если слишком рано - ждем открытия
            if arrival_time.time() < client_work_start.time():
                wait_seconds = (client_work_start - arrival_time).total_seconds()
                arrival_time = client_work_start
                logger.info(f"   ⏳ Ожидание открытия клиента: {wait_seconds / 60:.1f} мин")

            # Если время обеда клиента - ждем
            if to_client.lunch_start and to_client.lunch_end:
                client_lunch_start = datetime.strptime(to_client.lunch_start, "%H:%M")
                client_lunch_end = datetime.strptime(to_client.lunch_end, "%H:%M")

                if client_lunch_start.time() <= arrival_time.time() < client_lunch_end.time():
                    wait_seconds = (client_lunch_end - arrival_time).total_seconds()
                    arrival_time = client_lunch_end
                    logger.info(f"   ⏳ Ожидание окончания обеда клиента: {wait_seconds / 60:.1f} мин")

            # Проверка после 18:00
            if arrival_time.time() > client_work_end.time():
                logger.error(
                    f"❌ Не влезли в рабочее время (прибытие: {arrival_time.strftime('%H:%M')}, конец: {client_work_end.strftime('%H:%M')})")
                raise ValueError(f"Прибытие в {arrival_time.strftime('%H:%M')} позже 18:00")

            logger.info(f"   ✅ Фактическое прибытие: {arrival_time.strftime('%H:%M')}")

            # Время посещения
            visit_duration_seconds = VISIT_DURATION_MINUTES * 60
            departure_time = arrival_time + timedelta(seconds=visit_duration_seconds)

            logger.info(f"   🏢 Посещение: {visit_duration_seconds / 60:.0f} мин")
            logger.info(f"   🕒 Отправление: {departure_time.strftime('%H:%M')}")

            # Проверка максимума часов (работаем максимум 8 часов)
            work_time_seconds += travel_time_seconds + visit_duration_seconds
            work_hours = work_time_seconds / 3600

            if work_hours > MAX_WORK_HOURS:
                logger.error(f"❌ Превышено максимум рабочих часов ({work_hours:.1f} > {MAX_WORK_HOURS})")
                raise ValueError(f"Маршрут превышает {MAX_WORK_HOURS} часов работы")

            # Проверка конца дня (не позже 18:00)
            if departure_time.time() > client_work_end.time():
                logger.error(f"❌ Не успеем завершить до 18:00 (отправление: {departure_time.strftime('%H:%M')})")
                raise ValueError("Не успеваем завершить маршрут до 18:00")

            # Создаем шаг маршрута
            route_step = RouteStep(
                step_number=step_number,
                from_address=from_client.address,
                to_address=to_client.address,
                from_coords=(from_client.longitude, from_client.latitude),
                to_coords=(to_client.longitude, to_client.latitude),
                travel_time_seconds=travel_time_seconds,
                visit_time_seconds=visit_duration_seconds,
                arrival_time=arrival_time.strftime("%H:%M"),
                departure_time=departure_time.strftime("%H:%M"),
                client_level=to_client.client_level,
                is_lunch_break=is_lunch_break
            )

            route_steps.append(route_step)
            current_time = departure_time

        logger.info(f"\n✅ Временная шкала построена ({len(route_steps)} шагов)")
        logger.info(f"   ⏱️  Общее время: {work_time_seconds / 3600:.2f} часов")

        return route_steps