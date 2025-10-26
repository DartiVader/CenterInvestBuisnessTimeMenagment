// Вспомогательные функции для работы с Яндекс Картами

export const openYandexMaps = (points) => {
  if (points.length === 0) return

  // Формируем массив координат для бэкенда
  const coordinatesArray = points.map(point => [point.lon, point.lat])

  // Формат для бэкенда: [[lon, lat], [lon, lat], ...]
  console.log('Coordinates for backend:', coordinatesArray)

  // Формат для Яндекс Карт
  const pointsParam = points.map(point =>
    `${point.lat},${point.lon}`
  ).join('~')

  const url = `https://yandex.ru/maps/?rtext=${pointsParam}&rtt=auto`
  window.open(url, '_blank')
}

export const prepareCoordinatesForBackend = (points) => {
  // Преобразуем в формат для бэкенда: [[lon, lat], [lon, lat], ...]
  return points.map(point => [point.lon, point.lat])
}

// Пример данных для бэкенда:
// [
//   [37.6173, 55.7558],  // [долгота, широта]
//   [37.6174, 55.7559],
//   ...
// ]