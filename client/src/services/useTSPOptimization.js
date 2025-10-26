// ============================================================
// hooks/useTSPOptimization.js - ИСПРАВЛЕННЫЙ HOOK
// ============================================================

import { useState, useCallback } from 'react'
import { apiService } from '../services/apiService'

export const useTSPOptimization = () => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [optimizationResult, setOptimizationResult] = useState(null)

  const optimize = useCallback(async (points) => {
    setLoading(true)
    setError(null)
    setOptimizationResult(null) // Сбрасываем предыдущие результаты

    try {
      console.log('🔄 Начинаем оптимизацию...')
      const result = await apiService.optimizeRoute(points)
      setOptimizationResult(result)
      console.log('✅ Результаты оптимизации сохранены в состоянии:', result)
      return result
    } catch (err) {
      setError(err.message)
      console.error('❌ Ошибка оптимизации:', err)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  const checkAPI = useCallback(async () => {
    try {
      return await apiService.checkHealth()
    } catch (err) {
      setError('API недоступен')
      return null
    }
  }, [])

  const clearResults = useCallback(() => {
    setOptimizationResult(null)
    setError(null)
  }, [])

  return {
    optimize,
    checkAPI,
    clearResults,
    loading,
    error,
    optimizationResult
  }
}
