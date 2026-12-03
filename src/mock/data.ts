import type {
  Alert,
  AttackClass,
  CoverageData,
  ModelResult,
  OverviewData,
  PipelineMetrics,
  ReplayScenario,
  Severity,
} from '../types'

export const attackClasses: AttackClass[] = [
  'benign',
  'reconnaissance',
  'web_exploit',
  'improper_auth',
  'privilege_escalation',
  'container_escape',
]

export const classLabels: Record<AttackClass, string> = {
  benign: 'Benign',
  reconnaissance: 'Reconnaissance',
  web_exploit: 'Web exploit',
  improper_auth: 'Improper auth',
  privilege_escalation: 'Privilege escalation',
  container_escape: 'Container escape',
}

const attackMap: Record<
  Exclude<AttackClass, 'benign'>,
  { tactic: string; id: string; name: string }[]
> = {
  reconnaissance: [
    { tactic: 'Reconnaissance', id: 'T1595', name: 'Active Scanning' },
    { tactic: 'Discovery', id: 'T1046', name: 'Network Service Discovery' },
  ],
  web_exploit: [
    { tactic: 'Initial Access', id: 'T1190', name: 'Exploit Public-Facing Application' },
  ],
  improper_auth: [
    { tactic: 'Initial Access', id: 'T1078', name: 'Valid Accounts' },
    { tactic: 'Initial Access', id: 'T1190', name: 'Exploit Public-Facing Application' },
  ],
  privilege_escalation: [
    { tactic: 'Credential Access', id: 'T1552.007', name: 'Container API' },
    { tactic: 'Execution', id: 'T1610', name: 'Deploy Container' },
  ],
  container_escape: [{ tactic: 'Privilege Escalation', id: 'T1611', name: 'Escape to Host' }],
}

const pods = [
  'grafana-7f6d9c8b5-k2p4x',
  'influxdb-0',
  'payments-api-65d7c8f89d-rq2lp',
  'auth-service-6d79bc9f5d-v2m8n',
  'redis-cache-0',
  'checkout-7f9b5b4c6c-j4w2s',
  'metrics-exporter-55c8d78b6f-fp6qk',
  'nginx-ingress-7b6d4fc9bd-9st3v',
]
const namespaces = ['production', 'observability', 'payments', 'platform']
const protocols = ['TCP', 'TCP', 'TCP', 'UDP']
const modelNames = ['XGBoost v2.4', 'Random Forest v1.8', 'MLP v1.3']
const featureNames = [
  'flow_duration',
  'fwd_pkt_len_mean',
  'syn_flag_count',
  'dst_port_entropy',
  'flow_iat_std',
  'bwd_bytes_per_s',
  'active_mean',
  'total_fwd_packets',
]

const random = (min: number, max: number) => min + Math.random() * (max - min)
const integer = (min: number, max: number) => Math.floor(random(min, max + 1))
const choose = <T,>(items: T[]): T => items[integer(0, items.length - 1)]
const ip = () => `10.${integer(0, 4)}.${integer(1, 254)}.${integer(1, 254)}`
let idSequence = 0

export function createAlert(
  attackClass: AttackClass = choose(attackClasses),
  timestamp = new Date().toISOString(),
): Alert {
  const attack = attackClass === 'benign' ? undefined : choose(attackMap[attackClass])
  const severity: Severity =
    attackClass === 'benign'
      ? 'benign'
      : attackClass === 'container_escape'
        ? 'critical'
        : attackClass === 'privilege_escalation' || attackClass === 'web_exploit'
          ? 'high'
          : attackClass === 'improper_auth'
            ? 'medium'
            : 'low'
  return {
    id: `KS-${Date.now().toString(36).toUpperCase()}-${(++idSequence).toString(36).toUpperCase().padStart(4, '0')}`,
    timestamp,
    attack_class: attackClass,
    confidence: Number(random(attackClass === 'benign' ? 0.84 : 0.78, 0.999).toFixed(3)),
    severity,
    model_name: choose(modelNames),
    source_pod: choose(pods),
    source_ip: ip(),
    target_pod: choose(pods),
    target_ip: ip(),
    target_namespace: choose(namespaces),
    protocol: choose(protocols),
    dst_port: choose([80, 443, 3000, 8086, 5432, 6379, 9090]),
    attack: {
      tactic: attack?.tactic ?? '—',
      technique_id: attack?.id ?? '—',
      technique_name: attack?.name ?? 'No technique mapped',
      mitre_url: attack ? `https://attack.mitre.org/techniques/${attack.id.replace('.', '/')}/` : '',
    },
    shap: featureNames.map((feature, index) => ({
      feature,
      value: Number(
        (random(-0.15, 0.26) * (attackClass === 'benign' ? -1 : 1) * (index < 3 ? 1.2 : 0.8)).toFixed(3),
      ),
    })),
    flow_features: {
      flow_duration: integer(14, 8400),
      total_fwd_packets: integer(2, 480),
      total_backward_packets: integer(0, 370),
      fwd_packet_length_mean: Number(random(24, 1420).toFixed(2)),
      flow_bytes_per_second: Number(random(130, 98000).toFixed(2)),
      flow_packets_per_second: Number(random(0.2, 320).toFixed(2)),
      syn_flag_count: integer(0, attackClass === 'reconnaissance' ? 18 : 6),
      destination_port: choose([80, 443, 3000, 8086, 5432, 6379, 9090]),
    },
    detection_latency_ms: integer(18, 186),
    siem_status: Math.random() > 0.06 ? 'sent' : 'pending',
  }
}

let alerts: Alert[] = Array.from({ length: 140 }, (_, index) => {
  const classWeights: AttackClass[] = [
    ...Array<AttackClass>(5).fill('benign'),
    ...Array<AttackClass>(3).fill('reconnaissance'),
    ...Array<AttackClass>(2).fill('web_exploit'),
    'improper_auth',
    'privilege_escalation',
    'container_escape',
  ]
  return createAlert(choose(classWeights), new Date(Date.now() - index * random(220000, 980000)).toISOString())
}).sort((a, b) => b.timestamp.localeCompare(a.timestamp))

export function getMockAlerts(): Alert[] {
  return [...alerts]
}

export function addMockAlert(alert: Alert): void {
  alerts = [alert, ...alerts].slice(0, 500)
}

export const models: ModelResult[] = [
  { name: 'Baseline (PCA+AE+NaiveBayes)', macro_f1: 0.812, mcc: 0.784, fpr: 0.041, precision: 0.846, recall: 0.801, latency_ms: 12, per_class_recall: { benign: 0.94, reconnaissance: 0.82, web_exploit: 0.78, improper_auth: 0.71, privilege_escalation: 0.75, container_escape: 0.77 }, confusion_matrix: [[940, 24, 9, 8, 11, 8], [31, 241, 11, 3, 5, 9], [12, 10, 168, 9, 5, 6], [18, 4, 12, 143, 13, 10], [10, 8, 5, 12, 159, 16], [6, 8, 6, 5, 13, 162]], generalisation_macro_f1: 0.674 },
  { name: 'Random Forest', macro_f1: 0.891, mcc: 0.872, fpr: 0.024, precision: 0.907, recall: 0.884, latency_ms: 18, per_class_recall: { benign: 0.97, reconnaissance: 0.91, web_exploit: 0.88, improper_auth: 0.86, privilege_escalation: 0.84, container_escape: 0.85 }, confusion_matrix: [[970, 11, 4, 5, 6, 4], [18, 273, 4, 2, 3, 3], [6, 7, 190, 3, 2, 2], [9, 3, 7, 173, 6, 4], [4, 4, 2, 7, 178, 8], [3, 4, 3, 3, 8, 181]], generalisation_macro_f1: 0.786 },
  { name: 'XGBoost', macro_f1: 0.934, mcc: 0.921, fpr: 0.016, precision: 0.946, recall: 0.926, latency_ms: 24, per_class_recall: { benign: 0.985, reconnaissance: 0.95, web_exploit: 0.94, improper_auth: 0.91, privilege_escalation: 0.9, container_escape: 0.91 }, confusion_matrix: [[985, 5, 2, 3, 3, 2], [9, 285, 3, 1, 2, 3], [3, 4, 203, 1, 1, 1], [4, 2, 4, 184, 4, 4], [2, 2, 2, 3, 191, 3], [2, 2, 2, 2, 4, 197]], generalisation_macro_f1: 0.872 },
  { name: 'MLP', macro_f1: 0.906, mcc: 0.889, fpr: 0.021, precision: 0.919, recall: 0.899, latency_ms: 31, per_class_recall: { benign: 0.976, reconnaissance: 0.93, web_exploit: 0.9, improper_auth: 0.88, privilege_escalation: 0.87, container_escape: 0.87 }, confusion_matrix: [[976, 9, 4, 3, 5, 3], [13, 279, 3, 2, 2, 4], [5, 6, 194, 2, 2, 2], [7, 3, 5, 178, 5, 4], [3, 3, 2, 6, 184, 8], [3, 3, 3, 3, 8, 189]], generalisation_macro_f1: 0.812 },
  { name: 'LSTM-Autoencoder', macro_f1: 0.878, mcc: 0.853, fpr: 0.029, precision: 0.891, recall: 0.869, latency_ms: 46, per_class_recall: { benign: 0.963, reconnaissance: 0.9, web_exploit: 0.86, improper_auth: 0.84, privilege_escalation: 0.83, container_escape: 0.81 }, confusion_matrix: [[963, 13, 5, 5, 8, 6], [24, 270, 4, 2, 3, 4], [9, 9, 185, 3, 2, 3], [12, 4, 9, 169, 7, 6], [6, 5, 3, 8, 175, 13], [5, 6, 5, 5, 12, 176]], generalisation_macro_f1: 0.763 },
]

export function getMockOverview(): OverviewData {
  const current = alerts.filter((alert) => Date.now() - Date.parse(alert.timestamp) < 3600000)
  const attacks = alerts.filter((alert) => alert.attack_class !== 'benign')
  const counts = attackClasses.map((attackClass) => ({
    name: attackClass,
    value: alerts.filter((alert) => alert.attack_class === attackClass).length,
  }))
  const podCounts = new Map<string, number>()
  attacks.forEach((alert) => podCounts.set(alert.target_pod, (podCounts.get(alert.target_pod) ?? 0) + 1))
  const timeline = Array.from({ length: 24 }, (_, i) => {
    const date = new Date(Date.now() - (23 - i) * 3600000)
    const bucket = alerts.filter((alert) => {
      const age = Date.now() - Date.parse(alert.timestamp)
      return age >= (23 - i) * 3600000 && age < (24 - i) * 3600000
    })
    return {
      time: date.toLocaleTimeString([], { hour: '2-digit', hour12: false }),
      benign: bucket.filter((a) => a.attack_class === 'benign').length,
      recon: bucket.filter((a) => a.attack_class === 'reconnaissance').length,
      exploit: bucket.filter((a) => a.attack_class === 'web_exploit').length,
      auth: bucket.filter((a) => a.attack_class === 'improper_auth').length,
      privilege: bucket.filter((a) => a.attack_class === 'privilege_escalation' || a.attack_class === 'container_escape').length,
    }
  })
  return {
    total_alerts: alerts.length,
    alerts_per_hour: current.length,
    avg_confidence: alerts.reduce((sum, item) => sum + item.confidence, 0) / alerts.length,
    avg_latency_ms: alerts.reduce((sum, item) => sum + item.detection_latency_ms, 0) / alerts.length,
    alert_timeline: timeline,
    top_pods: [...podCounts].map(([pod, count]) => ({ pod, count })).sort((a, b) => b.count - a.count).slice(0, 10),
    class_distribution: counts,
  }
}

export function getMockCoverage(): CoverageData {
  const tactics = [
    'Reconnaissance',
    'Resource Development',
    'Initial Access',
    'Execution',
    'Persistence',
    'Privilege Escalation',
    'Defense Evasion',
    'Credential Access',
    'Discovery',
    'Lateral Movement',
    'Collection',
    'Command and Control',
    'Exfiltration',
    'Impact',
  ]
  const countFor = (id: string) => alerts.filter((alert) => alert.attack.technique_id === id).length
  return {
    tactics,
    techniques: [
      { technique_id: 'T1595', technique_name: 'Active Scanning', tactic: 'Reconnaissance', count: countFor('T1595') },
      { technique_id: 'T1046', technique_name: 'Network Service Discovery', tactic: 'Discovery', count: countFor('T1046') },
      { technique_id: 'T1190', technique_name: 'Exploit Public-Facing Application', tactic: 'Initial Access', count: countFor('T1190') },
      { technique_id: 'T1078', technique_name: 'Valid Accounts', tactic: 'Initial Access', count: countFor('T1078') },
      { technique_id: 'T1552.007', technique_name: 'Container API', tactic: 'Credential Access', count: countFor('T1552.007') },
      { technique_id: 'T1610', technique_name: 'Deploy Container', tactic: 'Execution', count: countFor('T1610') },
      { technique_id: 'T1611', technique_name: 'Escape to Host', tactic: 'Privilege Escalation', count: countFor('T1611') },
      { technique_id: 'T1613', technique_name: 'Container and Resource Discovery', tactic: 'Discovery', count: 0 },
      { technique_id: 'T1609', technique_name: 'Container Administration Command', tactic: 'Execution', count: 0 },
      { technique_id: 'T1525', technique_name: 'Implant Internal Image', tactic: 'Persistence', count: 0 },
      { technique_id: 'T1612', technique_name: 'Build Image on Host', tactic: 'Defense Evasion', count: 0 },
      { technique_id: 'T1496', technique_name: 'Resource Hijacking', tactic: 'Impact', count: 0 },
    ],
  }
}

export function getMockHealth(range = '1h'): PipelineMetrics[] {
  const points = range === '5m' ? 16 : range === '24h' ? 48 : 60
  const intervalMs = range === '5m' ? 20000 : range === '24h' ? 1800000 : 60000
  return Array.from({ length: points }, (_, index) => ({
    timestamp: new Date(Date.now() - (points - 1 - index) * intervalMs).toISOString(),
    e2e_latency_ms: Number(random(36, 112).toFixed(1)),
    cpu_pct: Number(random(19, 62).toFixed(1)),
    mem_mb: Number(random(640, 1190).toFixed(1)),
    siem_ingest_delay_ms: Number(random(42, 170).toFixed(1)),
    flows_per_sec: Number(random(420, 1150).toFixed(1)),
  }))
}

export function replaySequence(scenario: ReplayScenario): Alert[] {
  const classes: Record<ReplayScenario, AttackClass[]> = {
    reconnaissance: ['reconnaissance', 'reconnaissance', 'reconnaissance'],
    grafana_exploit: ['reconnaissance', 'web_exploit', 'web_exploit'],
    influxdb_auth: ['reconnaissance', 'improper_auth', 'improper_auth'],
    privilege_escalation: ['privilege_escalation', 'container_escape', 'container_escape'],
  }
  return classes[scenario].map((attackClass, index) => createAlert(attackClass, new Date(Date.now() + index * 2500).toISOString()))
}
