// src/components/Modal/Modal.jsx
import React from 'react'
import styles from './Modal.module.css'

const Modal = ({ isOpen, onClose, title, children, type = 'info' }) => {
  if (!isOpen) return null

  const getIcon = () => {
    switch (type) {
      case 'loading': return '⏳'
      case 'success': return '✅'
      case 'error': return '❌'
      case 'warning': return '⚠️'
      default: return 'ℹ️'
    }
  }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={`${styles.modalHeader} ${styles[type]}`}>
          <span className={styles.modalIcon}>{getIcon()}</span>
          <h3>{title}</h3>
          <button className={styles.closeButton} onClick={onClose}>×</button>
        </div>
        <div className={styles.modalBody}>
          {children}
        </div>
      </div>
    </div>
  )
}

export default Modal
