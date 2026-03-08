import React from 'react';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Dashboard from './components/dashboard';
import SiteAppraisal from './components/appraisal';
import PlanningTracker from './components/planning';
import QSMaterials from './components/qs';
import GanttTimeline from './components/timeline';
import CashFlow from './components/cashflow';
import RiskRegister from './components/risks';
import SiteComparison from './components/sites';
import ContractorDirectory from './components/contractors';
import SalesTracker from './components/sales';
import BuildingControl from './components/buildingcontrol';
import { useProjectStore } from './store/projectStore';

const VIEWS = {
  dashboard:   Dashboard,
  appraisal:   SiteAppraisal,
  planning:    PlanningTracker,
  qs:          QSMaterials,
  timeline:    GanttTimeline,
  cashflow:    CashFlow,
  risks:       RiskRegister,
  sites:       SiteComparison,
  contractors: ContractorDirectory,
  sales:       SalesTracker,
  buildingcontrol: BuildingControl,
} as const;

export default function App() {
  const { activeView } = useProjectStore();
  const ViewComponent = VIEWS[activeView];

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto">
          <div className="p-6 max-w-[1400px] mx-auto">
            <ViewComponent />
          </div>
        </main>
      </div>
    </div>
  );
}
