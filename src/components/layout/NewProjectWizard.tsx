import React, { useState } from 'react';
import { X, ChevronRight, ChevronLeft, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { Project, ProjectStatus, DevelopmentUnit, UnitType } from '../../types';
import { Input, Button } from '../ui';
import { calcSDLT } from '../../utils/calculations';

interface Props {
  onClose: () => void;
  onCreate: (project: Project) => void;
}

const UNIT_TYPES: UnitType[] = ['detached', 'semi-detached', 'terraced', 'apartment', 'bungalow', 'mews'];
const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'appraisal',          label: 'Appraisal' },
  { value: 'planning',           label: 'Planning' },
  { value: 'pre-construction',   label: 'Pre-Construction' },
  { value: 'construction',       label: 'Construction' },
  { value: 'fit-out',            label: 'Fit-out' },
  { value: 'sales',              label: 'Sales' },
  { value: 'complete',           label: 'Complete' },
];

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`; }

function blankUnit(): DevelopmentUnit {
  return { id: uid(), type: 'semi-detached', beds: 3, floorAreaM2: 100, salePrice: 350_000, count: 1 };
}

interface Step1 {
  name: string;
  address: string;
  lpa: string;
  status: ProjectStatus;
  startDate: string;
  targetCompletionDate: string;
  notes: string;
}

interface Step2 {
  units: DevelopmentUnit[];
}

interface Step3 {
  landPurchasePrice: number;
  buildCostPerM2: number;
  contingencyPct: number;
  professionalFeesPct: number;
  cilRatePerM2: number;
  s106Cost: number;
  agentFeesSalesPct: number;
  legalFeesSales: number;
  marketingCost: number;
  targetProfitOnGdvPct: number;
  financeRatePct: number;
  loanToValuePct: number;
  loanTermMonths: number;
}

const STEPS = ['Project Info', 'Development Units', 'Costs & Finance'];

export default function NewProjectWizard({ onClose, onCreate }: Props) {
  const [step, setStep] = useState(0);

  const today = new Date().toISOString().slice(0, 10);
  const inTwoYears = new Date(Date.now() + 2 * 365.25 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [s1, setS1] = useState<Step1>({
    name: '',
    address: '',
    lpa: '',
    status: 'appraisal',
    startDate: today,
    targetCompletionDate: inTwoYears,
    notes: '',
  });

  const [s2, setS2] = useState<Step2>({
    units: [blankUnit()],
  });

  const [s3, setS3] = useState<Step3>({
    landPurchasePrice: 0,
    buildCostPerM2: 1_850,
    contingencyPct: 10,
    professionalFeesPct: 12,
    cilRatePerM2: 0,
    s106Cost: 0,
    agentFeesSalesPct: 1.5,
    legalFeesSales: 0,
    marketingCost: 0,
    targetProfitOnGdvPct: 20,
    financeRatePct: 7,
    loanToValuePct: 65,
    loanTermMonths: 18,
  });

  // Derived totals for step 2 preview
  const gdv = s2.units.reduce((sum, u) => sum + u.salePrice * u.count, 0);
  const totalUnits = s2.units.reduce((sum, u) => sum + u.count, 0);
  const totalFloorArea = s2.units.reduce((sum, u) => sum + u.floorAreaM2 * u.count, 0);

  function addUnit() {
    setS2(d => ({ ...d, units: [...d.units, blankUnit()] }));
  }
  function removeUnit(id: string) {
    setS2(d => ({ ...d, units: d.units.filter(u => u.id !== id) }));
  }
  function patchUnit(id: string, patch: Partial<DevelopmentUnit>) {
    setS2(d => ({ ...d, units: d.units.map(u => u.id === id ? { ...u, ...patch } : u) }));
  }

  const step1Valid = s1.name.trim().length > 0 && s1.address.trim().length > 0;
  const step2Valid = s2.units.length > 0;

  function handleCreate() {
    const id = `proj-${Date.now()}`;
    const sdlt = calcSDLT(s3.landPurchasePrice);
    const project: Project = {
      id,
      name: s1.name.trim(),
      address: s1.address.trim(),
      lpa: s1.lpa.trim(),
      status: s1.status,
      startDate: s1.startDate,
      targetCompletionDate: s1.targetCompletionDate,
      notes: s1.notes,
      thumbnail: undefined,
      appraisal: {
        landPurchasePrice: s3.landPurchasePrice,
        sdlt,
        legalFeesPurchase: 0,
        agentFeePurchase: 0,
        units: s2.units,
        buildCostPerM2: s3.buildCostPerM2,
        contingencyPct: s3.contingencyPct / 100,
        professionalFeesPct: s3.professionalFeesPct / 100,
        financeRatePct: s3.financeRatePct / 100,
        loanToValuePct: s3.loanToValuePct / 100,
        loanTermMonths: s3.loanTermMonths,
        loanFacilities: [],
        cilRatePerM2: s3.cilRatePerM2,
        s106Cost: s3.s106Cost,
        agentFeesSalesPct: s3.agentFeesSalesPct / 100,
        legalFeesSales: s3.legalFeesSales,
        marketingCost: s3.marketingCost,
        targetProfitOnGdvPct: s3.targetProfitOnGdvPct / 100,
      },
      planning: {
        referenceNumber: '', applicationType: 'Full Planning',
        caseOfficer: '', planningAgent: '',
        submissionDate: '', validationDate: '',
        targetDecisionDate: '', actualDecisionDate: '',
        currentStage: 'pre-application', decisionNotice: '',
        conditions: [], s106: [], cilLiability: 0, cilRatePerM2: s3.cilRatePerM2,
        policyRefs: [], notes: '',
      },
      qs: { packages: [], lastUpdated: today },
      timeline: { phases: [] },
      cashflow: {
        equityInput: 0,
        seniorDebtPct: s3.loanToValuePct / 100,
        interestRatePct: s3.financeRatePct / 100,
        months: [],
      },
      risks: [],
      contractors: [],
    };
    onCreate(project);
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden max-h-[90vh]">

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">New Project</h2>
            <p className="text-xs text-slate-500 mt-0.5">Step {step + 1} of {STEPS.length} — {STEPS[step]}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X size={18} /></button>
        </div>

        {/* Step indicator */}
        <div className="px-6 pt-4 pb-0 flex items-center gap-2">
          {STEPS.map((label, i) => (
            <React.Fragment key={label}>
              <div className={`flex items-center gap-1.5 text-xs font-medium ${i === step ? 'text-brand-600' : i < step ? 'text-emerald-600' : 'text-slate-400'}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  i < step ? 'bg-emerald-100 text-emerald-700' :
                  i === step ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400'
                }`}>
                  {i < step ? <CheckCircle2 size={14} /> : i + 1}
                </div>
                <span className="hidden sm:block">{label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={`flex-1 h-px ${i < step ? 'bg-emerald-300' : 'bg-slate-200'}`} />}
            </React.Fragment>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">

          {/* ── Step 1: Project Info ── */}
          {step === 0 && (
            <div className="space-y-4">
              <Input
                label="Project Name *"
                placeholder="e.g. Riverside Mews, Phase 1"
                value={s1.name}
                onChange={e => setS1(d => ({ ...d, name: e.target.value }))}
              />
              <Input
                label="Site Address *"
                placeholder="e.g. 23 Mill Road, Farnham GU9 7AB"
                value={s1.address}
                onChange={e => setS1(d => ({ ...d, address: e.target.value }))}
              />
              <Input
                label="Local Planning Authority (LPA)"
                placeholder="e.g. Waverley Borough Council"
                value={s1.lpa}
                onChange={e => setS1(d => ({ ...d, lpa: e.target.value }))}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Current Stage</label>
                <select
                  value={s1.status}
                  onChange={e => setS1(d => ({ ...d, status: e.target.value as ProjectStatus }))}
                  className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
                  <input type="date" value={s1.startDate}
                    onChange={e => setS1(d => ({ ...d, startDate: e.target.value }))}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Target Completion</label>
                  <input type="date" value={s1.targetCompletionDate}
                    onChange={e => setS1(d => ({ ...d, targetCompletionDate: e.target.value }))}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Notes (optional)</label>
                <textarea
                  value={s1.notes}
                  onChange={e => setS1(d => ({ ...d, notes: e.target.value }))}
                  rows={3}
                  placeholder="Brief description of the site or development…"
                  className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                />
              </div>
            </div>
          )}

          {/* ── Step 2: Development Units ── */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">Add each type of dwelling unit in your scheme. You can edit these in detail later.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      {['Type', 'Beds', 'Floor Area (m²)', 'Sale Price (£)', 'Count', 'Total Value', ''].map(h => (
                        <th key={h} className="text-xs text-slate-500 font-medium text-left pb-2 pr-2">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s2.units.map(u => (
                      <tr key={u.id} className="border-b border-slate-50">
                        <td className="pr-2 py-2">
                          <select value={u.type} onChange={e => patchUnit(u.id, { type: e.target.value as UnitType })}
                            className="text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white w-28">
                            {UNIT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </td>
                        <td className="pr-2 py-2">
                          <input type="number" min={1} max={10} value={u.beds}
                            onChange={e => patchUnit(u.id, { beds: +e.target.value })}
                            className="w-12 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-center" />
                        </td>
                        <td className="pr-2 py-2">
                          <input type="number" min={1} value={u.floorAreaM2}
                            onChange={e => patchUnit(u.id, { floorAreaM2: +e.target.value })}
                            className="w-20 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-right" />
                        </td>
                        <td className="pr-2 py-2">
                          <input type="number" min={0} value={u.salePrice}
                            onChange={e => patchUnit(u.id, { salePrice: +e.target.value })}
                            className="w-28 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-right font-mono" />
                        </td>
                        <td className="pr-2 py-2">
                          <input type="number" min={1} value={u.count}
                            onChange={e => patchUnit(u.id, { count: +e.target.value })}
                            className="w-12 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-center" />
                        </td>
                        <td className="pr-2 py-2 text-xs font-semibold text-emerald-700 font-mono">
                          £{(u.salePrice * u.count).toLocaleString()}
                        </td>
                        <td className="py-2">
                          <button onClick={() => removeUnit(u.id)} disabled={s2.units.length === 1}
                            className="text-slate-300 hover:text-red-400 disabled:opacity-30 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200">
                      <td colSpan={4} className="py-2 text-xs font-semibold text-slate-600">Total GDV</td>
                      <td className="py-2 text-xs text-slate-500">{totalUnits} units</td>
                      <td className="py-2 font-mono text-sm font-bold text-emerald-700">£{gdv.toLocaleString()}</td>
                      <td />
                    </tr>
                    <tr>
                      <td colSpan={7} className="pt-1 text-xs text-slate-400">Total floor area: {totalFloorArea.toLocaleString()} m²</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <button onClick={addUnit}
                className="flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors">
                <Plus size={14} /> Add unit type
              </button>
            </div>
          )}

          {/* ── Step 3: Costs & Finance ── */}
          {step === 2 && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div className="col-span-2">
                <p className="text-xs text-slate-500 mb-4">These are starting estimates — everything can be updated in detail later.</p>
              </div>

              <div className="col-span-2 font-semibold text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1">Land</div>
              <Input label="Land Purchase Price" prefix="£" type="number" value={s3.landPurchasePrice}
                onChange={e => setS3(d => ({ ...d, landPurchasePrice: +e.target.value }))} />
              <div className="flex items-end pb-1">
                <div className="text-xs text-slate-500">
                  <span className="block text-slate-400 mb-1">SDLT (auto)</span>
                  <span className="font-semibold text-slate-700">£{calcSDLT(s3.landPurchasePrice).toLocaleString()}</span>
                </div>
              </div>

              <div className="col-span-2 font-semibold text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1 mt-2">Build Costs</div>
              <Input label="Build Cost per m²" prefix="£" suffix="/m²" type="number" value={s3.buildCostPerM2}
                onChange={e => setS3(d => ({ ...d, buildCostPerM2: +e.target.value }))} />
              <Input label="Contingency" suffix="%" type="number" value={s3.contingencyPct}
                onChange={e => setS3(d => ({ ...d, contingencyPct: +e.target.value }))} />
              <Input label="Professional Fees" suffix="% of build" type="number" value={s3.professionalFeesPct}
                onChange={e => setS3(d => ({ ...d, professionalFeesPct: +e.target.value }))} />

              <div className="col-span-2 font-semibold text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1 mt-2">Planning Costs</div>
              <Input label="CIL Rate" suffix="£/m²" type="number" value={s3.cilRatePerM2}
                onChange={e => setS3(d => ({ ...d, cilRatePerM2: +e.target.value }))} />
              <Input label="S106 Obligations" prefix="£" type="number" value={s3.s106Cost}
                onChange={e => setS3(d => ({ ...d, s106Cost: +e.target.value }))} />

              <div className="col-span-2 font-semibold text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1 mt-2">Sales & Finance</div>
              <Input label="Agent Fees (Sales)" suffix="%" type="number" value={s3.agentFeesSalesPct}
                onChange={e => setS3(d => ({ ...d, agentFeesSalesPct: +e.target.value }))} />
              <Input label="Legal Fees (Sales)" prefix="£" type="number" value={s3.legalFeesSales}
                onChange={e => setS3(d => ({ ...d, legalFeesSales: +e.target.value }))} />
              <Input label="Marketing Budget" prefix="£" type="number" value={s3.marketingCost}
                onChange={e => setS3(d => ({ ...d, marketingCost: +e.target.value }))} />
              <Input label="Target Profit on GDV" suffix="%" type="number" value={s3.targetProfitOnGdvPct}
                onChange={e => setS3(d => ({ ...d, targetProfitOnGdvPct: +e.target.value }))} />
              <Input label="Finance Rate (p.a.)" suffix="%" type="number" value={s3.financeRatePct}
                onChange={e => setS3(d => ({ ...d, financeRatePct: +e.target.value }))} />
              <Input label="Loan to Value" suffix="%" type="number" value={s3.loanToValuePct}
                onChange={e => setS3(d => ({ ...d, loanToValuePct: +e.target.value }))} />
              <Input label="Loan Term" suffix="months" type="number" value={s3.loanTermMonths}
                onChange={e => setS3(d => ({ ...d, loanTermMonths: +e.target.value }))} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
          <button
            onClick={() => step > 0 ? setStep(s => s - 1) : onClose()}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 font-medium transition-colors"
          >
            <ChevronLeft size={16} />
            {step === 0 ? 'Cancel' : 'Back'}
          </button>

          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button
                onClick={() => setStep(s => s + 1)}
                disabled={step === 0 && !step1Valid}
                className="bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-40"
              >
                Next <ChevronRight size={15} className="ml-1" />
              </Button>
            ) : (
              <Button
                onClick={handleCreate}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 size={15} className="mr-1.5" /> Create Project
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
