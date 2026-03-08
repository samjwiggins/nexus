import React, { useState, useRef } from 'react';
import {
  CheckCircle2, Clock, XCircle, AlertTriangle, ChevronDown, ChevronRight,
  Phone, Mail, Building2, FileText, Upload, Trash2, Plus, X, Check, Award,
} from 'lucide-react';
import { useActiveProject, useProjectStore } from '../../store/projectStore';
import {
  Card, CardHeader, CardBody, Badge, Button, Input, Select, StatCard,
} from '../ui';
import {
  BCInspection, BCInspectionStatus, BCCertificate, BCCertType, BCData,
} from '../../types';

// ─── Config ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<BCInspectionStatus, { label: string; badge: 'green' | 'blue' | 'amber' | 'red' | 'slate'; icon: React.ReactNode; row: string }> = {
  passed:       { label: 'Passed',       badge: 'green',  icon: <CheckCircle2 size={15} />, row: 'border-l-4 border-emerald-400' },
  booked:       { label: 'Booked',       badge: 'blue',   icon: <Clock size={15} />,        row: 'border-l-4 border-sky-400' },
  pending:      { label: 'Pending',      badge: 'slate',  icon: <Clock size={15} />,        row: 'border-l-4 border-slate-300' },
  failed:       { label: 'Failed',       badge: 'red',    icon: <XCircle size={15} />,      row: 'border-l-4 border-red-400' },
  'not-required': { label: 'N/A',        badge: 'slate',  icon: <CheckCircle2 size={15} />, row: 'border-l-4 border-slate-200' },
};

const CERT_TYPE_LABELS: Record<BCCertType, string> = {
  'building-regs-approval': 'Building Regs Approval',
  'completion-certificate': 'Completion Certificate',
  'epc':                    'EPC Certificate',
  'air-test':               'Air Pressure Test',
  'sap':                    'SAP Calculations',
  'nhbc':                   'NHBC Buildmark',
  'structural-warranty':    'Structural / Engineer',
  'commissioning':          'Commissioning Certificate',
  'other':                  'Other',
};

const CERT_BADGE: Record<BCCertType, 'green' | 'blue' | 'amber' | 'purple' | 'indigo' | 'slate'> = {
  'building-regs-approval': 'green',
  'completion-certificate': 'green',
  'epc':                    'blue',
  'air-test':               'blue',
  'sap':                    'indigo',
  'nhbc':                   'purple',
  'structural-warranty':    'amber',
  'commissioning':          'blue',
  'other':                  'slate',
};

function uid() { return `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

// ─── Inspection Row ────────────────────────────────────────────────────────
function InspectionRow({ inspection, onChange }: { inspection: BCInspection; onChange: (u: BCInspection) => void }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CONFIG[inspection.status];

  function togglePreCheck(id: string) {
    onChange({ ...inspection, preVisitChecks: inspection.preVisitChecks.map(c => c.id === id ? { ...c, checked: !c.checked } : c) });
  }
  function togglePostCheck(id: string) {
    onChange({ ...inspection, postVisitChecks: inspection.postVisitChecks.map(c => c.id === id ? { ...c, checked: !c.checked } : c) });
  }

  const preTotal  = inspection.preVisitChecks.length;
  const preDone   = inspection.preVisitChecks.filter(c => c.checked).length;
  const postTotal = inspection.postVisitChecks.length;
  const postDone  = inspection.postVisitChecks.filter(c => c.checked).length;

  return (
    <div className={`rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden ${cfg.row}`}>
      {/* Header row */}
      <button
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left"
        onClick={() => setExpanded(e => !e)}
      >
        <span className={`flex-shrink-0 ${inspection.status === 'passed' ? 'text-emerald-500' : inspection.status === 'failed' ? 'text-red-500' : inspection.status === 'booked' ? 'text-sky-500' : 'text-slate-400'}`}>
          {cfg.icon}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-slate-800 text-sm">{inspection.stage}</p>
            <Badge variant={cfg.badge} size="sm">{cfg.label}</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{inspection.description}</p>
        </div>
        <div className="flex items-center gap-4 flex-shrink-0 text-xs text-slate-500">
          {inspection.visitDate
            ? <span className="hidden sm:block">Visited: {inspection.visitDate}</span>
            : inspection.scheduledDate
              ? <span className="hidden sm:block text-sky-600">Booked: {inspection.scheduledDate}</span>
              : null}
          <span className="text-slate-400">{preDone}/{preTotal} pre · {postDone}/{postTotal} post</span>
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-slate-100 px-4 py-4 bg-slate-50/50 space-y-4">
          {/* Dates + status */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Input label="Scheduled Date" type="date" value={inspection.scheduledDate ?? ''} onChange={e => onChange({ ...inspection, scheduledDate: e.target.value || undefined })} />
            <Input label="Actual Visit Date" type="date" value={inspection.visitDate ?? ''} onChange={e => onChange({ ...inspection, visitDate: e.target.value || undefined })} />
            <Select
              label="Status"
              value={inspection.status}
              onChange={e => onChange({ ...inspection, status: e.target.value as BCInspectionStatus })}
              options={Object.entries(STATUS_CONFIG).map(([k, v]) => ({ value: k, label: v.label }))}
            />
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-600">Inspector Notes</label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-300 text-xs px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
                value={inspection.inspectorNotes ?? ''}
                onChange={e => onChange({ ...inspection, inspectorNotes: e.target.value })}
                placeholder="BCO comments..."
              />
            </div>
          </div>

          {/* Checklists */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pre-visit */}
            <div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Pre-Visit Checklist ({preDone}/{preTotal})</p>
              <div className="space-y-1.5">
                {inspection.preVisitChecks.map(c => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" checked={c.checked} onChange={() => togglePreCheck(c.id)}
                      className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                    <span className={`text-xs ${c.checked ? 'line-through text-slate-400' : 'text-slate-700'}`}>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {/* Post-visit */}
            <div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Post-Visit Checklist ({postDone}/{postTotal})</p>
              <div className="space-y-1.5">
                {inspection.postVisitChecks.map(c => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" checked={c.checked} onChange={() => togglePostCheck(c.id)}
                      className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                    <span className={`text-xs ${c.checked ? 'line-through text-slate-400' : 'text-slate-700'}`}>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Certificate Row ──────────────────────────────────────────────────────────
function CertRow({ cert, onDelete }: { cert: BCCertificate; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors">
      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
        <FileText size={15} className="text-slate-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 truncate">{cert.name}</p>
        <div className="flex items-center gap-2 flex-wrap mt-0.5">
          <Badge variant={CERT_BADGE[cert.type] as any} size="sm">{CERT_TYPE_LABELS[cert.type]}</Badge>
          {cert.issueDate && <span className="text-xs text-slate-400">Issued: {cert.issueDate}</span>}
          {cert.issuedBy && <span className="text-xs text-slate-400">· {cert.issuedBy}</span>}
          {cert.plotRef && <span className="text-xs text-slate-400">· {cert.plotRef}</span>}
        </div>
        {cert.notes && <p className="text-xs text-slate-400 mt-0.5">{cert.notes}</p>}
      </div>
      {cert.data && (
        <a href={cert.data} download={cert.name} className="p-1.5 rounded-lg hover:bg-slate-200 transition-colors text-slate-500">
          <FileText size={15} />
        </a>
      )}
      <button onClick={onDelete} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors text-slate-400 hover:text-red-500">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

// ─── Add Certificate Modal ────────────────────────────────────────────────────
function AddCertModal({ onClose, onSave }: { onClose: () => void; onSave: (c: BCCertificate) => void }) {
  const [draft, setDraft] = useState<BCCertificate>({ id: uid(), name: '', type: 'completion-certificate', notes: '' });
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(files: FileList | null) {
    if (!files || !files[0]) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => setDraft(d => ({ ...d, data: reader.result as string, mimeType: file.type, size: file.size, name: d.name || file.name }));
    reader.readAsDataURL(file);
  }

  function set<K extends keyof BCCertificate>(k: K, v: BCCertificate[K]) { setDraft(d => ({ ...d, [k]: v })); }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <p className="font-bold text-slate-800">Add Certificate / Document</p>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <Input label="Document Name" value={draft.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Completion Certificate — Plot 1" />
          <Select
            label="Type"
            value={draft.type}
            onChange={e => set('type', e.target.value as BCCertType)}
            options={Object.entries(CERT_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Issue Date" type="date" value={draft.issueDate ?? ''} onChange={e => set('issueDate', e.target.value || undefined)} />
            <Input label="Expiry Date" type="date" value={draft.expiryDate ?? ''} onChange={e => set('expiryDate', e.target.value || undefined)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Issued By" value={draft.issuedBy ?? ''} onChange={e => set('issuedBy', e.target.value || undefined)} placeholder="e.g. Guildford LABC" />
            <Input label="Applies To (Plot)" value={draft.plotRef ?? ''} onChange={e => set('plotRef', e.target.value || undefined)} placeholder="e.g. All plots / Plot 1" />
          </div>
          <Input label="Notes" value={draft.notes ?? ''} onChange={e => set('notes', e.target.value || undefined)} />

          {/* File upload */}
          <div
            className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 transition-colors"
            onClick={() => fileRef.current?.click()}
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files); }}
          >
            <input ref={fileRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" onChange={e => handleFile(e.target.files)} />
            {draft.data ? (
              <p className="text-sm text-emerald-600 font-medium flex items-center justify-center gap-2"><CheckCircle2 size={16} /> File attached</p>
            ) : (
              <>
                <Upload size={20} className="text-slate-400 mx-auto mb-1" />
                <p className="text-sm text-slate-500">Click or drag to attach file</p>
                <p className="text-xs text-slate-400">PDF, DOCX, XLSX, JPG, PNG</p>
              </>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" icon={<Check size={14} />} onClick={() => { if (draft.name) { onSave(draft); onClose(); } }}>
            Save Certificate
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function BuildingControl() {
  const project = useActiveProject();
  const { updateProject } = useProjectStore();
  const [tab, setTab] = useState<'inspections' | 'certificates' | 'details'>('inspections');
  const [addingCert, setAddingCert] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [detailsDraft, setDetailsDraft] = useState<Partial<BCData>>({});

  if (!project) return null;
  const bc = project.buildingControl;
  if (!bc) return (
    <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-3">
      <p className="text-sm">No building control data found.</p>
      <p className="text-xs">Open the browser console and run: <code className="bg-slate-100 px-1 rounded">localStorage.removeItem('cpm-storage'); location.reload();</code></p>
    </div>
  );

  function saveInspection(updated: BCInspection) {
    updateProject({ ...project, buildingControl: { ...bc, inspections: bc.inspections.map(i => i.id === updated.id ? updated : i) } });
  }

  function addCertificate(cert: BCCertificate) {
    updateProject({ ...project, buildingControl: { ...bc, certificates: [...bc.certificates, cert] } });
  }

  function deleteCertificate(id: string) {
    updateProject({ ...project, buildingControl: { ...bc, certificates: bc.certificates.filter(c => c.id !== id) } });
  }

  function saveDetails() {
    updateProject({ ...project, buildingControl: { ...bc, ...detailsDraft } });
    setEditingDetails(false);
  }

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const passed   = bc.inspections.filter(i => i.status === 'passed').length;
  const total    = bc.inspections.filter(i => i.status !== 'not-required').length;
  const booked   = bc.inspections.filter(i => i.status === 'booked').length;
  const failed   = bc.inspections.filter(i => i.status === 'failed').length;
  const certCount = bc.certificates.length;
  const completionCert = bc.certificates.find(c => c.type === 'completion-certificate');

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Inspections Passed" value={`${passed} / ${total}`} icon={<CheckCircle2 size={18} />} colour="bg-emerald-50 text-emerald-600"
          sub={passed === total ? 'All complete' : `${total - passed} remaining`} />
        <StatCard label="Booked" value={String(booked)} icon={<Clock size={18} />} colour="bg-sky-50 text-sky-600" sub="upcoming visits" />
        <StatCard label="Failed" value={String(failed)} icon={<AlertTriangle size={18} />} colour={failed > 0 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'} />
        <StatCard label="Certificates" value={String(certCount)} icon={<Award size={18} />} colour={completionCert ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}
          sub={completionCert ? 'Completion cert issued' : 'No completion cert yet'} />
      </div>

      {/* Inspector contact card */}
      <Card>
        <CardBody>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center flex-shrink-0">
                <Building2 size={20} className="text-brand-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">{bc.labc}</p>
                <p className="text-xs text-slate-500">{bc.approvedInspector ? 'Approved Inspector' : 'Local Authority Building Control'}</p>
                <div className="flex items-center gap-4 mt-2 flex-wrap">
                  <span className="text-xs text-slate-600 flex items-center gap-1"><FileText size={12} /> Ref: {bc.applicationRef}</span>
                  {bc.approvalDate && <span className="text-xs text-slate-600">Approved: {bc.approvalDate}</span>}
                  {bc.inspectorName && (
                    <span className="text-xs text-slate-600 font-medium">{bc.inspectorName}</span>
                  )}
                  {bc.inspectorPhone && (
                    <a href={`tel:${bc.inspectorPhone}`} className="text-xs text-brand-600 flex items-center gap-1 hover:underline">
                      <Phone size={12} /> {bc.inspectorPhone}
                    </a>
                  )}
                  {bc.inspectorEmail && (
                    <a href={`mailto:${bc.inspectorEmail}`} className="text-xs text-brand-600 flex items-center gap-1 hover:underline">
                      <Mail size={12} /> {bc.inspectorEmail}
                    </a>
                  )}
                </div>
                {bc.notes && <p className="text-xs text-slate-400 mt-1.5 italic">{bc.notes}</p>}
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => { setDetailsDraft({ ...bc }); setEditingDetails(true); }}>
              Edit Details
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Progress bar */}
      <Card>
        <CardBody className="py-3">
          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">Overall Progress</p>
            <div className="flex-1 flex gap-1">
              {bc.inspections.map(i => {
                const c = STATUS_CONFIG[i.status];
                return (
                  <div key={i.id} className="flex-1 flex flex-col items-center gap-1 group relative">
                    <div className={`w-full h-3 rounded-full ${i.status === 'passed' ? 'bg-emerald-400' : i.status === 'failed' ? 'bg-red-400' : i.status === 'booked' ? 'bg-sky-400' : i.status === 'not-required' ? 'bg-slate-200' : 'bg-slate-200'}`} />
                    <p className="text-xs text-slate-400 hidden xl:block truncate max-w-full text-center" style={{ fontSize: '9px' }}>{i.stage.split(' ')[0]}</p>
                    <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      {i.stage} — {c.label}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-sm font-bold text-slate-700 whitespace-nowrap">{passed}/{total}</p>
          </div>
        </CardBody>
      </Card>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {(['inspections', 'certificates'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors capitalize ${
              tab === t ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t === 'certificates' ? `Certificates & Documents (${certCount})` : 'Inspection Stages'}
          </button>
        ))}
      </div>

      {/* Inspections tab */}
      {tab === 'inspections' && (
        <div className="space-y-3">
          {bc.inspections.map((insp, idx) => (
            <div key={insp.id} className="flex items-start gap-3">
              <div className="flex flex-col items-center mt-3 flex-shrink-0">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${
                  insp.status === 'passed' ? 'bg-emerald-500' : insp.status === 'failed' ? 'bg-red-500' : insp.status === 'booked' ? 'bg-sky-500' : 'bg-slate-300'
                }`}>
                  {idx + 1}
                </div>
                {idx < bc.inspections.length - 1 && <div className="w-0.5 h-4 bg-slate-200 mt-1" />}
              </div>
              <div className="flex-1">
                <InspectionRow inspection={insp} onChange={saveInspection} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Certificates tab */}
      {tab === 'certificates' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Certificates & Documents</span>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setAddingCert(true)}>
                Add Certificate
              </Button>
            </div>
          </CardHeader>
          {bc.certificates.length === 0 ? (
            <CardBody>
              <div className="flex flex-col items-center py-10 text-center">
                <Award size={32} className="text-slate-300 mb-2" />
                <p className="text-slate-500 font-medium">No certificates yet</p>
                <p className="text-sm text-slate-400 mt-1">Add your Building Regs approval, completion certificates, EPCs and more.</p>
              </div>
            </CardBody>
          ) : (
            <div>
              {bc.certificates.map(cert => (
                <CertRow key={cert.id} cert={cert} onDelete={() => deleteCertificate(cert.id)} />
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Edit Details Modal */}
      {editingDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <p className="font-bold text-slate-800">Edit BC Details</p>
              <button onClick={() => setEditingDetails(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X size={18} className="text-slate-500" /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <Input label="LABC / Approved Inspector Name" value={detailsDraft.labc ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, labc: e.target.value }))} />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Application Reference" value={detailsDraft.applicationRef ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, applicationRef: e.target.value }))} />
                <Select
                  label="Inspector Type"
                  value={detailsDraft.approvedInspector ? 'ai' : 'labc'}
                  onChange={e => setDetailsDraft(d => ({ ...d, approvedInspector: e.target.value === 'ai' }))}
                  options={[{ value: 'labc', label: 'Local Authority (LABC)' }, { value: 'ai', label: 'Approved Inspector' }]}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Application Date" type="date" value={detailsDraft.applicationDate ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, applicationDate: e.target.value || undefined }))} />
                <Input label="Approval Date" type="date" value={detailsDraft.approvalDate ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, approvalDate: e.target.value || undefined }))} />
              </div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide pt-2">Inspector Contact</p>
              <Input label="Inspector Name" value={detailsDraft.inspectorName ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, inspectorName: e.target.value }))} />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Phone" value={detailsDraft.inspectorPhone ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, inspectorPhone: e.target.value }))} />
                <Input label="Email" type="email" value={detailsDraft.inspectorEmail ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, inspectorEmail: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Notes</label>
                <textarea rows={3} className="w-full mt-1 rounded-lg border border-slate-300 text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={detailsDraft.notes ?? ''} onChange={e => setDetailsDraft(d => ({ ...d, notes: e.target.value || undefined }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200">
              <Button variant="secondary" size="sm" onClick={() => setEditingDetails(false)}>Cancel</Button>
              <Button variant="primary" size="sm" icon={<Check size={14} />} onClick={saveDetails}>Save</Button>
            </div>
          </div>
        </div>
      )}

      {addingCert && <AddCertModal onClose={() => setAddingCert(false)} onSave={addCertificate} />}
    </div>
  );
}
