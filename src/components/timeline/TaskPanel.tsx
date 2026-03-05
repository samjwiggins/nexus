import React from 'react';
import { X, Trash2 } from 'lucide-react';
import { ProgrammeTask, ProgrammeTaskStatus, ProgrammeTaskType, ProgrammePhase } from '../../types';
import { Button, Input, Badge } from '../ui';

interface Props {
  task: ProgrammeTask;
  allTasks: ProgrammeTask[];
  phases: ProgrammePhase[];
  onSave: (updated: ProgrammeTask) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const STATUS_OPTIONS: { value: ProgrammeTaskStatus; label: string }[] = [
  { value: 'not-started', label: 'Not Started' },
  { value: 'in-progress',  label: 'In Progress' },
  { value: 'complete',     label: 'Complete' },
  { value: 'delayed',      label: 'Delayed' },
  { value: 'blocked',      label: 'Blocked' },
];

const TYPE_OPTIONS: { value: ProgrammeTaskType; label: string }[] = [
  { value: 'task',      label: 'Task' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'decision',  label: 'Decision Gate' },
];

const STATUS_COLOURS: Record<ProgrammeTaskStatus, string> = {
  'not-started': 'bg-slate-200 text-slate-700',
  'in-progress': 'bg-orange-100 text-orange-700',
  'complete':    'bg-emerald-100 text-emerald-700',
  'delayed':     'bg-red-100 text-red-700',
  'blocked':     'bg-purple-100 text-purple-700',
};

export default function TaskPanel({ task, allTasks, phases, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = React.useState<ProgrammeTask>({ ...task });

  // Reset draft when the task prop changes
  React.useEffect(() => { setDraft({ ...task }); }, [task.id]);

  function patch<K extends keyof ProgrammeTask>(key: K, value: ProgrammeTask[K]) {
    setDraft(d => ({ ...d, [key]: value }));
  }

  const potentialDeps = allTasks.filter(t => t.id !== draft.id);

  function addDep(id: string) {
    if (!draft.dependsOn.includes(id)) {
      patch('dependsOn', [...draft.dependsOn, id]);
    }
  }

  function removeDep(id: string) {
    patch('dependsOn', draft.dependsOn.filter(d => d !== id));
  }

  const phase = phases.find(ph => ph.id === draft.phaseId);

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 w-80 flex-shrink-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
        <div>
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Edit Task</p>
          {phase && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="w-2 h-2 rounded-sm" style={{ background: phase.colour }} />
              <span className="text-xs text-slate-600">{phase.name}</span>
            </div>
          )}
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 text-slate-500"><X size={16} /></button>
      </div>

      {/* Body — scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Name</label>
          <Input
            value={draft.name}
            onChange={e => patch('name', e.target.value)}
            className="w-full text-sm"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
          <textarea
            value={draft.description}
            onChange={e => patch('description', e.target.value)}
            rows={2}
            className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
          />
        </div>

        {/* Type + Status */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
            <select
              value={draft.type}
              onChange={e => patch('type', e.target.value as ProgrammeTaskType)}
              className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
            <select
              value={draft.status}
              onChange={e => patch('status', e.target.value as ProgrammeTaskStatus)}
              className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        {/* Status badge preview */}
        <div>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLOURS[draft.status]}`}>
            {STATUS_OPTIONS.find(o => o.value === draft.status)?.label}
          </span>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date</label>
            <input
              type="date"
              value={draft.startDate}
              onChange={e => patch('startDate', e.target.value)}
              className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">End Date</label>
            <input
              type="date"
              value={draft.endDate}
              onChange={e => patch('endDate', e.target.value)}
              className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* % Complete */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            % Complete — <span className="text-brand-600 font-bold">{draft.percentComplete}%</span>
          </label>
          <input
            type="range" min={0} max={100} step={5}
            value={draft.percentComplete}
            onChange={e => patch('percentComplete', Number(e.target.value))}
            className="w-full accent-brand-600"
          />
        </div>

        {/* Assignee */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Assignee</label>
          <Input
            value={draft.assignee}
            onChange={e => patch('assignee', e.target.value)}
            className="w-full text-sm"
          />
        </div>

        {/* Critical path */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.isCritical}
            onChange={e => patch('isCritical', e.target.checked)}
            className="accent-red-500"
          />
          <span className="text-xs font-semibold text-slate-600">Critical Path</span>
          {draft.isCritical && <span className="w-2 h-2 rounded-full bg-red-500" />}
        </label>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
          <textarea
            value={draft.notes}
            onChange={e => patch('notes', e.target.value)}
            rows={2}
            className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
          />
        </div>

        {/* Dependencies */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Predecessors (Finish-to-Start)</label>
          <div className="space-y-1 mb-2">
            {draft.dependsOn.map(depId => {
              const dep = allTasks.find(t => t.id === depId);
              return dep ? (
                <div key={depId} className="flex items-center justify-between text-xs bg-slate-100 rounded px-2 py-1">
                  <span className="truncate text-slate-700">{dep.name}</span>
                  <button onClick={() => removeDep(depId)} className="text-slate-400 hover:text-red-500 ml-2 flex-shrink-0"><X size={12} /></button>
                </div>
              ) : null;
            })}
          </div>
          <select
            defaultValue=""
            onChange={e => { if (e.target.value) { addDep(e.target.value); e.target.value = ''; } }}
            className="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">+ Add predecessor…</option>
            {potentialDeps.filter(t => !draft.dependsOn.includes(t.id)).map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Footer actions */}
      <div className="border-t border-slate-200 px-4 py-3 flex items-center gap-2">
        <Button
          onClick={() => onSave(draft)}
          className="flex-1 bg-brand-600 hover:bg-brand-700 text-white text-sm py-2"
        >
          Save Changes
        </Button>
        <button
          onClick={() => { if (confirm('Delete this task?')) onDelete(task.id); }}
          className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 transition-colors"
          title="Delete task"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
