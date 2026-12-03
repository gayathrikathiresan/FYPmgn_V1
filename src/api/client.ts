import type {
  Alert,
  AlertFilters,
  CoverageData,
  ModelResult,
  OverviewData,
  PipelineMetrics,
  ReplayScenario,
} from '../types'
import {
  addMockAlert,
  createAlert,
  getMockAlerts,
  getMockCoverage,
  getMockHealth,
  getMockOverview,
  models,
  replaySequence,
} from '../mock/data'

const mockDefault = import.meta.env.VITE_USE_MOCK !== 'false'
const mockStorageKey = 'kubesentinel.mock'
const apiStorageKey = 'kubesentinel.apiBase'
const streamListeners = new Set<(alert: Alert) => void>()
let mockTimer: ReturnType<typeof setTimeout> | undefined
let replayTimers: ReturnType<typeof setTimeout>[] = []
let alertSequence = 0
let websocketConnected = false
const connectionListeners = new Set<(connected: boolean) => void>()

function notifyConnection(connected: boolean): void {
  websocketConnected = connected
  connectionListeners.forEach((listener) => listener(connected))
}

function notifyModeChange(): void {
  window.dispatchEvent(new Event('kubesentinel-mode-change'))
}

export function isMockMode(): boolean {
  const saved = localStorage.getItem(mockStorageKey)
  return saved === null ? mockDefault : saved === 'true'
}

export function setMockMode(enabled: boolean): void {
  localStorage.setItem(mockStorageKey, String(enabled))
  notifyConnection(enabled)
  notifyModeChange()
}

export function getApiBaseUrl(): string {
  return localStorage.getItem(apiStorageKey) ?? import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
}

export function setApiBaseUrl(url: string): void {
  localStorage.setItem(apiStorageKey, url.replace(/\/$/, ''))
  notifyModeChange()
}

export function subscribeToConnection(listener: (connected: boolean) => void): () => void {
  connectionListeners.add(listener)
  listener(isMockMode() || websocketConnected)
  return () => connectionListeners.delete(listener)
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) throw new Error(`API request failed (${response.status}): ${response.statusText}`)
  return response.json() as Promise<T>
}

export const api = {
  async getAlerts(filters: AlertFilters = {}): Promise<Alert[]> {
    if (!isMockMode()) {
      const query = new URLSearchParams()
      if (filters.limit) query.set('limit', String(filters.limit))
      if (filters.attackClass) query.set('class', filters.attackClass)
      if (filters.severity) query.set('severity', filters.severity)
      if (filters.from) query.set('from', filters.from)
      if (filters.to) query.set('to', filters.to)
      let rows = await request<Alert[]>(`/api/alerts?${query}`)
      if (filters.pod) rows = rows.filter((row) => row.source_pod.includes(filters.pod!) || row.target_pod.includes(filters.pod!))
      if (filters.search) {
        const needle = filters.search.toLowerCase()
        rows = rows.filter((row) => `${row.id} ${row.source_pod} ${row.target_pod} ${row.source_ip} ${row.target_ip}`.toLowerCase().includes(needle))
      }
      return rows
    }
    let rows = getMockAlerts()
    if (filters.attackClass) rows = rows.filter((row) => row.attack_class === filters.attackClass)
    if (filters.severity) rows = rows.filter((row) => row.severity === filters.severity)
    if (filters.pod) rows = rows.filter((row) => row.source_pod.includes(filters.pod!) || row.target_pod.includes(filters.pod!))
    if (filters.search) {
      const needle = filters.search.toLowerCase()
      rows = rows.filter((row) => `${row.id} ${row.source_pod} ${row.target_pod} ${row.source_ip} ${row.target_ip}`.toLowerCase().includes(needle))
    }
    if (filters.from) rows = rows.filter((row) => Date.parse(row.timestamp) >= Date.parse(filters.from!))
    if (filters.to) rows = rows.filter((row) => Date.parse(row.timestamp) <= Date.parse(filters.to!))
    return rows.slice(0, filters.limit ?? 140)
  },
  async getAlert(id: string): Promise<Alert> {
    if (!isMockMode()) return request<Alert>(`/api/alerts/${encodeURIComponent(id)}`)
    const found = getMockAlerts().find((alert) => alert.id === id)
    if (!found) throw new Error(`Alert ${id} was not found`)
    return found
  },
  async getOverview(range = '1h'): Promise<OverviewData> {
    return isMockMode() ? getMockOverview() : request<OverviewData>(`/api/overview?range=${range}`)
  },
  async getCoverage(): Promise<CoverageData> {
    return isMockMode() ? getMockCoverage() : request<CoverageData>('/api/attack/coverage')
  },
  async getModels(): Promise<ModelResult[]> {
    return isMockMode() ? models : request<ModelResult[]>('/api/models')
  },
  async getHealth(range = '1h'): Promise<PipelineMetrics[]> {
    return isMockMode() ? getMockHealth(range) : request<PipelineMetrics[]>(`/api/health?range=${range}`)
  },
  async replay(scenario: ReplayScenario): Promise<void> {
    if (!isMockMode()) {
      await request(`/api/replay/${scenario}`, { method: 'POST' })
      return
    }
    replayTimers.forEach(clearTimeout)
    replayTimers = replaySequence(scenario).map((alert, index) =>
      setTimeout(() => publish(alert), index * 2400),
    )
  },
}

function publish(alert: Alert): void {
  addMockAlert(alert)
  streamListeners.forEach((listener) => listener(alert))
}

function scheduleMockAlert(): void {
  clearTimeout(mockTimer)
  mockTimer = setTimeout(() => {
    if (isMockMode() && streamListeners.size > 0) {
      alertSequence += 1
      const classes = ['benign', 'reconnaissance', 'web_exploit', 'improper_auth', 'privilege_escalation', 'container_escape'] as const
      const attackClass = alertSequence % 7 === 0 ? classes[alertSequence % classes.length] : classes[0]
      publish(createAlert(attackClass))
    }
    scheduleMockAlert()
  }, 2000 + Math.random() * 3000)
}

export function subscribeToAlerts(onAlert: (alert: Alert) => void): () => void {
  if (isMockMode()) {
    streamListeners.add(onAlert)
    scheduleMockAlert()
    return () => {
      streamListeners.delete(onAlert)
      if (!streamListeners.size) clearTimeout(mockTimer)
    }
  }

  let socket: WebSocket | undefined
  let reconnectTimer: ReturnType<typeof setTimeout>
  let retryDelay = 1000
  let stopped = false
  const connect = () => {
    if (stopped) return
    const base = getApiBaseUrl().replace(/^http/, 'ws')
    socket = new WebSocket(`${base}/ws/alerts`)
    socket.onopen = () => { retryDelay = 1000; notifyConnection(true) }
    socket.onmessage = (event) => {
      try {
        onAlert(JSON.parse(event.data) as Alert)
      } catch {
        console.error('Received an invalid alert from the live stream')
      }
    }
    socket.onclose = () => {
      notifyConnection(false)
      if (!stopped) {
        reconnectTimer = setTimeout(connect, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 30000)
      }
    }
    socket.onerror = () => socket?.close()
  }
  connect()
  return () => {
    stopped = true
    clearTimeout(reconnectTimer)
    notifyConnection(false)
    socket?.close()
  }
}
