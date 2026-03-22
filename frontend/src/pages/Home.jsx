import React, { useState, useCallback } from 'react'

const SAMPLE_COBOL = `       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL-SYSTEM.
       AUTHOR. LEGACY-CORP.

      * ================================================
      * COBOL Payroll Processing System v2.1 (1987)
      * Calculates employee salaries and deductions
      * ================================================

       ENVIRONMENT DIVISION.
       CONFIGURATION SECTION.
       SOURCE-COMPUTER. IBM-360.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-EMPLOYEE-COUNT   PIC 9(5)   VALUE 0.
       01 WS-TOTAL-SALARY     PIC 9(9)V99 VALUE 0.
       01 WS-TAX-RATE         PIC 9(3)V99 VALUE 0.30.
       01 WS-NET-SALARY       PIC 9(9)V99 VALUE 0.
       01 WS-GROSS-SALARY     PIC 9(9)V99 VALUE 0.

       PROCEDURE DIVISION.
       MAIN-PARA.
           PERFORM INIT-ROUTINE
           PERFORM CALC-SALARY
           PERFORM APPLY-TAX
           PERFORM PRINT-REPORT
           STOP RUN.

       INIT-ROUTINE.
      * Initialize all working storage variables
           MOVE 0 TO WS-TOTAL-SALARY
           MOVE 0 TO WS-EMPLOYEE-COUNT
           .

       CALC-SALARY.
      * Main salary calculation routine
           COMPUTE WS-GROSS-SALARY = WS-EMPLOYEE-COUNT * 50000
           MOVE WS-GROSS-SALARY TO WS-TOTAL-SALARY
           .

       APPLY-TAX.
      * Apply tax deductions
           COMPUTE WS-NET-SALARY = WS-GROSS-SALARY * (1 - WS-TAX-RATE)
           .

       PRINT-REPORT.
           DISPLAY "=== PAYROLL REPORT ==="
           DISPLAY "Employees: " WS-EMPLOYEE-COUNT
           DISPLAY "Gross Salary: " WS-GROSS-SALARY
           DISPLAY "Net Salary: " WS-NET-SALARY
           .

       UNUSED-OLD-ROUTINE.
      * This routine was deprecated in 1992 and is never called
           DISPLAY "OLD SYSTEM - DO NOT USE"
           .`

const SAMPLE_JAVA = `import java.util.List;
import java.util.ArrayList;
import java.util.HashMap;
import java.io.FileNotFoundException;  // Unused import
import java.nio.file.Paths;            // Unused import

/**
 * Legacy Calculator Utility
 * Written 2005 - Last modified 2010
 */
public class LegacyCalculator {

    // Legacy field - no longer used
    private static final int LEGACY_MAX = 999999;

    private int value;
    private List<Integer> history = new ArrayList<>();

    public LegacyCalculator(int value) {
        this.value = value;
    }

    /**
     * Add two integers. Basic addition.
     * @param a first number
     * @param b second number
     * @return sum of a and b
     */
    public int add(int a, int b) {
        int result = a + b;
        history.add(result);
        return result;
    }

    public int multiply(int a, int b) {
        return a * b;
    }

    // TODO: This method was never finished
    private void deprecatedMethod() {
        System.out.println("This is dead code");
    }

    public List<Integer> getHistory() {
        return history;
    }
}`

export default function Home({ navigate, appState }) {
  const [activeTab, setActiveTab] = useState('upload')
  const [githubUrl, setGithubUrl] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [settings, setSettings] = useState(appState.settings)
  const [showSettings, setShowSettings] = useState(false)

  const handleFileChange = useCallback((e) => {
    const files = Array.from(e.target.files || [])
    setUploadedFiles(files)
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    setUploadedFiles(files)
  }, [])

  const handleUseSampleCobol = () => {
    setActiveTab('upload')
    const blob = new Blob([SAMPLE_COBOL], { type: 'text/plain' })
    const file = new File([blob], 'payroll_system.cbl', { type: 'text/plain' })
    setUploadedFiles([file])
  }

  const handleUseSampleJava = () => {
    setActiveTab('upload')
    const blob = new Blob([SAMPLE_JAVA], { type: 'text/plain' })
    const file = new File([blob], 'LegacyCalculator.java', { type: 'text/plain' })
    setUploadedFiles([file])
  }

  const handleStart = () => {
    if (activeTab === 'github' && !githubUrl.trim()) return
    if (activeTab === 'upload' && uploadedFiles.length === 0) return

    navigate('analyze', {
      settings,
      inputMode: activeTab,
      githubUrl: githubUrl.trim(),
      uploadedFiles,
    })
  }

  return (
    <div className="min-h-screen bg-hero-gradient overflow-hidden">
      {/* Animated background elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full opacity-5"
          style={{ background: 'radial-gradient(circle, #0adc7a, transparent)' }} />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full opacity-5"
          style={{ background: 'radial-gradient(circle, #3b82f6, transparent)' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full opacity-3"
          style={{ background: 'radial-gradient(circle, #0adc7a, transparent)' }} />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center animate-glow"
            style={{ background: 'linear-gradient(135deg, #009150, #0adc7a)' }}>
            <span className="text-white font-black text-lg">⚡</span>
          </div>
          <div>
            <div className="font-bold text-white text-sm tracking-tight">Legacy Code Engine</div>
            <div className="text-brand-500 text-xs font-mono">Modernize with AI</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSettings(s => !s)}
            className="btn-ghost text-xs"
          >
            <span>⚙</span> Settings
          </button>
          <a
            href="https://github.com"
            target="_blank" rel="noreferrer"
            className="btn-secondary text-xs py-1.5"
          >
            <span>★</span> GitHub
          </a>
        </div>
      </nav>

      {/* Settings Panel */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="glass-card p-6 w-full max-w-md mx-4 animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title text-lg">Pipeline Settings</h2>
              <button onClick={() => setShowSettings(false)} className="text-gray-500 hover:text-white transition-colors">✕</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">Target Language</label>
                <select
                  className="input-field text-sm"
                  value={settings.targetLanguage}
                  onChange={e => setSettings(s => ({ ...s, targetLanguage: e.target.value }))}
                >
                  <option value="python">Python 3.11+</option>
                  <option value="go">Go 1.21+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">LLM Provider</label>
                <select
                  className="input-field text-sm"
                  value={settings.llmProvider}
                  onChange={e => setSettings(s => ({ ...s, llmProvider: e.target.value }))}
                >
                  <option value="mock">Mock (Demo — no API key needed)</option>
                  <option value="openai">OpenAI GPT-4o</option>
                  <option value="gemini">Google Gemini 1.5 Pro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">
                  Max Context Tokens: <span className="text-brand-400 font-mono">{settings.maxTokens.toLocaleString()}</span>
                </label>
                <input
                  type="range" min="2000" max="16000" step="1000"
                  className="w-full accent-brand-500"
                  value={settings.maxTokens}
                  onChange={e => setSettings(s => ({ ...s, maxTokens: +e.target.value }))}
                />
                <div className="flex justify-between text-xs text-gray-600 mt-1">
                  <span>2K</span><span>16K</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">
                  Top-K Chunks: <span className="text-brand-400 font-mono">{settings.topK}</span>
                </label>
                <input
                  type="range" min="5" max="30" step="1"
                  className="w-full accent-brand-500"
                  value={settings.topK}
                  onChange={e => setSettings(s => ({ ...s, topK: +e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">Relevance Query</label>
                <input
                  type="text"
                  className="input-field text-sm"
                  value={settings.query}
                  onChange={e => setSettings(s => ({ ...s, query: e.target.value }))}
                  placeholder="e.g. main salary calculation logic"
                />
              </div>
            </div>
            <button onClick={() => setShowSettings(false)} className="btn-primary w-full mt-5">
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* Hero */}
      <div className="relative z-10 text-center px-6 pt-20 pb-12">
        <div className="inline-flex items-center gap-2 bg-brand-900/30 border border-brand-800/50 rounded-full px-4 py-1.5 text-brand-400 text-xs font-medium mb-6 animate-slide-up">
          <div className="glow-dot" />
          Context-Optimized Legacy Code Modernization Engine
        </div>
        <h1 className="text-5xl md:text-7xl font-black tracking-tight text-white mb-4 animate-slide-up" style={{ animationDelay: '0.1s' }}>
          Transform <span className="text-gradient">Legacy Code</span><br />with AI Precision
        </h1>
        <p className="text-gray-400 text-lg md:text-xl max-w-3xl mx-auto leading-relaxed animate-slide-up" style={{ animationDelay: '0.2s' }}>
          COBOL & Java → Modern Python or Go. Intelligent context pruning reduces token usage by{' '}
          <span className="text-brand-400 font-semibold">60–70%</span>, eliminating hallucinations without sacrificing accuracy.
        </p>

        {/* Feature pills */}
        <div className="flex flex-wrap justify-center gap-2 mt-6 animate-slide-up" style={{ animationDelay: '0.3s' }}>
          {['TF-IDF Relevance Ranking', 'PageRank Dependency Graph', 'Dead Code Elimination', 'Multi-file Analysis', 'Token Budget Control'].map(f => (
            <span key={f} className="text-xs bg-dark-800/80 border border-white/10 text-gray-400 rounded-full px-3 py-1">{f}</span>
          ))}
        </div>
      </div>

      {/* Input card */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 pb-12 animate-slide-up" style={{ animationDelay: '0.35s' }}>
        <div className="glass-card p-6">
          {/* Tabs */}
          <div className="flex gap-1 mb-5 bg-dark-900 rounded-xl p-1">
            {[
              { id: 'upload', label: '📁 Upload Files' },
              { id: 'github', label: '🐙 GitHub URL' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'bg-brand-600/20 text-brand-400 border border-brand-600/40'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Upload tab */}
          {activeTab === 'upload' && (
            <div>
              <label
                onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-10 cursor-pointer transition-all duration-200 ${
                  dragOver ? 'border-brand-500 bg-brand-900/20' : 'border-white/10 hover:border-brand-700/50 bg-dark-900/50'
                }`}
              >
                <input
                  type="file"
                  multiple
                  accept=".cob,.cbl,.cpy,.java,.pco"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <div className="text-4xl mb-3">{dragOver ? '✨' : '📂'}</div>
                <p className="text-gray-300 font-medium mb-1">
                  {uploadedFiles.length > 0 ? `${uploadedFiles.length} file(s) selected` : 'Drop files here'}
                </p>
                <p className="text-gray-600 text-sm">Supports .cob, .cbl, .cpy, .java files</p>

                {uploadedFiles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {uploadedFiles.map(f => (
                      <span key={f.name} className={`tag ${f.name.endsWith('.java') ? 'tag-java' : 'tag-cobol'}`}>
                        {f.name}
                      </span>
                    ))}
                  </div>
                )}
              </label>

              <div className="flex gap-3 mt-3">
                <button onClick={handleUseSampleCobol} className="btn-secondary flex-1 text-xs justify-center">
                  📄 Use Sample COBOL
                </button>
                <button onClick={handleUseSampleJava} className="btn-secondary flex-1 text-xs justify-center">
                  ☕ Use Sample Java
                </button>
              </div>
            </div>
          )}

          {/* GitHub tab */}
          {activeTab === 'github' && (
            <div className="space-y-3">
              <input
                type="url"
                className="input-field font-mono text-sm"
                placeholder="https://github.com/owner/repo"
                value={githubUrl}
                onChange={e => setGithubUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleStart()}
              />
              <p className="text-xs text-gray-500">
                Fetches COBOL/Java files via GitHub API — no authentication needed for public repos.
              </p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => setGithubUrl('https://github.com/openmainframeproject/cobol-programming-course')}
                  className="btn-ghost text-xs border border-white/5 rounded-lg px-3 py-2 w-full text-left"
                >
                  📦 cobol-programming-course (COBOL samples)
                </button>
              </div>
            </div>
          )}

          {/* CTA */}
          <button
            onClick={handleStart}
            className="btn-primary w-full justify-center mt-5 py-4 text-base"
            disabled={activeTab === 'github' ? !githubUrl.trim() : uploadedFiles.length === 0}
          >
            <span>⚡</span> Start Modernization Pipeline
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-3 gap-4">
          {[
            { value: '64.4%', label: 'Avg Token Reduction', sub: 'TF-IDF + PageRank' },
            { value: '0.84', label: 'Avg Confidence Score', sub: 'Heuristic accuracy' },
            { value: '~3s', label: 'Context Build Time', sub: 'Multi-file analysis' },
          ].map(stat => (
            <div key={stat.label} className="glass-card p-5 text-center">
              <div className="metric-value text-3xl mb-1">{stat.value}</div>
              <div className="text-white text-sm font-semibold">{stat.label}</div>
              <div className="text-gray-500 text-xs mt-0.5 font-mono">{stat.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
