export const exportToCSV = (points) => {
  const headers = [
    'ID',
    'Адрес',
    'Широта',
    'Долгота',
    'Время начала работы',
    'Время окончания работы',
    'Начало обеда',
    'Конец обеда',
    'Уровень клиента',
    'Статус встречи',
    'Начало встречи',
    'Конец встречи',
    'Длительность встречи (мин)'
  ]

  // Функция для экранирования CSV полей
  const escapeCSV = (field) => {
    if (field === null || field === undefined) return ''
    const stringField = String(field)
    // Если поле содержит запятые, кавычки или переносы строк - обрамляем в кавычки
    if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
      return '"' + stringField.replace(/"/g, '""') + '"'
    }
    return stringField
  }

  // ПЕРЕГЕНЕРИРУЕМ ID ПО ПОРЯДКУ, НАЧИНАЯ С 1
  const csvData = points.map((point, index) => [
    (index + 1).toString(), // НОВЫЙ ID ПО ПОРЯДКУ
    point.address,
    point.lat !== undefined ? point.lat.toString().replace('.', ',') : '',
    point.lon !== undefined ? point.lon.toString().replace('.', ',') : '',
    point.workStart || '',
    point.workEnd || '',
    point.lunchStart || '',
    point.lunchEnd || '',
    point.clientLevel || '',
    point.status === 'confirmed' ? 'Подтверждена' : 'Ожидание',
    point.meetingStart || '',
    point.meetingEnd || '',
    point.meetingDuration || ''
  ].map(escapeCSV))

  const csvContent = [
    headers.join(','),
    ...csvData.map(row => row.join(','))
  ].join('\n')

  // Создаем и скачиваем файл
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)

  link.setAttribute('href', url)
  link.setAttribute('download', `маршрут_${new Date().toISOString().split('T')[0]}.csv`)
  link.style.visibility = 'hidden'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}