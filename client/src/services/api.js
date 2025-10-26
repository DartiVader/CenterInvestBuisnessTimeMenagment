// ============================================================
// src/services/api.js - ГЛАВНЫЙ ФАЙЛ ДЛЯ ИМПОРТОВ
// Реэкспортирует все сервисы для обратной совместимости
// ============================================================

// Реэкспортируем основной сервис
export { apiService } from './apiService.js'

// Реэкспортируем отдельные функции для обратной совместимости
import { apiService } from './apiService.js'

// Создаем объект для обратной совместимости
export const optimizeRoute = (points) => apiService.optimizeRoute(points)
export const getDistanceMatrix = (points) => apiService.getDistanceMatrix(points)
export const buildDistanceMatrix = (points) => apiService.buildDistanceMatrix(points)
export const checkHealth = () => apiService.checkHealth()
export const convertPointsToClientData = (points) => apiService.convertPointsToClientData(points)
export const parseBackendResponse = (backendResponse, originalPoints) =>
  apiService.parseBackendResponse(backendResponse, originalPoints)
export const formatTime = (seconds) => apiService.formatTime(seconds)

// Экспортируем по умолчанию для обратной совместимости
export default {
  optimizeRoute: (points) => apiService.optimizeRoute(points),
  getDistanceMatrix: (points) => apiService.getDistanceMatrix(points),
  buildDistanceMatrix: (points) => apiService.buildDistanceMatrix(points),
  checkHealth: () => apiService.checkHealth(),
  convertPointsToClientData: (points) => apiService.convertPointsToClientData(points),
  parseBackendResponse: (backendResponse, originalPoints) =>
    apiService.parseBackendResponse(backendResponse, originalPoints),
  formatTime: (seconds) => apiService.formatTime(seconds)
}
