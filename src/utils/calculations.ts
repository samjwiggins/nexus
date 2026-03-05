import { Appraisal, DevelopmentUnit, LoanFacility } from '../types';

// ─── GDV ─────────────────────────────────────────────────────────────────────
export function calcGDV(units: DevelopmentUnit[]): number {
  return units.reduce((sum, u) => sum + u.salePrice * u.count, 0);
}

export function totalUnits(units: DevelopmentUnit[]): number {
  return units.reduce((sum, u) => sum + u.count, 0);
}

export function totalFloorAreaM2(units: DevelopmentUnit[]): number {
  return units.reduce((sum, u) => sum + u.floorAreaM2 * u.count, 0);
}

// ─── SDLT (England & Wales – residential, non-first-time-buyer) ──────────────
export function calcSDLT(price: number): number {
  if (price <= 0) return 0;
  // Surcharge rate for additional dwellings (3% extra applies to developers)
  // Standard residential bands + 3% surcharge
  const bands = [
    { limit: 250_000,    rate: 0.03 },
    { limit: 925_000,    rate: 0.08 },
    { limit: 1_500_000,  rate: 0.13 },
    { limit: Infinity,   rate: 0.15 },
  ];
  let tax = 0;
  let prev = 0;
  for (const band of bands) {
    const taxable = Math.min(price, band.limit) - prev;
    if (taxable <= 0) break;
    tax += taxable * band.rate;
    prev = band.limit;
  }
  return Math.round(tax);
}

// ─── Build Costs ─────────────────────────────────────────────────────────────
export function calcBuildCost(appraisal: Appraisal): number {
  const area = totalFloorAreaM2(appraisal.units);
  return area * appraisal.buildCostPerM2;
}

export function calcContingency(appraisal: Appraisal): number {
  return calcBuildCost(appraisal) * appraisal.contingencyPct;
}

export function calcProfessionalFees(appraisal: Appraisal): number {
  return calcBuildCost(appraisal) * appraisal.professionalFeesPct;
}

export function calcCIL(appraisal: Appraisal): number {
  return totalFloorAreaM2(appraisal.units) * appraisal.cilRatePerM2;
}

export function calcAgentFeesSales(appraisal: Appraisal): number {
  return calcGDV(appraisal.units) * appraisal.agentFeesSalesPct;
}

// ─── Finance Costs ────────────────────────────────────────────────────────────

export interface LoanSummary {
  name: string;
  lenderName: string;
  loanAmount: number;
  arrangementFee: number;
  interest: number;
  exitFee: number;
  monitoring: number;
  total: number;
  ltcPct: number;
  gdvPct: number;
  ltcBreached: boolean;
  gdvBreached: boolean;
}

export function calcLoanSummary(loan: LoanFacility, tdc: number, gdv: number): LoanSummary {
  const loanAmount = loan.usesPct ? tdc * loan.loanAmountOrPct : loan.loanAmountOrPct;
  const arrangementFee = loanAmount * loan.arrangementFeePct;
  const exitFee = loanAmount * loan.exitFeePct;
  const monitoring = loan.monitoringFeePerMonth * loan.termMonths;

  // Drawdown factor for interest calculation
  const drawdownFactor =
    loan.drawdownProfile === 'front-loaded' ? 0.75 :
    loan.drawdownProfile === 'back-loaded'  ? 0.35 : 0.5; // progressive

  let interest: number;
  const monthlyRate = loan.interestRatePct / 12;
  if (loan.repaymentType === 'rolled') {
    // Compound (capitalised) interest on effective drawn amount
    interest = loanAmount * drawdownFactor * (Math.pow(1 + monthlyRate, loan.termMonths) - 1);
  } else {
    // Interest-only or amortising — simple monthly interest
    interest = loanAmount * drawdownFactor * monthlyRate * loan.termMonths;
  }

  const total = arrangementFee + interest + exitFee + monitoring;
  const ltcPct = tdc > 0 ? loanAmount / tdc : 0;
  const gdvPct = gdv > 0 ? loanAmount / gdv : 0;

  return {
    name: loan.name,
    lenderName: loan.lenderName,
    loanAmount,
    arrangementFee,
    interest,
    exitFee,
    monitoring,
    total,
    ltcPct,
    gdvPct,
    ltcBreached: ltcPct > loan.ltcCovenantPct,
    gdvBreached: gdvPct > loan.gdvCovenantPct,
  };
}

export function calcMultiFacilityFinanceCost(appraisal: Appraisal, tdc: number, gdv: number): number {
  if (!appraisal.loanFacilities || appraisal.loanFacilities.length === 0) {
    return calcLegacyFinanceCost(appraisal);
  }
  return appraisal.loanFacilities
    .filter(l => l.enabled)
    .reduce((sum, loan) => sum + calcLoanSummary(loan, tdc, gdv).total, 0);
}

function calcLegacyFinanceCost(appraisal: Appraisal): number {
  const buildCost = calcBuildCost(appraisal);
  const fees = calcProfessionalFees(appraisal);
  const land = appraisal.landPurchasePrice;
  const totalCostBase = buildCost + fees + land;
  const loanAmount = totalCostBase * appraisal.loanToValuePct;
  const months = appraisal.loanTermMonths;
  const monthlyRate = appraisal.financeRatePct / 12;
  return loanAmount * monthlyRate * months * 0.6;
}

export function calcFinanceCost(appraisal: Appraisal): number {
  // Estimate TDC and GDV for multi-facility calc (without finance cost to avoid circularity)
  const buildCost = calcBuildCost(appraisal);
  const contingency = calcContingency(appraisal);
  const professionalFees = calcProfessionalFees(appraisal);
  const sdlt = calcSDLT(appraisal.landPurchasePrice);
  const cil = calcCIL(appraisal);
  const gdv = calcGDV(appraisal.units);
  const agentFeesSales = calcAgentFeesSales(appraisal);
  const tdc =
    appraisal.landPurchasePrice + sdlt + appraisal.legalFeesPurchase + appraisal.agentFeePurchase +
    buildCost + contingency + professionalFees + cil + appraisal.s106Cost +
    agentFeesSales + appraisal.legalFeesSales + appraisal.marketingCost;
  return calcMultiFacilityFinanceCost(appraisal, tdc, gdv);
}

// ─── Total Development Cost & Profit ─────────────────────────────────────────
export interface AppraisalSummary {
  gdv: number;
  landCost: number;
  sdlt: number;
  legalFeesPurchase: number;
  agentFeePurchase: number;
  buildCost: number;
  contingency: number;
  professionalFees: number;
  cil: number;
  s106: number;
  financeCost: number;
  loanBreakdown: LoanSummary[];
  agentFeesSales: number;
  legalFeesSales: number;
  marketingCost: number;
  totalCost: number;
  profit: number;
  profitOnGdvPct: number;
  profitOnCostPct: number;
  residualLandValue: number;
  viability: 'strong' | 'marginal' | 'unviable';
}

export function calcAppraisalSummary(appraisal: Appraisal): AppraisalSummary {
  const gdv = calcGDV(appraisal.units);
  const sdlt = appraisal.sdltOverridden ? appraisal.sdlt : calcSDLT(appraisal.landPurchasePrice);
  const buildCost = calcBuildCost(appraisal);
  const contingency = calcContingency(appraisal);
  const professionalFees = calcProfessionalFees(appraisal);
  const cil = calcCIL(appraisal);
  const agentFeesSales = calcAgentFeesSales(appraisal);

  // Compute TDC (excluding finance) for loan covenant checks
  const tdcExclFinance =
    appraisal.landPurchasePrice + sdlt + appraisal.legalFeesPurchase + appraisal.agentFeePurchase +
    buildCost + contingency + professionalFees + cil + appraisal.s106Cost +
    agentFeesSales + appraisal.legalFeesSales + appraisal.marketingCost;

  // Multi-facility loan breakdown
  const loanBreakdown: LoanSummary[] = (appraisal.loanFacilities ?? [])
    .filter(l => l.enabled)
    .map(l => calcLoanSummary(l, tdcExclFinance, gdv));
  const financeCost = loanBreakdown.length > 0
    ? loanBreakdown.reduce((s, l) => s + l.total, 0)
    : calcLegacyFinanceCost(appraisal);

  const totalCost = tdcExclFinance + financeCost;

  const profit = gdv - totalCost;
  const profitOnGdvPct = gdv > 0 ? profit / gdv : 0;
  const profitOnCostPct = totalCost > 0 ? profit / totalCost : 0;
  const nonLandCosts = buildCost + contingency + professionalFees + cil + appraisal.s106Cost + financeCost + agentFeesSales + appraisal.legalFeesSales + appraisal.marketingCost;
  const targetProfit = gdv * appraisal.targetProfitOnGdvPct;
  const residualLandValue = gdv - nonLandCosts - targetProfit - sdlt - appraisal.legalFeesPurchase - appraisal.agentFeePurchase;

  let viability: AppraisalSummary['viability'] = 'unviable';
  if (profitOnGdvPct >= 0.18) viability = 'strong';
  else if (profitOnGdvPct >= 0.10) viability = 'marginal';

  return {
    gdv,
    landCost: appraisal.landPurchasePrice,
    sdlt,
    legalFeesPurchase: appraisal.legalFeesPurchase,
    agentFeePurchase: appraisal.agentFeePurchase,
    buildCost,
    contingency,
    professionalFees,
    cil,
    s106: appraisal.s106Cost,
    financeCost,
    loanBreakdown,
    agentFeesSales,
    legalFeesSales: appraisal.legalFeesSales,
    marketingCost: appraisal.marketingCost,
    totalCost,
    profit,
    profitOnGdvPct,
    profitOnCostPct,
    residualLandValue,
    viability,
  };
}

// ─── Sensitivity Analysis ─────────────────────────────────────────────────────
export interface SensitivityCell {
  salesDelta: number;
  buildDelta: number;
  profit: number;
  profitOnGdvPct: number;
  viability: 'strong' | 'marginal' | 'unviable';
}

export function calcSensitivity(appraisal: Appraisal): SensitivityCell[][] {
  const salesDeltas = [-0.15, -0.10, -0.05, 0, 0.05, 0.10, 0.15];
  const buildDeltas = [-0.15, -0.10, -0.05, 0, 0.05, 0.10, 0.15];

  return buildDeltas.map(buildDelta =>
    salesDeltas.map(salesDelta => {
      const modified: Appraisal = {
        ...appraisal,
        units: appraisal.units.map(u => ({
          ...u,
          salePrice: u.salePrice * (1 + salesDelta),
        })),
        buildCostPerM2: appraisal.buildCostPerM2 * (1 + buildDelta),
      };
      const s = calcAppraisalSummary(modified);
      return {
        salesDelta,
        buildDelta,
        profit: s.profit,
        profitOnGdvPct: s.profitOnGdvPct,
        viability: s.viability,
      };
    })
  );
}

// ─── BCIS Build Cost Benchmarks (England, 2024) ───────────────────────────────
export const BCIS_RATES: Record<string, { low: number; mid: number; high: number }> = {
  'detached':      { low: 1_600, mid: 1_950, high: 2_400 },
  'semi-detached': { low: 1_500, mid: 1_800, high: 2_200 },
  'terraced':      { low: 1_450, mid: 1_750, high: 2_100 },
  'apartment':     { low: 1_700, mid: 2_100, high: 2_600 },
  'bungalow':      { low: 1_600, mid: 1_900, high: 2_300 },
  'mews':          { low: 1_550, mid: 1_850, high: 2_250 },
};
