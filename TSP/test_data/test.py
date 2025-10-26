max_value = float('-inf')
min_value = float('inf')

with open('tsp20_test_data.csv', 'r', encoding='utf-8') as file:
    for line in file:
        # Разделяем строку по запятой и преобразуем в числа
        values = [float(x) for x in line.strip().split(',')]

        max_value = max(max_value, *values)
        min_value = min(min_value, *values)

print(f"Максимальное значение: {max_value}")
print(f"Минимальное значение: {min_value}")