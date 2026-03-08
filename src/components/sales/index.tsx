import React, { useState } from 'react';
import {
  Home, User, Phone, Mail, Building2, Plus, X, Check,
  ChevronRight, PoundSterling, CalendarDays, Users, TrendingUp,
} from 'lucide-react';
import { useActiveProject } from '../../store/projectStore';
import { useProjectStore } from '../../store/projectStore';
import {
  Card, CardHeader, CardBody, Badge, Button, Input, Select, StatCard, EmptyState,
} from '../ui';
import { formatCurrency } from '../../utils/formatting';
import {
  SalesUnit, UnitSaleStatus, UnitType, SalesBuyer, SalesAgent,
} from '../../types';

// ─── Config ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<UnitSaleStatus, { label: string; badge: 'slate' | 'amber' | 'blue' | 'green' | 'red'; colour: string }> = {
  available:  { label: 'Available',  badge: 'slate',  colour: 'bg-slate-100 border-slate-300 text-slate-600' },
  reserved:   { label: 'Reserved',   badge: 'amber',  colour: 'bg-amber-50 border-amber-300 text-amber-700' },
  exchanged:  { label: 'Exchanged',  badge: 'blue',   colour: 'bg-sky-50 border-sky-300 text-sky-700' },
  completed:  { label: 'Completed',  badge: 'green',  colour: 'bg-emerald-50 border-emerald-300 text-emerald-700' },
  withdrawn:  { label: 'Withdrawn',  badge: 'red',    colour: 'bg-red-50 border-red-300 text-red-500' },
};

const PIPELINE_STAGES: UnitSaleStatus[] = ['available', 'reserved', 'exchanged', 'completed'];

const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  detached: 'Detached', 'semi-detached': 'Semi-Detached', terraced: 'Terraced',
  apartment: 'Apartment', bungalow: 'Bungalow', mews: 'Mews',
};

const BLANK_BUYER: SalesBuyer = {
  name: '', email: '', phone: '', solicitorFirm: '', solicitorName: '', solicitorEmail: '', solicitorPhone: '',
};
const BLANK_AGENT: SalesAgent = { firmName: '', agentName: '', email: '', phone: '', commissionPct: 1.5 };

function blankUnit(): SalesUnit {
  return {
    id: `su-${Date.now()}`, plotRef: '', type: 'terraced', beds: 3,
    floorAreaM2: 100, askingPrice: 0, agreedPrice: null, status: 'available',
    notes: '',
  };
}

// ─── Unit Card ────────────────────────────────────────────────────────────────
function UnitCard({ unit, onClick }: { unit: SalesUnit; onClick: () => void }) {
  const cfg = STATUS_CONFIG[unit.status];
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border-2 p-4 transition-all hover:shadow-md ${cfg.colour}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className="font-bold text-slate-800 text-sm">{unit.plotRef}</p>
          <p className="text-xs text-slate-500">{UNIT_TYPE_LABELS[unit.type]} · {unit.beds}bed · {unit.floorAreaM2}m²</p>
        </div>
        <Badge variant={cfg.badge}>{cfg.label}</Badge>
      </div>

      <p className="text-base font-bold text-slate-800">
        {unit.agreedPrice ? formatCurrency(unit.agreedPrice) : formatCurrency(unit.askingPrice)}
        {unit.agreedPrice && unit.agreedPrice !== unit.askingPrice && (
          <span className="text-xs font-normal text-slate-400 ml-1">asked {formatCurrency(unit.askingPrice)}</span>
        )}
      </p>

      {unit.buyer?.name && (
        <p className="text-xs text-slate-500 mt-1 truncate flex items-center gap-1">
          <User size={10} /> {unit.buyer.name}
        </p>
      )}

      {/* Stage progress dots */}
      <div className="flex items-center gap-1.5 mt-3">
        {PIPELINE_STAGES.map(stage => {
          const stages = PIPELINE_STAGES;
          const currentIdx = stages.indexOf(unit.status);
          const stageIdx = stages.indexOf(stage);
          const done = currentIdx >= stageIdx && unit.status !== 'withdrawn';
          return (
            <div
              key={stage}
              className={`h-1.5 flex-1 rounded-full transition-all ${done ? 'bg-current opacity-80' : 'bg-black/10'}`}
            />
          );
        })}
      </div>
    </button>
  );
}

// ─── Detail / Edit Modal ──────────────────────────────────────────────────────
function UnitModal({
  unit,
  onClose,
  onSave,
  onDelete,
}: {
  unit: SalesUnit;
  onClose: () => void;
  onSave: (u: SalesUnit) => void;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState<SalesUnit>(JSON.parse(JSON.stringify(unit)));
  const [tab, setTab] = useState<'details' | 'buyer' | 'agent'>('details');

  function set<K extends keyof SalesUnit>(k: K, v: SalesUnit[K]) {
    setDraft(d => ({ ...d, [k]: v }));
  }
  function setBuyer<K extends keyof SalesBuyer>(k: K, v: string) {
    setDraft(d => ({ ...d, buyer: { ...(d.buyer ?? BLANK_BUYER), [k]: v } }));
  }
  function setAgent<K extends keyof SalesAgent>(k: K, v: string | number) {
    setDraft(d => ({ ...d, agent: { ...(d.agent ?? BLANK_AGENT), [k]: v } }));
  }

  const cfg = STATUS_CONFIG[draft.status];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center">
              <Home size={18} className="text-brand-600" />
            </div>
            <div>
              <p className="font-bold text-slate-800">{draft.plotRef || 'New Unit'}</p>
              <Badge variant={cfg.badge} size="sm">{cfg.label}</Badge>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-6">
          {(['details', 'buyer', 'agent'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors capitalize ${
                tab === t ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'buyer' ? 'Buyer & Solicitor' : t === 'agent' ? 'Agent' : 'Unit Details'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'details' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Plot Reference" value={draft.plotRef} onChange={e => set('plotRef', e.target.value)} placeholder="e.g. Plot 1" />
                <Select
                  label="Status"
                  value={draft.status}
                  onChange={e => set('status', e.target.value as UnitSaleStatus)}
                  options={Object.entries(STATUS_CONFIG).map(([k, v]) => ({ value: k, label: v.label }))}
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <Select
                  label="Unit Type"
                  value={draft.type}
                  onChange={e => set('type', e.target.value as UnitType)}
                  options={Object.entries(UNIT_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                />
                <Input label="Beds" type="number" value={String(draft.beds)} onChange={e => set('beds', Number(e.target.value))} />
                <Input label="Floor Area (m²)" type="number" value={String(draft.floorAreaM2)} onChange={e => set('floorAreaM2', Number(e.target.value))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Asking Price" prefix="£" type="number" value={String(draft.askingPrice)} onChange={e => set('askingPrice', Number(e.target.value))} />
                <Input label="Agreed Price" prefix="£" type="number" value={String(draft.agreedPrice ?? '')} placeholder="—" onChange={e => set('agreedPrice', e.target.value ? Number(e.target.value) : null)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Reservation Fee" prefix="£" type="number" value={String(draft.reservationFee ?? '')} onChange={e => set('reservationFee', e.target.value ? Number(e.target.value) : undefined)} />
                <Input label="Reservation Date" type="date" value={draft.reservationDate ?? ''} onChange={e => set('reservationDate', e.target.value || undefined)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Exchange Date" type="date" value={draft.exchangeDate ?? ''} onChange={e => set('exchangeDate', e.target.value || undefined)} />
                <Input label="Target Completion" type="date" value={draft.targetCompletionDate ?? ''} onChange={e => set('targetCompletionDate', e.target.value || undefined)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Actual Completion" type="date" value={draft.completionDate ?? ''} onChange={e => set('completionDate', e.target.value || undefined)} />
                <Input label="Move-In Date" type="date" value={draft.moveInDate ?? ''} onChange={e => set('moveInDate', e.target.value || undefined)} />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Notes</label>
                <textarea
                  rows={3}
                  className="w-full mt-1 rounded-lg border border-slate-300 text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={draft.notes ?? ''}
                  onChange={e => set('notes', e.target.value)}
                />
              </div>
            </div>
          )}

          {tab === 'buyer' && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Buyer</p>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Full Name" value={draft.buyer?.name ?? ''} onChange={e => setBuyer('name', e.target.value)} placeholder="James & Sarah Whitmore" />
                <Input label="Phone" value={draft.buyer?.phone ?? ''} onChange={e => setBuyer('phone', e.target.value)} />
              </div>
              <Input label="Email" type="email" value={draft.buyer?.email ?? ''} onChange={e => setBuyer('email', e.target.value)} />
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Buyer's Solicitor</p>
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Firm Name" value={draft.buyer?.solicitorFirm ?? ''} onChange={e => setBuyer('solicitorFirm', e.target.value)} />
                  <Input label="Solicitor Name" value={draft.buyer?.solicitorName ?? ''} onChange={e => setBuyer('solicitorName', e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Input label="Email" type="email" value={draft.buyer?.solicitorEmail ?? ''} onChange={e => setBuyer('solicitorEmail', e.target.value)} />
                  <Input label="Phone" value={draft.buyer?.solicitorPhone ?? ''} onChange={e => setBuyer('solicitorPhone', e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {tab === 'agent' && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Selling Agent</p>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Firm Name" value={draft.agent?.firmName ?? ''} onChange={e => setAgent('firmName', e.target.value)} />
                <Input label="Agent Name" value={draft.agent?.agentName ?? ''} onChange={e => setAgent('agentName', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Email" type="email" value={draft.agent?.email ?? ''} onChange={e => setAgent('email', e.target.value)} />
                <Input label="Phone" value={draft.agent?.phone ?? ''} onChange={e => setAgent('phone', e.target.value)} />
              </div>
              <Input label="Commission (%)" type="number" suffix="%" value={String(draft.agent?.commissionPct ?? 1.5)} onChange={e => setAgent('commissionPct', Number(e.target.value))} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200">
          <Button variant="danger" size="sm" onClick={() => { if (confirm('Remove this unit?')) { onDelete(draft.id); onClose(); } }}>
            Remove Unit
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
            <Button variant="primary" size="sm" icon={<Check size={14} />} onClick={() => { onSave(draft); onClose(); }}>
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function SalesTracker() {
  const project = useActiveProject();
  const { updateProject } = useProjectStore();
  const [filter, setFilter] = useState<UnitSaleStatus | 'all'>('all');
  const [selected, setSelected] = useState<SalesUnit | null>(null);
  const [addingNew, setAddingNew] = useState(false);

  if (!project) return null;
  const units = project.sales?.units ?? [];

  function saveUnit(updated: SalesUnit) {
    const exists = units.find(u => u.id === updated.id);
    const newUnits = exists ? units.map(u => u.id === updated.id ? updated : u) : [...units, updated];
    updateProject({ ...project, sales: { units: newUnits } });
  }

  function deleteUnit(id: string) {
    updateProject({ ...project, sales: { units: units.filter(u => u.id !== id) } });
  }

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const totalUnits   = units.length;
  const byStatus     = (s: UnitSaleStatus) => units.filter(u => u.status === s).length;
  const gdvTotal     = units.reduce((s, u) => s + u.askingPrice, 0);
  const gdvAchieved  = units.filter(u => u.status === 'completed').reduce((s, u) => s + (u.agreedPrice ?? u.askingPrice), 0);
  const gdvUnderOffer = units.filter(u => u.status === 'reserved' || u.status === 'exchanged')
    .reduce((s, u) => s + (u.agreedPrice ?? u.askingPrice), 0);

  // ── Pipeline totals ────────────────────────────────────────────────────────
  const pipelineCounts = PIPELINE_STAGES.map(stage => ({
    stage,
    count: byStatus(stage),
    value: units.filter(u => u.status === stage).reduce((s, u) => s + (u.agreedPrice ?? u.askingPrice), 0),
  }));

  const filtered = filter === 'all' ? units : units.filter(u => u.status === filter);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Units" value={String(totalUnits)} icon={<Home size={18} />} colour="bg-slate-100 text-slate-600" />
        <StatCard label="GDV" value={formatCurrency(gdvTotal, true)} sub="total asking" icon={<PoundSterling size={18} />} colour="bg-brand-50 text-brand-600" />
        <StatCard label="GDV Achieved" value={formatCurrency(gdvAchieved, true)} sub="completed sales" icon={<Check size={18} />} colour="bg-emerald-50 text-emerald-600" />
        <StatCard label="Under Offer" value={formatCurrency(gdvUnderOffer, true)} sub="reserved + exchanged" icon={<TrendingUp size={18} />} colour="bg-sky-50 text-sky-600" />
      </div>

      {/* Pipeline Bar */}
      <Card>
        <CardBody>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-4">Sales Pipeline</p>
          <div className="flex items-stretch gap-2">
            {pipelineCounts.map((p, i) => {
              const cfg = STATUS_CONFIG[p.stage];
              return (
                <React.Fragment key={p.stage}>
                  <button
                    onClick={() => setFilter(prev => prev === p.stage ? 'all' : p.stage)}
                    className={`flex-1 rounded-xl p-3 border-2 text-left transition-all hover:shadow-sm ${
                      filter === p.stage ? cfg.colour : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <p className="text-xl font-bold text-slate-800">{p.count}</p>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">{cfg.label}</p>
                    {p.count > 0 && (
                      <p className="text-xs text-slate-400 mt-1">{formatCurrency(p.value, true)}</p>
                    )}
                  </button>
                  {i < pipelineCounts.length - 1 && (
                    <div className="flex items-center text-slate-300">
                      <ChevronRight size={16} />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
            {/* Withdrawn */}
            <div className="w-px bg-slate-200 mx-1 self-stretch" />
            <button
              onClick={() => setFilter(prev => prev === 'withdrawn' ? 'all' : 'withdrawn')}
              className={`rounded-xl p-3 border-2 text-left transition-all hover:shadow-sm min-w-[80px] ${
                filter === 'withdrawn' ? STATUS_CONFIG.withdrawn.colour : 'bg-slate-50 border-slate-200'
              }`}
            >
              <p className="text-xl font-bold text-slate-400">{byStatus('withdrawn')}</p>
              <p className="text-xs font-semibold text-slate-400 mt-0.5">Withdrawn</p>
            </button>
          </div>
        </CardBody>
      </Card>

      {/* Unit Grid */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">All Units</span>
              <span className="text-xs text-slate-400">({filtered.length})</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={filter}
                onChange={e => setFilter(e.target.value as UnitSaleStatus | 'all')}
                className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="all">All statuses</option>
                {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setAddingNew(true)}>
                Add Unit
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          {filtered.length === 0 ? (
            <EmptyState title="No units" description="Add a unit or change the filter." icon={<Home size={32} />} />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {filtered.map(u => (
                <UnitCard key={u.id} unit={u} onClick={() => setSelected(u)} />
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Summary Table */}
      {units.filter(u => u.status !== 'available' && u.status !== 'withdrawn').length > 0 && (
        <Card>
          <CardHeader><span className="text-sm font-semibold text-slate-700">Transaction Summary</span></CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Plot</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Type</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Status</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Buyer</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Agent</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right">Agreed Price</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Reserved</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Exchanged</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Completed</th>
                </tr>
              </thead>
              <tbody>
                {units
                  .filter(u => u.status !== 'available' && u.status !== 'withdrawn')
                  .sort((a, b) => a.plotRef.localeCompare(b.plotRef))
                  .map(u => {
                    const cfg = STATUS_CONFIG[u.status];
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-b-0"
                        onClick={() => setSelected(u)}
                      >
                        <td className="px-4 py-3 font-semibold text-slate-800">{u.plotRef}</td>
                        <td className="px-4 py-3 text-slate-600 text-xs">{UNIT_TYPE_LABELS[u.type]} {u.beds}b</td>
                        <td className="px-4 py-3"><Badge variant={cfg.badge}>{cfg.label}</Badge></td>
                        <td className="px-4 py-3">
                          {u.buyer?.name ? (
                            <div>
                              <p className="text-slate-700 text-xs font-medium">{u.buyer.name}</p>
                              {u.buyer.solicitorFirm && <p className="text-slate-400 text-xs">{u.buyer.solicitorFirm}</p>}
                            </div>
                          ) : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {u.agent?.firmName ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800">
                          {u.agreedPrice ? formatCurrency(u.agreedPrice) : <span className="text-slate-400 font-normal">TBC</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{u.reservationDate ?? '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{u.exchangeDate ?? '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {u.completionDate
                            ? <span className="text-emerald-600 font-medium">{u.completionDate}</span>
                            : u.targetCompletionDate
                              ? <span className="text-slate-400">Target: {u.targetCompletionDate}</span>
                              : '—'}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal */}
      {(selected || addingNew) && (
        <UnitModal
          unit={selected ?? blankUnit()}
          onClose={() => { setSelected(null); setAddingNew(false); }}
          onSave={(u) => { saveUnit(u); setSelected(null); setAddingNew(false); }}
          onDelete={deleteUnit}
        />
      )}
    </div>
  );
}
