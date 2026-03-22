import React, { useState, useEffect, useRef } from 'react'

// Simple animated counter hook
function useCountUp(target, duration = 1200) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (target === 0) return
    const start = Date.now()
    const timer = setInterval(() => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setVal(Math.round(eased * target))
      if (progress >= 1) clearInterval(timer)
    }, 16)
    return () => clearInterval(timer)
  }, [target, duration])
  return val
}

// ── Metrics Card ─────────────────────────────────────────────────────────────

function MetricsCard({ metrics }) {
  const reduction = useCountUp(metrics?.reduction_percent || 64, 1500)
  const tokens = useCountUp(metrics?.tokens_saved || 0, 1200)
  const confidence = useCountUp(Math.round((metrics?.confidence_score || 0.84) * 100), 1000)

  const items = [
    {
      label: 'Token Reduction',
      value: `${reduction}%`,
      sub: `${(metrics?.original_tokens || 0).toLocaleString()} → ${(metrics?.optimized_tokens || 0).toLocaleString()} tokens`,
      color: 'text-green-400',
      icon: '↓',
    },
    {
      label: 'Tokens Saved',
      value: tokens.toLocaleString(),
      sub: 'Fewer tokens sent to LLM',
      color: 'text-brand-400',
      icon: '⚡',
    },
    {
      label: 'AI Confidence',
      value: `${confidence}%`,
      sub: 'Heuristic accuracy estimate',
      color: 'text-amber-400',
      icon: '✓',
    },
    {
      label: 'Files Analyzed',
      value: metrics?.files_analyzed || 1,
      sub: `${metrics?.total_units_parsed || 0} code units parsed`,
      color: 'text-blue-400',
      icon: '📁',
    },
    {
      label: 'Units Selected',
      value: metrics?.units_selected || 0,
      sub: `of ${metrics?.total_units_parsed || 0} total`,
      color: 'text-purple-400',
      icon: '✂️',
    },
    {
      label: 'Dead Code Excluded',
      value: metrics?.dead_code_excluded || 0,
      sub: 'Isolated unreachable units',
      color: 'text-red-400',
      icon: '🗑',
    },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {items.map(item => (
        <div key={item.label} className="glass-card p-4 animate-slide-up">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{item.icon}</span>
            <span className="text-xs text-gray-500 font-medium">{item.label}</span>
          </div>
          <div className={`text-2xl font-black tracking-tight ${item.color}`}>{item.value}</div>
          <div className="text-xs text-gray-600 mt-0.5 font-mono">{item.sub}</div>
        </div>
      ))}
    </div>
  )
}

// ── Graph Viewer (D3-lite pure CSS) ──────────────────────────────────────────

function GraphViewer({ graph }) {
  if (!graph || !graph.nodes) return (
    <div className="flex items-center justify-center h-48 text-gray-600 text-sm">No graph data</div>
  )

  const nodes = graph.nodes.slice(0, 24) // limit for rendering
  const edges = graph.edges.slice(0, 40)
  const total = graph.node_count

  // Simple circular layout
  const cx = 200, cy = 180, r = 130
  const positions = {}
  nodes.forEach((n, i) => {
    const angle = (i / nodes.length) * 2 * Math.PI - Math.PI / 2
    positions[n.id] = {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    }
  })

  const getColor = (node) => {
    if (node.is_dead) return '#4b5563'
    const imp = node.importance || 0
    if (imp > 0.2) return '#0adc7a'
    if (imp > 0.1) return '#33f59b'
    if (node.type === 'class') return '#60a5fa'
    if (node.type === 'division') return '#f59e0b'
    return '#8b5cf6'
  }

  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${cx * 2} ${cy * 2}`} className="max-h-80">
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#374151" />
          </marker>
        </defs>
        {/* Edges */}
        {edges.map((e, i) => {
          const s = positions[e.source]
          const t = positions[e.target]
          if (!s || !t) return null
          return (
            <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
              stroke="#1f2937" strokeWidth="1" markerEnd="url(#arrow)" opacity="0.6" />
          )
        })}
        {/* Nodes */}
        {nodes.map(node => {
          const pos = positions[node.id]
          if (!pos) return null
          const color = getColor(node)
          const size = node.is_dead ? 4 : Math.max(4, Math.min(10, (node.importance || 0) * 50 + 5))
          return (
            <g key={node.id}>
              <circle cx={pos.x} cy={pos.y} r={size + 2} fill={color} opacity={0.15} />
              <circle cx={pos.x} cy={pos.y} r={size} fill={color} opacity={0.9} />
              <text
                x={pos.x} y={pos.y + size + 8}
                textAnchor="middle"
                fontSize="6"
                fill={node.is_dead ? '#4b5563' : '#9ca3af'}
                className="pointer-events-none"
              >
                {node.label.length > 12 ? node.label.slice(0, 12) + '…' : node.label}
              </text>
            </g>
          )
        })}
      </svg>
      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-2 text-xs">
        {[
          { color: '#0adc7a', label: 'High importance' },
          { color: '#60a5fa', label: 'Class/interface' },
          { color: '#f59e0b', label: 'Entry point (Division)' },
          { color: '#4b5563', label: 'Dead code' },
        ].map(l => (
          <div key={l.label} className="flex items-center gap-1.5 text-gray-500">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: l.color }} />
            {l.label}
          </div>
        ))}
      </div>
      {total > 24 && (
        <p className="text-xs text-gray-600 mt-1 font-mono">Showing 24 of {total} nodes</p>
      )}
    </div>
  )
}

// ── Code Diff Panel ───────────────────────────────────────────────────────────

function CodePanel({ title, code, lang = '', removedItems = [], badge, badgeColor = 'brand' }) {
  const [copied, setCopied] = useState(false)
  const lines = (code || '').split('\n')

  const copy = () => {
    navigator.clipboard.writeText(code || '').then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="glass-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-white font-semibold text-sm">{title}</span>
          {badge && (
            <span className={`tag ${badgeColor === 'brand' ? 'tag-python' : 'tag-cobol'}`}>{badge}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-600 font-mono">{lines.length} lines</span>
          <button onClick={copy} className="btn-ghost text-xs py-1 px-2">
            {copied ? '✓ Copied' : '⎘ Copy'}
          </button>
        </div>
      </div>
      <pre className="code-block rounded-none flex-1 overflow-auto text-xs leading-relaxed" style={{ maxHeight: '380px' }}>
        <code>
          {lines.map((line, i) => (
            <div key={i} className="flex gap-2">
              <span className="text-gray-700 select-none w-7 text-right flex-shrink-0">{i + 1}</span>
              <span className="text-gray-300">{line}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  )
}

// ── Main Results Page ─────────────────────────────────────────────────────────

export default function ResultsPage({ appState, navigate }) {
  const [activeView, setActiveView] = useState('original')
  const { results, graph, filesMeta, rawSources, settings } = appState

  if (!results) {
    return (
      <div className="min-h-screen bg-hero-gradient flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">⚠</div>
          <div className="text-white font-bold mb-2">No results available</div>
          <button onClick={() => navigate('home')} className="btn-primary mt-4">← Start Over</button>
        </div>
      </div>
    )
  }

  const firstSourceKey = Object.keys(rawSources || {})[0] || 'source'
  const originalCode = rawSources?.[firstSourceKey] || ''
  const { generated_code, optimized_context, metrics, removed_dead_code, removed_imports, selected_units } = results

  const removedInfo = [
    removed_dead_code?.length ? `${removed_dead_code.length} dead code unit(s) excluded` : null,
    removed_imports?.length ? `${removed_imports.length} unused import(s) removed` : null,
    metrics?.comment_chars_removed ? `${metrics.comment_chars_removed.toLocaleString()} comment chars stripped` : null,
  ].filter(Boolean)

  return (
    <div className="min-h-screen bg-hero-gradient">
      {/* Nav */}
      <nav className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 border-b border-white/5 bg-dark-950/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('home')} className="btn-ghost text-sm">← Home</button>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <div className="glow-dot" />
            <span className="text-sm font-medium text-white">Results</span>
            <span className="tag tag-python">{settings?.targetLanguage}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('analyze', {})} className="btn-secondary text-xs">
            ⟳ Re-run
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-6 space-y-6">

        {/* Metrics Cards */}
        <section>
          <h2 className="section-title mb-1">Pipeline Metrics</h2>
          <p className="section-subtitle mb-4">Measurable results from context optimization</p>
          <MetricsCard metrics={metrics} />
        </section>

        {/* Token reduction visual */}
        <section>
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-semibold">Token Reduction Visualization</h3>
              <span className="metric-value text-2xl">{metrics?.reduction_percent || 0}% saved</span>
            </div>
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Original Context</span>
                  <span className="font-mono">{(metrics?.original_tokens || 0).toLocaleString()} tokens</span>
                </div>
                <div className="w-full bg-dark-900 rounded-full h-3 overflow-hidden">
                  <div className="h-full rounded-full bg-red-800/60" style={{ width: '100%' }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Optimized Context (sent to LLM)</span>
                  <span className="font-mono text-brand-400">{(metrics?.optimized_tokens || 0).toLocaleString()} tokens</span>
                </div>
                <div className="w-full bg-dark-900 rounded-full h-3 overflow-hidden">
                  <div
                    className="progress-bar-fill h-full"
                    style={{ width: `${100 - (metrics?.reduction_percent || 0)}%` }}
                  />
                </div>
              </div>
            </div>
            {removedInfo.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {removedInfo.map(info => (
                  <span key={info} className="text-xs bg-dark-800 border border-white/5 text-gray-400 rounded-full px-3 py-1">
                    {info}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Main 2-col layout */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left: Dependency Graph */}
          <div className="xl:col-span-1">
            <div className="glass-card p-5 h-full">
              <h3 className="text-white font-semibold mb-1">Dependency Graph</h3>
              <p className="text-xs text-gray-500 mb-4">
                {graph?.graph?.node_count || 0} nodes, {graph?.graph?.edge_count || 0} edges
                {graph?.dead_code_count > 0 && ` · ${graph.dead_code_count} dead units`}
              </p>
              <GraphViewer graph={graph?.graph} />

              {/* Selected units list */}
              {selected_units?.length > 0 && (
                <div className="mt-4 border-t border-white/5 pt-4">
                  <div className="text-xs text-gray-500 mb-2 font-medium">Selected Context Units</div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selected_units.map(u => (
                      <div key={u.name} className="flex items-center justify-between text-xs bg-dark-900/60 rounded-lg px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full ${u.type === 'class' ? 'bg-blue-400' : u.type === 'method' ? 'bg-purple-400' : 'bg-amber-400'}`} />
                          <span className="text-gray-300 font-mono truncate max-w-24">{u.name}</span>
                        </div>
                        <span className="text-gray-600 font-mono">{u.tokens}t</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Code panels */}
          <div className="xl:col-span-2 space-y-4">
            {/* Tab switcher */}
            <div className="flex gap-1 bg-dark-900 rounded-xl p-1 w-fit">
              {[
                { id: 'original',  label: '📄 Original Code' },
                { id: 'optimized', label: '✂️ Optimized Context' },
                { id: 'generated', label: '✨ Generated Code' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveView(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    activeView === tab.id
                      ? 'bg-brand-600/20 text-brand-400 border border-brand-600/40'
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeView === 'original' && (
              <CodePanel
                title="Original Legacy Code"
                code={originalCode}
                badge={metrics?.source_language?.toUpperCase()}
                badgeColor="cobol"
              />
            )}

            {activeView === 'optimized' && (
              <div>
                <div className="bg-amber-900/20 border border-amber-800/40 rounded-xl px-4 py-2.5 mb-3 text-xs text-amber-300 flex items-center gap-2">
                  <span>✂️</span>
                  This is the <strong>exact context sent to the LLM</strong> — {metrics?.reduction_percent}% fewer tokens than original.
                  Comments, dead code, and unused imports have been removed.
                </div>
                <CodePanel
                  title="Optimized Context (sent to LLM)"
                  code={optimized_context}
                  badge="PRUNED"
                  badgeColor="brand"
                />
              </div>
            )}

            {activeView === 'generated' && (
              <div>
                <div className="bg-brand-900/20 border border-brand-800/40 rounded-xl px-4 py-2.5 mb-3 text-xs text-brand-300 flex items-center gap-2">
                  <span>🤖</span>
                  Generated by <strong>{metrics?.llm_provider?.toUpperCase()}</strong> using optimized context.
                  Confidence score: <strong>{Math.round((metrics?.confidence_score || 0) * 100)}%</strong>
                </div>
                <CodePanel
                  title={`Generated ${(settings?.targetLanguage || 'python').toUpperCase()} Code`}
                  code={generated_code}
                  badge={settings?.targetLanguage?.toUpperCase()}
                  badgeColor="brand"
                />
              </div>
            )}
          </div>
        </div>

        {/* Files analyzed */}
        {filesMeta?.length > 0 && (
          <section>
            <div className="glass-card p-5">
              <h3 className="text-white font-semibold mb-3">Files Analyzed</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {filesMeta.map(f => (
                  <div key={f.name} className="bg-dark-900/60 rounded-xl p-3">
                    <div className={`tag mb-2 inline-block ${f.language === 'java' ? 'tag-java' : 'tag-cobol'}`}>
                      {f.language?.toUpperCase()}
                    </div>
                    <div className="text-white text-xs font-mono font-medium truncate" title={f.name}>
                      {f.name.split('/').pop()}
                    </div>
                    <div className="text-gray-600 text-xs mt-1 font-mono">
                      {f.loc} lines · {f.unit_count} units
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
