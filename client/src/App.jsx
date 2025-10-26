import React from 'react'
import { useSelector } from 'react-redux'
import Header from './components/common/Header/Header'
import MainLayout from './components/Layout/MainLayout'
import UploadArea from './components/common/UploadArea/UploadArea'
import './index.css'

function App() {
  const hasPoints = useSelector(state => state.points.points.length > 0)

  return (
    <div className="app">
      <Header />
      {hasPoints ? <MainLayout /> : <UploadArea />}
    </div>
  )
}

export default App