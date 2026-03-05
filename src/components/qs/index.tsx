import React, { useState, useRef } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Legend,
} from 'recharts';
import { Download, Upload, Trash2, Eye, FolderOpen, FileImage, Plus, Calculator, X } from 'lucide-react';
import { useProjectStore, useActiveProject } from '../../store/projectStore';
import { Card, CardHeader, CardBody, Badge, ProgressBar, Button, SectionTitle, Table, Thead, Th, Td, Tr } from '../ui';
import { formatCurrency } from '../../utils/formatting';
import { WorkPackage, DrawingDocument, DrawingType, MaterialRoom } from '../../types';

const CATEGORY_COLOURS: Record<string, string> = {
  Preliminaries: '#6366f1', Substructure: '#8b5cf6', Superstructure: '#ef4444',
  Roofing: '#f97316', 'External Envelope': '#f59e0b', 'Mechanical & Electrical': '#10b981',
  'Internal Finishes': '#06b6d4', 'Fit-out': '#3b82f6', 'External Works': '#84cc16',
  'Professional Fees': '#ec4899', Contingency: '#94a3b8',
};

const DRAWING_TYPES: { value: DrawingType; label: string }[] = [
  { value: 'floor-plan', label: 'Floor Plan' },
  { value: 'elevation',  label: 'Elevation' },
  { value: 'section',    label: 'Section' },
  { value: 'site-plan',  label: 'Site Plan' },
  { value: 'detail',     label: 'Detail Drawing' },
  { value: 'other',      label: 'Other' },
];

const DRAWING_COLOURS: Record<DrawingType, string> = {
  'floor-plan': 'bg-blue-100 text-blue-700',
  'elevation':  'bg-purple-100 text-purple-700',
  'section':    'bg-teal-100 text-teal-700',
  'site-plan':  'bg-emerald-100 text-emerald-700',
  'detail':     'bg-amber-100 text-amber-700',
  'other':      'bg-slate-100 text-slate-500',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`; }

// ─── Material estimation constants ────────────────────────────────────────────
const WASTE = 1.10; // 10% waste

function calcMaterials(rooms: MaterialRoom[]) {
  let totalFloor = 0, totalCeiling = 0, totalWall = 0, totalWetWall = 0;
  rooms.forEach(r => {
    const floor = r.lengthM * r.widthM;
    const ceiling = floor;
    const wall = 2 * (r.lengthM + r.widthM) * r.heightM;
    totalFloor   += floor;
    totalCeiling += ceiling;
    totalWall    += wall;
    if (r.isWetRoom) totalWetWall += wall;
  });
  const plasterboardM2 = (totalWall + totalCeiling) * WASTE;
  const screedM2       = totalFloor * WASTE;
  const flooringM2     = totalFloor * WASTE;
  const paintLitres    = Math.ceil(((totalWall + totalCeiling) * 2) / 12); // 2 coats, 12m²/litre
  const tileM2         = totalWetWall * WASTE;
  const insulationM2   = (totalFloor + totalCeiling) * WASTE;
  return {
    totalFloor: Math.round(totalFloor * 10) / 10,
    totalCeiling: Math.round(totalCeiling * 10) / 10,
    totalWall: Math.round(totalWall * 10) / 10,
    plasterboardM2: Math.round(plasterboardM2 * 10) / 10,
    plasterboardSheets: Math.ceil(plasterboardM2 / 2.88), // standard 1200×2400
    screedM2: Math.round(screedM2 * 10) / 10,
    flooringM2: Math.round(flooringM2 * 10) / 10,
    paintLitres,
    tileM2: Math.round(tileM2 * 10) / 10,
    insulationM2: Math.round(insulationM2 * 10) / 10,
  };
}

function exportCSV(packages: WorkPackage[]) {
  const rows = [['Category', 'Description', 'Unit', 'Qty', 'Unit Rate (£)', 'Total (£)']];
  packages.forEach(wp => {
    wp.bqLines.forEach(bq => {
      rows.push([wp.category, bq.description, bq.unit, String(bq.quantity), String(bq.unitRate), String(bq.total)]);
    });
  });
  const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'bill-of-quantities.csv'; a.click();
}

export default function QSMaterials() {
  const project = useActiveProject();
  const { updateProject } = useProjectStore();
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [tab, setTab] = useState<'summary' | 'bq' | 'drawings' | 'estimator'>('summary');
  const [drawingFilter, setDrawingFilter] = useState<DrawingType | 'all'>('all');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!project) return null;
  const p = project;
  const { packages } = p.qs;
  const drawings = p.qs.drawings ?? [];
  const rooms    = p.qs.rooms    ?? [];

  // ── QS mutations ─────────────────────────────────────────────────────────────
  function updateQS(partial: Partial<typeof p.qs>) {
    updateProject({ ...p, qs: { ...p.qs, ...partial } });
  }

  // ── Drawings mutations ────────────────────────────────────────────────────────
  function handleFilePick(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    const pending = Array.from(files).map(file =>
      new Promise<DrawingDocument>((resolve, reject) => {
        if (file.size > 20 * 1024 * 1024) {
          reject(new Error(`${file.name} exceeds 20 MB limit`));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve({
          id: uid(), name: file.name, size: file.size, mimeType: file.type,
          data: reader.result as string,
          uploadedDate: new Date().toISOString().slice(0, 10),
          notes: '', type: 'floor-plan',
        });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })
    );
    Promise.allSettled(pending).then(results => {
      const added: DrawingDocument[] = [];
      results.forEach(r => {
        if (r.status === 'fulfilled') added.push(r.value);
        else alert((r.reason as Error)?.message ?? 'Upload failed');
      });
      if (added.length) updateQS({ drawings: [...drawings, ...added] });
      setUploading(false);
    });
  }

  function updateDrawing(id: string, patch: Partial<DrawingDocument>) {
    updateQS({ drawings: drawings.map(d => d.id === id ? { ...d, ...patch } : d) });
  }

  function deleteDrawing(id: string) {
    updateQS({ drawings: drawings.filter(d => d.id !== id) });
  }

  function openDrawing(doc: DrawingDocument) {
    const win = window.open();
    if (!win) return;
    win.document.write(`<html><body style="margin:0;background:#111"><img src="${doc.data}" style="max-width:100%;display:block;margin:auto"></body></html>`);
  }

  // ── Room mutations ─────────────────────────────────────────────────────────
  function addRoom() {
    const newRoom: MaterialRoom = { id: uid(), name: 'New Room', lengthM: 5, widthM: 4, heightM: 2.4, isWetRoom: false };
    updateQS({ rooms: [...rooms, newRoom] });
  }

  function updateRoom(id: string, patch: Partial<MaterialRoom>) {
    updateQS({ rooms: rooms.map(r => r.id === id ? { ...r, ...patch } : r) });
  }

  function deleteRoom(id: string) {
    updateQS({ rooms: rooms.filter(r => r.id !== id) });
  }

  // ── Summary calculations ───────────────────────────────────────────────────
  const totalBudget    = packages.reduce((s, p) => s + p.budgetCost, 0);
  const totalActual    = packages.reduce((s, p) => s + p.actualCost, 0);
  const totalCommitted = packages.reduce((s, p) => s + p.committedCost, 0);
  const variance       = totalBudget - totalActual;
  const selectedPackage = selectedPkg ? packages.find(p => p.id === selectedPkg) : null;
  const materials = calcMaterials(rooms);

  const pieData = packages.map(p => ({ name: p.category, value: p.budgetCost, fill: CATEGORY_COLOURS[p.category] ?? '#94a3b8' }));
  const barData = packages.map(p => ({
    name: p.category.replace(' & ', ' &\n'),
    budget: p.budgetCost, actual: p.actualCost, committed: p.committedCost,
  }));

  const tabs = [
    { id: 'summary',   label: 'Cost Summary' },
    { id: 'bq',        label: 'Bill of Quantities' },
    { id: 'drawings',  label: `Drawings${drawings.length ? ` (${drawings.length})` : ''}` },
    { id: 'estimator', label: 'Material Estimator' },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'summary' || tab === 'bq' ? (
          <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={() => exportCSV(packages)}>
            Export CSV
          </Button>
        ) : null}
      </div>

      {/* ─── COST SUMMARY ──────────────────────────────────────────────────── */}
      {tab === 'summary' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Budget',    value: formatCurrency(totalBudget, true),    colour: 'text-slate-900' },
              { label: 'Actual Spent',    value: formatCurrency(totalActual, true),    colour: 'text-orange-600' },
              { label: 'Committed',       value: formatCurrency(totalCommitted, true), colour: 'text-blue-600' },
              { label: 'Variance',        value: formatCurrency(variance, true),       colour: variance >= 0 ? 'text-emerald-600' : 'text-red-500' },
            ].map(k => (
              <Card key={k.label}>
                <CardBody>
                  <p className="text-xs text-slate-500">{k.label}</p>
                  <p className={`text-xl font-bold mt-1 ${k.colour}`}>{k.value}</p>
                </CardBody>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card>
              <CardHeader><span className="text-sm font-semibold text-slate-700">Budget Split by Package</span></CardHeader>
              <CardBody>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} innerRadius={55} dataKey="value" paddingAngle={2}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                    </Pie>
                    <Tooltip formatter={(v: number | string | undefined) => formatCurrency(Number(v ?? 0))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2">
                  {pieData.map(d => (
                    <div key={d.name} className="flex items-center gap-1.5 text-xs">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.fill }} />
                      <span className="text-slate-500 truncate">{d.name}</span>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader><span className="text-sm font-semibold text-slate-700">Budget vs Actual by Package</span></CardHeader>
              <CardBody>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={barData} margin={{ bottom: 50 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-40} textAnchor="end" interval={0} />
                    <YAxis tickFormatter={v => `£${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v: number | string | undefined) => formatCurrency(Number(v ?? 0))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Legend iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="budget" name="Budget" fill="#e2e8f0" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="actual" name="Actual" fill="#f97316" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Work Packages</span></CardHeader>
            <Table>
              <Thead>
                <tr>
                  <Th>Package</Th><Th>Contractor</Th>
                  <Th right>Budget</Th><Th right>Actual</Th><Th right>Variance</Th><Th>Progress</Th>
                </tr>
              </Thead>
              <tbody>
                {packages.map(wp => {
                  const v = wp.budgetCost - wp.actualCost;
                  const colour = CATEGORY_COLOURS[wp.category] ?? '#94a3b8';
                  return (
                    <Tr key={wp.id} className="cursor-pointer" onClick={() => setSelectedPkg(selectedPkg === wp.id ? null : wp.id)}>
                      <Td><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ background: colour }} /><span className="font-medium text-slate-800">{wp.category}</span></div></Td>
                      <Td className="text-slate-500">{wp.contractor || 'TBC'}</Td>
                      <Td right>{formatCurrency(wp.budgetCost)}</Td>
                      <Td right>{formatCurrency(wp.actualCost)}</Td>
                      <Td right><span className={v >= 0 ? 'text-emerald-600 font-medium' : 'text-red-500 font-medium'}>{v >= 0 ? '+' : ''}{formatCurrency(v)}</span></Td>
                      <Td><div className="min-w-[100px]"><ProgressBar value={wp.percentComplete} size="sm" colour={wp.percentComplete === 100 ? 'bg-emerald-500' : wp.percentComplete > 50 ? 'bg-orange-400' : 'bg-slate-400'} showLabel /></div></Td>
                    </Tr>
                  );
                })}
                <tr className="bg-slate-50 border-t-2 border-slate-200">
                  <td colSpan={2} className="px-4 py-2.5 text-xs font-bold text-slate-700">TOTAL</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">{formatCurrency(totalBudget)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-orange-600">{formatCurrency(totalActual)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-600">{formatCurrency(variance)}</td>
                  <td />
                </tr>
              </tbody>
            </Table>
            {selectedPackage && (
              <div className="border-t border-brand-200 bg-brand-50">
                <div className="px-5 py-3">
                  <p className="text-sm font-semibold text-brand-800 mb-3">{selectedPackage.category} — Bill of Quantities</p>
                  <Table>
                    <Thead><tr><Th>Description</Th><Th right>Unit</Th><Th right>Qty</Th><Th right>Unit Rate</Th><Th right>Total</Th></tr></Thead>
                    <tbody>
                      {selectedPackage.bqLines.map(bq => (
                        <Tr key={bq.id}>
                          <Td>{bq.description}</Td>
                          <Td right className="text-slate-400">{bq.unit}</Td>
                          <Td right>{bq.quantity.toLocaleString()}</Td>
                          <Td right>£{bq.unitRate.toLocaleString()}</Td>
                          <Td right className="font-semibold text-slate-800">{formatCurrency(bq.total)}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ─── BILL OF QUANTITIES ────────────────────────────────────────────── */}
      {tab === 'bq' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Full Bill of Quantities</span>
              <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={() => exportCSV(packages)}>Export CSV</Button>
            </div>
          </CardHeader>
          <Table>
            <Thead><tr><Th>Package</Th><Th>Description</Th><Th right>Unit</Th><Th right>Qty</Th><Th right>Rate (£)</Th><Th right>Total (£)</Th></tr></Thead>
            <tbody>
              {packages.map(wp =>
                wp.bqLines.map((bq, i) => (
                  <Tr key={bq.id}>
                    <Td>{i === 0 ? <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full" style={{ background: CATEGORY_COLOURS[wp.category] ?? '#94a3b8' }} /><span className="font-medium text-slate-700 text-xs">{wp.category}</span></div> : null}</Td>
                    <Td>{bq.description}</Td>
                    <Td right className="text-slate-400">{bq.unit}</Td>
                    <Td right>{bq.quantity.toLocaleString()}</Td>
                    <Td right>{bq.unitRate.toLocaleString()}</Td>
                    <Td right className="font-semibold">{bq.total.toLocaleString()}</Td>
                  </Tr>
                ))
              )}
              <tr className="bg-slate-50 border-t-2 border-slate-200">
                <td colSpan={5} className="px-4 py-2.5 text-xs font-bold text-slate-700">TOTAL</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                  {packages.flatMap(p => p.bqLines).reduce((s, b) => s + b.total, 0).toLocaleString()}
                </td>
              </tr>
            </tbody>
          </Table>
        </Card>
      )}

      {/* ─── DRAWINGS ──────────────────────────────────────────────────────── */}
      {tab === 'drawings' && (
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
                  ref={fileInputRef} type="file" multiple
                  accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.dwg,.svg"
                  className="hidden"
                  onChange={e => handleFilePick(e.target.files)}
                />
                <FileImage size={28} className={`mx-auto mb-3 ${uploading ? 'text-brand-500 animate-pulse' : 'text-slate-400'}`} />
                <p className="text-sm font-semibold text-slate-700">
                  {uploading ? 'Uploading…' : 'Click or drag drawings to upload'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Images (JPG, PNG, TIFF), PDF, DWG — max 20 MB per file</p>
                <p className="text-xs text-slate-400 mt-0.5">Upload floor plans and elevations as reference for QS work</p>
              </div>
            </CardBody>
          </Card>

          {/* Filter */}
          {drawings.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => setDrawingFilter('all')}
                className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${drawingFilter === 'all' ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                All ({drawings.length})
              </button>
              {DRAWING_TYPES.filter(t => drawings.some(d => d.type === t.value)).map(t => (
                <button key={t.value} onClick={() => setDrawingFilter(t.value)}
                  className={`text-xs px-3 py-1 rounded-full font-medium border transition-colors ${drawingFilter === t.value ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                  {t.label} ({drawings.filter(d => d.type === t.value).length})
                </button>
              ))}
            </div>
          )}

          {/* Gallery grid */}
          {drawings.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <FolderOpen size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No drawings uploaded yet</p>
              <p className="text-xs mt-1">Upload floor plans and elevation drawings as reference for quantities</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {drawings
                .filter(d => drawingFilter === 'all' || d.type === drawingFilter)
                .map(doc => {
                  const isImage = doc.mimeType.startsWith('image/');
                  const typeLabel = DRAWING_TYPES.find(t => t.value === doc.type)?.label ?? 'Other';
                  return (
                    <Card key={doc.id} className="overflow-hidden">
                      {/* Preview */}
                      <div
                        className="w-full h-40 bg-slate-100 flex items-center justify-center cursor-pointer overflow-hidden hover:opacity-90 transition-opacity"
                        onClick={() => openDrawing(doc)}
                      >
                        {isImage ? (
                          <img src={doc.data} alt={doc.name} className="w-full h-full object-contain" />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-slate-400">
                            <FileImage size={32} />
                            <span className="text-xs font-bold">{doc.name.split('.').pop()?.toUpperCase()}</span>
                          </div>
                        )}
                      </div>
                      {/* Meta */}
                      <CardBody className="py-3">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate">{doc.name}</p>
                            <p className="text-xs text-slate-400">{formatFileSize(doc.size)} · {doc.uploadedDate}</p>
                          </div>
                          <div className="flex gap-1 flex-shrink-0">
                            <button onClick={() => openDrawing(doc)} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors" title="View"><Eye size={14} /></button>
                            <button onClick={() => { if (confirm('Delete this drawing?')) deleteDrawing(doc.id); }} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-red-500 transition-colors" title="Delete"><Trash2 size={14} /></button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={doc.type}
                            onChange={e => updateDrawing(doc.id, { type: e.target.value as DrawingType })}
                            className="text-xs border border-slate-200 rounded px-2 py-1 bg-white flex-1 focus:outline-none focus:ring-1 focus:ring-brand-400"
                          >
                            {DRAWING_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${DRAWING_COLOURS[doc.type]}`}>{typeLabel}</span>
                        </div>
                        <input
                          type="text" placeholder="Add note…" value={doc.notes}
                          onChange={e => updateDrawing(doc.id, { notes: e.target.value })}
                          className="mt-2 w-full text-xs border border-slate-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-brand-400"
                        />
                      </CardBody>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ─── MATERIAL ESTIMATOR ────────────────────────────────────────────── */}
      {tab === 'estimator' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Left: Room schedule */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <SectionTitle>Room Schedule</SectionTitle>
              <Button size="sm" icon={<Plus size={13} />} onClick={addRoom}>Add Room</Button>
            </div>
            <p className="text-xs text-slate-500">Enter each room or space. The estimator calculates material quantities with 10% waste allowance.</p>
            {rooms.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl text-slate-400">
                <Calculator size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No rooms added yet</p>
                <p className="text-xs mt-1">Add rooms to estimate materials</p>
              </div>
            ) : (
              <div className="space-y-3">
                {rooms.map(room => {
                  const floorArea = (room.lengthM * room.widthM).toFixed(1);
                  const wallArea  = (2 * (room.lengthM + room.widthM) * room.heightM).toFixed(1);
                  return (
                    <Card key={room.id}>
                      <CardBody className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text" value={room.name}
                            onChange={e => updateRoom(room.id, { name: e.target.value })}
                            className="text-sm font-semibold text-slate-800 border-0 bg-transparent focus:outline-none focus:ring-1 focus:ring-brand-400 rounded px-1 flex-1"
                            placeholder="Room name"
                          />
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <label className="flex items-center gap-1 text-xs text-slate-500 cursor-pointer">
                              <input type="checkbox" checked={room.isWetRoom}
                                onChange={e => updateRoom(room.id, { isWetRoom: e.target.checked })}
                                className="accent-blue-600" />
                              Wet room
                            </label>
                            <button onClick={() => deleteRoom(room.id)} className="text-slate-300 hover:text-red-400 transition-colors"><X size={14} /></button>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">Length (m)</label>
                            <input type="number" min={0.1} step={0.1} value={room.lengthM}
                              onChange={e => updateRoom(room.id, { lengthM: +e.target.value })}
                              className="w-full text-sm border border-slate-200 rounded-md px-2 py-1.5 text-right" />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">Width (m)</label>
                            <input type="number" min={0.1} step={0.1} value={room.widthM}
                              onChange={e => updateRoom(room.id, { widthM: +e.target.value })}
                              className="w-full text-sm border border-slate-200 rounded-md px-2 py-1.5 text-right" />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">Height (m)</label>
                            <input type="number" min={0.1} step={0.05} value={room.heightM}
                              onChange={e => updateRoom(room.id, { heightM: +e.target.value })}
                              className="w-full text-sm border border-slate-200 rounded-md px-2 py-1.5 text-right" />
                          </div>
                        </div>
                        <div className="flex gap-4 text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                          <span>Floor: <strong className="text-slate-700">{floorArea} m²</strong></span>
                          <span>Walls: <strong className="text-slate-700">{wallArea} m²</strong></span>
                        </div>
                      </CardBody>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Estimated quantities */}
          <div className="space-y-4">
            <SectionTitle>Estimated Quantities</SectionTitle>
            {rooms.length === 0 ? (
              <div className="text-center py-12 text-slate-300">
                <p className="text-sm">Add rooms on the left to see material estimates</p>
              </div>
            ) : (
              <>
                {/* Area summary */}
                <Card>
                  <CardHeader><span className="text-sm font-semibold text-slate-700">Total Areas</span></CardHeader>
                  <CardBody className="grid grid-cols-3 gap-4">
                    {[
                      { label: 'Floor', value: `${materials.totalFloor} m²`, colour: 'text-brand-600' },
                      { label: 'Walls', value: `${materials.totalWall} m²`,  colour: 'text-slate-700' },
                      { label: 'Ceiling',value: `${materials.totalCeiling} m²`, colour: 'text-slate-700' },
                    ].map(a => (
                      <div key={a.label}>
                        <p className="text-xs text-slate-500">{a.label}</p>
                        <p className={`text-lg font-bold ${a.colour}`}>{a.value}</p>
                      </div>
                    ))}
                  </CardBody>
                </Card>

                {/* Materials table */}
                <Card>
                  <CardHeader>
                    <span className="text-sm font-semibold text-slate-700">Material Quantities</span>
                    <span className="text-xs text-slate-400 ml-2">(incl. 10% waste)</span>
                  </CardHeader>
                  <div className="divide-y divide-slate-100">
                    {[
                      { label: 'Plasterboard',         qty: `${materials.plasterboardM2} m²`,   sub: `≈ ${materials.plasterboardSheets} sheets (1200×2400)`, colour: '#6366f1' },
                      { label: 'Floor screed',          qty: `${materials.screedM2} m²`,          sub: 'Liquid screed, allow 75mm depth',    colour: '#f97316' },
                      { label: 'Floor finishes',        qty: `${materials.flooringM2} m²`,        sub: 'Timber/LVT/carpet — all areas',     colour: '#10b981' },
                      { label: 'Paint / emulsion',      qty: `${materials.paintLitres} litres`,   sub: '2 coats, walls & ceilings',         colour: '#f59e0b' },
                      { label: 'Wall & floor tiles',    qty: `${materials.tileM2} m²`,            sub: 'Wet rooms only',                    colour: '#0ea5e9' },
                      { label: 'Insulation',            qty: `${materials.insulationM2} m²`,      sub: 'Floor + ceiling (PIR/mineral wool)', colour: '#84cc16' },
                    ].map(row => (
                      <div key={row.label} className="flex items-center gap-3 px-5 py-3">
                        <div className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: row.colour }} />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-slate-800">{row.label}</p>
                          <p className="text-xs text-slate-400">{row.sub}</p>
                        </div>
                        <p className="text-sm font-bold text-slate-900 font-mono">{row.qty}</p>
                      </div>
                    ))}
                  </div>
                  <div className="px-5 py-3 bg-amber-50 border-t border-amber-100">
                    <p className="text-xs text-amber-700">
                      <strong>Note:</strong> These are indicative quantities for budgeting. Always verify against detailed drawings and obtain contractor quotes before committing.
                    </p>
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
