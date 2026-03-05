import React, { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine,
  BarChart as StackedBarChart,
} from 'recharts';
import { Plus, Trash2, Info, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useProjectStore, useActiveProject } from '../../store/projectStore';
import { Card, CardHeader, CardBody, Button, Input, SectionTitle, Badge } from '../ui';
import {
  calcAppraisalSummary, calcSDLT, calcSensitivity, BCIS_RATES,
  totalFloorAreaM2, totalUnits, calcLoanSummary,
} from '../../utils/calculations';
import { formatCurrency, formatPct } from '../../utils/formatting';
import { DevelopmentUnit, UnitType, LoanFacility, LoanType, RepaymentType, DrawdownProfile } from '../../types';

const UNIT_TYPES: UnitType[] = ['detached', 'semi-detached', 'terraced', 'apartment', 'bungalow', 'mews'];
const LOAN_TYPES: LoanType[] = ['senior-debt', 'mezzanine', 'bridging', 'equity-release', 'revolving'];
const REPAYMENT_TYPES: RepaymentType[] = ['interest-only', 'amortising', 'rolled'];
const DRAWDOWN_PROFILES: DrawdownProfile[] = ['progressive', 'front-loaded', 'back-loaded'];

function uuid() { return `u-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function loanUuid() { return `lf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

export default function SiteAppraisal() {
  const { updateProject } = useProjectStore();
  const project = useActiveProject();
  const [activeTab, setActiveTab] = useState<'inputs' | 'outputs' | 'sensitivity' | 'finance'>('outputs');

  if (!project) return null;
  // Capture as non-nullable const so TypeScript narrows correctly inside closures
  const p = project;
  const appraisal = p.appraisal;
  const summary = calcAppraisalSummary(appraisal);
  const sensitivityGrid = calcSensitivity(appraisal);

  function update(partial: Partial<typeof appraisal>) {
    updateProject({ ...p, appraisal: { ...appraisal, ...partial } });
  }

  function updateUnit(id: string, partial: Partial<DevelopmentUnit>) {
    update({ units: appraisal.units.map(u => u.id === id ? { ...u, ...partial } : u) });
  }

  function addUnit() {
    const newUnit: DevelopmentUnit = {
      id: uuid(), type: 'semi-detached', beds: 3, floorAreaM2: 100, salePrice: 350_000, count: 1,
    };
    update({ units: [...appraisal.units, newUnit] });
  }

  function removeUnit(id: string) {
    update({ units: appraisal.units.filter(u => u.id !== id) });
  }

  // Waterfall chart data
  const waterfallItems = [
    { name: 'GDV',          value: summary.gdv,             fill: '#10b981', isGDV: true },
    { name: 'Land',         value: -summary.landCost,        fill: '#ef4444' },
    { name: 'SDLT',         value: -summary.sdlt,            fill: '#ef4444' },
    { name: 'Legal (Buy)',  value: -summary.legalFeesPurchase,fill: '#f97316' },
    { name: 'Build',        value: -summary.buildCost,       fill: '#ef4444' },
    { name: 'Contingency',  value: -summary.contingency,     fill: '#f97316' },
    { name: 'Prof. Fees',   value: -summary.professionalFees,fill: '#f97316' },
    { name: 'CIL',          value: -summary.cil,             fill: '#f97316' },
    { name: 'S106',         value: -summary.s106,            fill: '#f97316' },
    { name: 'Finance',      value: -summary.financeCost,     fill: '#f97316' },
    { name: 'Agent (Sale)', value: -summary.agentFeesSales,  fill: '#fbbf24' },
    { name: 'Legal (Sale)', value: -summary.legalFeesSales,  fill: '#fbbf24' },
    { name: 'Marketing',    value: -summary.marketingCost,   fill: '#fbbf24' },
    { name: 'Profit',       value: summary.profit,           fill: summary.profit >= 0 ? '#10b981' : '#ef4444', isProfit: true },
  ].filter(d => Math.abs(d.value) > 100);

  const SDLT_CALC = calcSDLT(appraisal.landPurchasePrice);

  // ── Loan facility helpers ──────────────────────────────────────────────────
  const facilities = appraisal.loanFacilities ?? [];

  function updateLoan(id: string, partial: Partial<LoanFacility>) {
    update({ loanFacilities: facilities.map(l => l.id === id ? { ...l, ...partial } : l) });
  }

  function addLoan() {
    const newLoan: LoanFacility = {
      id: loanUuid(), name: 'New Facility', lenderName: '', type: 'senior-debt', enabled: true,
      loanAmountOrPct: 0.60, usesPct: true, interestRatePct: 0.07, arrangementFeePct: 0.015,
      exitFeePct: 0.01, monitoringFeePerMonth: 500, termMonths: 18, repaymentType: 'interest-only',
      drawdownProfile: 'progressive', ltcCovenantPct: 0.65, gdvCovenantPct: 0.70, notes: '',
    };
    update({ loanFacilities: [...facilities, newLoan] });
  }

  function removeLoan(id: string) {
    update({ loanFacilities: facilities.filter(l => l.id !== id) });
  }

  // TDC without finance for covenant checks
  const tdcExclFinance = summary.totalCost - summary.financeCost;
  const gdv = summary.gdv;

  const tabs = [
    { id: 'outputs',     label: 'Appraisal Output' },
    { id: 'inputs',      label: 'Inputs' },
    { id: 'finance',     label: 'Finance' },
    { id: 'sensitivity', label: 'Sensitivity' },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── OUTPUTS TAB ───────────────────────────────────────────────────── */}
      {activeTab === 'outputs' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* KPI Column */}
          <div className="space-y-4">
            {/* Viability Banner */}
            <div className={`rounded-xl p-4 ${summary.viability === 'strong' ? 'bg-emerald-50 border border-emerald-200' : summary.viability === 'marginal' ? 'bg-amber-50 border border-amber-200' : 'bg-red-50 border border-red-200'}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">Viability Assessment</p>
              <p className={`text-2xl font-bold capitalize ${summary.viability === 'strong' ? 'text-emerald-700' : summary.viability === 'marginal' ? 'text-amber-700' : 'text-red-700'}`}>
                {summary.viability}
              </p>
              <p className={`text-sm mt-0.5 ${summary.viability === 'strong' ? 'text-emerald-600' : summary.viability === 'marginal' ? 'text-amber-600' : 'text-red-600'}`}>
                {formatPct(summary.profitOnGdvPct)} profit on GDV
              </p>
            </div>

            <Card>
              <CardBody className="space-y-3">
                {[
                  { label: 'GDV',              value: summary.gdv,             bold: true  },
                  { label: 'Total Development Cost', value: summary.totalCost,  bold: true  },
                  { label: 'Profit £',         value: summary.profit,          bold: true, green: true },
                  { label: 'Profit on GDV',    value: null, pct: summary.profitOnGdvPct },
                  { label: 'Profit on Cost',   value: null, pct: summary.profitOnCostPct },
                  { label: 'Residual Land Value', value: summary.residualLandValue, bold: true },
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center border-b border-slate-50 pb-2 last:border-0 last:pb-0">
                    <span className="text-xs text-slate-500">{row.label}</span>
                    <span className={`text-sm ${row.bold ? 'font-bold' : 'font-medium'} ${row.green && row.value! > 0 ? 'text-emerald-600' : row.green ? 'text-red-600' : 'text-slate-900'}`}>
                      {row.value !== undefined && row.value !== null ? formatCurrency(row.value) : row.pct !== undefined ? formatPct(row.pct) : ''}
                    </span>
                  </div>
                ))}
              </CardBody>
            </Card>

            {/* Unit Summary */}
            <Card>
              <CardHeader><span className="text-sm font-semibold text-slate-700">Development Summary</span></CardHeader>
              <CardBody className="space-y-2">
                {[
                  { label: 'Total Units',    value: String(totalUnits(appraisal.units)) },
                  { label: 'Total GIA (m²)', value: `${totalFloorAreaM2(appraisal.units).toLocaleString()} m²` },
                  { label: 'Build Cost/m²',  value: `£${appraisal.buildCostPerM2.toLocaleString()}/m²` },
                  { label: 'Avg Sale Price', value: formatCurrency(summary.gdv / (totalUnits(appraisal.units) || 1)) },
                  { label: 'SDLT on Land',   value: formatCurrency(SDLT_CALC) },
                ].map(row => (
                  <div key={row.label} className="flex justify-between">
                    <span className="text-xs text-slate-500">{row.label}</span>
                    <span className="text-xs font-semibold text-slate-700">{row.value}</span>
                  </div>
                ))}
              </CardBody>
            </Card>
          </div>

          {/* Waterfall Chart */}
          <div className="xl:col-span-2">
            <Card className="h-full">
              <CardHeader><span className="text-sm font-semibold text-slate-700">Cost Waterfall (GDV → Profit)</span></CardHeader>
              <CardBody>
                <ResponsiveContainer width="100%" height={380}>
                  <BarChart data={waterfallItems} margin={{ top: 10, right: 10, bottom: 60, left: 20 }}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      angle={-45}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis
                      tickFormatter={v => `£${(Math.abs(v) / 1_000_000).toFixed(1)}m`}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <Tooltip
                      formatter={(value: number | string | undefined) => [formatCurrency(Math.abs(Number(value ?? 0))), '']}
                      labelStyle={{ fontSize: 12, fontWeight: 600 }}
                      contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                    />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
                      {waterfallItems.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} fillOpacity={0.9} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                {/* Cost Breakdown List */}
                <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1">
                  {waterfallItems.slice(1).map(item => (
                    <div key={item.name} className="flex justify-between text-xs py-0.5 border-b border-slate-50">
                      <span className="text-slate-500">{item.name}</span>
                      <span className={`font-medium ${item.isProfit ? (item.value >= 0 ? 'text-emerald-600' : 'text-red-600') : 'text-slate-700'}`}>
                        {formatCurrency(Math.abs(item.value))}
                      </span>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ─── INPUTS TAB ────────────────────────────────────────────────────── */}
      {activeTab === 'inputs' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Units */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">Development Units (GDV)</span>
                <Button size="sm" icon={<Plus size={13} />} onClick={addUnit}>Add Unit Type</Button>
              </div>
            </CardHeader>
            <CardBody>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      {['Type', 'Beds', 'Floor Area (m²)', 'Sale Price (£)', 'Count', 'Total Value', ''].map(h => (
                        <th key={h} className="text-xs text-slate-500 font-medium text-left pb-2 pr-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {appraisal.units.map(u => (
                      <tr key={u.id} className="border-b border-slate-50">
                        <td className="pr-3 py-2">
                          <select
                            value={u.type}
                            onChange={e => updateUnit(u.id, { type: e.target.value as UnitType })}
                            className="text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white"
                          >
                            {UNIT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </td>
                        <td className="pr-3 py-2">
                          <input type="number" value={u.beds} onChange={e => updateUnit(u.id, { beds: +e.target.value })}
                            className="w-14 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-center" />
                        </td>
                        <td className="pr-3 py-2">
                          <input type="number" value={u.floorAreaM2} onChange={e => updateUnit(u.id, { floorAreaM2: +e.target.value })}
                            className="w-20 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-right" />
                        </td>
                        <td className="pr-3 py-2">
                          <input type="number" value={u.salePrice} onChange={e => updateUnit(u.id, { salePrice: +e.target.value })}
                            className="w-28 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-right font-mono" />
                        </td>
                        <td className="pr-3 py-2">
                          <input type="number" value={u.count} min={1} onChange={e => updateUnit(u.id, { count: +e.target.value })}
                            className="w-14 text-xs border border-slate-200 rounded-md px-2 py-1.5 text-center" />
                        </td>
                        <td className="pr-3 py-2 font-mono text-xs font-semibold text-emerald-700">
                          {formatCurrency(u.salePrice * u.count)}
                        </td>
                        <td className="py-2">
                          <button onClick={() => removeUnit(u.id)} className="text-slate-300 hover:text-red-400 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200">
                      <td colSpan={4} className="py-2 text-xs font-semibold text-slate-600">Total GDV</td>
                      <td className="py-2 text-xs text-slate-500">{totalUnits(appraisal.units)} units</td>
                      <td className="py-2 font-mono text-sm font-bold text-emerald-700">{formatCurrency(summary.gdv)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {/* BCIS Benchmarks */}
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-xs font-semibold text-blue-700 mb-2 flex items-center gap-1"><Info size={12} /> BCIS Build Cost Benchmarks (England 2024)</p>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {Object.entries(BCIS_RATES).map(([type, r]) => (
                    <div key={type} className="bg-white rounded p-2">
                      <p className="font-medium text-slate-700 capitalize">{type}</p>
                      <p className="text-slate-500">£{r.low.toLocaleString()}–£{r.high.toLocaleString()}/m²</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Land & Acquisition */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Land & Acquisition Costs</span></CardHeader>
            <CardBody className="space-y-4">
              <Input label="Land Purchase Price" prefix="£" type="number" value={appraisal.landPurchasePrice}
                onChange={e => update({ landPurchasePrice: +e.target.value })} />
              {/* SDLT — auto or manual override */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">SDLT</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-500">
                    <input
                      type="checkbox"
                      checked={!!appraisal.sdltOverridden}
                      onChange={e => update({
                        sdltOverridden: e.target.checked,
                        sdlt: e.target.checked ? SDLT_CALC : 0,
                      })}
                      className="accent-brand-600"
                    />
                    Override (manual entry)
                  </label>
                </div>
                {appraisal.sdltOverridden ? (
                  <Input prefix="£" type="number" value={appraisal.sdlt}
                    onChange={e => update({ sdlt: +e.target.value })} />
                ) : (
                  <div className="p-3 bg-slate-50 rounded-lg flex justify-between text-xs">
                    <span className="text-slate-600">Auto-calculated (3% surcharge — additional dwellings)</span>
                    <span className="font-semibold text-slate-800">{formatCurrency(SDLT_CALC)}</span>
                  </div>
                )}
              </div>
              <Input label="Legal Fees (Purchase)" prefix="£" type="number" value={appraisal.legalFeesPurchase}
                onChange={e => update({ legalFeesPurchase: +e.target.value })} />
              <Input label="Agent Fee (Purchase)" prefix="£" type="number" value={appraisal.agentFeePurchase}
                onChange={e => update({ agentFeePurchase: +e.target.value })} />
            </CardBody>
          </Card>

          {/* Build Costs */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Build Costs & Programme</span></CardHeader>
            <CardBody className="space-y-4">
              <Input label="Build Cost per m²" prefix="£" suffix="/m²" type="number" value={appraisal.buildCostPerM2}
                onChange={e => update({ buildCostPerM2: +e.target.value })} />
              <div className="p-3 bg-slate-50 rounded-lg flex justify-between text-xs">
                <span className="text-slate-600">Total Build Cost ({totalFloorAreaM2(appraisal.units).toLocaleString()} m²)</span>
                <span className="font-semibold text-slate-800">{formatCurrency(summary.buildCost)}</span>
              </div>
              <Input label="Contingency %" suffix="%" type="number" value={(appraisal.contingencyPct * 100).toFixed(0)}
                onChange={e => update({ contingencyPct: +e.target.value / 100 })} />
              <Input label="Professional Fees %" suffix="%" type="number" value={(appraisal.professionalFeesPct * 100).toFixed(0)}
                onChange={e => update({ professionalFeesPct: +e.target.value / 100 })} />
            </CardBody>
          </Card>

          {/* Finance */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Finance</span></CardHeader>
            <CardBody className="space-y-4">
              <Input label="Finance Rate (per annum)" suffix="%" type="number" value={(appraisal.financeRatePct * 100).toFixed(1)}
                onChange={e => update({ financeRatePct: +e.target.value / 100 })} />
              <Input label="Loan to Value %" suffix="%" type="number" value={(appraisal.loanToValuePct * 100).toFixed(0)}
                onChange={e => update({ loanToValuePct: +e.target.value / 100 })} />
              <Input label="Loan Term" suffix="months" type="number" value={appraisal.loanTermMonths}
                onChange={e => update({ loanTermMonths: +e.target.value })} />
              <div className="p-3 bg-slate-50 rounded-lg flex justify-between text-xs">
                <span className="text-slate-600">Estimated Finance Cost</span>
                <span className="font-semibold text-slate-800">{formatCurrency(summary.financeCost)}</span>
              </div>
            </CardBody>
          </Card>

          {/* Planning / S106 / Sales */}
          <Card>
            <CardHeader><span className="text-sm font-semibold text-slate-700">Planning, Sales & Other Costs</span></CardHeader>
            <CardBody className="space-y-4">
              <Input label="CIL Rate (£/m²)" suffix="/m²" type="number" value={appraisal.cilRatePerM2}
                onChange={e => update({ cilRatePerM2: +e.target.value })} />
              <Input label="S106 Costs" prefix="£" type="number" value={appraisal.s106Cost}
                onChange={e => update({ s106Cost: +e.target.value })} />
              <Input label="Agent Fees (Sales) %" suffix="%" type="number" value={(appraisal.agentFeesSalesPct * 100).toFixed(1)}
                onChange={e => update({ agentFeesSalesPct: +e.target.value / 100 })} />
              <Input label="Legal Fees (Sales)" prefix="£" type="number" value={appraisal.legalFeesSales}
                onChange={e => update({ legalFeesSales: +e.target.value })} />
              <Input label="Marketing Budget" prefix="£" type="number" value={appraisal.marketingCost}
                onChange={e => update({ marketingCost: +e.target.value })} />
              <Input label="Target Profit on GDV %" suffix="%" type="number" value={(appraisal.targetProfitOnGdvPct * 100).toFixed(0)}
                onChange={e => update({ targetProfitOnGdvPct: +e.target.value / 100 })} />
            </CardBody>
          </Card>
        </div>
      )}

      {/* ─── FINANCE TAB ───────────────────────────────────────────────────── */}
      {activeTab === 'finance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Left: Loan Facilities editor */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <SectionTitle>Loan Facilities</SectionTitle>
                <Button size="sm" icon={<Plus size={13} />} onClick={addLoan}>Add Facility</Button>
              </div>
              {facilities.length === 0 && (
                <div className="text-sm text-slate-400 text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">
                  No loan facilities. Click "Add Facility" to model your finance structure.
                </div>
              )}
              {facilities.map(loan => {
                const ls = calcLoanSummary(loan, tdcExclFinance, gdv);
                return (
                  <Card key={loan.id} className={loan.enabled ? '' : 'opacity-50'}>
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox" checked={loan.enabled}
                            onChange={e => updateLoan(loan.id, { enabled: e.target.checked })}
                            className="accent-brand-600"
                          />
                          <span className="text-sm font-bold text-slate-800">{loan.name || 'Unnamed Facility'}</span>
                        </label>
                        <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full capitalize">{loan.type.replace('-', ' ')}</span>
                        {ls.ltcBreached && <span className="flex items-center gap-1 text-xs text-red-600 font-medium"><AlertTriangle size={11} />LTC</span>}
                        <button onClick={() => removeLoan(loan.id)} className="ml-auto text-slate-300 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
                      </div>
                    </CardHeader>
                    <CardBody className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Input label="Facility Name" value={loan.name} onChange={e => updateLoan(loan.id, { name: e.target.value })} />
                        <Input label="Lender" value={loan.lenderName} onChange={e => updateLoan(loan.id, { lenderName: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Type</label>
                          <select value={loan.type} onChange={e => updateLoan(loan.id, { type: e.target.value as LoanType })}
                            className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500">
                            {LOAN_TYPES.map(t => <option key={t} value={t}>{t.replace('-', ' ')}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Repayment</label>
                          <select value={loan.repaymentType} onChange={e => updateLoan(loan.id, { repaymentType: e.target.value as RepaymentType })}
                            className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500">
                            {REPAYMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>
                      {/* Amount */}
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <label className="block text-xs font-semibold text-slate-500 mb-1">
                            {loan.usesPct ? 'Amount (% of TDC)' : 'Amount (£)'}
                          </label>
                          {loan.usesPct ? (
                            <Input suffix="% TDC" type="number" value={(loan.loanAmountOrPct * 100).toFixed(0)}
                              onChange={e => updateLoan(loan.id, { loanAmountOrPct: +e.target.value / 100 })} />
                          ) : (
                            <Input prefix="£" type="number" value={loan.loanAmountOrPct}
                              onChange={e => updateLoan(loan.id, { loanAmountOrPct: +e.target.value })} />
                          )}
                        </div>
                        <label className="flex items-center gap-1.5 cursor-pointer mt-4 text-xs text-slate-600">
                          <input type="checkbox" checked={loan.usesPct} onChange={e => updateLoan(loan.id, { usesPct: e.target.checked })} className="accent-brand-600" />
                          % of TDC
                        </label>
                        <span className="text-xs text-slate-400 mt-4">{formatCurrency(ls.loanAmount)}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <Input label="Rate (p.a.)" suffix="%" type="number" value={(loan.interestRatePct * 100).toFixed(1)}
                          onChange={e => updateLoan(loan.id, { interestRatePct: +e.target.value / 100 })} />
                        <Input label="Arrangement" suffix="%" type="number" value={(loan.arrangementFeePct * 100).toFixed(1)}
                          onChange={e => updateLoan(loan.id, { arrangementFeePct: +e.target.value / 100 })} />
                        <Input label="Exit Fee" suffix="%" type="number" value={(loan.exitFeePct * 100).toFixed(1)}
                          onChange={e => updateLoan(loan.id, { exitFeePct: +e.target.value / 100 })} />
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <Input label="Monitoring £/mth" prefix="£" type="number" value={loan.monitoringFeePerMonth}
                          onChange={e => updateLoan(loan.id, { monitoringFeePerMonth: +e.target.value })} />
                        <Input label="Term (months)" type="number" value={loan.termMonths}
                          onChange={e => updateLoan(loan.id, { termMonths: +e.target.value })} />
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Drawdown</label>
                          <select value={loan.drawdownProfile} onChange={e => updateLoan(loan.id, { drawdownProfile: e.target.value as DrawdownProfile })}
                            className="w-full text-sm border border-slate-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500">
                            {DRAWDOWN_PROFILES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Input label="LTC Covenant max" suffix="%" type="number" value={(loan.ltcCovenantPct * 100).toFixed(0)}
                          onChange={e => updateLoan(loan.id, { ltcCovenantPct: +e.target.value / 100 })} />
                        <Input label="GDV Covenant max" suffix="%" type="number" value={(loan.gdvCovenantPct * 100).toFixed(0)}
                          onChange={e => updateLoan(loan.id, { gdvCovenantPct: +e.target.value / 100 })} />
                      </div>
                      {/* Cost summary for this facility */}
                      <div className="bg-slate-50 rounded-lg p-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                        {[
                          { label: 'Loan Amount',      val: ls.loanAmount },
                          { label: 'Arrangement Fee',  val: ls.arrangementFee },
                          { label: 'Interest',         val: ls.interest },
                          { label: 'Exit Fee',         val: ls.exitFee },
                          { label: 'Monitoring',       val: ls.monitoring },
                          { label: 'Total Cost',       val: ls.total, bold: true },
                        ].map(row => (
                          <div key={row.label} className="flex justify-between">
                            <span className="text-slate-500">{row.label}</span>
                            <span className={`font-medium ${row.bold ? 'text-brand-700 font-bold' : 'text-slate-700'}`}>{formatCurrency(row.val)}</span>
                          </div>
                        ))}
                      </div>
                      {/* Covenant badges */}
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="text-slate-500">LTC actual:</span>
                        <span className={`font-semibold px-2 py-0.5 rounded-full ${ls.ltcBreached ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {formatPct(ls.ltcPct)} {ls.ltcBreached ? '⚠ BREACHED' : '✓ OK'}
                        </span>
                        <span className="text-slate-500 ml-2">GDV cover:</span>
                        <span className={`font-semibold px-2 py-0.5 rounded-full ${ls.gdvBreached ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {formatPct(ls.gdvPct)} {ls.gdvBreached ? '⚠ BREACHED' : '✓ OK'}
                        </span>
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>

            {/* Right: Finance Summary */}
            <div className="space-y-4">
              <SectionTitle>Finance Summary</SectionTitle>

              {/* Total finance cost card */}
              <Card>
                <CardBody>
                  <p className="text-xs text-slate-500 mb-1">Total Finance Cost (all enabled facilities)</p>
                  <p className="text-2xl font-bold text-orange-600">{formatCurrency(summary.financeCost)}</p>
                  <p className="text-xs text-slate-400 mt-1">{formatPct(summary.totalCost > 0 ? summary.financeCost / summary.totalCost : 0)} of TDC</p>
                </CardBody>
              </Card>

              {/* Stacked cost breakdown chart */}
              {summary.loanBreakdown.length > 0 && (
                <Card>
                  <CardHeader><span className="text-sm font-semibold text-slate-700">Finance Cost Breakdown by Facility</span></CardHeader>
                  <CardBody>
                    <ResponsiveContainer width="100%" height={220}>
                      <StackedBarChart
                        data={summary.loanBreakdown.map(l => ({
                          name: l.name,
                          arrangement: l.arrangementFee,
                          interest: l.interest,
                          exit: l.exitFee,
                          monitoring: l.monitoring,
                        }))}
                        margin={{ top: 10, right: 10, bottom: 40, left: 10 }}
                      >
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={50} />
                        <YAxis tickFormatter={v => `£${(v / 1_000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(v: number | string | undefined) => [formatCurrency(Number(v ?? 0)), '']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                        <Bar dataKey="arrangement" name="Arrangement" stackId="a" fill="#6366f1" />
                        <Bar dataKey="interest"    name="Interest"    stackId="a" fill="#f97316" />
                        <Bar dataKey="exit"        name="Exit Fee"    stackId="a" fill="#ef4444" />
                        <Bar dataKey="monitoring"  name="Monitoring"  stackId="a" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      </StackedBarChart>
                    </ResponsiveContainer>
                    {/* Legend */}
                    <div className="flex flex-wrap gap-3 mt-2 text-xs">
                      {[['Arrangement','#6366f1'],['Interest','#f97316'],['Exit Fee','#ef4444'],['Monitoring','#94a3b8']].map(([label, colour]) => (
                        <div key={label} className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-sm" style={{ background: colour }} />
                          <span className="text-slate-600">{label}</span>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* Per-facility comparison table */}
              {summary.loanBreakdown.length > 0 && (
                <Card>
                  <CardHeader><span className="text-sm font-semibold text-slate-700">Lender Comparison</span></CardHeader>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50">
                          <th className="text-left px-4 py-2 text-slate-500 font-medium">Facility</th>
                          <th className="text-right px-3 py-2 text-slate-500 font-medium">Amount</th>
                          <th className="text-right px-3 py-2 text-slate-500 font-medium">Total Cost</th>
                          <th className="text-right px-3 py-2 text-slate-500 font-medium">Eff. Rate</th>
                          <th className="text-right px-3 py-2 text-slate-500 font-medium">LTC</th>
                          <th className="text-right px-3 py-2 text-slate-500 font-medium">GDV</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.loanBreakdown.map(ls => (
                          <tr key={ls.name} className="border-b border-slate-50 hover:bg-slate-50">
                            <td className="px-4 py-2">
                              <div>
                                <p className="font-semibold text-slate-800">{ls.name}</p>
                                <p className="text-slate-400">{ls.lenderName}</p>
                              </div>
                            </td>
                            <td className="text-right px-3 py-2 font-mono text-slate-700">{formatCurrency(ls.loanAmount)}</td>
                            <td className="text-right px-3 py-2 font-mono font-semibold text-orange-600">{formatCurrency(ls.total)}</td>
                            <td className="text-right px-3 py-2 font-mono text-slate-700">{formatPct(ls.loanAmount > 0 ? ls.total / ls.loanAmount : 0)}</td>
                            <td className="text-right px-3 py-2">
                              <span className={`font-semibold ${ls.ltcBreached ? 'text-red-600' : 'text-emerald-600'}`}>{formatPct(ls.ltcPct)}</span>
                            </td>
                            <td className="text-right px-3 py-2">
                              <span className={`font-semibold ${ls.gdvBreached ? 'text-red-600' : 'text-emerald-600'}`}>{formatPct(ls.gdvPct)}</span>
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50 font-semibold border-t-2 border-slate-200">
                          <td className="px-4 py-2 text-slate-700">Total</td>
                          <td className="text-right px-3 py-2 font-mono text-slate-700">{formatCurrency(summary.loanBreakdown.reduce((s, l) => s + l.loanAmount, 0))}</td>
                          <td className="text-right px-3 py-2 font-mono text-orange-600">{formatCurrency(summary.financeCost)}</td>
                          <td colSpan={3} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Covenant summary */}
              {summary.loanBreakdown.some(l => l.ltcBreached || l.gdvBreached) && (
                <Card className="border-red-200 bg-red-50">
                  <CardBody>
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-red-800">Covenant Breaches Detected</p>
                        {summary.loanBreakdown.filter(l => l.ltcBreached).map(l => (
                          <p key={l.name} className="text-xs text-red-700 mt-0.5">{l.name}: LTC {formatPct(l.ltcPct)} exceeds covenant</p>
                        ))}
                        {summary.loanBreakdown.filter(l => l.gdvBreached).map(l => (
                          <p key={l.name} className="text-xs text-red-700 mt-0.5">{l.name}: GDV cover {formatPct(l.gdvPct)} exceeds covenant</p>
                        ))}
                      </div>
                    </div>
                  </CardBody>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── SENSITIVITY TAB ───────────────────────────────────────────────── */}
      {activeTab === 'sensitivity' && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-brand-600" />
              <span className="text-sm font-semibold text-slate-700">Sensitivity Analysis — Profit on GDV %</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Rows = build cost variance · Columns = sales price variance</p>
          </CardHeader>
          <CardBody>
            <div className="overflow-x-auto">
              <table className="text-xs w-full">
                <thead>
                  <tr>
                    <th className="text-slate-500 font-medium pb-2 text-left w-28">Build ↓ / Sales →</th>
                    {sensitivityGrid[0].map(cell => (
                      <th key={cell.salesDelta} className="pb-2 px-2 text-center font-medium text-slate-600">
                        {cell.salesDelta >= 0 ? '+' : ''}{(cell.salesDelta * 100).toFixed(0)}%
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sensitivityGrid.map((row, ri) => (
                    <tr key={ri}>
                      <td className="py-1 pr-2 font-medium text-slate-600">
                        {row[0].buildDelta >= 0 ? '+' : ''}{(row[0].buildDelta * 100).toFixed(0)}%
                      </td>
                      {row.map((cell, ci) => {
                        const isBase = cell.salesDelta === 0 && cell.buildDelta === 0;
                        const bg = cell.viability === 'strong' ? 'bg-emerald-100 text-emerald-800' :
                                   cell.viability === 'marginal' ? 'bg-amber-100 text-amber-800' :
                                   'bg-red-100 text-red-800';
                        return (
                          <td key={ci} className={`px-2 py-1.5 text-center font-mono rounded ${bg} ${isBase ? 'ring-2 ring-brand-500' : ''}`}>
                            {formatPct(cell.profitOnGdvPct)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-4 mt-4 text-xs">
              {[
                { label: 'Strong (≥18%)',    cls: 'bg-emerald-100 text-emerald-800' },
                { label: 'Marginal (10-18%)', cls: 'bg-amber-100 text-amber-800' },
                { label: 'Unviable (<10%)',  cls: 'bg-red-100 text-red-800' },
              ].map(l => (
                <div key={l.label} className="flex items-center gap-1.5">
                  <div className={`w-8 h-4 rounded text-center leading-4 ${l.cls}`} />
                  <span className="text-slate-600">{l.label}</span>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <div className="w-8 h-4 rounded ring-2 ring-brand-500 bg-slate-100" />
                <span className="text-slate-600">Base case</span>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
