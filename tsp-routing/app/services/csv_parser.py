import csv
import logging
from io import StringIO
from typing import List

from app.models import ClientData

logger = logging.getLogger(__name__)


class CSVParser:
    """
    Парсер CSV файла с клиентами
    Ожидаемые колонки:
    - Номер объекта
    - Адрес объекта
    - Географическая широта
    - Географическая долгота
    - Время начала рабочего дня
    - Время окончания рабочего дня
    - Время начала обеда
    - Время окончания обеда
    - Уровень клиента
    """

    @staticmethod
    def parse(csv_text: str) -> List[ClientData]:
        """
        Парсит CSV текст и возвращает список клиентов
        """
        try:
            lines = csv_text.strip().split('\n')
            reader = csv.DictReader(lines, delimiter=',')

            clients = []
            row_num = 0

            for row in reader:
                row_num += 1
                try:
                    client = ClientData(
                        id=int(row['Номер объекта'].strip()),
                        address=row['Адрес объекта'].strip(),
                        latitude=float(row['Географическая широта'].strip()),
                        longitude=float(row['Географическая долгота'].strip()),
                        work_start=row['Время начала рабочего дня'].strip(),
                        work_end=row['Время окончания рабочего дня'].strip(),
                        lunch_start=row.get('Время начала обеда', '').strip() or None,
                        lunch_end=row.get('Время окончания обеда', '').strip() or None,
                        client_level=row['Уровень клиента'].strip()
                    )
                    clients.append(client)
                    logger.debug(f"✅ Строка {row_num}: Клиент {client.id} ({client.address})")

                except Exception as e:
                    logger.error(f"❌ Ошибка в строке {row_num}: {e}")
                    raise ValueError(f"Ошибка парсинга строки {row_num}: {str(e)}")

            logger.info(f"📋 CSV распарсен: {len(clients)} клиентов")
            return clients

        except Exception as e:
            logger.error(f"❌ Ошибка парсинга CSV: {e}")
            raise


csv_parser = CSVParser()