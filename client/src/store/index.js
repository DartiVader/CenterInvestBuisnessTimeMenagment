import { configureStore } from '@reduxjs/toolkit'
import pointsReducer from './slices/pointsSlice'

export const store = configureStore({
  reducer: {
    points: pointsReducer,
  },
})

export default store