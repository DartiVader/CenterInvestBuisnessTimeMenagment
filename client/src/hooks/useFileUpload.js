import { useCallback } from 'react'
import { useAppDispatch } from '../store/hooks'
import { setPoints } from '../store/slices/pointsSlice'
import { parseCSVData } from '../utils/csvParser'

export const useFileUpload = () => {
  const dispatch = useAppDispatch()

  const handleFileUpload = useCallback((file) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const csvText = e.target.result
        const parsedPoints = parseCSVData(csvText)

        if (parsedPoints.length > 0) {
          dispatch(setPoints(parsedPoints))
        } else {
          alert('Не удалось распознать данные в CSV файле')
        }
      } catch (error) {
        console.error('Ошибка парсинга CSV:', error)
        alert('Ошибка при чтении CSV файла')
      }
    }

    reader.readAsText(file, 'UTF-8')
  }, [dispatch])

  return { handleFileUpload }
}