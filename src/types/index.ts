// ─── Project ─────────────────────────────────────────────────────────────────
export type ProjectStatus = 'appraisal' | 'planning' | 'pre-construction' | 'construction' | 'fit-out' | 'sales' | 'complete';

export interface Project {
  id: string;
  name: string;
  address: string;
  lpa: string;
  status: ProjectStatus;
  startDate: string;
  targetCompletionDate: string;
  thumbnail?: string;
  notes?: string;
  appraisal: Appraisal;
  planning: PlanningApplication;
  qs: QSData;
  timeline: TimelineData;
  programme?: ProgrammeData;       // ← new interactive programme
  cashflow: CashflowData;
  risks: Risk[];
  contractors: Contractor[];
  sales: SalesData;
  buildingControl: BCData;
}

// ─── Appraisal ───────────────────────────────────────────────────────────────
export type UnitType = 'detached' | 'semi-detached' | 'terraced' | 'apartment' | 'bungalow' | 'mews';

export interface DevelopmentUnit {
  id: string;
  type: UnitType;
  beds: number;
  floorAreaM2: number;
  salePrice: number;
  count: number;
}

export type LoanType = 'senior-debt' | 'mezzanine' | 'bridging' | 'equity-release' | 'revolving';
export type RepaymentType = 'interest-only' | 'amortising' | 'rolled';
export type DrawdownProfile = 'progressive' | 'front-loaded' | 'back-loaded';

export interface LoanFacility {
  id: string;
  name: string;            // "Senior Development Loan"
  lenderName: string;
  type: LoanType;
  enabled: boolean;
  loanAmountOrPct: number; // £ if usesPct=false, else fraction (e.g. 0.65)
  usesPct: boolean;        // true → % of TDC; false → fixed £
  interestRatePct: number; // p.a. as fraction e.g. 0.065
  arrangementFeePct: number; // e.g. 0.015
  exitFeePct: number;        // e.g. 0.01
  monitoringFeePerMonth: number; // £/month
  termMonths: number;
  repaymentType: RepaymentType;
  drawdownProfile: DrawdownProfile;
  ltcCovenantPct: number;  // max fraction of TDC e.g. 0.65
  gdvCovenantPct: number;  // max fraction of GDV e.g. 0.70
  notes: string;
}

export interface Appraisal {
  landPurchasePrice: number;
  sdlt: number;
  sdltOverridden?: boolean;   // when true, use sdlt field directly instead of auto-calculating
  legalFeesPurchase: number;
  agentFeePurchase: number;
  units: DevelopmentUnit[];
  buildCostPerM2: number;
  contingencyPct: number;
  professionalFeesPct: number;
  // Legacy single-facility finance (kept for backward compat)
  financeRatePct: number;
  loanToValuePct: number;
  loanTermMonths: number;
  // Multi-facility bank loans
  loanFacilities: LoanFacility[];
  cilRatePerM2: number;
  s106Cost: number;
  agentFeesSalesPct: number;
  legalFeesSales: number;
  marketingCost: number;
  targetProfitOnGdvPct: number;
}

// ─── Planning ─────────────────────────────────────────────────────────────────
export type PlanningStage =
  | 'pre-application' | 'submitted' | 'validated' | 'awaiting-decision'
  | 'committee' | 'approved' | 'refused' | 'appeal' | 'allowed' | 'dismissed';

export type ApplicationType =
  | 'Full Planning' | 'Outline Planning' | 'Reserved Matters' | 'Prior Approval'
  | 'Householder' | 'Change of Use' | 'Listed Building Consent' | 'Pre-Application';

export type ConditionTrigger = 'pre-commencement' | 'pre-occupation' | 'ongoing' | 'implementation';
export type ConditionStatus = 'open' | 'submitted' | 'discharged' | 'not-triggered';

export interface PlanningCondition {
  id: string; number: number; description: string;
  trigger: ConditionTrigger; status: ConditionStatus;
  deadline?: string; notes?: string;
}

export type S106TriggerType = 'on-commencement' | 'on-occupation' | 'on-practical-completion' | 'phased';
export type S106Status = 'not-due' | 'due' | 'paid' | 'disputed';

export interface S106Obligation {
  id: string; description: string; amount: number;
  trigger: S106TriggerType; status: S106Status;
  dueDate?: string; paidDate?: string;
}

export interface PolicyReference {
  id: string; code: string; description: string;
  compliant: boolean | null; notes?: string;
}

export type PlanningDocCategory =
  | 'permission' | 'decision-notice' | 'condition' | 's106'
  | 'correspondence' | 'ecology' | 'transport' | 'heritage' | 'other';

export interface PlanningDocument {
  id: string;
  name: string;
  size: number;        // bytes
  mimeType: string;
  data: string;        // base64 data URL
  uploadedDate: string;
  notes: string;
  category: PlanningDocCategory;
}

export interface PlanningApplication {
  referenceNumber: string; applicationType: ApplicationType;
  caseOfficer: string; planningAgent: string;
  submissionDate: string; validationDate: string;
  targetDecisionDate: string; actualDecisionDate: string;
  currentStage: PlanningStage; decisionNotice: string;
  conditions: PlanningCondition[]; s106: S106Obligation[];
  cilLiability: number; cilRatePerM2: number;
  policyRefs: PolicyReference[]; notes: string;
  documents?: PlanningDocument[];
}

// ─── QS / Materials ──────────────────────────────────────────────────────────
export type WorkPackageCategory =
  | 'Substructure' | 'Superstructure' | 'Roofing' | 'External Envelope'
  | 'Internal Finishes' | 'Mechanical & Electrical' | 'Fit-out' | 'External Works'
  | 'Preliminaries' | 'Professional Fees' | 'Contingency';

export interface BQLine {
  id: string; description: string; unit: string;
  quantity: number; unitRate: number; total: number; notes?: string;
}

export interface WorkPackage {
  id: string; category: WorkPackageCategory; contractor?: string;
  budgetCost: number; actualCost: number; committedCost: number;
  percentComplete: number; bqLines: BQLine[];
}

export type DrawingType = 'floor-plan' | 'elevation' | 'section' | 'site-plan' | 'detail' | 'other';

export interface DrawingDocument {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  data: string;        // base64 data URL
  uploadedDate: string;
  notes: string;
  type: DrawingType;
}

export interface MaterialRoom {
  id: string;
  name: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  isWetRoom: boolean;
}

export interface QSData {
  packages: WorkPackage[];
  lastUpdated: string;
  drawings?: DrawingDocument[];
  rooms?: MaterialRoom[];
}

// ─── Timeline / Gantt (legacy — kept for sampleData compatibility) ─────────────
export type PhaseStatus = 'not-started' | 'in-progress' | 'complete' | 'delayed';

export interface GanttTask {
  id: string; name: string; startDate: string; endDate: string;
  status: PhaseStatus; dependsOn?: string[]; isCritical?: boolean; assignee?: string;
}
export interface GanttPhase {
  id: string; name: string; colour: string; startDate: string; endDate: string;
  tasks: GanttTask[]; milestones: GanttMilestone[];
}
export interface GanttMilestone { id: string; name: string; date: string; achieved: boolean; }
export interface TimelineData { phases: GanttPhase[]; }

// ─── Programme (new interactive) ─────────────────────────────────────────────
export type ProgrammeTaskStatus = 'not-started' | 'in-progress' | 'complete' | 'delayed' | 'blocked';
export type ProgrammeTaskType   = 'task' | 'milestone' | 'decision';
export type GateStatus          = 'pending' | 'in-review' | 'passed' | 'failed';

export interface GateCheck {
  id: string; label: string; checked: boolean; required: boolean; notes?: string;
}

export interface ProgrammeTask {
  id: string;
  phaseId: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  status: ProgrammeTaskStatus;
  type: ProgrammeTaskType;
  dependsOn: string[];
  isCritical: boolean;
  assignee: string;
  notes: string;
  percentComplete: number;
  gateStatus?: GateStatus;
  gateChecks?: GateCheck[];
  linkedRiskIds?: string[];
  linkedConditionIds?: string[];
}

export interface ProgrammePhase {
  id: string; name: string; colour: string; order: number; collapsed: boolean;
}

export interface ProgrammeData {
  phases: ProgrammePhase[];
  tasks: ProgrammeTask[];
}

// ─── Cash Flow ───────────────────────────────────────────────────────────────
export interface CashflowMonth {
  month: string; landCost: number; buildCost: number;
  professionalFees: number; financeInterest: number;
  otherCosts: number; salesProceeds: number; fundingDrawdown: number;
}
export interface CashflowData {
  months: CashflowMonth[]; equityInput: number;
  seniorDebtPct: number; interestRatePct: number;
}

// ─── Risk Register ────────────────────────────────────────────────────────────
export type RiskCategory = 'Planning' | 'Construction' | 'Commercial' | 'Environmental' | 'Regulatory' | 'Financial' | 'Neighbour / Third Party';
export type RiskStatus = 'open' | 'mitigated' | 'closed' | 'materialised';

export interface Risk {
  id: string; title: string; description: string; category: RiskCategory;
  probability: 1 | 2 | 3 | 4 | 5; impact: 1 | 2 | 3 | 4 | 5;
  mitigation: string; owner: string; reviewDate: string; status: RiskStatus;
  costImpact?: number;
}

// ─── Contractors ─────────────────────────────────────────────────────────────
export type Trade =
  | 'Groundworks' | 'Brickwork / Masonry' | 'Roofing' | 'Carpentry / Joinery'
  | 'Plumbing' | 'Electrical' | 'Plastering' | 'Tiling' | 'Painting & Decorating'
  | 'Landscaping' | 'Steel / Structural' | 'MVHR / Ventilation' | 'Insulation'
  | 'Windows & Doors' | 'Project Manager' | 'Architect' | 'Structural Engineer'
  | 'Planning Consultant' | 'QS / Cost Manager' | 'Other';

export interface Contractor {
  id: string; companyName: string; contactName: string; trade: Trade;
  phone: string; email: string; dayRate?: number; m2Rate?: number;
  publicLiabilityExpiry?: string; cscsCard: boolean;
  rating: 1 | 2 | 3 | 4 | 5; notes?: string; pastProjects?: string;
}

// ─── Sales & Completion ───────────────────────────────────────────────────────
export type UnitSaleStatus = 'available' | 'reserved' | 'exchanged' | 'completed' | 'withdrawn';

export interface SalesBuyer {
  name: string;
  email: string;
  phone: string;
  solicitorFirm: string;
  solicitorName: string;
  solicitorEmail: string;
  solicitorPhone: string;
}

export interface SalesAgent {
  firmName: string;
  agentName: string;
  email: string;
  phone: string;
  commissionPct: number;
}

export interface SalesUnit {
  id: string;
  plotRef: string;
  type: UnitType;
  beds: number;
  floorAreaM2: number;
  askingPrice: number;
  agreedPrice: number | null;
  status: UnitSaleStatus;
  reservationDate?: string;
  reservationFee?: number;
  exchangeDate?: string;
  targetCompletionDate?: string;
  completionDate?: string;
  moveInDate?: string;
  buyer?: SalesBuyer;
  agent?: SalesAgent;
  notes?: string;
}

export interface SalesData {
  units: SalesUnit[];
}

// ─── Building Control ─────────────────────────────────────────────────────────
export type BCInspectionStatus = 'pending' | 'booked' | 'passed' | 'failed' | 'not-required';

export interface BCCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface BCInspection {
  id: string;
  stage: string;
  description: string;
  scheduledDate?: string;
  visitDate?: string;
  status: BCInspectionStatus;
  inspectorNotes?: string;
  preVisitChecks: BCCheckItem[];
  postVisitChecks: BCCheckItem[];
}

export type BCCertType =
  | 'building-regs-approval' | 'completion-certificate' | 'epc'
  | 'air-test' | 'sap' | 'nhbc' | 'structural-warranty'
  | 'commissioning' | 'other';

export interface BCCertificate {
  id: string;
  name: string;
  type: BCCertType;
  issueDate?: string;
  expiryDate?: string;
  issuedBy?: string;
  plotRef?: string;
  data?: string;
  mimeType?: string;
  size?: number;
  notes?: string;
}

export interface BCData {
  labc: string;
  approvedInspector: boolean;
  inspectorName: string;
  inspectorPhone: string;
  inspectorEmail: string;
  applicationRef: string;
  applicationDate?: string;
  approvalDate?: string;
  inspections: BCInspection[];
  certificates: BCCertificate[];
  notes?: string;
}

// ─── Site Comparison ─────────────────────────────────────────────────────────
export interface SiteScoreFactors {
  location: number; planningRisk: number; access: number;
  utilities: number; groundConditions: number; marketDemand: number;
}
export interface SiteLite {
  id: string; name: string; address: string;
  askingPrice: number; gdv: number; buildCost: number;
  totalCosts: number; profit: number; profitOnGdvPct: number;
  scores: SiteScoreFactors; notes: string;
}
