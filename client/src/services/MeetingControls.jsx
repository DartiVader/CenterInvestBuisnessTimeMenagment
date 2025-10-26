// ============================================================
// MeetingControls.jsx - ИСПРАВЛЕННЫЙ КОМПОНЕНТ
// ============================================================

import React, { useState, useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { setOrderedPoints } from '../../store/slices/pointsSlice'
import { exportToCSV } from '../../utils/csvExporter'
import { calculateMeetingTimes } from '../../utils/meetingCalculator'
import { useTSPOptimization } from '../../hooks/useTSPOptimization'
import styles from './MeetingControls.module.css'

const MeetingControls = () => {
  const dispatch = useAppDispatch()
  const { points, orderedPoints } = useAppSelector(state => state.points)
  const [startTime, setStartTime] = useState('09:00')
  const [meetingDuration, setMeetingDuration] = useState(15)
  const [apiStatus, setApiStatus] = useState('checking')

  const { optimize, checkAPI, loading, error, optimizationResult } = useTSPOptimization()

  // Проверяем статус API при загрузке компонента
  useEffect(() => {
    const checkAPIStatus = async () => {
      const status = await checkAPI()
      setApiStatus(status ? 'online' : 'offline')
    }
    checkAPIStatus()
  }, [checkAPI])

  // ОБНОВЛЯЕМ STORE КОГДА ПОЛУЧАЕМ РЕЗУЛЬТАТЫ ОПТИМИЗАЦИИ
  useEffect(() => {
    if (optimizationResult && optimizationResult.length > 0) {
      console.log('🔄 Обновляем store с оптимизированными точками:', optimizationResult)

      // Добавляем встречи к оптимизированным точкам
      const pointsWithMeetings = calculateMeetingTimes(
        optimizationResult,
        startTime,
        meetingDuration
      )

      // Сохраняем в store
      dispatch(setOrderedPoints(pointsWithMeetings))
      console.log('✅ Store обновлен с оптимизированным маршрутом')
    }
  }, [optimizationResult, startTime, meetingDuration, dispatch])

  const handleOptimizeRoute = async () => {
    try {
      console.log('🚀 Запускаем оптимизацию маршрута...')
      // Оптимизируем маршрут через бэкенд
      await optimize(points)
      // Store обновится автоматически через useEffect выше

    } catch (err) {
      alert(`❌ Ошибка: ${err.message}`)
    }
  }

  const handleExportCSV = () => {
    const pointsToExport = orderedPoints.length > 0 ? orderedPoints : points
    exportToCSV(pointsToExport)
  }

  // Отладочная информация
  useEffect(() => {
    console.log('📊 Текущие точки в store:', points.length)
    console.log('📊 Упорядоченные точки в store:', orderedPoints.length)
    console.log('📊 Результаты оптимизации:', optimizationResult)
  }, [points, orderedPoints, optimizationResult])

  const confirmedPoints = points.filter(point => point.status === 'confirmed')
  const pendingPoints = points.filter(point => point.status === 'pending')

  return (
    <div className={styles.meetingControls}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
        <h3>Управление маршрутом</h3>
        <div style={{
          padding: '4px 12px',
          borderRadius: '4px',
          fontSize: '12px',
          fontWeight: 'bold',
          background: apiStatus === 'online' ? '#28a745' : '#dc3545',
          color: 'white'
        }}>
          {apiStatus === 'checking' ? '⏳ Проверка...' : apiStatus === 'online' ? '✅ API online' : '❌ API offline'}
        </div>
      </div>

      {/* Показываем информацию об оптимизации */}
      {optimizationResult && optimizationResult._meta && (
        <div style={{
          padding: '10px',
          background: '#d4edda',
          border: '1px solid #c3e6cb',
          borderRadius: '4px',
          marginBottom: '15px'
        }}>
          <strong>✅ Маршрут оптимизирован!</strong>
          <div>Стратегия: {optimizationResult._meta.strategy}</div>
          <div>Общее время: {optimizationResult._meta.formattedTotalTime}</div>
          <div>VIP клиентов: {optimizationResult._meta.vipCount}</div>
        </div>
      )}

      <div className={styles.controlsGrid}>
        <div className={styles.controlGroup}>
          <label>Начало рабочего дня:</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>

        <div className={styles.controlGroup}>
          <label>Длительность встречи (мин):</label>
          <input
            type="number"
            value={meetingDuration}
            onChange={(e) => setMeetingDuration(parseInt(e.target.value) || 15)}
            min="10"
            max="120"
          />
        </div>
      </div>

      <div className={styles.stats}>
        <div>📍 Всего точек: {points.length}</div>
        <div>✅ Подтверждено: {confirmedPoints.length}</div>
        <div>⏳ Ожидание: {pendingPoints.length}</div>
        {optimizationResult && (
          <div>🚀 Оптимизировано: {optimizationResult.length} точек</div>
        )}
      </div>

      {error && (
        <div style={{
          padding: '10px',
          background: '#f8d7da',
          border: '1px solid #f5c6cb',
          borderRadius: '4px',
          color: '#721c24',
          marginBottom: '15px'
        }}>
          {error}
        </div>
      )}

      <div className={styles.actionButtons}>
        <button
          className={styles.optimizeButton}
          onClick={handleOptimizeRoute}
          disabled={points.length < 2 || loading || apiStatus === 'offline'}
          title={points.length < 2 ? 'Требуется минимум 2 точки' : ''}
        >
          {loading ? '⏳ Оптимизация...' : '🚀 Оптимизировать'}
        </button>

        <button
          className={styles.exportButton}
          onClick={handleExportCSV}
          disabled={points.length === 0}
        >
          📥 Выгрузить CSV
        </button>
      </div>

      {/* Отладочная информация */}
      <details style={{ marginTop: '15px', fontSize: '12px', color: '#666' }}>
        <summary>Отладочная информация</summary>
        <div>Точки: {points.length}</div>
        <div>Упорядоченные: {orderedPoints.length}</div>
        <div>Результат оптимизации: {optimizationResult ? 'есть' : 'нет'}</div>
        <div>Ошибка: {error || 'нет'}</div>
        <div>Загрузка: {loading ? 'да' : 'нет'}</div>
      </details>
    </div>
  )
}

export default MeetingControls
