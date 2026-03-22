/**
 * API Client — axios-based wrapper for the FastAPI backend
 */
import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
})

// ── Parse endpoints ────────────────────────────────────────────────────────

export async function parseUpload(files) {
  const formData = new FormData()
  files.forEach(f => formData.append('files', f))
  const res = await api.post('/api/parse/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}

export async function parseGithub(url) {
  const formData = new FormData()
  formData.append('github_url', url)
  const res = await api.post('/api/parse/github', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}

// ── Analyze endpoint ───────────────────────────────────────────────────────

export async function analyzeGraph(rawSources) {
  const res = await api.post('/api/analyze/graph', { raw_sources: rawSources })
  return res.data
}

// ── Transform endpoint ─────────────────────────────────────────────────────

export async function transformCode({
  rawSources,
  targetLanguage = 'python',
  query = 'main business logic entry point',
  maxTokens = 8000,
  topK = 15,
  llmProvider = null,
}) {
  const res = await api.post('/api/transform/run', {
    raw_sources: rawSources,
    target_language: targetLanguage,
    query,
    max_tokens: maxTokens,
    top_k: topK,
    llm_provider: llmProvider,
  })
  return res.data
}

// ── Metrics endpoint ───────────────────────────────────────────────────────

export async function getBenchmarks() {
  const res = await api.get('/api/metrics/benchmarks')
  return res.data
}

export async function getSystemInfo() {
  const res = await api.get('/api/metrics/system')
  return res.data
}

export async function healthCheck() {
  const res = await api.get('/health')
  return res.data
}

export default api
