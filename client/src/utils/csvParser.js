export const parseCSVData = (csvText) => {
  const points = []
  const lines = csvText.split('\n')

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const row = parseCSVLine(line)

    if (row.length >= 9) {
      const point = {
        id: row[0] || i.toString(),
        address: row[1] || '',
        lat: parseFloat(row[2].replace(',', '.')),
        lon: parseFloat(row[3].replace(',', '.')),
        workStart: row[4] || '',
        workEnd: row[5] || '',
        lunchStart: row[6] || '',
        lunchEnd: row[7] || '',
        clientLevel: row[8] || 'Standart',
        isCustom: false,
      }

      if (!isNaN(point.lat) && !isNaN(point.lon)) {
        points.push(point)
      }
    }
  }

  return points
}

export const parseCSVLine = (line) => {
  const result = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }

  result.push(current.trim())
  return result
}