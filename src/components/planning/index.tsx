import React, { useState, useRef } from 'react';
import {
  CheckCircle2, Clock, AlertCircle,
  FileText, PoundSterling, BookOpen, Upload, Trash2, Download, Eye, Paperclip, FolderOpen,
} from 'lucide-react';
import { useProjectStore, useActiveProject } from '../../store/projectStore';
import { Card, CardHeader, CardBody, Badge, Table, Thead, Th, Td, Tr } from '../ui';
import { formatDate, formatCurrency } from '../../utils/formatting';
import { ConditionStatus, ConditionTrigger, PlanningCondition, PlanningStage, S106Status, PlanningDocument, PlanningDocCategory } from '../../types';
import { extractConditionsFromPdf, ParsedCondition } from '../../utils/pdfExtract';
import { Loader2 } from 'lucide-react';

const STAGE_ORDER: PlanningStage[] = [
  'pre-application', 'submitted', 'validated', 'awaiting-decision',
  'committee', 'approved', 'refused', 'appeal', 'allowed', 'dismissed',
];

const STAGE_LABELS: Record<PlanningStage, string> = {
  'pre-application': 'Pre-Application',
  'submitted': 'Submitted',
  'validated': 'Validated',
  'awaiting-decision': 'Awaiting Decision',
  'committee': 'Committee',
  'approved': 'Approved',
  'refused': 'Refused',
  'appeal': 'Appeal',
  'allowed': 'Appeal Allowed',
  'dismissed': 'Appeal Dismissed',
};

const CONDITION_STATUS_CONFIG: Record<ConditionStatus, { label: string; icon: React.ReactNode; badge: 'green' | 'blue' | 'amber' | 'slate' }> = {
  discharged:    { label: 'Discharged',     icon: <CheckCircle2 size={14} className="text-emerald-500" />, badge: 'green' },
  submitted:     { label: 'Submitted',      icon: <Clock size={14} className="text-blue-500" />,          badge: 'blue' },
  open:          { label: 'Open',           icon: <AlertCircle size={14} className="text-amber-500" />,   badge: 'amber' },
  'not-triggered': { label: 'Not Triggered', icon: <Clock size={14} className="text-slate-400" />,        badge: 'slate' },
};

const S106_STATUS: Record<S106Status, { label: string; badge: 'green' | 'amber' | 'red' | 'slate' }> = {
  paid:    { label: 'Paid',     badge: 'green' },
  due:     { label: 'Due',      badge: 'red' },
  'not-due': { label: 'Not Due', badge: 'slate' },
  disputed: { label: 'Disputed', badge: 'amber' },
};

const DOC_CATEGORIES: { value: PlanningDocCategory; label: string }[] = [
  { value: 'permission',      label: 'Planning Permission' },
  { value: 'decision-notice', label: 'Decision Notice' },
  { value: 'condition',       label: 'Condition Discharge' },
  { value: 's106',            label: 'S106 Agreement' },
  { value: 'ecology',         label: 'Ecology / Environmental' },
  { value: 'transport',       label: 'Transport Assessment' },
  { value: 'heritage',        label: 'Heritage / Design' },
  { value: 'correspondence',  label: 'Correspondence' },
  { value: 'other',           label: 'Other' },
];

const CATEGORY_COLOURS: Record<PlanningDocCategory, string> = {
  'permission':      'bg-emerald-100 text-emerald-700',
  'decision-notice': 'bg-blue-100 text-blue-700',
  'condition':       'bg-amber-100 text-amber-700',
  's106':            'bg-purple-100 text-purple-700',
  'ecology':         'bg-teal-100 text-teal-700',
  'transport':       'bg-sky-100 text-sky-700',
  'heritage':        'bg-rose-100 text-rose-700',
  'correspondence':  'bg-slate-100 text-slate-700',
  'other':           'bg-slate-100 text-slate-500',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function docUid() { return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`; }

export default function PlanningTracker() {
  const { updateProject } = useProjectStore();
  const project = useActiveProject();
  const [tab, setTab] = useState<'overview' | 'conditions' | 's106' | 'policy' | 'documents'>('overview');
  const [docFilter, setDocFilter] = useState<PlanningDocCategory | 'all'>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState<string | null>(null); // doc id currently being extracted
  const [extractPreview, setExtractPreview] = useState<{ docName: string } | null>(null);
  const [importConditions, setImportConditions] = useState<ParsedCondition[]>([]);
  const [importSelected, setImportSelected] = useState<Set<number>>(new Set());

  if (!project) return null;
  const p = project;
  const planning = p.planning;
  const documents = planning.documents ?? [];

  // ── Document mutations ──────────────────────────────────────────────────────
  function updatePlanning(partial: Partial<typeof planning>) {
    updateProject({ ...p, planning: { ...planning, ...partial } });
  }

  function handleFilePick(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    const pending: Promise<PlanningDocument>[] = Array.from(files).map(file =>
      new Promise((resolve, reject) => {
        if (file.size > 10 * 1024 * 1024) {
          reject(new Error(`${file.name} is too large (max 10 MB)`));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve({
          id: docUid(),
          name: file.name,
          size: file.size,
          mimeType: file.type,
          data: reader.result as string,
          uploadedDate: new Date().toISOString().slice(0, 10),
          notes: '',
          category: 'other',
        });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })
    );
    Promise.allSettled(pending).then(results => {
      const added: PlanningDocument[] = [];
      results.forEach(r => {
        if (r.status === 'fulfilled') added.push(r.value);
        else alert(r.reason?.message ?? 'Upload failed');
      });
      if (added.length) updatePlanning({ documents: [...documents, ...added] });
      setUploading(false);
    });
  }

  function updateDoc(id: string, patch: Partial<PlanningDocument>) {
    updatePlanning({ documents: documents.map(d => d.id === id ? { ...d, ...patch } : d) });
  }

  function deleteDoc(id: string) {
    updatePlanning({ documents: documents.filter(d => d.id !== id) });
  }

  function openDoc(doc: PlanningDocument) {
    const win = window.open();
    if (!win) return;
    if (doc.mimeType.startsWith('image/') || doc.mimeType === 'application/pdf') {
      win.document.write(`<html><body style="margin:0"><iframe src="${doc.data}" style="width:100%;height:100vh;border:none"></iframe></body></html>`);
    } else {
      // Trigger download for non-previewable types
      const a = win.document.createElement('a');
      a.href = doc.data;
      a.download = doc.name;
      win.document.body.appendChild(a);
      a.click();
      win.close();
    }
  }

  function downloadDoc(doc: PlanningDocument) {
    const a = document.createElement('a');
    a.href = doc.data;
    a.download = doc.name;
    a.click();
  }

  async function handleExtractConditions(doc: PlanningDocument) {
    setExtracting(doc.id);
    try {
      const parsed = await extractConditionsFromPdf(doc.data);
      setImportConditions(parsed);
      setImportSelected(new Set(parsed.map((_, i) => i)));
      setExtractPreview({ docName: doc.name });
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setExtracting(null);
    }
  }

  function handleImportConditions() {
    const existingNums = new Set(planning.conditions.map(c => c.number));
    const toAdd: PlanningCondition[] = importConditions
      .filter((_, i) => importSelected.has(i))
      .filter(parsed => !existingNums.has(parsed.number))
      .map(parsed => ({
        id: `cond-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        number: parsed.number,
        description: parsed.description,
        trigger: parsed.trigger,
        status: 'open' as ConditionStatus,
        notes: parsed.reason ? `Reason: ${parsed.reason}` : '',
      }));
    if (toAdd.length > 0) {
      const merged = [...planning.conditions, ...toAdd].sort((a, b) => a.number - b.number);
      updatePlanning({ conditions: merged });
    }
    setExtractPreview(null);
    setImportConditions([]);
    setImportSelected(new Set());
    if (toAdd.length > 0) setTab('conditions');
  }

  function updateImportTrigger(idx: number, trigger: ConditionTrigger) {
    setImportConditions(prev => prev.map((c, i) => i === idx ? { ...c, trigger } : c));
  }

  const currentStageIdx = STAGE_ORDER.indexOf(planning.currentStage);

  const conditionSummary = {
    discharged: planning.conditions.filter(c => c.status === 'discharged').length,
    submitted:  planning.conditions.filter(c => c.status === 'submitted').length,
    open:       planning.conditions.filter(c => c.status === 'open').length,
    total:      planning.conditions.length,
  };

  const s106Summary = {
    paid: planning.s106.filter(s => s.status === 'paid').reduce((t, s) => t + s.amount, 0),
    outstanding: planning.s106.filter(s => s.status !== 'paid').reduce((t, s) => t + s.amount, 0),
  };

  const tabs = [
    { id: 'overview',   label: 'Overview',   icon: <FileText size={14} /> },
    { id: 'conditions', label: `Conditions (${planning.conditions.length})`, icon: <CheckCircle2 size={14} /> },
    { id: 's106',       label: 'S106 / CIL', icon: <PoundSterling size={14} /> },
    { id: 'policy',     label: 'Policy',     icon: <BookOpen size={14} /> },
    { id: 'documents',  label: `Documents${documents.length ? ` (${documents.length})` : ''}`, icon: <Paperclip size={14} /> },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* ─── OVERVIEW ──────────────────────────────────────────────────────── */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Application Header */}
          <Card>
            <CardBody>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4">
                {[
                  { label: 'Application Reference', value: planning.referenceNumber || '—' },
                  { label: 'Application Type',       value: planning.applicationType },
                  { label: 'LPA',                    value: project.lpa },
                  { label: 'Case Officer',            value: planning.caseOfficer || '—' },
                  { label: 'Planning Agent',          value: planning.planningAgent || '—' },
                  { label: 'Submission Date',         value: formatDate(planning.submissionDate) },
                  { label: 'Validation Date',         value: formatDate(planning.validationDate) },
                  { label: 'Target Decision',         value: formatDate(planning.targetDecisionDate) },
                  { label: 'Decision Date',           value: formatDate(planning.actualDecisionDate) },
                  { label: 'Decision Notice',         value: planning.decisionNotice || '—' },
                ].map(row => (
                  <div key={row.label}>
                    <p className="text-xs text-slate-500 mb-0.5">{row.label}</p>
                    <p className="text-sm font-medium text-slate-800">{row.value}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Application Progress</span></CardHeader>
            <CardBody>
              <div className="flex items-center gap-0 overflow-x-auto pb-2">
                {STAGE_ORDER.slice(0, 7).map((stage, idx) => {
                  const isPast    = idx < currentStageIdx;
                  const isCurrent = idx === currentStageIdx;
                  const isFuture  = idx > currentStageIdx;
                  return (
                    <React.Fragment key={stage}>
                      <div className="flex flex-col items-center min-w-[80px]">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                          isCurrent ? 'bg-brand-600 border-brand-600 text-white' :
                          isPast    ? 'bg-emerald-500 border-emerald-500 text-white' :
                                      'bg-white border-slate-200 text-slate-300'
                        }`}>
                          {isPast ? <CheckCircle2 size={16} /> : <span className="text-xs font-bold">{idx + 1}</span>}
                        </div>
                        <p className={`text-xs text-center mt-1.5 leading-tight ${isCurrent ? 'font-bold text-brand-700' : isPast ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {STAGE_LABELS[stage]}
                        </p>
                      </div>
                      {idx < 6 && (
                        <div className={`flex-1 h-0.5 mx-1 ${isPast ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Conditions Discharged', value: `${conditionSummary.discharged}/${conditionSummary.total}`, colour: 'text-emerald-600' },
              { label: 'Conditions Open',        value: conditionSummary.open,          colour: 'text-amber-600' },
              { label: 'S106 Paid',              value: formatCurrency(s106Summary.paid, true), colour: 'text-emerald-600' },
              { label: 'S106 Outstanding',       value: formatCurrency(s106Summary.outstanding, true), colour: 'text-red-500' },
            ].map(s => (
              <Card key={s.label}>
                <CardBody>
                  <p className="text-xs text-slate-500">{s.label}</p>
                  <p className={`text-xl font-bold mt-1 ${s.colour}`}>{s.value}</p>
                </CardBody>
              </Card>
            ))}
          </div>

          {/* Notes */}
          {planning.notes && (
            <Card>
              <CardHeader><span className="text-sm font-semibold text-slate-700">Planning Notes</span></CardHeader>
              <CardBody>
                <p className="text-sm text-slate-600 leading-relaxed">{planning.notes}</p>
              </CardBody>
            </Card>
          )}
        </div>
      )}

      {/* ─── CONDITIONS ────────────────────────────────────────────────────── */}
      {tab === 'conditions' && (
        <div className="space-y-4">
          {/* Summary badges */}
          <div className="flex gap-2 flex-wrap">
            {(['discharged', 'submitted', 'open', 'not-triggered'] as ConditionStatus[]).map(status => {
              const count = planning.conditions.filter(c => c.status === status).length;
              if (!count) return null;
              const cfg = CONDITION_STATUS_CONFIG[status];
              return <Badge key={status} variant={cfg.badge}>{cfg.label}: {count}</Badge>;
            })}
          </div>

          {/* Group by trigger */}
          {(['pre-commencement', 'pre-occupation', 'ongoing', 'implementation'] as const).map(trigger => {
            const conditions = planning.conditions.filter(c => c.trigger === trigger);
            if (!conditions.length) return null;
            return (
              <Card key={trigger}>
                <CardHeader>
                  <span className="text-sm font-semibold text-slate-700 capitalize">{trigger.replace('-', ' ')} Conditions</span>
                  <span className="text-xs text-slate-400 ml-2">({conditions.length})</span>
                </CardHeader>
                <div className="divide-y divide-slate-100">
                  {conditions.map(c => {
                    const cfg = CONDITION_STATUS_CONFIG[c.status];
                    return (
                      <div key={c.id} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                        <div className="mt-0.5 flex-shrink-0">{cfg.icon}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-bold text-slate-600">#{c.number}</span>
                            <Badge variant={cfg.badge} size="sm">{cfg.label}</Badge>
                            {c.deadline && <span className="text-xs text-slate-400">Due: {formatDate(c.deadline)}</span>}
                          </div>
                          <p className="text-sm text-slate-700">{c.description}</p>
                          {c.notes && <p className="text-xs text-slate-400 mt-0.5 italic">{c.notes}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ─── S106 / CIL ─────────────────────────────────────────────────────── */}
      {tab === 's106' && (
        <div className="space-y-4">
          {/* S106 Table */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Section 106 Obligations</span></CardHeader>
            <Table>
              <Thead>
                <tr>
                  <Th>Obligation</Th>
                  <Th>Trigger</Th>
                  <Th right>Amount</Th>
                  <Th>Status</Th>
                  <Th>Due Date</Th>
                  <Th>Paid Date</Th>
                </tr>
              </Thead>
              <tbody>
                {planning.s106.map(s => {
                  const cfg = S106_STATUS[s.status];
                  return (
                    <Tr key={s.id}>
                      <Td><span className="font-medium text-slate-800">{s.description}</span></Td>
                      <Td><span className="text-xs capitalize">{s.trigger.replace(/-/g, ' ')}</span></Td>
                      <Td right>{formatCurrency(s.amount)}</Td>
                      <Td><Badge variant={cfg.badge}>{cfg.label}</Badge></Td>
                      <Td>{formatDate(s.dueDate ?? '')}</Td>
                      <Td>{s.paidDate ? formatDate(s.paidDate) : '—'}</Td>
                    </Tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t-2 border-slate-200">
                  <td colSpan={2} className="px-4 py-2.5 text-xs font-semibold text-slate-700">Total</td>
                  <td className="px-4 py-2.5 text-right font-mono text-sm font-bold text-slate-900">
                    {formatCurrency(planning.s106.reduce((t, s) => t + s.amount, 0))}
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </Table>
          </Card>

          {/* CIL */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Community Infrastructure Levy (CIL)</span></CardHeader>
            <CardBody>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500">CIL Rate</p>
                  <p className="text-lg font-bold text-slate-900">£{planning.cilRatePerM2}/m²</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">CIL Liability</p>
                  <p className="text-lg font-bold text-slate-900">{formatCurrency(planning.cilLiability)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Notes</p>
                  <p className="text-sm text-slate-600">{planning.notes || '—'}</p>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ─── POLICY ─────────────────────────────────────────────────────────── */}
      {tab === 'policy' && (
        <Card>
          <CardHeader><span className="text-sm font-semibold text-slate-700">Policy References</span></CardHeader>
          <Table>
            <Thead>
              <tr>
                <Th>Policy Code</Th>
                <Th>Description</Th>
                <Th>Compliance</Th>
                <Th>Notes</Th>
              </tr>
            </Thead>
            <tbody>
              {planning.policyRefs.map(pol => (
                <Tr key={pol.id}>
                  <Td><span className="font-mono font-semibold text-brand-700">{pol.code}</span></Td>
                  <Td>{pol.description}</Td>
                  <Td>
                    <Badge variant={pol.compliant === true ? 'green' : pol.compliant === false ? 'red' : 'slate'}>
                      {pol.compliant === true ? 'Compliant' : pol.compliant === false ? 'Non-compliant' : 'TBC'}
                    </Badge>
                  </Td>
                  <Td className="text-slate-400">{pol.notes || '—'}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* ─── DOCUMENTS ──────────────────────────────────────────────────────── */}
      {tab === 'documents' && (
        <div className="space-y-4">
          {/* Upload zone */}
          <Card>
            <CardBody>
              <div
                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleFilePick(e.dataTransfer.files); }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.tiff,.dwg,.xlsx,.xls"
                  className="hidden"
                  onChange={e => handleFilePick(e.target.files)}
                />
                <Upload size={28} className={`mx-auto mb-3 ${uploading ? 'text-brand-500 animate-pulse' : 'text-slate-400'}`} />
                <p className="text-sm font-semibold text-slate-700">
                  {uploading ? 'Uploading…' : 'Click or drag files to upload'}
                </p>
                <p className="text-xs text-slate-400 mt-1">PDF, Word, Images, DWG — max 10 MB per file</p>
                <p className="text-xs text-slate-400 mt-0.5">Files are stored in your browser (no server)</p>
              </div>
            </CardBody>
          </Card>

          {/* Filter bar */}
          {documents.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setDocFilter('all')}
                className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${docFilter === 'all' ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
              >
                All ({documents.length})
              </button>
              {DOC_CATEGORIES.filter(c => documents.some(d => d.category === c.value)).map(c => (
                <button
                  key={c.value}
                  onClick={() => setDocFilter(c.value)}
                  className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${docFilter === c.value ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  {c.label} ({documents.filter(d => d.category === c.value).length})
                </button>
              ))}
            </div>
          )}

          {/* Document list */}
          {documents.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <FolderOpen size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No documents uploaded yet</p>
              <p className="text-xs mt-1">Upload your planning permission, decision notice, S106 agreement and more</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {documents
                .filter(d => docFilter === 'all' || d.category === docFilter)
                .map(doc => {
                  const isImage = doc.mimeType.startsWith('image/');
                  const isPdf   = doc.mimeType === 'application/pdf';
                  const catLabel = DOC_CATEGORIES.find(c => c.value === doc.category)?.label ?? 'Other';
                  return (
                    <Card key={doc.id}>
                      <CardBody>
                        <div className="flex items-start gap-4">
                          {/* Thumbnail or icon */}
                          {isImage ? (
                            <img
                              src={doc.data}
                              alt={doc.name}
                              className="w-14 h-14 object-cover rounded-lg flex-shrink-0 border border-slate-200 cursor-pointer hover:opacity-80"
                              onClick={() => openDoc(doc)}
                            />
                          ) : (
                            <div
                              className="w-14 h-14 flex-shrink-0 rounded-lg bg-slate-100 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-200 transition-colors"
                              onClick={() => openDoc(doc)}
                            >
                              <FileText size={22} className={isPdf ? 'text-red-500' : 'text-slate-400'} />
                              <span className="text-xs font-bold text-slate-500 mt-0.5">{doc.name.split('.').pop()?.toUpperCase()}</span>
                            </div>
                          )}

                          {/* Meta */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-800 truncate">{doc.name}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${CATEGORY_COLOURS[doc.category]}`}>
                                    {catLabel}
                                  </span>
                                  <span className="text-xs text-slate-400">{formatFileSize(doc.size)}</span>
                                  <span className="text-xs text-slate-400">{formatDate(doc.uploadedDate)}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {isPdf && (doc.category === 'decision-notice' || doc.category === 'permission') && (
                                  <button
                                    onClick={() => handleExtractConditions(doc)}
                                    disabled={extracting === doc.id}
                                    title="Extract planning conditions from this PDF"
                                    className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-brand-50 text-brand-700 hover:bg-brand-100 border border-brand-200 transition-colors disabled:opacity-50 font-medium"
                                  >
                                    {extracting === doc.id
                                      ? <><Loader2 size={12} className="animate-spin" /> Reading…</>
                                      : <>&#43; Extract Conditions</>}
                                  </button>
                                )}
                                <button onClick={() => openDoc(doc)} title="Preview" className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"><Eye size={15} /></button>
                                <button onClick={() => downloadDoc(doc)} title="Download" className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"><Download size={15} /></button>
                                <button onClick={() => { if (confirm('Delete this document?')) deleteDoc(doc.id); }} title="Delete" className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-red-500 transition-colors"><Trash2 size={15} /></button>
                              </div>
                            </div>
                            {/* Category + Notes editors */}
                            <div className="flex items-center gap-3 mt-2">
                              <select
                                value={doc.category}
                                onChange={e => updateDoc(doc.id, { category: e.target.value as PlanningDocCategory })}
                                className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-brand-400"
                              >
                                {DOC_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                              </select>
                              <input
                                type="text"
                                placeholder="Add note…"
                                value={doc.notes}
                                onChange={e => updateDoc(doc.id, { notes: e.target.value })}
                                className="flex-1 text-xs border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-brand-400 min-w-0"
                              />
                            </div>
                          </div>
                        </div>
                      </CardBody>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ─── EXTRACT CONDITIONS MODAL ────────────────────────────────────────── */}
      {extractPreview && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl flex flex-col max-h-[85vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="font-semibold text-slate-900">Import Planning Conditions</h3>
                <p className="text-xs text-slate-500 mt-0.5">From: {extractPreview.docName}</p>
              </div>
              <button onClick={() => setExtractPreview(null)} className="text-slate-400 hover:text-slate-700 text-lg font-bold leading-none px-1">×</button>
            </div>

            {/* Condition list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <p className="text-xs text-slate-500 mb-3">
                Found <strong>{importConditions.length}</strong> conditions. Select which to import.
                Duplicate condition numbers will be skipped.
              </p>
              {importConditions.map((c, i) => {
                const checked = importSelected.has(i);
                return (
                  <div key={i} className={`border rounded-lg p-3 transition-colors ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white opacity-60'}`}>
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = new Set(importSelected);
                          checked ? next.delete(i) : next.add(i);
                          setImportSelected(next);
                        }}
                        className="mt-0.5 accent-brand-600 flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">#{c.number}</span>
                          <select
                            value={c.trigger}
                            onChange={e => updateImportTrigger(i, e.target.value as ConditionTrigger)}
                            className="text-xs border border-slate-200 rounded px-1.5 py-0.5 bg-white focus:outline-none focus:ring-1 focus:ring-brand-400"
                          >
                            <option value="pre-commencement">Pre-Commencement</option>
                            <option value="pre-occupation">Pre-Occupation</option>
                            <option value="ongoing">Ongoing</option>
                            <option value="implementation">Implementation</option>
                          </select>
                        </div>
                        <p className="text-sm text-slate-800 leading-snug">{c.description}</p>
                        {c.reason && (
                          <p className="text-xs text-slate-400 mt-1 italic leading-snug">Reason: {c.reason.slice(0, 120)}{c.reason.length > 120 ? '…' : ''}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between flex-shrink-0">
              <button
                onClick={() => {
                  const allSelected = importSelected.size === importConditions.length;
                  setImportSelected(allSelected ? new Set() : new Set(importConditions.map((_, i) => i)));
                }}
                className="text-xs text-slate-500 hover:text-slate-700 underline"
              >
                {importSelected.size === importConditions.length ? 'Deselect all' : 'Select all'}
              </button>
              <div className="flex gap-3">
                <button onClick={() => setExtractPreview(null)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button
                  onClick={handleImportConditions}
                  disabled={importSelected.size === 0}
                  className="px-4 py-2 text-sm bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 transition-colors disabled:opacity-40"
                >
                  Import {importSelected.size} Condition{importSelected.size !== 1 ? 's' : ''}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
