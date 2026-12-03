export type AttackClass =
  | 'benign'
  | 'reconnaissance'
  | 'web_exploit'
  | 'improper_auth'
  | 'privilege_escalation'
  | 'container_escape'

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'benign'
export type SiemStatus = 'sent' | 'pending' | 'failed'

export interface Alert {
  id: string
  timestamp: string
  attack_class: AttackClass
  confidence: number
  severity: Severity
  model_name: string
  source_pod: string
  source_ip: string
  target_pod: string
  target_ip: string
  target_namespace: string
  protocol: string
  dst_port: number
  attack: {
    tactic: string
    technique_id: string
    technique_name: string
    mitre_url: string
  }
  shap: { feature: string; value: number }[]
  flow_features: Record<string, number>
  detection_latency_ms: number
  siem_status: SiemStatus
}

export interface ModelResult {
  name: string
  macro_f1: number
  mcc: number
  fpr: number
  precision: number
  recall: number
  latency_ms: number
  per_class_recall: Record<string, number>
  confusion_matrix: number[][]
  generalisation_macro_f1: number
}

export interface PipelineMetrics {
  timestamp: string
  e2e_latency_ms: number
  cpu_pct: number
  mem_mb: number
  siem_ingest_delay_ms: number
  flows_per_sec: number
}

export interface OverviewData {
  total_alerts: number
  alerts_per_hour: number
  avg_confidence: number
  avg_latency_ms: number
  alert_timeline: { time: string; [key: string]: number | string }[]
  top_pods: { pod: string; count: number }[]
  class_distribution: { name: string; value: number }[]
}

export interface CoverageTechnique {
  technique_id: string
  technique_name: string
  tactic: string
  count: number
}

export interface CoverageData {
  tactics: string[]
  techniques: CoverageTechnique[]
}

export type ReplayScenario =
  | 'reconnaissance'
  | 'grafana_exploit'
  | 'influxdb_auth'
  | 'privilege_escalation'

export interface AlertFilters {
  limit?: number
  attackClass?: AttackClass | ''
  severity?: Severity | ''
  pod?: string
  from?: string
  to?: string
  search?: string
}
