import React from 'react';
import { X, CheckCircle2, XCircle, Clock, Eye } from 'lucide-react';
import { ProgrammeTask, GateStatus, GateCheck } from '../../types';
import { Button } from '../ui';

interface Props {
  gate: ProgrammeTask;
  onSave: (updated: ProgrammeTask) => void;
  onClose: () => void;
}

const GATE_COLOURS: Record<GateStatus, { bg: string; text: string; border: string; label: string }> = {
  pending:   { bg: 'bg-amber-50',   text: 'text-amber-700',  border: 'border-amber-300', label: 'Pending' },
  'in-review':{ bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-300',  label: 'In Review' },
  passed:    { bg: 'bg-emerald-50', text: 'text-emerald-700',border: 'border-emerald-300',label: 'Passed' },
  failed:    { bg: 'bg-red-50',     text: 'text-red-700',    border: 'border-red-300',   label: 'Failed' },
};

export default function GateModal({ gate, onSave, onClose }: Props) {
  const [draft, setDraft] = React.useState<ProgrammeTask>({ ...gate, gateChecks: gate.gateChecks ? [...gate.gateChecks.map(c => ({ ...c }))] : [] });

  const gateStatus = draft.gateStatus ?? 'pending';
  const colours = GATE_COLOURS[gateStatus];

  function toggleCheck(id: string) {
    setDraft(d => ({
      ...d,
      gateChecks: (d.gateChecks ?? []).map(c => c.id === id ? { ...c, checked: !c.checked } : c),
    }));
  }

  function setStatus(status: GateStatus) {
    setDraft(d => ({ ...d, gateStatus: status }));
  }

  function patchCheck(id: string, notes: string) {
    setDraft(d => ({
      ...d,
      gateChecks: (d.gateChecks ?? []).map(c => c.id === id ? { ...c, notes } : c),
    }));
  }

  const checks = draft.gateChecks ?? [];
  const requiredChecks = checks.filter(c => c.required);
  const allRequiredPassed = requiredChecks.every(c => c.checked);
  const totalChecked = checks.filter(c => c.checked).length;

  function markPassed() {
    if (!allRequiredPassed) return;
    setDraft(d => ({ ...d, gateStatus: 'passed', status: 'complete', percentComplete: 100 }));
  }

  function markFailed() {
    setDraft(d => ({ ...d, gateStatus: 'failed', status: 'delayed' }));
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) { onSave(draft); onClose(); } }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className={`px-6 py-4 border-b ${colours.border} ${colours.bg} flex items-start justify-between gap-4`}>
          <div className="flex items-start gap-3">
            {/* Gate diamond icon */}
            <div className={`w-8 h-8 rotate-45 flex-shrink-0 mt-0.5 rounded-sm ${
              gateStatus === 'passed'    ? 'bg-emerald-500' :
              gateStatus === 'failed'    ? 'bg-red-500' :
              gateStatus === 'in-review' ? 'bg-blue-500' : 'bg-amber-400'
            }`} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-0.5">Decision Gate</p>
              <h2 className="text-base font-bold text-slate-900">{draft.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">Target: {new Date(draft.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            </div>
          </div>
          <button onClick={() => { onSave(draft); onClose(); }} className="p-1 rounded hover:bg-black/10 text-slate-500 flex-shrink-0"><X size={18} /></button>
        </div>

        {/* Status selector */}
        <div className="px-6 pt-4 pb-2 flex items-center gap-2 flex-wrap border-b border-slate-100">
          {(['pending', 'in-review', 'passed', 'failed'] as GateStatus[]).map(s => {
            const c = GATE_COLOURS[s];
            return (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`text-xs font-semibold px-3 py-1 rounded-full border transition-all ${
                  gateStatus === s ? `${c.bg} ${c.text} ${c.border}` : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                }`}
              >
                {c.label}
              </button>
            );
          })}
          <span className="text-xs text-slate-400 ml-auto">{totalChecked}/{checks.length} checks</span>
        </div>

        {/* Description */}
        {draft.description && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-100">
            <p className="text-xs text-slate-600">{draft.description}</p>
          </div>
        )}

        {/* Checklist */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Gate Checklist</p>
          {checks.map(check => (
            <div key={check.id} className={`rounded-lg border p-3 transition-colors ${check.checked ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200'}`}>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={check.checked}
                  onChange={() => toggleCheck(check.id)}
                  className="mt-0.5 accent-emerald-600 w-4 h-4 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm ${check.checked ? 'text-slate-700 line-through opacity-70' : 'text-slate-800'}`}>
                      {check.label}
                    </span>
                    {check.required && (
                      <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-medium flex-shrink-0">Required</span>
                    )}
                  </div>
                  {check.checked && (
                    <input
                      type="text"
                      placeholder="Add note (optional)…"
                      value={check.notes ?? ''}
                      onChange={e => patchCheck(check.id, e.target.value)}
                      onClick={e => e.stopPropagation()}
                      className="mt-1.5 w-full text-xs border border-slate-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-400 bg-white"
                    />
                  )}
                </div>
                {check.checked
                  ? <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                  : <div className="w-4 h-4 rounded-full border-2 border-slate-300 flex-shrink-0 mt-0.5" />
                }
              </label>
            </div>
          ))}
          {checks.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-4">No checklist items for this gate.</p>
          )}
        </div>

        {/* Gate notes */}
        <div className="px-6 pb-3 border-t border-slate-100 pt-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Gate Notes</label>
          <textarea
            value={draft.notes}
            onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))}
            rows={2}
            placeholder="Decision outcome, action items…"
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
          />
        </div>

        {/* Footer */}
        <div className="px-6 pb-4 flex items-center gap-2 border-t border-slate-100 pt-3">
          <button
            onClick={markPassed}
            disabled={!allRequiredPassed}
            title={!allRequiredPassed ? 'All required checks must be ticked first' : ''}
            className={`flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors flex-1 justify-center ${
              allRequiredPassed
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 size={15} /> Mark Passed
          </button>
          <button
            onClick={markFailed}
            className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors flex-1 justify-center"
          >
            <XCircle size={15} /> Mark Failed
          </button>
          <button
            onClick={() => { onSave(draft); onClose(); }}
            className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
}
