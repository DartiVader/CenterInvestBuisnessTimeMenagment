// src/hooks/useTSPOptimization.js
import { useState, useCallback } from 'react'
import { apiService } from '../services/apiService'

export const useTSPOptimization = () => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [optimizationResult, setOptimizationResult] = useState(null)

  const optimize = useCallback(async (points) => {
    setLoading(true)
    setError(null)
    setOptimizationResult(null)

    try {
      console.log('🔄 Начинаем оптимизацию...')
      const result = await apiService.optimizeRoute(points)
      setOptimizationResult(result)
      console.log('✅ Результаты оптимизации сохранены')
      return result
    } catch (err) {
      const errorMessage = err.message || 'Неизвестная ошибка оптимизации'
      setError(errorMessage)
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
      console.error('❌ API недоступен:', err)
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
