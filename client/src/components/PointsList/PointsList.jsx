import React from 'react'
import { useAppSelector } from '../../store/hooks'
import PointItem from './PointItem'
import MeetingControls from '../MeetingControls/MeetingControls'
import styles from './PointsList.module.css'

const PointsList = () => {
  const { points, orderedPoints } = useAppSelector(state => state.points)

  const displayPoints = orderedPoints.length > 0 ? orderedPoints : points
  const totalPoints = displayPoints.length

  if (totalPoints === 0) {
    return (
      <div className={styles.pointsList}>
        <div className={styles.emptyList}>
          <p>Загрузите CSV файл чтобы увидеть список</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.pointsList}>

      <MeetingControls />

      <div className={styles.pointsContainer}>
        {displayPoints.map((point, index) => (
          <PointItem key={point.id} point={point} index={index} />
        ))}
      </div>
    </div>
  )
}

export default PointsList