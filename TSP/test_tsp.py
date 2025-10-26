# fixed_test_business_tsp.py
import torch
import numpy as np
from torch_geometric.data import Data, Batch
from TSP.Actor import Model
import os

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')


def fixed_test_with_business_data():
    # Ваши данные
    business_coordinates = [
        [47.221532, 39.704423],  # Точка 0
        [47.228945, 39.718762],  # Точка 1
        [47.235671, 39.689543],  # Точка 2
        [47.246892, 39.723456],  # Тточка 3
        [47.258743, 39.745672],  # Точка 4
        [47.218765, 39.712345],  # Точка 5
        [47.231234, 39.698765]  # Точка 6
    ]

    n_nodes = len(business_coordinates)

    # Конвертируем в тензор
    node_features = torch.tensor(business_coordinates, dtype=torch.float32)

    # Создаем матрицу расстояний
    edges = np.zeros((n_nodes, n_nodes, 1))

    def euclidean_dist(x1, x2):
        return ((x1[0] - x2[0]) ** 2 + (x1[1] - x2[1]) ** 2) ** 0.5

    for i in range(n_nodes):
        for j in range(n_nodes):
            d = euclidean_dist(business_coordinates[i], business_coordinates[j])
            edges[i][j][0] = d

    edges_ = edges.reshape(-1, 1)

    # Создаем edge_index (полный граф)
    edges_index = []
    for i in range(n_nodes):
        for j in range(n_nodes):
            edges_index.append([i, j])
    edges_index = torch.LongTensor(edges_index).transpose(0, 1)

    # Создаем Data объект ПРАВИЛЬНО
    data = Data(
        x=node_features,
        edge_index=edges_index,
        edge_attr=torch.from_numpy(edges_).float(),
        num_nodes=n_nodes
    )

    # Создаем батч из одного графа
    batch = Batch.from_data_list([data])

    # Загружаем модель
    model = Model(2, 128, 1, 16, conv_laysers=4).to(device)

    # Пробуем загрузить предобученные веса
    try:
        # Проверяем существование файла
        if os.path.exists('trained/20/actor.pt'):
            model.load_state_dict(torch.load('trained/20/actor.pt', map_location=device))
            print("✅ Модель загружена успешно")
        else:
            print("⚠️  Файл весов не найден, используем случайную инициализацию")
    except Exception as e:
        print(f"⚠️  Ошибка загрузки весов: {e}")
        print("🔄 Используем случайную инициализацию")

    # Тестируем
    model.eval()
    with torch.no_grad():
        tour, log_p, _ = model(batch.to(device), n_nodes, True)

        # Извлекаем маршрут
        tour_np = tour.squeeze().cpu().numpy()
        print(f"🎯 Найден маршрут: {tour_np}")

        # Вычисляем длину вручную
        route_length = calculate_manual_route_length(business_coordinates, tour_np)
        print(f"📏 Длина маршрута: {route_length:.6f}")

        return tour_np, route_length


def calculate_manual_route_length(coordinates, tour):
    """Ручной расчет длины маршрута"""
    total = 0.0
    for i in range(len(tour)):
        j = (i + 1) % len(tour)
        x1, y1 = coordinates[tour[i]]
        x2, y2 = coordinates[tour[j]]
        dist = ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5
        total += dist
    return total


def nearest_neighbor_solution(coordinates):
    """Базовое решение методом ближайшего соседа"""
    n = len(coordinates)
    visited = [False] * n
    tour = [0]  # Начинаем с первой точки
    visited[0] = True

    current = 0
    for _ in range(n - 1):
        min_dist = float('inf')
        next_city = -1

        for j in range(n):
            if not visited[j]:
                x1, y1 = coordinates[current]
                x2, y2 = coordinates[j]
                dist = ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5
                if dist < min_dist:
                    min_dist = dist
                    next_city = j

        tour.append(next_city)
        visited[next_city] = True
        current = next_city

    return np.array(tour)


def compare_algorithms(gnn_tour, gnn_length):
    """Сравнение с базовым алгоритмом"""
    business_coordinates = [
        [47.221532, 39.704423],
        [47.228945, 39.718762],
        [47.235671, 39.689543],
        [47.246892, 39.723456],
        [47.258743, 39.745672],
        [47.218765, 39.712345],
        [47.231234, 39.698765]
    ]

    # Nearest Neighbor решение
    nn_tour = nearest_neighbor_solution(business_coordinates)
    nn_length = calculate_manual_route_length(business_coordinates, nn_tour)

    print("\n" + "=" * 50)
    print("📊 СРАВНЕНИЕ АЛГОРИТМОВ")
    print("=" * 50)
    print(f"🤖 GNN маршрут: {gnn_tour}")
    print(f"📏 Длина GNN маршрута: {gnn_length:.6f}")
    print("---")
    print(f"🧠 Nearest Neighbor маршрут: {nn_tour}")
    print(f"📏 Длина NN маршрута: {nn_length:.6f}")
    print("---")

    if gnn_length > 0 and nn_length > 0:
        improvement = ((nn_length - gnn_length) / nn_length) * 100
        print(f"💪 Улучшение: {improvement:.2f}%")

        if improvement > 0:
            print("✅ GNN показывает лучший результат!")
        elif improvement < 0:
            print("❌ GNN показывает худший результат")
        else:
            print("⚖️  Оба алгоритма показывают одинаковый результат")
    else:
        print("⚠️  Некорректная длина маршрута")


if __name__ == "__main__":
    print("🚀 Запуск теста GNN модели...")
    gnn_tour, gnn_length = fixed_test_with_business_data()
    compare_algorithms(gnn_tour, gnn_length)