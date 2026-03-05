import React from 'react';
import {
  Building2, PoundSterling, TrendingUp, CalendarCheck,
  AlertTriangle, CheckCircle2, Clock, HardHat,
} from 'lucide-react';
import { useProjectStore, useActiveProject } from '../../store/projectStore';
import { StatCard, Card, CardHeader, CardBody, Badge, ProgressBar, SectionTitle } from '../ui';
import { calcAppraisalSummary } from '../../utils/calculations';
import { formatCurrency, formatPct, formatDate } from '../../utils/formatting';
import { Project, ProjectStatus } from '../../types';

const STATUS_COLOUR: Record<ProjectStatus, 'slate' | 'amber' | 'blue' | 'red' | 'purple' | 'green'> = {
  appraisal: 'slate', planning: 'amber', 'pre-construction': 'blue',
  construction: 'red', 'fit-out': 'purple', sales: 'blue', complete: 'green',
};

function overallProgress(project: Project): number {
  const allTasks = project.timeline.phases.flatMap(ph => ph.tasks);
  if (!allTasks.length) return 0;
  const complete = allTasks.filter(t => t.status === 'complete').length;
  return Math.round((complete / allTasks.length) * 100);
}

function openRisks(project: Project) {
  return project.risks.filter(r => r.status === 'open').length;
}

function conditionsDue(project: Project) {
  return project.planning.conditions.filter(
    c => c.status === 'open' || c.status === 'submitted'
  ).length;
}

export default function Dashboard() {
  const { projects } = useProjectStore();
  const activeProject = useActiveProject();

  // Portfolio KPIs
  const allSummaries = projects.map(p => calcAppraisalSummary(p.appraisal));
  const totalGDV    = allSummaries.reduce((s, a) => s + a.gdv, 0);
  const totalProfit = allSummaries.reduce((s, a) => s + a.profit, 0);
  const avgMargin   = totalGDV > 0 ? totalProfit / totalGDV : 0;
  const activeCount = projects.filter(p => p.status !== 'complete').length;

  if (!activeProject) return null;
  const summary = calcAppraisalSummary(activeProject.appraisal);
  const progress = overallProgress(activeProject);
  const totalBudget = activeProject.qs.packages.reduce((s, wp) => s + wp.budgetCost, 0);
  const totalActual = activeProject.qs.packages.reduce((s, wp) => s + wp.actualCost, 0);
  const qsProgress = totalBudget > 0 ? Math.round(activeProject.qs.packages.reduce((s, wp) => s + wp.percentComplete * wp.budgetCost, 0) / totalBudget) : 0;

  // S106 outstanding
  const s106Outstanding = activeProject.planning.s106
    .filter(s => s.status !== 'paid')
    .reduce((t, s) => t + s.amount, 0);

  // Open conditions
  const openConditions = activeProject.planning.conditions.filter(c => c.status === 'open' || c.status === 'submitted');

  // Recent milestones
  const allMilestones = activeProject.timeline.phases.flatMap(ph =>
    ph.milestones.map(m => ({ ...m, phase: ph.name }))
  );
  const upcomingMilestones = allMilestones
    .filter(m => !m.achieved)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Portfolio KPIs */}
      <div>
        <SectionTitle>Portfolio Overview</SectionTitle>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total GDV"
            value={formatCurrency(totalGDV, true)}
            sub={`${projects.length} project${projects.length !== 1 ? 's' : ''}`}
            icon={<Building2 size={20} />}
            colour="bg-brand-50 text-brand-600"
          />
          <StatCard
            label="Total Profit"
            value={formatCurrency(totalProfit, true)}
            sub={`Avg margin ${formatPct(avgMargin)}`}
            icon={<PoundSterling size={20} />}
            colour="bg-emerald-50 text-emerald-600"
          />
          <StatCard
            label="Active Projects"
            value={String(activeCount)}
            sub="Currently in progress"
            icon={<HardHat size={20} />}
            colour="bg-orange-50 text-orange-600"
          />
          <StatCard
            label="Open Risks"
            value={String(projects.reduce((s, p) => s + openRisks(p), 0))}
            sub="Across all projects"
            icon={<AlertTriangle size={20} />}
            colour="bg-red-50 text-red-500"
          />
        </div>
      </div>

      {/* Active Project Snapshot */}
      <div>
        <SectionTitle>{activeProject.name} — Snapshot</SectionTitle>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Financial */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <PoundSterling size={16} className="text-brand-600" />
                <span className="font-semibold text-slate-800 text-sm">Financial Summary</span>
              </div>
            </CardHeader>
            <CardBody>
              <div className="space-y-3">
                {[
                  { label: 'GDV',         value: formatCurrency(summary.gdv, true)       },
                  { label: 'Total Cost',   value: formatCurrency(summary.totalCost, true) },
                  { label: 'Profit',       value: formatCurrency(summary.profit, true), highlight: true },
                  { label: 'Margin (GDV)', value: formatPct(summary.profitOnGdvPct) },
                  { label: 'Margin (Cost)',value: formatPct(summary.profitOnCostPct) },
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center">
                    <span className="text-xs text-slate-500">{row.label}</span>
                    <span className={`text-sm font-semibold ${row.highlight ? 'text-emerald-600' : 'text-slate-800'}`}>
                      {row.value}
                    </span>
                  </div>
                ))}
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                    summary.viability === 'strong'   ? 'bg-emerald-100 text-emerald-700' :
                    summary.viability === 'marginal' ? 'bg-amber-100 text-amber-700' :
                                                       'bg-red-100 text-red-700'
                  }`}>
                    {summary.viability === 'strong' ? '✓ Strong Viability' : summary.viability === 'marginal' ? '⚠ Marginal Viability' : '✗ Unviable'}
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Programme Progress */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CalendarCheck size={16} className="text-purple-600" />
                <span className="font-semibold text-slate-800 text-sm">Programme Progress</span>
              </div>
            </CardHeader>
            <CardBody>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-1.5">
                    <span className="text-xs text-slate-500">Overall</span>
                    <span className="text-xs font-semibold text-slate-700">{progress}%</span>
                  </div>
                  <ProgressBar value={progress} colour="bg-purple-500" size="md" />
                </div>
                {activeProject.timeline.phases.map(ph => {
                  const tasks = ph.tasks;
                  const done = tasks.filter(t => t.status === 'complete').length;
                  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
                  return (
                    <div key={ph.id}>
                      <div className="flex justify-between mb-1">
                        <span className="text-xs text-slate-500">{ph.name}</span>
                        <span className="text-xs text-slate-500">{done}/{tasks.length}</span>
                      </div>
                      <ProgressBar value={pct} colour="" size="sm" />
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          {/* Build Cost Spend */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <HardHat size={16} className="text-orange-500" />
                <span className="font-semibold text-slate-800 text-sm">Build Cost Tracker</span>
              </div>
            </CardHeader>
            <CardBody>
              <div className="space-y-3">
                <div className="text-center py-2">
                  <p className="text-2xl font-bold text-slate-900">{formatCurrency(totalActual, true)}</p>
                  <p className="text-xs text-slate-500">spent of {formatCurrency(totalBudget, true)} budget</p>
                  <div className="mt-3">
                    <ProgressBar value={totalActual} max={totalBudget} colour="bg-orange-400" size="md" showLabel />
                  </div>
                </div>
                <div className="pt-2 space-y-2">
                  {activeProject.qs.packages.slice(0, 5).map(wp => (
                    <div key={wp.id}>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-xs text-slate-500 truncate">{wp.category}</span>
                        <span className="text-xs text-slate-500 ml-2">{wp.percentComplete}%</span>
                      </div>
                      <ProgressBar value={wp.percentComplete} colour="bg-orange-300" size="sm" />
                    </div>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Alerts + Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Alerts */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-500" />
                <span className="font-semibold text-slate-800 text-sm">Action Items</span>
              </div>
            </div>
          </CardHeader>
          <CardBody className="space-y-2">
            {openConditions.slice(0, 4).map(c => (
              <div key={c.id} className="flex items-start gap-2.5 p-2.5 bg-amber-50 rounded-lg">
                <Clock size={14} className="text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-700">Condition #{c.number} — {c.trigger}</p>
                  <p className="text-xs text-slate-500 line-clamp-1">{c.description}</p>
                  {c.deadline && <p className="text-xs text-amber-600 font-medium mt-0.5">Due: {formatDate(c.deadline)}</p>}
                </div>
              </div>
            ))}
            {s106Outstanding > 0 && (
              <div className="flex items-start gap-2.5 p-2.5 bg-red-50 rounded-lg">
                <PoundSterling size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-700">S106 Outstanding</p>
                  <p className="text-xs text-red-600 font-medium">{formatCurrency(s106Outstanding)} due</p>
                </div>
              </div>
            )}
            {openRisks(activeProject) > 0 && (
              <div className="flex items-start gap-2.5 p-2.5 bg-red-50 rounded-lg">
                <AlertTriangle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-700">{openRisks(activeProject)} Open Risks</p>
                  <p className="text-xs text-slate-500">Review risk register</p>
                </div>
              </div>
            )}
            {openConditions.length === 0 && s106Outstanding === 0 && openRisks(activeProject) === 0 && (
              <div className="flex items-center gap-2 text-emerald-600 py-2">
                <CheckCircle2 size={16} />
                <span className="text-sm font-medium">No outstanding action items</span>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Upcoming Milestones */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-brand-600" />
              <span className="font-semibold text-slate-800 text-sm">Upcoming Milestones</span>
            </div>
          </CardHeader>
          <CardBody>
            {upcomingMilestones.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 py-2">
                <CheckCircle2 size={16} />
                <span className="text-sm font-medium">All milestones achieved!</span>
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingMilestones.map(m => (
                  <div key={m.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 hover:border-brand-200 hover:bg-brand-50/30 transition-colors">
                    <div className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.phase}</p>
                    </div>
                    <span className="text-xs font-medium text-brand-700 flex-shrink-0">{formatDate(m.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* All Projects Table */}
      <div>
        <SectionTitle>All Projects</SectionTitle>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Project', 'Status', 'GDV', 'Profit', 'Margin', 'Progress', 'Target PC'].map(h => (
                    <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projects.map(p => {
                  const s = calcAppraisalSummary(p.appraisal);
                  const prog = overallProgress(p);
                  return (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-400 truncate max-w-[180px]">{p.address}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_COLOUR[p.status]}>{p.status.replace('-', ' ')}</Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">{formatCurrency(s.gdv, true)}</td>
                      <td className="px-4 py-3 font-mono text-emerald-600 font-medium">{formatCurrency(s.profit, true)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-sm font-semibold ${s.viability === 'strong' ? 'text-emerald-600' : s.viability === 'marginal' ? 'text-amber-600' : 'text-red-500'}`}>
                          {formatPct(s.profitOnGdvPct)}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-[100px]">
                        <ProgressBar value={prog} size="sm" colour="bg-brand-400" />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.targetCompletionDate)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
