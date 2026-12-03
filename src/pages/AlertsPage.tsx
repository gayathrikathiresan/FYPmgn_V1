import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowDownUp, Bell, Filter, Pause, Play, Search, ShieldAlert } from 'lucide-react'
import { api } from '../api/client'
import { attackClasses, classLabels } from '../mock/data'
import type { Alert, AttackClass, Severity } from '../types'
import { ClassPill, EmptyState, ErrorState, LoadingState, Panel, Select, SeverityPill } from '../components/common'

const EMPTY_ALERTS: Alert[] = []

export function AlertsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [paused, setPaused] = useState(false)
  const [pausedRows, setPausedRows] = useState<Alert[] | null>(null)
  const [attackClass, setAttackClass] = useState('')
  const [severity, setSeverity] = useState('')
  const [pod, setPod] = useState('')
  const [range, setRange] = useState('all')
  const [search, setSearch] = useState('')
  const queryKey = ['alerts', attackClass, severity, pod, range, search]
  const query = useQuery({
    queryKey,
    queryFn: () => api.getAlerts({
      limit: 140,
      attackClass: attackClass as AttackClass | '',
      severity: severity as Severity | '',
      pod,
      from: range === '1h' ? new Date(Date.now() - 3600000).toISOString() : undefined,
      search,
    }),
    refetchInterval: 30000,
  })
  const rows = paused ? pausedRows ?? query.data ?? EMPTY_ALERTS : query.data ?? EMPTY_ALERTS
  const newestTimestamp = rows[0] ? Date.parse(rows[0].timestamp) : 0
  const lastHourCount = rows.filter((item) => newestTimestamp - Date.parse(item.timestamp) < 3600000).length
  const clearFilters = () => { setAttackClass(''); setSeverity(''); setPod(''); setRange('all'); setSearch('') }
  const toggleStream = () => {
    if (!paused) {
      setPausedRows(query.data ?? [])
      setPaused(true)
    } else {
      setPaused(false)
      setPausedRows(null)
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
    }
  }

  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">THREAT MONITORING</div><h1>Live alerts</h1><p className="page-subtitle">Real-time detections across your Kubernetes environment.</p></div>
        <div className="title-actions"><div className="hour-counter"><span className="counter-icon"><Bell size={15} /></span><strong>{lastHourCount}</strong><span>alerts in last hour</span></div><button className={`button ${paused ? 'button-primary' : 'button-secondary'}`} onClick={toggleStream}>{paused ? <Play size={15} /> : <Pause size={15} />}{paused ? 'Resume stream' : 'Pause stream'}</button></div>
      </div>
      <Panel title="Detection stream" subtitle={`${rows.length} events · newest first`} action={<div className="stream-state"><span className={`pulse-dot ${paused ? 'paused' : ''}`} />{paused ? 'Paused' : 'Streaming'}</div>}>
        <div className="filter-toolbar">
          <label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search alerts, pods, IPs…" /></label>
          <Select ariaLabel="Filter by class" value={attackClass} onChange={setAttackClass}><option value="">All classes</option>{attackClasses.map((item) => <option key={item} value={item}>{classLabels[item]}</option>)}</Select>
          <Select ariaLabel="Filter by severity" value={severity} onChange={setSeverity}><option value="">All severities</option>{['critical', 'high', 'medium', 'low', 'benign'].map((item) => <option key={item}>{item}</option>)}</Select>
          <label className="search-field pod-search"><Filter size={14} /><input value={pod} onChange={(event) => setPod(event.target.value)} placeholder="Filter by pod…" /></label>
          <Select ariaLabel="Filter by time range" value={range} onChange={setRange}><option value="all">Any time</option><option value="1h">Last hour</option></Select>
          {(attackClass || severity || pod || search || range !== 'all') && <button className="text-button" onClick={clearFilters}>Clear</button>}
        </div>
        {query.isLoading ? <LoadingState label="Connecting to alert stream" /> : query.isError ? <ErrorState message={query.error.message} /> : rows.length === 0 ? <EmptyState title="No alerts match these filters" message="Try widening the time range or removing a filter." icon={<ShieldAlert size={20} />} /> : (
          <div className="table-scroll">
            <table className="data-table alerts-table">
              <thead><tr><th>TIME <ArrowDownUp size={11} /></th><th>CLASS</th><th>SEVERITY</th><th>SOURCE → TARGET</th><th>TECHNIQUE</th><th>CONFIDENCE</th><th>SIEM</th></tr></thead>
              <tbody>
                {rows.map((alert) => (
                  <tr key={alert.id} onClick={() => navigate(`/alerts/${alert.id}`)} tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && navigate(`/alerts/${alert.id}`)}>
                    <td><span className="table-time">{new Date(alert.timestamp).toLocaleTimeString([], { hour12: false })}</span><span className="table-date">{new Date(alert.timestamp).toLocaleDateString([], { month: 'short', day: '2-digit' })}</span></td>
                    <td><ClassPill value={alert.attack_class} /></td>
                    <td><SeverityPill severity={alert.severity} /></td>
                    <td><div className="endpoint-cell"><span className="mono">{alert.source_pod}</span><span className="endpoint-arrow">→</span><span className="mono target-pod">{alert.target_pod}</span></div><small className="endpoint-ips">{alert.source_ip} → {alert.target_ip}</small></td>
                    <td><span className="technique-cell"><code>{alert.attack.technique_id}</code><span>{alert.attack.technique_name}</span></span></td>
                    <td><div className="confidence-cell"><span className="confidence-track"><i style={{ width: `${alert.confidence * 100}%` }} /></span><span>{(alert.confidence * 100).toFixed(1)}%</span></div></td>
                    <td><span className={`siem-status ${alert.siem_status}`}><i />{alert.siem_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-footer"><span>Showing <strong>{rows.length}</strong> of 140 recent events</span><span className="live-footnote"><i />Updates automatically every 2–5 seconds</span></div>
      </Panel>
    </div>
  )
}
