import React, { useState } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Shield, AlertTriangle, XCircle } from 'lucide-react';
import { useActiveProject } from '../../store/projectStore';
import { Card, CardHeader, CardBody, Badge, SectionTitle, Table, Thead, Th, Td, Tr } from '../ui';
import { formatCurrency } from '../../utils/formatting';
import { Risk, RiskCategory, RiskStatus } from '../../types';

const CATEGORY_COLOURS: Record<RiskCategory, string> = {
  'Planning':               '#f59e0b',
  'Construction':           '#ef4444',
  'Commercial':             '#6366f1',
  'Environmental':          '#10b981',
  'Regulatory':             '#3b82f6',
  'Financial':              '#8b5cf6',
  'Neighbour / Third Party':'#94a3b8',
};

const STATUS_CONFIG: Record<RiskStatus, { label: string; badge: 'red' | 'green' | 'slate' | 'amber' }> = {
  open:        { label: 'Open',         badge: 'red' },
  mitigated:   { label: 'Mitigated',    badge: 'amber' },
  closed:      { label: 'Closed',       badge: 'green' },
  materialised:{ label: 'Materialised', badge: 'red' },
};

function riskScore(r: Risk) { return r.probability * r.impact; }

function ragColour(score: number) {
  if (score >= 15) return 'text-red-600 bg-red-100';
  if (score >= 8)  return 'text-amber-700 bg-amber-100';
  return 'text-emerald-700 bg-emerald-100';
}

const PROBABILITY_LABELS = ['', 'Very Low', 'Low', 'Medium', 'High', 'Very High'];
const IMPACT_LABELS      = ['', 'Negligible', 'Minor', 'Moderate', 'Major', 'Severe'];

export default function RiskRegister() {
  const project = useActiveProject();
  const [filterStatus, setFilterStatus] = useState<RiskStatus | 'all'>('all');
  const [filterCategory, setFilterCategory] = useState<RiskCategory | 'all'>('all');

  if (!project) return null;
  const risks = project.risks;

  const filtered = risks.filter(r =>
    (filterStatus   === 'all' || r.status   === filterStatus) &&
    (filterCategory === 'all' || r.category === filterCategory)
  );

  const open        = risks.filter(r => r.status === 'open').length;
  const highRisks   = risks.filter(r => riskScore(r) >= 15 && r.status !== 'closed').length;
  const totalCostExposure = risks.filter(r => r.status === 'open').reduce((s, r) => s + (r.costImpact ?? 0), 0);

  // Matrix data
  const matrixData = risks.filter(r => r.status !== 'closed').map(r => ({
    x: r.probability,
    y: r.impact,
    title: r.title,
    score: riskScore(r),
    category: r.category,
    colour: CATEGORY_COLOURS[r.category],
  }));

  const CATEGORIES: RiskCategory[] = ['Planning', 'Construction', 'Commercial', 'Environmental', 'Regulatory', 'Financial', 'Neighbour / Third Party'];

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Open Risks',       value: String(open),                              colour: 'text-red-500' },
          { label: 'High Risk Items',  value: String(highRisks),                         colour: 'text-orange-600' },
          { label: 'Mitigated',        value: String(risks.filter(r => r.status === 'mitigated').length), colour: 'text-amber-600' },
          { label: 'Cost Exposure',    value: formatCurrency(totalCostExposure, true),   colour: 'text-red-600' },
        ].map(k => (
          <Card key={k.label}>
            <CardBody>
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className={`text-xl font-bold mt-1 ${k.colour}`}>{k.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Matrix + Risk List */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Risk Matrix */}
        <Card>
          <CardHeader><span className="text-sm font-semibold text-slate-700">Risk Matrix (Probability × Impact)</span></CardHeader>
          <CardBody>
            {/* Heatmap background */}
            <div className="relative">
              <div className="absolute inset-0 grid grid-cols-5 grid-rows-5 pointer-events-none" style={{ marginLeft: 36, marginBottom: 30 }}>
                {Array.from({ length: 5 }).map((_, row) =>
                  Array.from({ length: 5 }).map((_, col) => {
                    const score = (5 - row) * (col + 1);
                    const bg = score >= 15 ? 'bg-red-50' : score >= 8 ? 'bg-amber-50' : 'bg-emerald-50';
                    return <div key={`${row}-${col}`} className={`border border-white ${bg}`} />;
                  })
                )}
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart margin={{ top: 10, right: 30, bottom: 30, left: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="x" type="number" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]}
                    tickFormatter={i => PROBABILITY_LABELS[i] || ''} label={{ value: 'Probability', position: 'insideBottom', offset: -15, fontSize: 11 }} tick={{ fontSize: 10 }} />
                  <YAxis dataKey="y" type="number" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]}
                    tickFormatter={i => IMPACT_LABELS[i] || ''} label={{ value: 'Impact', angle: -90, position: 'insideLeft', offset: 12, fontSize: 11 }} tick={{ fontSize: 10 }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg text-xs">
                          <p className="font-bold text-slate-800 mb-1">{d.title}</p>
                          <p className="text-slate-500">P: {PROBABILITY_LABELS[d.x]} · I: {IMPACT_LABELS[d.y]}</p>
                          <p className="font-semibold mt-1">Score: {d.score}</p>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={matrixData} name="Risks">
                    {matrixData.map((entry, i) => (
                      <Cell key={i} fill={entry.colour} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-1 mt-2">
              {CATEGORIES.map(cat => (
                <div key={cat} className="flex items-center gap-1.5 text-xs">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CATEGORY_COLOURS[cat] }} />
                  <span className="text-slate-500 truncate">{cat}</span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* High Risk Summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-500" />
              <span className="text-sm font-semibold text-slate-700">High Risk Items (Score ≥ 15)</span>
            </div>
          </CardHeader>
          <CardBody className="space-y-3">
            {risks
              .filter(r => riskScore(r) >= 15 && r.status !== 'closed')
              .sort((a, b) => riskScore(b) - riskScore(a))
              .map(r => (
                <div key={r.id} className="p-3 rounded-lg bg-red-50 border border-red-200">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{r.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{r.category}</p>
                    </div>
                    <span className={`text-sm font-bold px-2 py-0.5 rounded-full ${ragColour(riskScore(r))}`}>
                      {riskScore(r)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{r.description}</p>
                  <p className="text-xs text-slate-500 mt-1 italic">Mitigation: {r.mitigation}</p>
                  {r.costImpact && r.costImpact > 0 && (
                    <p className="text-xs text-red-600 font-medium mt-1">Cost exposure: {formatCurrency(r.costImpact)}</p>
                  )}
                </div>
              ))}
            {risks.filter(r => riskScore(r) >= 15 && r.status !== 'closed').length === 0 && (
              <div className="flex items-center gap-2 text-emerald-600 py-4">
                <Shield size={16} />
                <span className="text-sm font-medium">No high risk items outstanding</span>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Full Risk Register Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <span className="text-sm font-semibold text-slate-700">Full Risk Register</span>
            <div className="flex gap-2 flex-wrap">
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value as RiskStatus | 'all')}
                className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="all">All statuses</option>
                {(['open', 'mitigated', 'closed', 'materialised'] as RiskStatus[]).map(s => (
                  <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                ))}
              </select>
              <select
                value={filterCategory}
                onChange={e => setFilterCategory(e.target.value as RiskCategory | 'all')}
                className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </CardHeader>
        <Table>
          <Thead>
            <tr>
              <Th>Risk</Th>
              <Th>Category</Th>
              <Th right>P</Th>
              <Th right>I</Th>
              <Th right>Score</Th>
              <Th>Status</Th>
              <Th>Mitigation</Th>
              <Th right>Cost (£)</Th>
            </tr>
          </Thead>
          <tbody>
            {filtered
              .sort((a, b) => riskScore(b) - riskScore(a))
              .map(r => {
              const score = riskScore(r);
              const cfg = STATUS_CONFIG[r.status];
              return (
                <Tr key={r.id}>
                  <Td>
                    <p className="font-medium text-slate-800">{r.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 max-w-[200px] truncate">{r.description}</p>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: CATEGORY_COLOURS[r.category] }} />
                      <span className="text-xs">{r.category}</span>
                    </div>
                  </Td>
                  <Td right className="font-mono">{r.probability}</Td>
                  <Td right className="font-mono">{r.impact}</Td>
                  <Td right>
                    <span className={`inline-flex items-center justify-center w-8 h-6 rounded text-xs font-bold ${ragColour(score)}`}>
                      {score}
                    </span>
                  </Td>
                  <Td><Badge variant={cfg.badge}>{cfg.label}</Badge></Td>
                  <Td className="max-w-[220px]">
                    <p className="text-xs text-slate-500 line-clamp-2">{r.mitigation}</p>
                  </Td>
                  <Td right className="font-mono text-slate-500">
                    {r.costImpact ? formatCurrency(r.costImpact) : '—'}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
