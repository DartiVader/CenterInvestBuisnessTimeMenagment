import React from 'react'
import MapSection from '../MapSection/MapSection'
import PointsList from '../PointsList/PointsList'
import styles from './MainLayout.module.css'

const MainLayout = () => {
  return (
    <main className={styles.contentSection}>
      <div className={styles.layout}>
        <div className={styles.mapSection}>
          <MapSection />
        </div>
        <div className={styles.pointsSection}>
          <PointsList />
        </div>
      </div>
    </main>
  )
}

export default MainLayout