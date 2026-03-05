import React from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
} from 'recharts';
import { MapPin, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useProjectStore } from '../../store/projectStore';
import { Card, CardHeader, CardBody, Badge, SectionTitle } from '../ui';
import { formatCurrency, formatPct } from '../../utils/formatting';
import { SiteLite } from '../../types';

const SITE_COLOURS = ['#6366f1', '#f97316', '#10b981', '#f59e0b'];

function viabilityBadge(pct: number) {
  if (pct >= 0.20) return { label: 'Strong',   variant: 'green'  as const };
  if (pct >= 0.12) return { label: 'Marginal', variant: 'amber'  as const };
  return           { label: 'Weak',    variant: 'red'    as const };
}

function ScoreBar({ value, max = 10, colour }: { value: number; max?: number; colour: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${(value / max) * 100}%`, background: colour }} />
      </div>
      <span className="text-xs font-semibold text-slate-700 w-6 text-right">{value}</span>
    </div>
  );
}

export default function SiteComparison() {
  const { sites } = useProjectStore();

  // Radar data (compare all sites)
  const radarKeys = ['location', 'planningRisk', 'access', 'utilities', 'groundConditions', 'marketDemand'] as const;
  const radarLabels = { location: 'Location', planningRisk: 'Planning (low risk)', access: 'Access', utilities: 'Utilities', groundConditions: 'Ground', marketDemand: 'Market' };

  const radarData = radarKeys.map(key => {
    const obj: Record<string, string | number> = { subject: radarLabels[key] };
    sites.forEach(s => { obj[s.name] = s.scores[key]; });
    return obj;
  });

  // Profit comparison bar data
  const profitData = sites.map((s, i) => ({
    name: s.name.length > 18 ? s.name.slice(0, 16) + '…' : s.name,
    profit: s.profit,
    margin: s.profitOnGdvPct * 100,
    fill: SITE_COLOURS[i % SITE_COLOURS.length],
  }));

  // Composite score (weighted)
  const compositeScore = (s: SiteLite) =>
    Math.round(
      s.scores.location * 2 +
      s.scores.planningRisk * 2.5 +
      s.scores.access * 1 +
      s.scores.utilities * 1 +
      s.scores.groundConditions * 1.5 +
      s.scores.marketDemand * 2
    );

  const ranked = [...sites].sort((a, b) => compositeScore(b) - compositeScore(a));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <MapPin size={18} className="text-brand-600" />
        <p className="text-sm text-slate-500">Compare up to 4 potential development sites side by side</p>
      </div>

      {/* Site Cards — side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {sites.map((site, i) => {
          const colour = SITE_COLOURS[i % SITE_COLOURS.length];
          const vb = viabilityBadge(site.profitOnGdvPct);
          const score = compositeScore(site);
          const rank = ranked.findIndex(s => s.id === site.id) + 1;
          return (
            <Card key={site.id} className="border-t-4" style={{ borderTopColor: colour }}>
              <CardBody>
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{site.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-tight">{site.address}</p>
                  </div>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0`} style={{ background: colour }}>
                    #{rank}
                  </div>
                </div>

                {/* Financial KPIs */}
                <div className="space-y-2 mb-3">
                  {[
                    { label: 'Asking Price', value: formatCurrency(site.askingPrice, true) },
                    { label: 'GDV',          value: formatCurrency(site.gdv, true) },
                    { label: 'Build Cost',   value: formatCurrency(site.buildCost, true) },
                    { label: 'Total Cost',   value: formatCurrency(site.totalCosts, true) },
                  ].map(r => (
                    <div key={r.label} className="flex justify-between text-xs">
                      <span className="text-slate-500">{r.label}</span>
                      <span className="font-semibold text-slate-800">{r.value}</span>
                    </div>
                  ))}
                  <div className="pt-1 border-t border-slate-100 flex justify-between text-xs">
                    <span className="text-slate-500 font-medium">Profit</span>
                    <span className={`font-bold ${site.profit > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {formatCurrency(site.profit, true)} ({formatPct(site.profitOnGdvPct)})
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-3">
                  <Badge variant={vb.variant}>{vb.label}</Badge>
                  <span className="text-xs font-bold text-slate-700">Score: {score}/115</span>
                </div>

                {/* Scores */}
                <div className="space-y-1.5">
                  {radarKeys.map(key => (
                    <div key={key}>
                      <p className="text-xs text-slate-500 mb-0.5">{radarLabels[key]}</p>
                      <ScoreBar value={site.scores[key]} colour={colour} />
                    </div>
                  ))}
                </div>

                {site.notes && (
                  <p className="text-xs text-slate-400 mt-3 italic leading-relaxed">{site.notes}</p>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Radar */}
        <Card>
          <CardHeader><span className="text-sm font-semibold text-slate-700">Site Comparison Radar</span></CardHeader>
          <CardBody>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#64748b' }} />
                {sites.map((s, i) => (
                  <Radar key={s.id} name={s.name} dataKey={s.name}
                    stroke={SITE_COLOURS[i]} fill={SITE_COLOURS[i]} fillOpacity={0.1} strokeWidth={2} />
                ))}
              </RadarChart>
            </ResponsiveContainer>
            <div className="flex gap-4 flex-wrap mt-2">
              {sites.map((s, i) => (
                <div key={s.id} className="flex items-center gap-1.5 text-xs">
                  <div className="w-3 h-0.5 rounded-full" style={{ background: SITE_COLOURS[i] }} />
                  <span className="text-slate-500">{s.name}</span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Profit Bar */}
        <Card>
          <CardHeader><span className="text-sm font-semibold text-slate-700">Profit Comparison</span></CardHeader>
          <CardBody>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={profitData} margin={{ bottom: 40 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" interval={0} />
                <YAxis tickFormatter={v => `£${(v / 1_000_000).toFixed(1)}m`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number | string | undefined) => [formatCurrency(Number(v ?? 0)), 'Profit']} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="profit" radius={[4, 4, 0, 0]} maxBarSize={60}>
                  {profitData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Ranking table */}
            <div className="mt-4 space-y-2">
              {ranked.map((s, i) => {
                const colour = SITE_COLOURS[sites.findIndex(x => x.id === s.id) % SITE_COLOURS.length];
                const vb = viabilityBadge(s.profitOnGdvPct);
                return (
                  <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-lg font-black text-slate-300 w-5 text-center">#{i + 1}</span>
                    <div className="w-2 h-6 rounded-sm flex-shrink-0" style={{ background: colour }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{s.name}</p>
                      <p className="text-xs text-slate-400">Score: {compositeScore(s)} · {formatPct(s.profitOnGdvPct)} margin</p>
                    </div>
                    <Badge variant={vb.variant}>{vb.label}</Badge>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
