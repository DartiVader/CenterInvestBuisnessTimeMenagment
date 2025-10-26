export const calculateMeetingTimes = (points, startTime = '09:00', meetingDuration = 60) => {
  let currentTime = startTime

  return points.map((point, index) => {
    const meetingStart = currentTime
    const meetingEnd = addMinutes(meetingStart, meetingDuration)

    // Учитываем обеденное время
    const lunchStart = point.lunchStart || '13:00'
    const lunchEnd = point.lunchEnd || '14:00'

    let adjustedStart = meetingStart
    let adjustedEnd = meetingEnd

    // Если встреча пересекается с обедом, сдвигаем
    if (isTimeBetween(meetingStart, lunchStart, lunchEnd) ||
      isTimeBetween(meetingEnd, lunchStart, lunchEnd)) {
      adjustedStart = lunchEnd
      adjustedEnd = addMinutes(lunchEnd, meetingDuration)
    }

    // Учитываем время работы
    const workEnd = point.workEnd || '18:00'
    if (isTimeAfter(adjustedEnd, workEnd)) {
      // Переносим на следующий день или корректируем
      adjustedStart = point.workStart || '09:00'
      adjustedEnd = addMinutes(adjustedStart, meetingDuration)
    }

    currentTime = addMinutes(adjustedEnd, 30) // +30 минут на перемещение

    return {
      ...point,
      meetingStart: adjustedStart,
      meetingEnd: adjustedEnd,
      meetingDuration
    }
  })
}

export const addMinutes = (time, minutes) => {
  const [hours, mins] = time.split(':').map(Number)
  const totalMinutes = hours * 60 + mins + minutes
  const newHours = Math.floor(totalMinutes / 60) % 24
  const newMinutes = totalMinutes % 60
  return `${String(newHours).padStart(2, '0')}:${String(newMinutes).padStart(2, '0')}`
}

export const isTimeBetween = (time, start, end) => {
  return time >= start && time <= end
}

export const isTimeAfter = (time, compareTime) => {
  return time > compareTime
}