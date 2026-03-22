import React, { useEffect, useState, useRef } from 'react'
import { parseUpload, parseGithub, analyzeGraph, transformCode } from '../api/client.js'

const PIPELINE_STEPS = [
  { id: 'parse',    icon: '📂', label: 'Parse Files',          desc: 'Extracting code units from source files using AST parser' },
  { id: 'graph',    icon: '🕸',  label: 'Build Dependency Graph', desc: 'Building NetworkX graph and computing PageRank importance' },
  { id: 'optimize', icon: '✂️', label: 'Context Optimization', desc: 'TF-IDF ranking, dead code removal, comment stripping, top-k selection' },
  { id: 'llm',      icon: '🤖', label: 'LLM Generation',       desc: 'Sending optimized context to AI model for code generation' },
]

export default function AnalyzePage({ appState, setAppState, navigate }) {
  const [currentStep, setCurrentStep] = useState(-1)  // -1 = not started
  const [statusMsg, setStatusMsg] = useState('')
  const [error, setError] = useState(null)
  const [progress, setProgress] = useState(0)
  const started = useRef(false)

  useEffect(() => {
    if (!started.current) {
      started.current = true
      runPipeline()
    }
  }, [])

  const advance = (stepIdx, msg) => {
    setCurrentStep(stepIdx)
    setStatusMsg(msg)
    setProgress(Math.round(((stepIdx + 1) / PIPELINE_STEPS.length) * 100))
  }

  const runPipeline = async () => {
    try {
      // ── Step 0: Parse ───────────────────────────────────────────────────
      advance(0, 'Parsing source files and extracting code units…')

      let parseResult
      if (appState.inputMode === 'github') {
        parseResult = await parseGithub(appState.githubUrl)
      } else {
        parseResult = await parseUpload(appState.uploadedFiles)
      }

      const rawSources = parseResult.raw_sources || {}
      if (Object.keys(rawSources).length === 0) {
        throw new Error('No supported source files found. Please upload .cob, .cbl, or .java files.')
      }

      // ── Step 1: Dependency graph ─────────────────────────────────────────
      advance(1, `Analyzing ${Object.keys(rawSources).length} file(s) and building dependency graph…`)
      const graphResult = await analyzeGraph(rawSources)

      // ── Step 2: Context optimization ─────────────────────────────────────
      advance(2, 'Running TF-IDF ranking and context optimization pipeline…')

      // ── Step 3: LLM ──────────────────────────────────────────────────────
      advance(3, `Calling ${appState.settings.llmProvider} to generate ${appState.settings.targetLanguage} code…`)

      const transformResult = await transformCode({
        rawSources,
        targetLanguage: appState.settings.targetLanguage,
        query: appState.settings.query,
        maxTokens: appState.settings.maxTokens,
        topK: appState.settings.topK,
        llmProvider: appState.settings.llmProvider,
      })

      setAppState(prev => ({
        ...prev,
        rawSources,
        filesMeta: parseResult.files || [],
        graph: graphResult,
        results: transformResult,
      }))

      setProgress(100)
      setStatusMsg('Pipeline complete! Generating results…')

      // Navigate to results after short delay
      setTimeout(() => navigate('results'), 800)

    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Pipeline failed. Is the backend running?')
      setCurrentStep(-1)
    }
  }

  return (
    <div className="min-h-screen bg-hero-gradient flex items-center justify-center p-6">
      {/* Back button */}
      <button
        onClick={() => navigate('home')}
        className="fixed top-5 left-5 btn-ghost text-sm border border-white/5 rounded-lg px-3 py-2"
      >
        ← Back
      </button>

      <div className="w-full max-w-2xl animate-fade-in">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-black text-white mb-2">
            Running Modernization Pipeline
          </h1>
          <p className="text-gray-400 text-sm">
            {appState.inputMode === 'github'
              ? `Ingesting: ${appState.githubUrl}`
              : `Processing ${appState.uploadedFiles?.length || 0} file(s)`}
          </p>
        </div>

        {/* Error state */}
        {error && (
          <div className="glass-card p-5 border border-red-800/50 bg-red-900/10 mb-6 animate-slide-up">
            <div className="flex items-start gap-3">
              <span className="text-red-400 text-xl">⚠</span>
              <div>
                <div className="text-red-300 font-medium mb-1">Pipeline Error</div>
                <div className="text-red-400/80 text-sm font-mono">{error}</div>
                <button
                  onClick={() => { setError(null); started.current = false; runPipeline() }}
                  className="btn-secondary mt-3 text-xs"
                >
                  Retry
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pipeline steps */}
        <div className="space-y-3 mb-8">
          {PIPELINE_STEPS.map((step, idx) => {
            const isDone = currentStep > idx
            const isActive = currentStep === idx
            const isPending = currentStep < idx

            return (
              <div
                key={step.id}
                className={`glass-card p-4 flex items-center gap-4 transition-all duration-500 ${
                  isActive ? 'border-brand-600/60 bg-brand-900/10 shadow-brand' :
                  isDone  ? 'border-brand-900/40 opacity-70' :
                  'opacity-40'
                }`}
              >
                {/* Step icon / spinner */}
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 transition-all duration-300 ${
                  isDone   ? 'bg-brand-900/50 text-brand-400' :
                  isActive ? 'bg-brand-600/20 animate-pulse-slow' :
                  'bg-dark-700/50 text-gray-600'
                }`}>
                  {isDone ? '✓' : isActive ? (
                    <span className="animate-spin inline-block">⟳</span>
                  ) : step.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className={`font-semibold text-sm ${isActive ? 'text-brand-300' : isDone ? 'text-brand-600' : 'text-gray-500'}`}>
                    Step {idx + 1}: {step.label}
                  </div>
                  <div className={`text-xs mt-0.5 truncate ${isActive ? 'text-gray-400' : 'text-gray-600'}`}>
                    {isActive ? statusMsg : step.desc}
                  </div>
                </div>

                {/* Status badge */}
                <div className={`tag text-xs flex-shrink-0 ${
                  isDone   ? 'bg-brand-900/40 text-brand-500 border-brand-800/40' :
                  isActive ? 'bg-amber-900/40 text-amber-400 border-amber-800/40' :
                  'bg-dark-700 text-gray-600 border-white/5'
                }`}>
                  {isDone ? 'Done' : isActive ? 'Running' : 'Pending'}
                </div>
              </div>
            )
          })}
        </div>

        {/* Progress bar */}
        <div className="glass-card p-5">
          <div className="flex justify-between text-xs text-gray-400 mb-2">
            <span>Overall Progress</span>
            <span className="font-mono font-bold text-brand-400">{progress}%</span>
          </div>
          <div className="w-full bg-dark-900 rounded-full h-2.5 overflow-hidden">
            <div
              className="progress-bar-fill h-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          {statusMsg && !error && (
            <p className="text-gray-500 text-xs mt-3 font-mono text-center">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  )
}
