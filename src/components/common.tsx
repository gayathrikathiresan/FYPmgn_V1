import { useState } from 'react'
import { Check, ChevronDown, Copy, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Alert, Severity } from '../types'
import { classLabels } from '../mock/data'

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function MetricCard({
  label,
  value,
  delta,
  icon,
  tone = 'cyan',
}: {
  label: string
  value: string
  delta: string
  icon: ReactNode
  tone?: string
}) {
  return (
    <div className="metric-card">
      <div className={`metric-icon ${tone}`}>{icon}</div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-delta">{delta}</div>
    </div>
  )
}

export function SeverityPill({ severity }: { severity: Severity }) {
  return <span className={`severity-pill ${severity}`}>{severity}</span>
}

export function ClassPill({ value }: { value: Alert['attack_class'] }) {
  return <span className={`class-pill class-${value}`}>{classLabels[value]}</span>
}

export function EmptyState({
  title,
  message,
  icon,
}: {
  title: string
  message: string
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <strong>{title}</strong>
      <span>{message}</span>
    </div>
  )
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="error-state">
      <strong>Couldn’t load this data</strong>
      <span>{message}</span>
    </div>
  )
}

export function LoadingState({ label = 'Loading data' }: { label?: string }) {
  return <div className="loading-state"><span className="spinner" />{label}…</div>
}

export function Select({
  value,
  onChange,
  children,
  ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  children: ReactNode
  ariaLabel: string
}) {
  return (
    <label className="select-wrap">
      <select aria-label={ariaLabel} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronDown size={14} />
    </label>
  )
}

export function AlertDetail({
  alert,
  onClose,
}: {
  alert: Alert
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const shapSum = alert.shap.reduce((sum, item) => sum + item.value, 0)
  const plainExplanation =
    shapSum >= 0
      ? `${alert.shap.filter((item) => item.value > 0).sort((a, b) => b.value - a.value)[0]?.feature ?? 'Flow behavior'} most strongly pushed this event toward an attack classification.`
      : 'Traffic patterns closely match normal service behavior, reducing the attack score.'
  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(alert, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      console.error('Unable to copy alert JSON', error)
    }
  }
  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="detail-drawer" aria-label="Alert details">
        <div className="drawer-top">
          <div className="eyebrow">ALERT INVESTIGATION</div>
          <button className="icon-button" aria-label="Close details" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="drawer-title">
          <div className="drawer-id mono">{alert.id}</div>
          <ClassPill value={alert.attack_class} />
        </div>
        <div className="drawer-meta">
          <SeverityPill severity={alert.severity} />
          <span>{new Date(alert.timestamp).toLocaleString()}</span>
        </div>
        <div className="detail-scroll">
          <div className="detail-summary">
            <div className="detail-summary-item"><span>Confidence</span><strong>{(alert.confidence * 100).toFixed(1)}%</strong></div>
            <div className="detail-summary-item"><span>Detection latency</span><strong>{alert.detection_latency_ms} ms</strong></div>
            <div className="detail-summary-item"><span>Model</span><strong>{alert.model_name}</strong></div>
          </div>
          <div className="detail-section">
            <div className="detail-section-heading"><h3>MITRE ATT&amp;CK mapping</h3><span className="tag-small">ENTERPRISE</span></div>
            <div className="attack-map-card">
              <span className="attack-tactic">{alert.attack.tactic}</span>
              <div className="attack-technique">
                <strong className="mono">{alert.attack.technique_id}</strong>
                <span>{alert.attack.technique_name}</span>
              </div>
              {alert.attack.mitre_url && <a href={alert.attack.mitre_url} target="_blank" rel="noreferrer">View on MITRE ATT&amp;CK ↗</a>}
            </div>
          </div>
          <div className="detail-section">
            <div className="detail-section-heading"><h3>SHAP feature impact</h3><span className="muted-mini">Top 8 features</span></div>
            <p className="explanation">{plainExplanation}</p>
            <div className="shap-list">
              {[...alert.shap].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).map((item) => (
                <div className="shap-row" key={item.feature}>
                  <span className="mono">{item.feature}</span>
                  <div className="shap-track"><div className={`shap-bar ${item.value >= 0 ? 'positive' : 'negative'}`} style={{ width: `${Math.min(Math.abs(item.value) / 0.3 * 100, 100)}%` }} /></div>
                  <strong className={item.value >= 0 ? 'text-red' : 'text-blue'}>{item.value > 0 ? '+' : ''}{item.value.toFixed(3)}</strong>
                </div>
              ))}
            </div>
            <div className="shap-legend"><span><i className="legend-dot red" />Pushes toward attack</span><span><i className="legend-dot blue" />Pushes toward benign</span></div>
          </div>
          <div className="detail-section">
            <div className="detail-section-heading"><h3>Network flow</h3><span className="tag-small">{alert.protocol}</span></div>
            <div className="flow-route">
              <div><span>Source</span><strong>{alert.source_pod}</strong><code>{alert.source_ip}</code></div>
              <div className="route-arrow">→</div>
              <div><span>Target</span><strong>{alert.target_pod}</strong><code>{alert.target_ip}:{alert.dst_port}</code></div>
            </div>
            <div className="namespace-line"><span>Namespace</span><code>{alert.target_namespace}</code></div>
            <div className="features-table">
              {Object.entries(alert.flow_features).map(([key, value]) => <div key={key}><code>{key}</code><span>{value}</span></div>)}
            </div>
          </div>
          <div className="detail-section">
            <div className="detail-section-heading"><h3>SIEM delivery</h3><span className={`siem-status ${alert.siem_status}`}><i />{alert.siem_status}</span></div>
            <p className="muted-copy">{alert.siem_status === 'sent' ? 'Alert successfully forwarded to the configured SIEM destination.' : 'Waiting for the SIEM connector to confirm delivery.'}</p>
          </div>
          <details className="raw-json">
            <summary><span>Raw event JSON</span><button className="copy-button" onClick={(event) => { event.preventDefault(); void copyJson() }}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copied' : 'Copy'}</button></summary>
            <pre>{JSON.stringify(alert, null, 2)}</pre>
          </details>
        </div>
      </aside>
    </div>
  )
}
