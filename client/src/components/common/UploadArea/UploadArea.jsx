import React, { useRef, useState } from 'react'
import { useFileUpload } from '../../../hooks/useFileUpload'
import styles from './UploadArea.module.css'

const UploadArea = () => {
  const fileInputRef = useRef(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const { handleFileUpload } = useFileUpload()

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileSelect = (event) => {
    const file = event.target.files[0]
    if (file) {
      handleFileUpload(file)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileUpload(files[0])
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = () => {
    setIsDragOver(false)
  }

  return (
    <div className={styles.uploadContainer}>
      <div
        className={`${styles.uploadArea} ${isDragOver ? styles.dragOver : ''}`}
        onClick={handleClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <div className={styles.uploadIcon}>📑</div>
        <div className={styles.uploadText}>Выберите файл</div>
        <div className={styles.uploadSubtext}>Или перетащите его сюда</div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        className={styles.fileInput}
        accept=".csv,.txt"
        onChange={handleFileSelect}
      />
    </div>
  )
}

export default UploadArea