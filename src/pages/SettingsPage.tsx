import { useState } from 'react'
import { Check, Cloud, Database, Moon, Radio, Save, Sun } from 'lucide-react'
import { getApiBaseUrl, isMockMode, setApiBaseUrl, setMockMode } from '../api/client'
import { Panel } from '../components/common'

export function SettingsPage() {
  const [mock, setMock] = useState(isMockMode())
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl())
  const [theme, setTheme] = useState(localStorage.getItem('kubesentinel.theme') ?? 'dark')
  const [retention, setRetention] = useState(localStorage.getItem('kubesentinel.retention') ?? '30')
  const [saved, setSaved] = useState(false)
  const save = () => {
    setMockMode(mock)
    setApiBaseUrl(apiUrl)
    localStorage.setItem('kubesentinel.theme', theme)
    localStorage.setItem('kubesentinel.retention', retention)
    document.documentElement.dataset.theme = theme
    window.dispatchEvent(new Event('kubesentinel-theme-change'))
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1800)
  }
  return (
    <div className="page-content settings-page">
      <div className="page-title-row"><div><div className="eyebrow">CONSOLE CONFIGURATION</div><h1>Settings</h1><p className="page-subtitle">Manage your data source, appearance and alert retention preferences.</p></div><button className="button button-primary" onClick={save}>{saved ? <Check size={15} /> : <Save size={15} />}{saved ? 'Saved' : 'Save changes'}</button></div>
      <Panel title="Data source" subtitle="Configure how KubeSentinel connects to detection data.">
        <div className="settings-row"><div className="settings-icon"><Database size={17} /></div><div className="settings-copy"><strong>Mock data mode</strong><span>Use generated local events and simulated stream. No backend required.</span></div><button className={`toggle ${mock ? 'on' : ''}`} aria-label="Toggle mock mode" aria-pressed={mock} onClick={() => setMock(!mock)}><i /></button></div>
        <div className="settings-row settings-row-input"><div className="settings-icon"><Cloud size={17} /></div><div className="settings-copy"><strong>API base URL</strong><span>FastAPI backend endpoint used when mock mode is disabled.</span></div><input className="settings-input mono" value={apiUrl} onChange={(event) => setApiUrl(event.target.value)} placeholder="http://localhost:8000" /></div>
        <div className="settings-mode-caption"><span className={`mode-dot ${mock ? 'mock' : 'live'}`} />Currently using <strong>{mock ? 'locally generated mock data' : 'live API endpoint'}</strong></div>
      </Panel>
      <Panel title="Appearance" subtitle="Choose your preferred console theme.">
        <div className="settings-row"><div className="settings-icon"><Sun size={17} /></div><div className="settings-copy"><strong>Color theme</strong><span>Dark theme is optimized for security operations centers.</span></div><div className="theme-options"><button className={theme === 'dark' ? 'selected' : ''} onClick={() => setTheme('dark')}><Moon size={14} />Dark</button><button className={theme === 'light' ? 'selected' : ''} onClick={() => setTheme('light')}><Sun size={14} />Light</button></div></div>
      </Panel>
      <Panel title="Alert management" subtitle="Control how much alert history is kept in the console.">
        <div className="settings-row"><div className="settings-icon"><Radio size={17} /></div><div className="settings-copy"><strong>Alert retention</strong><span>Older alerts are removed from the local console view.</span></div><label className="retention-select"><select value={retention} onChange={(event) => setRetention(event.target.value)}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="365">1 year</option></select></label></div>
      </Panel>
      <div className="settings-footnote">Settings are stored in this browser. Live API mode requires a reachable backend with CORS configured for this origin.</div>
    </div>
  )
}
