import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Activity, ArrowRight, CheckCircle2, Play, Radio, ScanSearch, ShieldAlert, Terminal } from 'lucide-react'
import { api } from '../api/client'
import type { ReplayScenario } from '../types'
import { Panel } from '../components/common'

const scenarios: {
  id: ReplayScenario
  title: string
  subtitle: string
  description: string
  tags: string[]
  icon: typeof Activity
  tone: string
  sequence: string[]
  duration: string
}[] = [
  { id: 'reconnaissance', title: 'Service reconnaissance', subtitle: 'Network discovery', description: 'Simulate an attacker probing in-cluster services and enumerating exposed ports.', tags: ['T1595', 'T1046'], icon: ScanSearch, tone: 'cyan', sequence: ['Port sweep detected', 'Service enumeration', 'Technique mapped'], duration: '~8 sec' },
  { id: 'grafana_exploit', title: 'Grafana web exploit', subtitle: 'Initial access', description: 'Replay an exploit attempt targeting a public-facing Grafana dashboard.', tags: ['T1190', 'Grafana'], icon: ShieldAlert, tone: 'orange', sequence: ['Recon against Grafana', 'Exploit attempt blocked', 'Alert forwarded to SIEM'], duration: '~8 sec' },
  { id: 'influxdb_auth', title: 'InfluxDB improper auth', subtitle: 'Credential access', description: 'Demonstrate unauthenticated access attempts against the InfluxDB metrics store.', tags: ['T1078', 'InfluxDB'], icon: Terminal, tone: 'purple', sequence: ['Unauthenticated request', 'Valid account behavior', 'Alert forwarded to SIEM'], duration: '~8 sec' },
  { id: 'privilege_escalation', title: 'kubectl privilege escalation', subtitle: 'Container escape', description: 'Simulate a workload attempting to abuse the Kubernetes API and escape its container.', tags: ['T1552.007', 'T1611'], icon: Radio, tone: 'red', sequence: ['Container API access', 'Privilege escalation', 'Escape-to-host alert'], duration: '~8 sec' },
]

export function ReplayPage() {
  const mutation = useMutation({ mutationFn: (scenario: ReplayScenario) => api.replay(scenario) })
  const [running, setRunning] = useState<ReplayScenario | null>(null)
  const replay = (id: ReplayScenario) => {
    setRunning(id)
    mutation.mutate(id, {
      onSuccess: () => window.setTimeout(() => setRunning((current) => current === id ? null : current), 8500),
      onError: () => setRunning(null),
    })
  }
  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">SAFE DEMONSTRATION ENVIRONMENT</div><h1>Demo replay</h1><p className="page-subtitle">Inject realistic, scripted threat scenarios into the live detection stream.</p></div>
        <div className="demo-mode-chip"><span className="demo-indicator" />DEMO MODE</div>
      </div>
      <div className="replay-notice"><div className="replay-notice-icon"><Radio size={17} /></div><div><strong>Simulated traffic only</strong><span>Replay scenarios generate mock alerts locally. No network traffic is sent to your cluster.</span></div></div>
      <div className="scenario-grid">{scenarios.map((scenario) => {
        const Icon = scenario.icon
        const active = running === scenario.id
        return <article className={`scenario-card ${active ? 'scenario-running' : ''}`} key={scenario.id}>
          <div className="scenario-card-top"><div className={`scenario-icon ${scenario.tone}`}><Icon size={20} /></div><span className="scenario-duration">{scenario.duration}</span></div>
          <div className="scenario-subtitle">{scenario.subtitle}</div><h2>{scenario.title}</h2><p>{scenario.description}</p>
          <div className="scenario-tags">{scenario.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
          <div className="scenario-sequence"><span className="sequence-label">REPLAY SEQUENCE</span>{scenario.sequence.map((step, index) => <div key={step} className="sequence-step"><span>{String(index + 1).padStart(2, '0')}</span>{step}{index < scenario.sequence.length - 1 && <ArrowRight size={11} />}</div>)}</div>
          <button className={`button scenario-button ${active ? 'button-running' : 'button-primary'}`} disabled={active || mutation.isPending} onClick={() => replay(scenario.id)}>{active ? <><span className="spinner small" />Replay in progress</> : <><Play size={14} fill="currentColor" />Replay scenario</>}</button>
        </article>
      })}</div>
      {mutation.isError && <div className="error-banner">Replay failed: {mutation.error.message}</div>}
      <Panel className="replay-bottom" title="What happens next?" subtitle="Replays use the same flow as real detection events.">
        <div className="replay-flow"><div><span className="replay-flow-icon"><Play size={15} /></span><strong>Scenario starts</strong><small>Scripted events are generated</small></div><i /><div><span className="replay-flow-icon"><Activity size={15} /></span><strong>Model detects</strong><small>Alerts appear in the live feed</small></div><i /><div><span className="replay-flow-icon"><CheckCircle2 size={15} /></span><strong>ATT&amp;CK mapped</strong><small>Investigate in alert details</small></div></div>
      </Panel>
    </div>
  )
}
