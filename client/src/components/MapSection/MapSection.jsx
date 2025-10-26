import React, { useEffect } from 'react'
import { useAppSelector } from '../../store/hooks'
import { useYandexMap } from '../../hooks/useYandexMap'
import styles from './MapSection.module.css'

const MapSection = () => {
  const { points, orderedPoints } = useAppSelector(state => state.points)
  const { initMap } = useYandexMap()

  useEffect(() => {
    initMap('yandex-map')
  }, [initMap])

  return (
    <div className={styles.mapSection}>
      {/* Убрали mapControls с кнопкой Яндекс Карт */}
      <div id="yandex-map" className={styles.yandexMap}></div>
    </div>
  )
}

export default MapSection