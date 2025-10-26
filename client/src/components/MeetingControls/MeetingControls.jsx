// components/MeetingControls/MeetingControls.jsx
import React, { useState, useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { setOrderedPoints } from '../../store/slices/pointsSlice'
import { exportToCSV } from '../../utils/csvExporter'
import { calculateMeetingTimes } from '../../utils/meetingCalculator'
import { useTSPOptimization } from '../../hooks/useTSPOptimization'
import { useToast } from '../../hooks/useToast'
import Modal from '../Modal/Modal'
import ToastContainer from '../Toast/ToastContainer'
import styles from './MeetingControls.module.css'

const MeetingControls = () => {
  const dispatch = useAppDispatch()
  const { points, orderedPoints } = useAppSelector(state => state.points)

  const [startTime, setStartTime] = useState('09:00')
  const [meetingDuration, setMeetingDuration] = useState(15)
  const [apiStatus, setApiStatus] = useState('checking')

  // Состояния модальных окон
  const [optimizationModal, setOptimizationModal] = useState({ isOpen: false, progress: 0 })
  const [exportModal, setExportModal] = useState({ isOpen: false, progress: 0 })
  const [resultsModal, setResultsModal] = useState({ isOpen: false, data: null })

  const { optimize, checkAPI, loading, error, optimizationResult } = useTSPOptimization()
  const { toasts, removeToast, showSuccess, showError, showInfo, showLoading } = useToast()

  // Проверяем статус API при загрузке компонента
  useEffect(() => {
    const checkAPIStatus = async () => {
      try {
        showInfo('Проверяем доступность API...', 2000)
        const status = await checkAPI()
        setApiStatus(status ? 'online' : 'offline')
        if (status) {
          showSuccess('API доступен', 2000)
        } else {
          showError('API недоступен', 3000)
        }
      } catch (err) {
        setApiStatus('offline')
        showError('Ошибка подключения к API', 3000)
      }
    }
    checkAPIStatus()
  }, [checkAPI, showSuccess, showError, showInfo])

  // Обновляем store когда получаем результаты оптимизации
  useEffect(() => {
    if (optimizationResult && optimizationResult.length > 0) {
      const pointsWithMeetings = calculateMeetingTimes(
        optimizationResult,
        startTime,
        meetingDuration
      )

      dispatch(setOrderedPoints(pointsWithMeetings))

      // Показываем модальное окно с результатами
      setResultsModal({
        isOpen: true,
        data: {
          strategy: optimizationResult._meta?.strategy || 'unknown',
          totalTime: optimizationResult._meta?.formattedTotalTime || 'N/A',
          vipCount: optimizationResult._meta?.vipCount || 0,
          standardCount: optimizationResult._meta?.standardCount || 0,
          pointCount: optimizationResult.length
        }
      })

      showSuccess(`Маршрут оптимизирован! ${optimizationResult.length} точек`, 3000)
    }
  }, [optimizationResult, startTime, meetingDuration, dispatch, showSuccess])

  // Обработчик оптимизации маршрута
  const handleOptimizeRoute = async () => {
    const loadingToastId = showLoading('Начинаем оптимизацию маршрута...', 0)

    try {
      setOptimizationModal({ isOpen: true, progress: 0 })

      // Имитация прогресса
      const progressInterval = setInterval(() => {
        setOptimizationModal(prev => ({
          ...prev,
          progress: Math.min(prev.progress + 10, 90)
        }))
      }, 300)

      console.log('🚀 Запускаем оптимизацию маршрута...')
      await optimize(points)

      clearInterval(progressInterval)
      setOptimizationModal(prev => ({ ...prev, progress: 100 }))

      // Закрываем тост загрузки
      removeToast(loadingToastId)

      setTimeout(() => {
        setOptimizationModal({ isOpen: false, progress: 0 })
      }, 1000)

    } catch (err) {
      setOptimizationModal({ isOpen: false, progress: 0 })
      removeToast(loadingToastId)
      showError(`Ошибка оптимизации: ${err.message}`, 5000)
      console.error('❌ Ошибка оптимизации:', err)
    }
  }

  // Обработчик выгрузки CSV
  const handleExportCSV = async () => {
    const loadingToastId = showLoading('Подготавливаем данные для выгрузки...', 0)

    try {
      setExportModal({ isOpen: true, progress: 0 })

      const progressInterval = setInterval(() => {
        setExportModal(prev => ({
          ...prev,
          progress: Math.min(prev.progress + 20, 80)
        }))
      }, 200)

      const pointsToExport = orderedPoints.length > 0 ? orderedPoints : points

      if (pointsToExport.length === 0) {
        throw new Error('Нет точек для выгрузки')
      }

      await exportToCSV(pointsToExport)

      clearInterval(progressInterval)
      setExportModal(prev => ({ ...prev, progress: 100 }))
      removeToast(loadingToastId)

      setTimeout(() => {
        setExportModal({ isOpen: false, progress: 0 })
        showSuccess(`CSV выгружен! ${pointsToExport.length} точек`, 3000)
      }, 1000)

    } catch (err) {
      setExportModal({ isOpen: false, progress: 0 })
      removeToast(loadingToastId)
      showError(`Ошибка выгрузки: ${err.message}`, 5000)
      console.error('❌ Ошибка выгрузки CSV:', err)
    }
  }

  // Обработчик открытия Яндекс Карт
  const handleOpenYandexMaps = async () => {
    try {
      showInfo('Открываем Яндекс Карты...', 2000)

      const allPoints = orderedPoints.length > 0 ? orderedPoints : points
      const pointsToShow = allPoints.filter(point => point.status !== 'confirmed')

      if (pointsToShow.length === 0) {
        throw new Error('Нет точек для отображения на карте')
      }

      if (pointsToShow.length === 1) {
        const point = pointsToShow[0]
        window.open(`https://yandex.ru/maps/?text=${point.lat},${point.lon}`, '_blank')
      } else {
        const pointsParam = pointsToShow
          .map(point => `${point.lat},${point.lon}`)
          .join('~')
        window.open(`https://yandex.ru/maps/?rtext=${pointsParam}&rtt=auto`, '_blank')
      }

      showSuccess('Яндекс Карты открыты в новой вкладке', 3000)

    } catch (err) {
      showError(`Ошибка: ${err.message}`, 4000)
      console.error('❌ Ошибка открытия Яндекс Карт:', err)
    }
  }

  // Текст для кнопок
  const getOptimizeButtonText = () => {
    if (loading) return '⏳ Оптимизация...'
    return '🚀 Оптимизировать маршрут'
  }

  const getExportButtonText = () => {
    return '📥 Выгрузить CSV'
  }

  const getYandexMapsButtonText = () => {
    return '🗺️ Яндекс Карты'
  }

  const confirmedPoints = points.filter(point => point.status === 'confirmed')
  const pendingPoints = points.filter(point => point.status === 'pending')

  return (
    <div className={styles.meetingControls}>
      {/* Контейнер для тостов */}
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* Модальное окно оптимизации */}
      <Modal
        isOpen={optimizationModal.isOpen}
        onClose={() => setOptimizationModal({ isOpen: false, progress: 0 })}
        title="Оптимизация маршрута"
        type="loading"
      >
        <div className={styles.modalContent}>
          <p>Идет оптимизация маршрута для {points.length} точек...</p>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${optimizationModal.progress}%` }}
            ></div>
          </div>
          <div className={styles.progressText}>
            {optimizationModal.progress}%
          </div>
          <ul className={styles.progressSteps}>
            <li className={optimizationModal.progress >= 20 ? styles.completed : ''}>
              📊 Получение матрицы расстояний
            </li>
            <li className={optimizationModal.progress >= 50 ? styles.completed : ''}>
              🤖 Оптимизация TSP моделью
            </li>
            <li className={optimizationModal.progress >= 80 ? styles.completed : ''}>
              ⏱️ Расчет временной шкалы
            </li>
            <li className={optimizationModal.progress >= 100 ? styles.completed : ''}>
              ✅ Готово
            </li>
          </ul>
        </div>
      </Modal>

      {/* Модальное окно выгрузки */}
      <Modal
        isOpen={exportModal.isOpen}
        onClose={() => setExportModal({ isOpen: false, progress: 0 })}
        title="Выгрузка CSV"
        type="loading"
      >
        <div className={styles.modalContent}>
          <p>Выгружаем данные в CSV файл...</p>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${exportModal.progress}%` }}
            ></div>
          </div>
          <div className={styles.progressText}>
            {exportModal.progress}%
          </div>
        </div>
      </Modal>

      {/* Модальное окно результатов */}
      <Modal
        isOpen={resultsModal.isOpen}
        onClose={() => setResultsModal({ isOpen: false, data: null })}
        title="Оптимизация завершена!"
        type="success"
      >
        {resultsModal.data && (
          <div className={styles.resultsContent}>
            <div className={styles.resultItem}>
              <strong>Стратегия:</strong> {resultsModal.data.strategy}
            </div>
            <div className={styles.resultItem}>
              <strong>Общее время:</strong> {resultsModal.data.totalTime}
            </div>
            <div className={styles.resultItem}>
              <strong>Точек в маршруте:</strong> {resultsModal.data.pointCount}
            </div>
            <div className={styles.resultItem}>
              <strong>VIP клиентов:</strong> {resultsModal.data.vipCount}
            </div>
            <div className={styles.resultItem}>
              <strong>Стандартных клиентов:</strong> {resultsModal.data.standardCount}
            </div>
            <div className={styles.resultNote}>
              Маршрут успешно оптимизирован и сохранен!
            </div>
          </div>
        )}
      </Modal>

      {/* Остальной интерфейс */}
      <div className={styles.header}>
        <h3>Управление маршрутом</h3>
        <div className={`${styles.apiStatus} ${styles[apiStatus]}`}>
          {apiStatus === 'checking' && '⏳ Проверка...'}
          {apiStatus === 'online' && '✅ API online'}
          {apiStatus === 'offline' && '❌ API offline'}
        </div>
      </div>

      <div className={styles.controlsGrid}>
        <div className={styles.controlGroup}>
          <label>Начало рабочего дня:</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            disabled={loading}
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
            disabled={loading}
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
        <div className={styles.errorAlert}>
          {error}
        </div>
      )}

      <div className={styles.actionButtons}>
        <button
          className={`${styles.optimizeButton} ${loading ? styles.loading : ''}`}
          onClick={handleOptimizeRoute}
          disabled={points.length < 2 || loading || apiStatus === 'offline'}
          title={points.length < 2 ? 'Требуется минимум 2 точки' : ''}
        >
          {getOptimizeButtonText()}
        </button>

        <button
          className={styles.exportButton}
          onClick={handleExportCSV}
          disabled={points.length === 0}
        >
          {getExportButtonText()}
        </button>
      </div>

      <div className={styles.yandexMapsSection}>
        <button
          className={styles.yandexMapsButton}
          onClick={handleOpenYandexMaps}
          disabled={points.length === 0}
        >
          {getYandexMapsButtonText()}
        </button>
      </div>
    </div>
  )
}

export default MeetingControls
