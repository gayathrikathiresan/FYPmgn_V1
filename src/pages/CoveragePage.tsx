import { useQuery } from '@tanstack/react-query'
import { Download, ExternalLink, Info } from 'lucide-react'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, Panel } from '../components/common'

export function CoveragePage() {
  const query = useQuery({ queryKey: ['coverage'], queryFn: api.getCoverage })
  if (query.isLoading) return <LoadingState label="Loading ATT&CK coverage" />
  if (query.isError || !query.data) return <ErrorState message={query.error?.message ?? 'Coverage data unavailable'} />
  const coverage = query.data
  const exportLayer = () => {
    const layer = {
      name: 'KubeSentinel Detected Techniques',
      versions: { attack: '16', navigator: '4.9.1', layer: '4.5' },
      domain: 'enterprise-attack',
      description: 'Techniques observed by KubeSentinel threat detection.',
      filters: { platforms: ['Containers'] },
      sorting: 0,
      layout: { layout: 'side', showID: true, showName: true, showAggregateScores: false, countUnscored: false },
      hideDisabled: false,
      techniques: coverage.techniques.filter((technique) => technique.count > 0).map((technique) => ({
        techniqueID: technique.technique_id,
        score: technique.count,
        comment: `${technique.count} alert${technique.count === 1 ? '' : 's'} detected`,
        enabled: true,
        metadata: [],
        links: [{ label: 'KubeSentinel alerts', url: `${window.location.origin}/alerts` }],
      })),
      gradient: { colors: ['#f3f5f8', '#f4b942', '#ea5b58'], minValue: 1, maxValue: Math.max(...coverage.techniques.map((item) => item.count), 1) },
      legendItems: [{ label: 'Detected', color: '#ea5b58' }],
      metadata: [],
      showTacticRowBackground: true,
      tacticRowBackground: '#202936',
      selectTechniquesAcrossTactics: true,
      selectSubtechniquesWithParent: false,
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(layer, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'kubesentinel-attack-coverage.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }
  const detected = coverage.techniques.filter((item) => item.count > 0).length
  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">THREAT INTELLIGENCE</div><h1>ATT&amp;CK coverage</h1><p className="page-subtitle">Observed techniques mapped to MITRE ATT&amp;CK Enterprise and Containers.</p></div>
        <button className="button button-primary" onClick={exportLayer}><Download size={15} />Export Navigator layer</button>
      </div>
      <div className="coverage-summary">
        <div className="coverage-summary-icon"><Info size={17} /></div><div><strong>{detected} techniques observed</strong><span>Across {coverage.tactics.length} tactics · generated from {query.data.techniques.reduce((sum, item) => sum + item.count, 0)} detections</span></div>
        <div className="coverage-scale"><span>Lower activity</span><i /><i /><i /><i /><span>Higher activity</span></div>
      </div>
      <Panel title="Technique matrix" subtitle="Containers · Enterprise ATT&CK tactics" action={<a className="text-button external-link" href="https://attack.mitre.org/matrices/enterprise/containers/" target="_blank" rel="noreferrer">ATT&amp;CK matrix <ExternalLink size={13} /></a>}>
        {coverage.techniques.length === 0 ? <EmptyState title="No mapped techniques yet" message="Techniques will appear here as detections are observed." /> : (
          <div className="matrix-scroll">
            <div className="matrix-grid" style={{ gridTemplateColumns: `repeat(${coverage.tactics.length}, minmax(150px, 1fr))` }}>
              {coverage.tactics.map((tactic) => {
                const techniques = coverage.techniques.filter((item) => item.tactic === tactic)
                return <div className="tactic-column" key={tactic}><div className="tactic-header">{tactic}<span>{techniques.length} techniques</span></div><div className="technique-stack">{techniques.map((technique) => (
                  <a key={technique.technique_id} className={`technique-card ${technique.count ? 'detected' : ''}`} href={`https://attack.mitre.org/techniques/${technique.technique_id.replace('.', '/')}/`} target="_blank" rel="noreferrer" title={`${technique.technique_name} · ${technique.count} detections`}>
                    <div className="technique-card-top"><code>{technique.technique_id}</code>{technique.count > 0 && <span className="detection-count">{technique.count}</span>}</div><strong>{technique.technique_name}</strong>{technique.count > 0 && <span className="technique-detected">Observed by KubeSentinel</span>}
                  </a>
                ))}</div></div>
              })}
            </div>
          </div>
        )}
        <div className="matrix-footer"><span><i className="matrix-key active" />Technique observed</span><span><i className="matrix-key" />Not observed in selected period</span><span className="matrix-note">Select a technique to view on MITRE ATT&amp;CK ↗</span></div>
      </Panel>
    </div>
  )
}
