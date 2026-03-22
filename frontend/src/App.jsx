import React, { useState } from 'react'
import Home from './pages/Home.jsx'
import AnalyzePage from './pages/Analyze.jsx'
import ResultsPage from './pages/Results.jsx'

export default function App() {
  // Simple state-based routing (no router dependency needed)
  const [page, setPage] = useState('home')
  const [appState, setAppState] = useState({
    rawSources: {},
    filesMeta: [],
    graph: null,
    results: null,
    settings: {
      targetLanguage: 'python',
      llmProvider: 'mock',
      maxTokens: 8000,
      topK: 15,
      query: 'main business logic entry point',
    },
  })

  const navigate = (to, stateUpdates = {}) => {
    setAppState(prev => ({ ...prev, ...stateUpdates }))
    setPage(to)
  }

  return (
    <div className="min-h-screen bg-dark-950">
      {page === 'home' && (
        <Home appState={appState} navigate={navigate} />
      )}
      {page === 'analyze' && (
        <AnalyzePage appState={appState} setAppState={setAppState} navigate={navigate} />
      )}
      {page === 'results' && (
        <ResultsPage appState={appState} navigate={navigate} />
      )}
    </div>
  )
}
