import React, { useMemo, useRef, useState } from 'react';
import { BarChart2, GitFork, Activity, ChevronRight, ChevronDown, Plus, AlertTriangle, CheckCircle2, Clock, Circle, Zap } from 'lucide-react';
import { useProjectStore, useActiveProject } from '../../store/projectStore';
import { ProgrammeTask, ProgrammePhase, ProgrammeTaskStatus, GateStatus } from '../../types';
import { Card, CardHeader, CardBody, Badge } from '../ui';
import TaskPanel from './TaskPanel';
import GateModal from './GateModal';

// ─── Layout constants ──────────────────────────────────────────────────────────
const MONTH_W   = 88;   // px per month column
const TASK_H    = 40;   // px per task row
const PHASE_H   = 34;   // px per phase header row
const LEFT_W    = 256;  // px label column
const GATE_BAND = 48;   // px gate row height (rendered in phase band)

// ─── Colour helpers ────────────────────────────────────────────────────────────
const STATUS_BAR: Record<ProgrammeTaskStatus, string> = {
  'complete':    '#10b981',
  'in-progress': '#f97316',
  'not-started': '#e2e8f0',
  'delayed':     '#ef4444',
  'blocked':     '#a855f7',
};

const GATE_FILL: Record<GateStatus, string> = {
  pending:    '#fbbf24',
  'in-review':'#3b82f6',
  passed:     '#10b981',
  failed:     '#ef4444',
};

// ─── Date helpers ──────────────────────────────────────────────────────────────
function dateToX(dateStr: string, rangeStart: Date): number {
  const d = new Date(dateStr);
  const msPerPx = 1000 * 60 * 60 * 24 * 30.4375 / MONTH_W; // approximate
  return (d.getTime() - rangeStart.getTime()) / msPerPx;
}

function buildMonthRange(tasks: ProgrammeTask[]): Date[] {
  if (!tasks.length) return [];
  const all = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
  const minD = new Date(Math.min(...all.map(d => d.getTime())));
  const maxD = new Date(Math.max(...all.map(d => d.getTime())));
  const start = new Date(minD.getFullYear(), minD.getMonth(), 1);
  const end   = new Date(maxD.getFullYear(), maxD.getMonth() + 2, 1);
  const months: Date[] = [];
  let cur = new Date(start);
  while (cur < end) {
    months.push(new Date(cur));
    cur.setMonth(cur.getMonth() + 1);
  }
  return months;
}

function uuid() { return `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

// ─── Main component ────────────────────────────────────────────────────────────
type View = 'gantt' | 'flow' | 'health';

export default function Programme() {
  const project   = useActiveProject();
  const { updateProject } = useProjectStore();
  const [view, setView]   = useState<View>('gantt');
  const [selectedTaskId, setSelectedTaskId]   = useState<string | null>(null);
  const [selectedGateId, setSelectedGateId]   = useState<string | null>(null);
  const [collapsed, setCollapsed]             = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!project) return null;
  const p = project;

  if (!p.programme) {
    return <div className="text-slate-400 text-center py-20 text-sm">No programme data. Add a programme to this project.</div>;
  }
  // Capture as non-optional const so TypeScript narrows correctly inside closures
  const programme = p.programme;
  const { phases, tasks } = programme;

  // Sorted phases
  const sortedPhases = [...phases].sort((a, b) => a.order - b.order);

  // Months range
  const months = useMemo(() => buildMonthRange(tasks), [tasks]);
  const rangeStart = months.length ? months[0] : new Date();
  const totalW = months.length * MONTH_W;

  // Today X position
  const todayX = dateToX(new Date().toISOString().slice(0, 10), rangeStart);

  // Derive task rows per phase (gates rendered inline at their date)
  function phaseTasks(phaseId: string) {
    return tasks.filter(t => t.phaseId === phaseId);
  }

  // Task lookup map
  const taskMap = useMemo(() => {
    const m: Record<string, ProgrammeTask> = {};
    tasks.forEach(t => { m[t.id] = t; });
    return m;
  }, [tasks]);

  // ── Mutations ──────────────────────────────────────────────────────────────
  function saveTask(updated: ProgrammeTask) {
    const newTasks = tasks.map(t => t.id === updated.id ? updated : t);
    updateProject({ ...p, programme: { ...programme, tasks: newTasks } });
    setSelectedTaskId(null);
    setSelectedGateId(null);
  }

  function deleteTask(id: string) {
    const newTasks = tasks.filter(t => t.id !== id).map(t => ({
      ...t,
      dependsOn: t.dependsOn.filter(d => d !== id),
    }));
    updateProject({ ...p, programme: { ...programme, tasks: newTasks } });
    setSelectedTaskId(null);
  }

  function addTask(phaseId: string) {
    const phaseTasks = tasks.filter(t => t.phaseId === phaseId);
    const lastDate = phaseTasks.length
      ? phaseTasks.reduce((latest, t) => t.endDate > latest ? t.endDate : latest, phaseTasks[0].endDate)
      : new Date().toISOString().slice(0, 10);
    const startD = new Date(lastDate);
    const endD = new Date(startD); endD.setMonth(endD.getMonth() + 1);
    const newTask: ProgrammeTask = {
      id: uuid(), phaseId, name: 'New Task', description: '',
      startDate: startD.toISOString().slice(0, 10),
      endDate: endD.toISOString().slice(0, 10),
      status: 'not-started', type: 'task',
      dependsOn: [], isCritical: false, assignee: '', notes: '', percentComplete: 0,
    };
    updateProject({ ...p, programme: { ...programme, tasks: [...tasks, newTask] } });
    setSelectedTaskId(newTask.id);
  }

  function togglePhase(phaseId: string) {
    setCollapsed(c => ({ ...c, [phaseId]: !c[phaseId] }));
  }

  // ── Selected task / gate ───────────────────────────────────────────────────
  const selectedTask = selectedTaskId ? taskMap[selectedTaskId] : null;
  const selectedGate = selectedGateId ? taskMap[selectedGateId] : null;

  // ── Health stats ───────────────────────────────────────────────────────────
  const allTasks  = tasks.filter(t => t.type !== 'decision');
  const gates     = tasks.filter(t => t.type === 'decision');
  const complete  = allTasks.filter(t => t.status === 'complete').length;
  const inProg    = allTasks.filter(t => t.status === 'in-progress').length;
  const delayed   = allTasks.filter(t => t.status === 'delayed').length;
  const blocked   = allTasks.filter(t => t.status === 'blocked').length;
  const critTasks = allTasks.filter(t => t.isCritical);
  const critDone  = critTasks.filter(t => t.status === 'complete').length;
  const pctComplete = allTasks.length ? Math.round((complete / allTasks.length) * 100) : 0;

  // Upcoming gates (not yet passed)
  const upcomingGates = gates
    .filter(g => g.gateStatus !== 'passed')
    .sort((a, b) => a.endDate.localeCompare(b.endDate))
    .slice(0, 4);

  const tabs: { id: View; label: string; icon: React.ReactNode }[] = [
    { id: 'gantt',  label: 'Gantt',   icon: <BarChart2 size={14} /> },
    { id: 'flow',   label: 'Flow',    icon: <GitFork size={14} />   },
    { id: 'health', label: 'Health',  icon: <Activity size={14} />  },
  ];

  // ── Gantt row Y calculations ───────────────────────────────────────────────
  // Used for SVG arrows
  interface RowInfo { id: string; y: number; }
  const rowInfos = useMemo<RowInfo[]>(() => {
    let y = 0;
    const rows: RowInfo[] = [];
    for (const phase of sortedPhases) {
      y += PHASE_H; // phase header
      if (!collapsed[phase.id]) {
        for (const task of tasks.filter(t => t.phaseId === phase.id)) {
          rows.push({ id: task.id, y: y + TASK_H / 2 });
          y += TASK_H;
        }
      }
    }
    return rows;
  }, [sortedPhases, tasks, collapsed]);

  const rowY = (id: string) => rowInfos.find(r => r.id === id)?.y ?? 0;
  const totalGanttH = rowInfos.length > 0
    ? (rowInfos[rowInfos.length - 1]?.y ?? 0) + TASK_H / 2 + 8
    : 200;

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 space-y-4 overflow-y-auto p-1">

        {/* View tabs + Add task */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setView(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  view === t.id ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.icon}{t.label}
              </button>
            ))}
          </div>
          {/* Overall progress */}
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pctComplete}%` }} />
              </div>
              <span className="font-semibold text-slate-700">{pctComplete}%</span>
            </div>
            {delayed > 0 && <span className="text-red-500 font-medium">{delayed} delayed</span>}
            {blocked > 0 && <span className="text-purple-600 font-medium">{blocked} blocked</span>}
          </div>
        </div>

        {/* ── GANTT VIEW ─────────────────────────────────────────────────── */}
        {view === 'gantt' && (
          <Card className="overflow-hidden">
            <div className="flex" style={{ minHeight: 400 }}>
              {/* Left label column — sticky */}
              <div className="flex-shrink-0 border-r border-slate-200 bg-white z-10" style={{ width: LEFT_W }}>
                {/* Header spacer */}
                <div className="border-b border-slate-200 bg-slate-50" style={{ height: 40 }}>
                  <span className="text-xs font-semibold text-slate-500 px-4 flex items-center h-full">Phase / Task</span>
                </div>
                {sortedPhases.map(phase => {
                  const ptasks = phaseTasks(phase.id);
                  const isCollapsed = !!collapsed[phase.id];
                  return (
                    <React.Fragment key={phase.id}>
                      {/* Phase header label */}
                      <div
                        className="flex items-center gap-2 px-3 border-b border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 select-none"
                        style={{ height: PHASE_H }}
                        onClick={() => togglePhase(phase.id)}
                      >
                        <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: phase.colour }} />
                        <span className="text-xs font-bold text-slate-700 truncate flex-1">{phase.name}</span>
                        <button
                          onClick={e => { e.stopPropagation(); addTask(phase.id); }}
                          className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-brand-600 transition-colors flex-shrink-0"
                          title="Add task"
                        >
                          <Plus size={12} />
                        </button>
                        <span className="text-slate-400 flex-shrink-0">
                          {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                        </span>
                      </div>
                      {/* Task labels */}
                      {!isCollapsed && ptasks.map(task => {
                        const isGate = task.type === 'decision';
                        const isSelected = selectedTaskId === task.id || selectedGateId === task.id;
                        return (
                          <div
                            key={task.id}
                            className={`flex items-center gap-2 px-4 border-b border-slate-100 cursor-pointer transition-colors ${
                              isSelected ? 'bg-brand-50 border-brand-200' : 'hover:bg-slate-50'
                            }`}
                            style={{ height: TASK_H }}
                            onClick={() => isGate ? setSelectedGateId(task.id) : setSelectedTaskId(task.id)}
                          >
                            {/* Status dot */}
                            <div
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ background: STATUS_BAR[task.status] }}
                            />
                            {isGate && (
                              <div
                                className="w-3 h-3 rotate-45 flex-shrink-0 rounded-sm"
                                style={{ background: GATE_FILL[task.gateStatus ?? 'pending'] }}
                              />
                            )}
                            <span className={`text-xs truncate flex-1 ${
                              task.status === 'complete' ? 'text-slate-400 line-through' :
                              isGate ? 'text-slate-800 font-semibold' : 'text-slate-700'
                            }`}>
                              {task.name}
                            </span>
                            {task.isCritical && <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" title="Critical path" />}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Right scrollable area */}
              <div className="flex-1 overflow-x-auto" ref={scrollRef}>
                <div style={{ width: Math.max(totalW, 600), position: 'relative' }}>

                  {/* Month headers */}
                  <div className="flex border-b border-slate-200 bg-slate-50 sticky top-0 z-10" style={{ height: 40 }}>
                    {months.map(m => (
                      <div
                        key={m.toISOString()}
                        className="flex-shrink-0 text-center text-xs text-slate-500 border-r border-slate-100 flex items-center justify-center"
                        style={{ width: MONTH_W }}
                      >
                        {m.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}
                      </div>
                    ))}
                  </div>

                  {/* Grid + bars */}
                  <div style={{ position: 'relative', minHeight: totalGanttH }}>
                    {/* Vertical month grid lines */}
                    {months.map((m, i) => (
                      <div key={m.toISOString()} className="absolute top-0 bottom-0 border-r border-slate-100 pointer-events-none" style={{ left: i * MONTH_W, width: MONTH_W }} />
                    ))}

                    {/* Today line */}
                    {todayX >= 0 && todayX <= totalW && (
                      <div className="absolute top-0 bottom-0 z-20 pointer-events-none" style={{ left: todayX }}>
                        <div className="w-px h-full border-l-2 border-dashed border-red-400" />
                        <div className="absolute top-0 left-0 -translate-x-1/2 bg-red-400 text-white text-xs px-1 py-0.5 rounded whitespace-nowrap" style={{ fontSize: 10 }}>Today</div>
                      </div>
                    )}

                    {/* Phase rows + task bars */}
                    {sortedPhases.map(phase => {
                      const ptasks = phaseTasks(phase.id);
                      const isCollapsed = !!collapsed[phase.id];
                      // Phase span bar (background)
                      const phaseDates = ptasks.flatMap(t => [t.startDate, t.endDate]);
                      const phStart = phaseDates.length ? phaseDates.reduce((a, b) => a < b ? a : b) : '';
                      const phEnd   = phaseDates.length ? phaseDates.reduce((a, b) => a > b ? a : b) : '';
                      const phX1 = phStart ? dateToX(phStart, rangeStart) : 0;
                      const phX2 = phEnd   ? dateToX(phEnd,   rangeStart) : 0;
                      return (
                        <React.Fragment key={phase.id}>
                          {/* Phase header row */}
                          <div className="border-b border-slate-200 bg-slate-50 relative" style={{ height: PHASE_H }}>
                            {phStart && (
                              <div
                                className="absolute top-1/2 -translate-y-1/2 rounded opacity-20 pointer-events-none"
                                style={{ left: phX1, width: Math.max(0, phX2 - phX1), height: 16, background: phase.colour }}
                              />
                            )}
                          </div>
                          {/* Task bar rows */}
                          {!isCollapsed && ptasks.map(task => {
                            const x1 = dateToX(task.startDate, rangeStart);
                            const x2 = dateToX(task.endDate, rangeStart);
                            const barW = Math.max(4, x2 - x1);
                            const isGate = task.type === 'decision';
                            const gateX = (x1 + x2) / 2;
                            const isSelected = selectedTaskId === task.id || selectedGateId === task.id;
                            const barColour = isGate
                              ? GATE_FILL[task.gateStatus ?? 'pending']
                              : STATUS_BAR[task.status];

                            return (
                              <div
                                key={task.id}
                                className={`relative border-b border-slate-100 cursor-pointer transition-colors ${isSelected ? 'bg-brand-50/30' : 'hover:bg-slate-50/50'}`}
                                style={{ height: TASK_H }}
                                onClick={() => isGate ? setSelectedGateId(task.id) : setSelectedTaskId(task.id)}
                              >
                                {isGate ? (
                                  /* Diamond for gate */
                                  <div
                                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rotate-45 rounded-sm shadow-sm cursor-pointer hover:scale-110 transition-transform"
                                    style={{ left: gateX, background: barColour }}
                                    title={task.name}
                                  />
                                ) : (
                                  /* Task bar */
                                  <div
                                    className="absolute top-1/2 -translate-y-1/2 rounded flex items-center overflow-hidden"
                                    style={{ left: x1, width: barW, height: 22, background: barColour }}
                                  >
                                    {/* Progress fill for in-progress */}
                                    {task.status === 'in-progress' && task.percentComplete > 0 && (
                                      <div
                                        className="absolute left-0 top-0 bottom-0 rounded bg-orange-600 opacity-60"
                                        style={{ width: `${task.percentComplete}%` }}
                                      />
                                    )}
                                    {barW > 40 && (
                                      <span className="relative z-10 text-xs px-1.5 truncate" style={{
                                        color: task.status === 'not-started' ? '#94a3b8' : 'white',
                                        fontSize: 10,
                                      }}>
                                        {task.name}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}

                    {/* SVG dependency arrows overlay */}
                    <svg
                      style={{ position: 'absolute', top: 0, left: 0, width: totalW, height: totalGanttH, pointerEvents: 'none', overflow: 'visible' }}
                    >
                      <defs>
                        <marker id="arrow-normal" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                          <path d="M0,0 L0,6 L6,3 z" fill="#94a3b8" />
                        </marker>
                        <marker id="arrow-critical" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                          <path d="M0,0 L0,6 L6,3 z" fill="#ef4444" />
                        </marker>
                      </defs>
                      {tasks.flatMap(task => {
                        if (!task.dependsOn.length) return [];
                        const taskX2 = dateToX(task.startDate, rangeStart);
                        const taskY  = rowY(task.id);
                        if (!taskY) return [];
                        return task.dependsOn.map(predId => {
                          const pred = taskMap[predId];
                          if (!pred) return null;
                          const predX = dateToX(pred.endDate, rangeStart);
                          const predY = rowY(predId);
                          if (!predY || !taskY) return null;
                          const isCritical = task.isCritical && pred.isCritical;
                          const colour = isCritical ? '#ef4444' : '#94a3b8';
                          const mid = (predX + taskX2) / 2;
                          return (
                            <path
                              key={`${predId}->${task.id}`}
                              d={`M ${predX},${predY} C ${mid},${predY} ${mid},${taskY} ${taskX2},${taskY}`}
                              fill="none"
                              stroke={colour}
                              strokeWidth={isCritical ? 1.5 : 1}
                              strokeDasharray={isCritical ? undefined : '4 3'}
                              opacity={0.6}
                              markerEnd={isCritical ? 'url(#arrow-critical)' : 'url(#arrow-normal)'}
                            />
                          );
                        }).filter(Boolean);
                      })}
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* ── FLOW VIEW ──────────────────────────────────────────────────── */}
        {view === 'flow' && (
          <div className="space-y-3">
            {sortedPhases.map(phase => {
              const ptasks = tasks.filter(t => t.phaseId === phase.id);
              if (!ptasks.length) return null;
              return (
                <Card key={phase.id} style={{ borderLeft: `4px solid ${phase.colour}` }}>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-sm" style={{ background: phase.colour }} />
                      <span className="text-sm font-bold text-slate-800">{phase.name}</span>
                      <span className="text-xs text-slate-400 ml-auto">{ptasks.filter(t => t.status === 'complete').length}/{ptasks.length} complete</span>
                    </div>
                  </CardHeader>
                  <CardBody className="overflow-x-auto pb-4">
                    <div className="flex items-center gap-3 min-w-max">
                      {ptasks.map((task, i) => {
                        const isGate = task.type === 'decision';
                        const gateStatus = task.gateStatus ?? 'pending';
                        return (
                          <React.Fragment key={task.id}>
                            {/* Arrow from previous */}
                            {i > 0 && (
                              <div className="flex items-center flex-shrink-0">
                                <div className={`h-px w-6 ${task.dependsOn.length ? 'bg-slate-300' : 'bg-transparent'}`} />
                                {task.dependsOn.length > 0 && <ChevronRight size={14} className="text-slate-400 -ml-2" />}
                              </div>
                            )}
                            {/* Task card */}
                            {isGate ? (
                              <button
                                onClick={() => setSelectedGateId(task.id)}
                                className="flex flex-col items-center gap-1.5 p-0 bg-transparent border-0 cursor-pointer group flex-shrink-0"
                              >
                                <div
                                  className="w-10 h-10 rotate-45 rounded shadow-md group-hover:scale-110 transition-transform"
                                  style={{ background: GATE_FILL[gateStatus] }}
                                />
                                <span className="text-xs font-semibold text-slate-700 text-center max-w-20 leading-tight">{task.name.replace('◆ ', '')}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                  gateStatus === 'passed' ? 'bg-emerald-100 text-emerald-700' :
                                  gateStatus === 'failed' ? 'bg-red-100 text-red-700' :
                                  gateStatus === 'in-review' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                                }`}>
                                  {gateStatus}
                                </span>
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedTaskId(task.id)}
                                className={`flex-shrink-0 w-40 text-left rounded-xl border-2 p-3 cursor-pointer transition-all shadow-sm hover:shadow-md ${
                                  task.status === 'complete'    ? 'border-emerald-300 bg-emerald-50' :
                                  task.status === 'in-progress' ? 'border-orange-300 bg-orange-50' :
                                  task.status === 'delayed'     ? 'border-red-300 bg-red-50' :
                                  task.status === 'blocked'     ? 'border-purple-300 bg-purple-50' :
                                  'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <p className="text-xs font-semibold text-slate-800 truncate mb-1">{task.name}</p>
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-slate-500">{task.percentComplete}%</span>
                                  {task.isCritical && <span className="w-2 h-2 rounded-full bg-red-500" title="Critical" />}
                                </div>
                                <div className="mt-1.5 h-1 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${task.percentComplete}%`, background: STATUS_BAR[task.status] }}
                                  />
                                </div>
                                {task.assignee && <p className="text-xs text-slate-400 mt-1 truncate">{task.assignee}</p>}
                              </button>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── HEALTH VIEW ────────────────────────────────────────────────── */}
        {view === 'health' && (
          <div className="space-y-4">
            {/* KPI row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Tasks Complete',  value: `${complete}/${allTasks.length}`, sub: `${pctComplete}%`, colour: 'text-emerald-600' },
                { label: 'In Progress',     value: String(inProg),  sub: '',           colour: 'text-orange-500' },
                { label: 'Delayed',         value: String(delayed), sub: '',           colour: delayed > 0 ? 'text-red-500' : 'text-slate-400' },
                { label: 'Blocked',         value: String(blocked), sub: '',           colour: blocked > 0 ? 'text-purple-600' : 'text-slate-400' },
              ].map(k => (
                <Card key={k.label}>
                  <CardBody>
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className={`text-2xl font-bold mt-1 ${k.colour}`}>{k.value}</p>
                    {k.sub && <p className="text-xs text-slate-400 mt-0.5">{k.sub} complete</p>}
                  </CardBody>
                </Card>
              ))}
            </div>

            {/* Overall progress bar */}
            <Card>
              <CardBody>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-700">Overall Progress</span>
                  <span className="text-lg font-bold text-brand-600">{pctComplete}%</span>
                </div>
                <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 rounded-full transition-all" style={{ width: `${pctComplete}%` }} />
                </div>
                <div className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>0%</span>
                  <span>100%</span>
                </div>
              </CardBody>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Critical path */}
              <Card>
                <CardHeader><span className="text-sm font-semibold text-slate-700">Critical Path</span></CardHeader>
                <CardBody className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Critical tasks complete</span>
                    <span className="font-bold text-slate-900">{critDone}/{critTasks.length}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: critTasks.length ? `${(critDone / critTasks.length) * 100}%` : '0%' }} />
                  </div>
                  {critTasks.filter(t => t.status !== 'complete').slice(0, 3).map(t => (
                    <div key={t.id} className="flex items-center gap-2 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
                      <span className="text-slate-700 truncate">{t.name}</span>
                      <span className={`ml-auto flex-shrink-0 ${t.status === 'delayed' ? 'text-red-500' : 'text-slate-400'}`}>{t.percentComplete}%</span>
                    </div>
                  ))}
                </CardBody>
              </Card>

              {/* Upcoming gates */}
              <Card>
                <CardHeader><span className="text-sm font-semibold text-slate-700">Upcoming Gates</span></CardHeader>
                <CardBody className="space-y-2">
                  {upcomingGates.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-4">All gates passed!</p>
                  ) : upcomingGates.map(gate => {
                    const gs = gate.gateStatus ?? 'pending';
                    const checks = gate.gateChecks ?? [];
                    const doneChecks = checks.filter(c => c.checked).length;
                    return (
                      <button
                        key={gate.id}
                        onClick={() => setSelectedGateId(gate.id)}
                        className="w-full text-left flex items-start gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <div className="w-4 h-4 rotate-45 rounded-sm flex-shrink-0 mt-0.5" style={{ background: GATE_FILL[gs] }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{gate.name.replace('◆ ', '')}</p>
                          <p className="text-xs text-slate-400">{new Date(gate.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                        </div>
                        <span className="text-xs text-slate-500 flex-shrink-0">{doneChecks}/{checks.length}</span>
                      </button>
                    );
                  })}
                </CardBody>
              </Card>
            </div>

            {/* Phase breakdown */}
            <Card>
              <CardHeader><span className="text-sm font-semibold text-slate-700">Phase Status</span></CardHeader>
              <CardBody className="space-y-3">
                {sortedPhases.map(phase => {
                  const pt = tasks.filter(t => t.phaseId === phase.id && t.type !== 'decision');
                  if (!pt.length) return null;
                  const done = pt.filter(t => t.status === 'complete').length;
                  const pct = Math.round((done / pt.length) * 100);
                  return (
                    <div key={phase.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-sm" style={{ background: phase.colour }} />
                          <span className="font-medium text-slate-700">{phase.name}</span>
                        </div>
                        <span className="text-slate-500">{done}/{pt.length}</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: phase.colour }} />
                      </div>
                    </div>
                  );
                })}
              </CardBody>
            </Card>
          </div>
        )}
      </div>

      {/* ── Side panel (task edit) ────────────────────────────────────────── */}
      <div
        className={`transition-all duration-300 overflow-hidden flex-shrink-0 ${selectedTask ? 'w-80' : 'w-0'}`}
        style={{ minWidth: selectedTask ? 320 : 0 }}
      >
        {selectedTask && (
          <TaskPanel
            task={selectedTask}
            allTasks={tasks}
            phases={phases}
            onSave={saveTask}
            onDelete={deleteTask}
            onClose={() => setSelectedTaskId(null)}
          />
        )}
      </div>

      {/* ── Gate modal ────────────────────────────────────────────────────── */}
      {selectedGate && (
        <GateModal
          gate={selectedGate}
          onSave={saveTask}
          onClose={() => setSelectedGateId(null)}
        />
      )}
    </div>
  );
}
