import { Suspense, lazy, useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Activity, Bell, Boxes, ChevronDown, CircleHelp, Crosshair, LayoutDashboard, Menu, Moon, Settings, Shield, Sun, Waypoints, X } from 'lucide-react'
import { AlertDetail, ErrorState, LoadingState } from './components/common'
import { useQuery } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query'
import { api, isMockMode, subscribeToAlerts, subscribeToConnection } from './api/client'
import type { Alert } from './types'
import './App.css'

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })))
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((module) => ({ default: module.AlertsPage })))
const CoveragePage = lazy(() => import('./pages/CoveragePage').then((module) => ({ default: module.CoveragePage })))
const ModelsPage = lazy(() => import('./pages/ModelsPage').then((module) => ({ default: module.ModelsPage })))
const HealthPage = lazy(() => import('./pages/HealthPage').then((module) => ({ default: module.HealthPage })))
const ReplayPage = lazy(() => import('./pages/ReplayPage').then((module) => ({ default: module.ReplayPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))

const navigation = [
  { label: 'Overview', path: '/overview', icon: LayoutDashboard },
  { label: 'Live alerts', path: '/alerts', icon: Bell, count: 'LIVE' },
  { label: 'ATT&CK coverage', path: '/attack-coverage', icon: Crosshair },
  { label: 'Model benchmark', path: '/models', icon: Waypoints },
  { label: 'Pipeline health', path: '/health', icon: Activity },
  { label: 'Demo replay', path: '/replay', icon: Boxes },
]

function AlertRoute() {
  const { id } = useParams()
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['alert', id], queryFn: () => api.getAlert(id!), enabled: Boolean(id) })
  if (query.isLoading) return <LoadingState label="Loading alert" />
  if (query.isError || !query.data) return <ErrorState message={query.error?.message ?? 'Alert not found'} />
  return <AlertDetail alert={query.data} onClose={() => navigate('/alerts')} />
}

function AppLayout() {
  const [clock, setClock] = useState(() => new Date())
  const [mobileNav, setMobileNav] = useState(false)
  const [lightMode, setLightMode] = useState(() => localStorage.getItem('kubesentinel.theme') === 'light')
  const [connected, setConnected] = useState(() => isMockMode())
  const [criticalFlash, setCriticalFlash] = useState(false)
  const [streamKey, setStreamKey] = useState(0)
  const queryClient = useQueryClient()
  const location = useLocation()
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = lightMode ? 'light' : 'dark'
    localStorage.setItem('kubesentinel.theme', lightMode ? 'light' : 'dark')
  }, [lightMode])
  useEffect(() => subscribeToConnection(setConnected), [])
  useEffect(() => {
    const handleModeChange = () => {
      setStreamKey((key) => key + 1)
      void queryClient.invalidateQueries()
    }
    const handleThemeChange = () => setLightMode(localStorage.getItem('kubesentinel.theme') === 'light')
    window.addEventListener('kubesentinel-mode-change', handleModeChange)
    window.addEventListener('kubesentinel-theme-change', handleThemeChange)
    return () => {
      window.removeEventListener('kubesentinel-mode-change', handleModeChange)
      window.removeEventListener('kubesentinel-theme-change', handleThemeChange)
    }
  }, [queryClient])
  useEffect(() => {
    let criticalTimer: number | undefined
    const unsubscribe = subscribeToAlerts((alert) => {
      queryClient.setQueriesData<Alert[]>({ queryKey: ['alerts'] }, (old) =>
        old ? [alert, ...old.filter((item) => item.id !== alert.id)].slice(0, 140) : [alert],
      )
      queryClient.setQueryData(['alert', alert.id], alert)
      if (alert.severity === 'critical') {
        setCriticalFlash(true)
        window.clearTimeout(criticalTimer)
        criticalTimer = window.setTimeout(() => setCriticalFlash(false), 8000)
      }
    })
    return () => {
      unsubscribe()
      window.clearTimeout(criticalTimer)
    }
  }, [queryClient, streamKey])
  const currentNav = navigation.find((item) => location.pathname.startsWith(item.path))
  const title = location.pathname === '/' ? 'Overview' : currentNav?.label ?? (location.pathname.includes('/alerts/') ? 'Alert details' : 'Settings')
  const timezoneOffset = -clock.getTimezoneOffset()
  const timezoneLabel = timezoneOffset === 0
    ? 'UTC'
    : `UTC${timezoneOffset > 0 ? '+' : '-'}${Math.floor(Math.abs(timezoneOffset) / 60)}${timezoneOffset % 60 ? `:${String(Math.abs(timezoneOffset) % 60).padStart(2, '0')}` : ''}`
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Shield size={20} strokeWidth={2.2} /><span /></div>
          <div><strong>Kube<span>Sentinel</span></strong><small>THREAT INTELLIGENCE</small></div>
          <button className="mobile-close icon-button" aria-label="Close menu" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>
        <div className="workspace-picker"><div className="workspace-symbol">P</div><div><strong>production-cluster</strong><small>us-east-1 · EKS</small></div><ChevronDown size={14} /></div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav">
          {navigation.map(({ label, path, icon: Icon, count }) => (
            <NavLink key={path} to={path} onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-link ${isActive || (path === '/overview' && location.pathname === '/') ? 'active' : ''}`}>
            <Icon size={17} strokeWidth={1.8} /><span>{label}</span>{count && <span className={`live-nav-tag ${criticalFlash ? 'critical-flash' : ''}`}>{criticalFlash ? 'CRITICAL' : 'LIVE'}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-label">SYSTEM</div>
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings size={17} /><span>Settings</span></NavLink>
          <div className="sidebar-status"><div className="sidebar-status-top"><span className="status-dot" />All systems operational</div><small>Last synced just now</small></div>
          <div className="user-profile"><div className="avatar">AM</div><div><strong>Alex Morgan</strong><small>Security analyst</small></div><button className="icon-button" aria-label="More profile options"><Menu size={16} /></button></div>
        </div>
      </aside>
      {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <main className="main-shell">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMobileNav(true)}><Menu size={19} /></button><div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{title}</strong></div></div>
          <div className="topbar-right">
            <div className="cluster-chip"><span className="status-dot" />production-cluster <ChevronDown size={13} /></div>
            <div className={`connection-status ${connected ? '' : 'disconnected'}`}><span className={connected ? 'pulse-dot' : 'status-dot'} />{connected ? 'Live' : 'Disconnected'}</div>
            <div className="topbar-clock">{clock.toLocaleTimeString([], { hour12: false })}<span>{timezoneLabel}</span></div>
            <button className="icon-button theme-toggle" title="Toggle light mode" onClick={() => setLightMode(!lightMode)}>{lightMode ? <Moon size={17} /> : <Sun size={17} />}</button>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={17} /></button>
          </div>
        </header>
        <div className="page-container">
          <Suspense fallback={<LoadingState />}>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/alerts/:id" element={<><AlertsPage /><AlertRoute /></>} />
            <Route path="/attack-coverage" element={<CoveragePage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/health" element={<HealthPage />} />
            <Route path="/replay" element={<ReplayPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<OverviewPage />} />
          </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AppLayout />
  )
}
