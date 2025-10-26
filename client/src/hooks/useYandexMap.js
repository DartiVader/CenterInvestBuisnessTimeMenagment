import { useEffect, useRef, useCallback } from 'react'
import { useAppSelector } from '../store/hooks'

export const useYandexMap = () => {
  const { points, orderedPoints } = useAppSelector(state => state.points)
  const mapRef = useRef(null)
  const markersRef = useRef(new Map())

  // Безопасное получение координат
  const getSafeCoordinates = (point) => {
    const lat = parseFloat(point.lat) || 0
    const lon = parseFloat(point.lon) || 0
    return { lat, lon }
  }

  const initMap = useCallback((containerId) => {
    if (typeof ymaps === 'undefined') return null

    return ymaps.ready(() => {
      const map = new ymaps.Map(containerId, {
        center: [55.7558, 37.6173],
        zoom: 10
      })

      mapRef.current = map
      updateMapMarkers()
    })
  }, [])

  const getMarkerPreset = (point) => {
    if (point.status === 'confirmed') {
      return 'islands#greenIcon'
    } else if (point.clientLevel === 'VIP') {
      return 'islands#redIcon'
    } else {
      return 'islands#blueIcon'
    }
  }

  const getBalloonContent = (point) => {
    // Безопасное получение координат для отображения
    const { lat, lon } = getSafeCoordinates(point)
    const latFormatted = lat !== 0 ? lat.toFixed(6) : 'не указана'
    const lonFormatted = lon !== 0 ? lon.toFixed(6) : 'не указана'

    return `
      <div style="max-width: 300px; padding: 10px;">
        <h3 style="margin: 0 0 10px 0; color: #2c5f2d;">Точка ${point.id || 'N/A'}</h3>
        <p style="margin: 5px 0; word-wrap: break-word;"><strong>Адрес:</strong> ${point.address || 'Не указан'}</p>
        <p style="margin: 5px 0;"><strong>Уровень:</strong> ${point.clientLevel || 'Standart'}</p>
        <p style="margin: 5px 0;"><strong>Статус:</strong> ${point.status === 'confirmed' ? '✅ Подтверждена' : '⏳ Ожидание'}</p>
        <p style="margin: 5px 0;"><strong>Координаты:</strong> ${latFormatted}, ${lonFormatted}</p>
        <p style="margin: 5px 0;"><strong>Время работы:</strong> ${point.workStart || '09:00'} - ${point.workEnd || '18:00'}</p>
        <p style="margin: 5px 0;"><strong>Обед:</strong> ${point.lunchStart || '13:00'} - ${point.lunchEnd || '14:00'}</p>
        ${point.meetingStart ? `<p style="margin: 5px 0;"><strong>Встреча:</strong> ${point.meetingStart} - ${point.meetingEnd}</p>` : ''}
        ${point.arrivalTime ? `<p style="margin: 5px 0;"><strong>Прибытие:</strong> ${point.arrivalTime}</p>` : ''}
        ${point.departureTime ? `<p style="margin: 5px 0;"><strong>Отправление:</strong> ${point.departureTime}</p>` : ''}
      </div>
    `
  }

  const updateMapMarkers = useCallback(() => {
    if (!mapRef.current) {
      console.log('❌ Карта не инициализирована')
      return
    }

    const allPoints = orderedPoints.length > 0 ? orderedPoints : points
    const pointsToShow = allPoints.filter(point => {
      // Фильтруем точки с валидными координатами
      const { lat, lon } = getSafeCoordinates(point)
      return lat !== 0 && lon !== 0
    })

    console.log(`🗺️ Обновляем карту: ${pointsToShow.length} точек с валидными координатами`)

    // ОЧИЩАЕМ ВСЕ МАРКЕРЫ
    markersRef.current.forEach((marker) => {
      mapRef.current.geoObjects.remove(marker)
    })
    markersRef.current.clear()

    // СОЗДАЕМ НОВЫЕ МАРКЕРЫ
    pointsToShow.forEach(point => {
      const { lat, lon } = getSafeCoordinates(point)

      const shortAddress = point.address && point.address.length > 50
        ? point.address.substring(0, 50) + '...'
        : point.address || `Точка ${point.id}`

      const marker = new ymaps.Placemark(
        [lat, lon],
        {
          balloonContent: getBalloonContent(point),
          hintContent: shortAddress,
          iconCaption: `Точка ${point.id}`
        },
        {
          preset: getMarkerPreset(point),
          balloonCloseButton: true,
          hideIconOnBalloonOpen: false
        }
      )

      mapRef.current.geoObjects.add(marker)
      markersRef.current.set(point.id, marker)
    })

    // ЦЕНТРИРУЕМ КАРТУ С ЗАПАСОМ
    if (pointsToShow.length > 0) {
      if (pointsToShow.length === 1) {
        const point = pointsToShow[0]
        const { lat, lon } = getSafeCoordinates(point)
        mapRef.current.setCenter([lat, lon], 15)
        console.log(`📍 Центрируем на одну точку: ${lat}, ${lon}`)
      } else {
        const bounds = pointsToShow.reduce((acc, point) => {
          const { lat, lon } = getSafeCoordinates(point)
          acc[0] = Math.min(acc[0], lat)
          acc[1] = Math.min(acc[1], lon)
          acc[2] = Math.max(acc[2], lat)
          acc[3] = Math.max(acc[3], lon)
          return acc
        }, [pointsToShow[0].lat, pointsToShow[0].lon, pointsToShow[0].lat, pointsToShow[0].lon])

        const latMargin = (bounds[2] - bounds[0]) * 0.1
        const lonMargin = (bounds[3] - bounds[1]) * 0.1

        mapRef.current.setBounds([
          [bounds[0] - latMargin, bounds[1] - lonMargin],
          [bounds[2] + latMargin, bounds[3] + lonMargin]
        ], {
          checkZoomRange: true
        })
        console.log(`🗺️ Устанавливаем границы карты для ${pointsToShow.length} точек`)
      }
    } else {
      mapRef.current.setCenter([55.7558, 37.6173], 10)
      console.log('🗺️ Нет точек для отображения, устанавливаем центр по умолчанию')
    }
  }, [points, orderedPoints])

  // Добавляем отладочный эффект
  useEffect(() => {
    console.log('🔍 useYandexMap - точки обновлены:', {
      totalPoints: points.length,
      orderedPoints: orderedPoints.length,
      pointsWithCoords: points.filter(p => {
        const { lat, lon } = getSafeCoordinates(p)
        return lat !== 0 && lon !== 0
      }).length
    })
  }, [points, orderedPoints])

  useEffect(() => {
    if (mapRef.current) {
      console.log('🔄 useYandexMap - обновляем маркеры')
      updateMapMarkers()
    }
  }, [updateMapMarkers])

  return {
    initMap,
    mapRef,
    updateMapMarkers
  }
}
