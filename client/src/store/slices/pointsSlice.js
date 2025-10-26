import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  points: [],
  orderedPoints: [],
  isLoading: false,
}

const pointsSlice = createSlice({
  name: 'points',
  initialState,
  reducers: {
    setPoints: (state, action) => {
      state.points = action.payload.map(point => ({
        ...point,
        status: 'pending',
        meetingStart: '',
        meetingEnd: '',
        meetingDuration: 0
      }))
    },
    setOrderedPoints: (state, action) => {
      state.orderedPoints = action.payload
    },
    setLoading: (state, action) => {
      state.isLoading = action.payload
    },
    clearAllPoints: (state) => {
      state.points = []
      state.orderedPoints = []
    },
    removePoint: (state, action) => {
      const pointId = action.payload
      state.points = state.points.filter(p => p.id !== pointId)
      state.orderedPoints = state.orderedPoints.filter(p => p.id !== pointId)
    },
    confirmMeeting: (state, action) => {
      const { pointId, meetingStart, meetingEnd, meetingDuration } = action.payload

      const updatePointStatus = (points) =>
        points.map(point =>
          point.id === pointId ? {
            ...point,
            status: 'confirmed',
            meetingStart,
            meetingEnd,
            meetingDuration
          } : point
        )

      state.points = updatePointStatus(state.points)
      state.orderedPoints = updatePointStatus(state.orderedPoints)
    }
  }
})

export const {
  setPoints,
  setOrderedPoints,
  setLoading,
  clearAllPoints,
  removePoint,
  confirmMeeting
} = pointsSlice.actions

export default pointsSlice.reducer