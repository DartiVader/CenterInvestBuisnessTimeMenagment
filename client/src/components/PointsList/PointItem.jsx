import React from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { removePoint, confirmMeeting, setOrderedPoints } from '../../store/slices/pointsSlice'
import { apiService } from '../../services/api'
import styles from './PointsList.module.css'

const PointItem = ({ point, index }) => {
  const dispatch = useAppDispatch()
  const { points } = useAppSelector(state => state.points)
  const isVIP = point.clientLevel === 'VIP'
  const isConfirmed = point.status === 'confirmed'

  const handleConfirmMeeting = async () => {
    // Сначала подтверждаем встречу в сторе
    dispatch(confirmMeeting({
      pointId: point.id,
      meetingStart: point.meetingStart || '09:00',
      meetingEnd: point.meetingEnd || '10:00',
      meetingDuration: point.meetingDuration || 60
    }))

    // Затем отправляем на бэкенд все неподтвержденные точки КРОМЕ текущей
    try {
      const remainingPoints = points.filter(p => p.status !== 'confirmed' && p.id !== point.id)
      
      console.log('Sending remaining points to backend:', remainingPoints.length)
      
      if (remainingPoints.length > 0) {
        // Получаем оптимизированный порядок от бэка
        const optimizedPoints = await apiService.optimizeRoute(remainingPoints)
        
        // Сохраняем оптимизированный порядок в store
        if (optimizedPoints && optimizedPoints.length > 0) {
          dispatch(setOrderedPoints(optimizedPoints))
          console.log('Optimized route updated from backend')
        }
      } else {
        console.log('No remaining points to optimize')
      }
    } catch (error) {
      console.error('Error sending to backend:', error)
    }
  }

  const handleDelete = () => {
    dispatch(removePoint(point.id))
  }

  return (
    <div className={`${styles.pointItem} ${isVIP ? styles.vip : ''} ${isConfirmed ? styles.confirmed : ''}`}>
      <div className={styles.pointOrder}>
        <span className={styles.orderNumber}>{index + 1}</span>
      </div>

      <div className={styles.pointContent}>
        <div className={styles.pointHeader}>
          <span className={styles.pointAddress}>{point.address}</span>
          {isVIP && <span className={styles.vipBadge}>VIP</span>}
          {isConfirmed && <span className={styles.confirmedBadge}>✓</span>}
        </div>

        <div className={styles.pointDetails}>
          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Работает:</span>
            <span className={styles.detailValue}>{point.workStart} - {point.workEnd}</span>
          </div>

          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Обед:</span>
            <span className={styles.detailValue}>{point.lunchStart} - {point.lunchEnd}</span>
          </div>

          {point.meetingStart && (
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>Встреча:</span>
              <span className={styles.detailValue}>
                {point.meetingStart} - {point.meetingEnd}
                {point.meetingDuration && ` (${point.meetingDuration} мин)`}
              </span>
            </div>
          )}
        </div>

        <div className={styles.pointFooter}>
          <span className={styles.clientLevelBadge}>
            {point.clientLevel}
          </span>

          <div className={styles.pointActions}>
            {!isConfirmed && (
              <button
                className={styles.confirmButton}
                onClick={handleConfirmMeeting}
              >
                Подтвердить
              </button>
            )}

            <button
              className={styles.deleteButton}
              onClick={handleDelete}
            >
              Удалить
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PointItem