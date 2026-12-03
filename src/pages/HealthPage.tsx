import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Check, Database, Network, Radio, Server, ShieldCheck } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { ErrorState, LoadingState, Panel, Select } from '../components/common'

const stages = [
  { title: 'Kubernetes pods', detail: '8 / 8 healthy', icon: BoxesIcon, status: 'Healthy' },
  { title: 'Flow capture', detail: 'eBPF · 1,024 flows/s', icon: Radio, status: 'Healthy' },
  { title: 'Feature extraction', detail: '12 ms avg', icon: Network, status: 'Healthy' },
  { title: 'ML classifier', detail: 'XGBoost · v2.4', icon: Activity, status: 'Healthy' },
  { title: 'ATT&CK mapper', detail: 'Technique mapping online', icon: ShieldCheck, status: 'Healthy' },
  { title: 'SIEM connector', detail: 'Wazuh · connected', icon: Database, status: 'Healthy' },
]
function BoxesIcon({ size = 17 }: { size?: number }) { return <Server size={size} /> }

const charts = [
  { key: 'e2e_latency_ms', title: 'End-to-end latency', unit: 'ms', color: '#41bfd6', icon: <Activity size={15} />, description: 'Capture to alert emission' },
  { key: 'cpu_pct', title: 'CPU utilization', unit: '%', color: '#9e7cff', icon: <Server size={15} />, description: 'Classifier worker nodes' },
  { key: 'mem_mb', title: 'Memory usage', unit: 'MB', color: '#f0a36d', icon: <Database size={15} />, description: 'Detection pipeline pods' },
  { key: 'siem_ingest_delay_ms', title: 'SIEM ingestion delay', unit: 'ms', color: '#e8b84f', icon: <ShieldCheck size={15} />, description: 'Alert delivery acknowledgement' },
  { key: 'flows_per_sec', title: 'Network throughput', unit: 'flows/s', color: '#32c48d', icon: <Network size={15} />, description: 'Observed network flows' },
]

export function HealthPage() {
  const [range, setRange] = useState('1h')
  const query = useQuery({ queryKey: ['health', range], queryFn: () => api.getHealth(range), refetchInterval: 30000 })
  if (query.isLoading) return <LoadingState label="Loading pipeline health" />
  if (query.isError || !query.data) return <ErrorState message={query.error?.message ?? 'Health data unavailable'} />
  const data = query.data.map((point) => ({ ...point, time: new Date(point.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }))
  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">PIPELINE TELEMETRY</div><h1>Pipeline health</h1><p className="page-subtitle">Operational telemetry and stage status for the detection pipeline.</p></div>
        <div className="health-title-actions"><div className="system-health-chip"><span className="status-dot" />All stages healthy</div><Select ariaLabel="Health chart range" value={range} onChange={setRange}><option value="5m">Last 5 minutes</option><option value="1h">Last hour</option><option value="24h">Last 24 hours</option></Select></div>
      </div>
      <Panel title="Detection pipeline" subtitle="Live status · production-cluster">
        <div className="pipeline-diagram">{stages.map((stage, index) => <div className="pipeline-node-wrap" key={stage.title}><div className="pipeline-node"><div className="pipeline-node-icon"><stage.icon size={17} /></div><div className="pipeline-stage-title">{stage.title}</div><div className="pipeline-stage-detail">{stage.detail}</div><span className="pipeline-health"><i /><Check size={10} />{stage.status}</span></div>{index < stages.length - 1 && <div className="pipeline-connector"><span /></div>}</div>)}</div>
        <div className="pipeline-path-labels"><span>NETWORK EVENTS</span><span>DETECTION OUTPUT</span></div>
      </Panel>
      <div className="health-chart-grid">{charts.map((chart) => {
        const latest = Number(data[data.length - 1]?.[chart.key as keyof typeof data[number]] ?? 0)
        const value = Number.isFinite(latest) ? latest : 0
        return <Panel key={chart.key} className="health-chart-card" title={chart.title} subtitle={chart.description} action={<div className="health-current"><span>{chart.icon}</span><strong>{value.toLocaleString(undefined, { maximumFractionDigits: 1 })}</strong><small>{chart.unit}</small></div>}>
          <div className="health-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 14, right: 10, left: -20, bottom: 0 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="time" tickLine={false} axisLine={false} minTickGap={30} tick={{ fill: 'var(--muted)', fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={34} tick={{ fill: 'var(--muted)', fontSize: 9 }} /><Tooltip contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} labelStyle={{ color: 'var(--text)' }} formatter={(value) => [`${value} ${chart.unit}`, chart.title]} /><Line type="monotone" dataKey={chart.key} stroke={chart.color} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} /></LineChart></ResponsiveContainer></div>
        </Panel>
      })}</div>
    </div>
  )
}
