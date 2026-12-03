import { useQuery } from '@tanstack/react-query'
import { Activity, AlertTriangle, Clock3, ShieldCheck } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { classLabels } from '../mock/data'
import type { AttackClass } from '../types'
import { ErrorState, LoadingState, MetricCard, Panel } from '../components/common'

const chartColors = { benign: '#32c48d', recon: '#40b8d5', exploit: '#f07b43', auth: '#e8b84f', privilege: '#9e7cff' }
const pieColors = ['#32c48d', '#40b8d5', '#f07b43', '#e8b84f', '#9e7cff', '#ef5666']
const classNameFor = (name: string) => classLabels[name as AttackClass] ?? name

export function OverviewPage() {
  const query = useQuery({ queryKey: ['overview'], queryFn: () => api.getOverview('1h'), refetchInterval: 30000 })
  if (query.isLoading) return <LoadingState label="Loading security overview" />
  if (query.isError || !query.data) return <ErrorState message={query.error?.message ?? 'Overview data unavailable'} />
  const data = query.data
  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">SECURITY POSTURE <span className="eyebrow-divider">/</span> LAST 24 HOURS</div><h1>Overview</h1><p className="page-subtitle">A real-time view of threats across your Kubernetes workloads.</p></div>
        <div className="updated-chip"><span className="pulse-dot" />Updated just now <span className="vertical-divider" />Last 24 hours</div>
      </div>
      <div className="metric-grid">
        <MetricCard label="Total alerts" value={data.total_alerts.toLocaleString()} delta="↑ 12.8% vs. prior period" icon={<AlertTriangle size={17} />} tone="orange" />
        <MetricCard label="Alerts / hour" value={String(data.alerts_per_hour)} delta="↓ 4.2% vs. prior period" icon={<Activity size={17} />} tone="purple" />
        <MetricCard label="Avg. confidence" value={`${(data.avg_confidence * 100).toFixed(1)}%`} delta="↑ 2.4% vs. prior period" icon={<ShieldCheck size={17} />} tone="green" />
        <MetricCard label="Avg. detection latency" value={`${Math.round(data.avg_latency_ms)} ms`} delta="↓ 8ms vs. prior period" icon={<Clock3 size={17} />} tone="cyan" />
      </div>
      <div className="overview-primary-grid">
        <Panel title="Alert activity" subtitle="Detection volume over time" action={<div className="legend-inline"><span><i style={{ background: chartColors.benign }} />Benign</span><span><i style={{ background: chartColors.recon }} />Recon</span><span><i style={{ background: chartColors.exploit }} />Exploits</span><span><i style={{ background: chartColors.auth }} />Auth</span></div>}>
          <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.alert_timeline} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}><defs>{Object.entries(chartColors).map(([key, color]) => <linearGradient key={key} id={`gradient-${key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.28} /><stop offset="95%" stopColor={color} stopOpacity={0.01} /></linearGradient>)}</defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} interval={3} /><YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><Tooltip contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} labelStyle={{ color: 'var(--text)' }} /><Area type="monotone" dataKey="benign" stackId="1" stroke={chartColors.benign} fill="url(#gradient-benign)" strokeWidth={1.6} /><Area type="monotone" dataKey="recon" stackId="1" stroke={chartColors.recon} fill="url(#gradient-recon)" strokeWidth={1.6} /><Area type="monotone" dataKey="exploit" stackId="1" stroke={chartColors.exploit} fill="url(#gradient-exploit)" strokeWidth={1.6} /><Area type="monotone" dataKey="auth" stackId="1" stroke={chartColors.auth} fill="url(#gradient-auth)" strokeWidth={1.6} /><Area type="monotone" dataKey="privilege" stackId="1" stroke={chartColors.privilege} fill="url(#gradient-privilege)" strokeWidth={1.6} /></AreaChart></ResponsiveContainer></div>
          <div className="chart-axis-caption"><span>24 hours ago</span><span>Now</span></div>
        </Panel>
        <Panel title="Attack class distribution" subtitle="Share of detected events">
          <div className="distribution-wrap"><ResponsiveContainer width="100%" height={194}><PieChart><Pie data={data.class_distribution} dataKey="value" nameKey="name" innerRadius={62} outerRadius={83} paddingAngle={3} stroke="none">{data.class_distribution.map((entry, index) => <Cell key={entry.name} fill={pieColors[index % pieColors.length]} />)}</Pie><Tooltip formatter={(value, name) => [value, classNameFor(String(name))]} contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{data.total_alerts}</strong><span>total events</span></div></div>
          <div className="distribution-legend">{data.class_distribution.map((item, index) => <div key={item.name}><span><i style={{ background: pieColors[index % pieColors.length] }} />{classNameFor(item.name)}</span><strong>{item.value}</strong></div>)}</div>
        </Panel>
      </div>
      <Panel title="Most targeted workloads" subtitle="Pods receiving the most suspicious traffic" action={<button className="text-button">View all alerts <span>→</span></button>}>
        <div className="targeted-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.top_pods} layout="vertical" margin={{ top: 2, right: 24, left: 16, bottom: 0 }}><CartesianGrid stroke="var(--chart-grid)" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="pod" width={225} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'var(--mono)' }} /><Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} /><Bar dataKey="count" fill="#35b8d3" radius={[0, 4, 4, 0]} barSize={13} /></BarChart></ResponsiveContainer></div>
      </Panel>
    </div>
  )
}
