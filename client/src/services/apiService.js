// src/services/apiService.js
const API_BASE_URL = 'http://localhost:8000'

export const apiService = {
  async checkHealth() {
    try {
      console.log('🔍 Проверяем доступность API...')
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      })

      console.log('🏓 Health response status:', response.status)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()
      console.log('✅ API доступен:', data)
      return data

    } catch (error) {
      console.error('❌ API недоступен:', error)
      throw new Error(`API недоступен: ${error.message}`)
    }
  },

  async optimizeRoute(points) {
    try {
      // Сначала проверяем доступность API
      await this.checkHealth()

      if (!points || points.length < 2) {
        throw new Error('Требуется минимум 2 точки')
      }

      console.log('📤 Отправляем точки на оптимизацию...')
      const clientsData = this.convertPointsToClientData(points)

      const response = await fetch(`${API_BASE_URL}/optimize-route`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ clients: clientsData })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }

      const result = await response.json()
      console.log('✅ Получены результаты оптимизации')
      return this.parseBackendResponse(result, points)

    } catch (error) {
      console.error('❌ Ошибка при оптимизации:', error)

      // Fallback - возвращаем точки в исходном порядке
      console.log('🔄 Используем fallback - исходный порядок точек')
      return points.map((point, index) => ({
        ...point,
        routeIndex: index,
        arrivalTime: '',
        departureTime: ''
      }))
    }
  },

  convertPointsToClientData(points) {
    return points.map(point => ({
      id: parseInt(point.id) || point.id,
      address: point.address || `Точка ${point.id}`,
      latitude: parseFloat(point.lat),
      longitude: parseFloat(point.lon),
      work_start: point.workStart || '09:00',
      work_end: point.workEnd || '18:00',
      lunch_start: point.lunchStart || '13:00',
      lunch_end: point.lunchEnd || '14:00',
      client_level: point.clientLevel || 'Standart'
    }))
  },

  parseBackendResponse(backendResponse, originalPoints) {
    try {
      const { optimal_route, route_steps, total_time, used_strategy, route_cost } = backendResponse

      // Создаем карту оригинальных точек по ID
      const pointsMap = new Map()
      originalPoints.forEach(point => {
        pointsMap.set(String(point.id), point)
        pointsMap.set(Number(point.id), point)
      })

      // Преобразуем оптимизированный порядок в точки
      const optimizedPoints = optimal_route.map(clientId => {
        let originalPoint = pointsMap.get(clientId) || pointsMap.get(String(clientId)) || pointsMap.get(Number(clientId))

        if (!originalPoint) {
          // Если не нашли, создаем заглушку
          console.warn(`❌ Точка с ID ${clientId} не найдена. Создаем заглушку.`)
          return {
            id: clientId,
            address: `Точка ${clientId}`,
            lat: 0,
            lon: 0,
            workStart: '09:00',
            workEnd: '18:00',
            clientLevel: 'Standart'
          }
        }

        return originalPoint
      })

      // Добавляем информацию о маршруте к каждой точке
      const enrichedPoints = optimizedPoints.map((point, index) => {
        const step = route_steps[index]

        // Гарантируем что координаты есть и они числа
        const safeLat = parseFloat(point.lat) || 0
        const safeLon = parseFloat(point.lon) || 0

        return {
          ...point,
          lat: safeLat,
          lon: safeLon,
          routeIndex: index,
          arrivalTime: step?.arrival_time || '',
          departureTime: step?.departure_time || '',
          travelTimeSeconds: step?.travel_time_seconds || 0,
          visitTimeSeconds: step?.visit_time_seconds || 0,
          isLunchBreak: step?.is_lunch_break || false,
          stepInfo: step ? {
            stepNumber: step.step_number,
            fromAddress: step.from_address,
            toAddress: step.to_address,
            travelTime: this.formatTime(step.travel_time_seconds),
            visitTime: this.formatTime(step.visit_time_seconds),
            clientLevel: step.client_level
          } : null
        }
      })

      // Добавляем метаинформацию
      enrichedPoints._meta = {
        strategy: used_strategy,
        cost: route_cost,
        totalTime: total_time,
        totalTravelTime: route_steps.reduce((sum, s) => sum + (s.travel_time_seconds || 0), 0),
        totalVisitTime: route_steps.reduce((sum, s) => sum + (s.visit_time_seconds || 0), 0),
        formattedTotalTime: this.formatTime(total_time),
        vipCount: backendResponse.vip_clients_count || 0,
        standardCount: backendResponse.standard_clients_count || 0
      }

      console.log('📍 Оптимизированный маршрут:', enrichedPoints)
      return enrichedPoints

    } catch (error) {
      console.error('❌ Ошибка парсинга ответа:', error)
      throw error
    }
  },

  formatTime(seconds) {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return `${hours}ч ${minutes}м`
  }
}
