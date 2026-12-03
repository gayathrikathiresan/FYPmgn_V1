import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Trophy } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { classLabels } from '../mock/data'
import type { AttackClass } from '../types'
import { ErrorState, LoadingState, Panel, Select } from '../components/common'

const classes: AttackClass[] = ['benign', 'reconnaissance', 'web_exploit', 'improper_auth', 'privilege_escalation', 'container_escape']

export function ModelsPage() {
  const query = useQuery({ queryKey: ['models'], queryFn: api.getModels })
  const [selectedModel, setSelectedModel] = useState('')
  if (query.isLoading) return <LoadingState label="Loading model benchmarks" />
  if (query.isError || !query.data) return <ErrorState message={query.error?.message ?? 'Model data unavailable'} />
  const models = query.data
  const selected = models.find((model) => model.name === selectedModel) ?? models[0]
  const best = models.reduce((current, model) => model.macro_f1 > current.macro_f1 ? model : current, models[0])
  const recalls = classes.map((attackClass) => ({ class: classLabels[attackClass], recall: selected.per_class_recall[attackClass] ?? 0 }))
  const gap = models.map((model) => ({ name: model.name.replace(' (PCA+AE+NaiveBayes)', ''), inDistribution: model.macro_f1, unseen: model.generalisation_macro_f1 }))
  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><div className="eyebrow">MODEL PERFORMANCE</div><h1>Model benchmark</h1><p className="page-subtitle">Compare detection quality, runtime and generalisation across unseen attack runs.</p></div>
        <div className="benchmark-chip"><span className="benchmark-dot" />Evaluation set <strong>ATT&amp;CK Kubernetes v2.1</strong></div>
      </div>
      <Panel title="Model comparison" subtitle="Held-out test set · higher is better except FPR and latency">
        <div className="table-scroll"><table className="data-table model-table"><thead><tr><th>MODEL</th><th>MACRO F1</th><th>MCC</th><th>FALSE POSITIVE</th><th>PRECISION</th><th>RECALL</th><th>LATENCY</th></tr></thead><tbody>
          {models.map((model) => <tr key={model.name} className={model.name === best.name ? 'best-row' : ''}><td><div className="model-name">{model.name === best.name && <Trophy size={14} className="trophy" />}{model.name}{model.name === best.name && <span className="best-tag"><Check size={10} />BEST</span>}</div></td><td className="score-cell">{model.macro_f1.toFixed(3)}</td><td>{model.mcc.toFixed(3)}</td><td>{(model.fpr * 100).toFixed(2)}%</td><td>{(model.precision * 100).toFixed(1)}%</td><td>{(model.recall * 100).toFixed(1)}%</td><td>{model.latency_ms} ms</td></tr>)}
        </tbody></table></div>
        <div className="model-insight"><Trophy size={15} /><span><strong>{best.name}</strong> leads on macro-F1 at <strong>{best.macro_f1.toFixed(3)}</strong> with a <strong>{best.latency_ms} ms</strong> inference latency.</span></div>
      </Panel>
      <div className="models-chart-grid">
        <Panel title="Core metrics" subtitle="Macro-F1, MCC and precision">
          <div className="models-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={models} margin={{ top: 8, right: 12, left: -14, bottom: 8 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-14} textAnchor="end" height={52} tick={{ fill: 'var(--muted)', fontSize: 9 }} /><YAxis domain={[0, 1]} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><Tooltip contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} /><Legend wrapperStyle={{ fontSize: 10, color: 'var(--muted)' }} /><Bar dataKey="macro_f1" name="Macro-F1" fill="#40b8d5" radius={[3, 3, 0, 0]} /><Bar dataKey="mcc" name="MCC" fill="#8d75e8" radius={[3, 3, 0, 0]} /><Bar dataKey="precision" name="Precision" fill="#32c48d" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Panel>
        <Panel title="Per-class recall" subtitle={`Class-level recall · ${selected.name}`} action={<Select ariaLabel="Select model for recall chart" value={selected.name} onChange={setSelectedModel}>{models.map((model) => <option key={model.name}>{model.name}</option>)}</Select>}>
          <div className="models-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={recalls} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="class" tickLine={false} axisLine={false} interval={0} angle={-24} textAnchor="end" height={54} tick={{ fill: 'var(--muted)', fontSize: 9 }} /><YAxis domain={[0, 1]} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><Tooltip formatter={(value) => [`${(Number(value) * 100).toFixed(1)}%`, 'Recall']} contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} /><Bar dataKey="recall" name="Recall" radius={[3, 3, 0, 0]}>{recalls.map((item) => <Cell key={item.class} fill={item.recall >= 0.9 ? '#32c48d' : item.recall >= 0.8 ? '#40b8d5' : '#e8b84f'} />)}</Bar></BarChart></ResponsiveContainer></div>
        </Panel>
      </div>
      <div className="models-chart-grid">
        <Panel title="Generalisation gap" subtitle="Performance on unseen attack runs vs. in-distribution">
          <div className="models-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={gap} margin={{ top: 8, right: 12, left: -14, bottom: 8 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-14} textAnchor="end" height={48} tick={{ fill: 'var(--muted)', fontSize: 9 }} /><YAxis domain={[0, 1]} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><Tooltip contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} /><Legend wrapperStyle={{ fontSize: 10, color: 'var(--muted)' }} /><Bar dataKey="inDistribution" name="In-distribution" fill="#40b8d5" radius={[3, 3, 0, 0]} /><Bar dataKey="unseen" name="Unseen runs" fill="#ef8c63" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Panel>
        <Panel title="Confusion matrix" subtitle={`Actual vs predicted · ${selected.name}`} action={<span className="muted-mini">Normalized counts</span>}>
          <div className="confusion-wrap"><div className="confusion-y-label">ACTUAL CLASS</div><div className="confusion-content"><div className="confusion-grid"><div className="confusion-corner" />{classes.map((item) => <div key={`col-${item}`} className="confusion-axis top">{classLabels[item].split(' ')[0]}</div>)}{classes.map((item, row) => <div className="confusion-row" key={`row-${item}`}><div className="confusion-axis left">{classLabels[item].split(' ')[0]}</div>{classes.map((column, col) => {
            const value = selected.confusion_matrix[row]?.[col] ?? 0
            const total = selected.confusion_matrix[row]?.reduce((sum, item) => sum + item, 0) ?? 1
            const intensity = value / total
            return <div key={`${item}-${column}`} className={`heat-cell ${row === col ? 'diagonal' : ''}`} style={{ backgroundColor: row === col ? `rgba(50,196,141,${Math.max(0.13, intensity * 0.8)})` : `rgba(239,86,102,${Math.min(0.35, intensity * 1.6)})` }} title={`${classLabels[item]} → ${classLabels[column]}: ${value}`}>{value}</div>
          })}</div>)}</div><div className="confusion-x-label">PREDICTED CLASS</div></div></div>
        </Panel>
      </div>
    </div>
  )
}
