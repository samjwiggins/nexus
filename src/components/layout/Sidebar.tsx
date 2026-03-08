import React from 'react';
declare const __BUILD_TIME__: string;
import {
  LayoutDashboard, PoundSterling, ClipboardList, HardHat,
  CalendarDays, TrendingUp, AlertTriangle, MapPin, Users, ChevronRight, Home, ShieldCheck,
} from 'lucide-react';
import { useProjectStore, ActiveView } from '../../store/projectStore';
import { useActiveProject } from '../../store/projectStore';

const NAV_ITEMS: { view: ActiveView; label: string; icon: React.ReactNode; }[] = [
  { view: 'dashboard',   label: 'Dashboard',       icon: <LayoutDashboard size={18} /> },
  { view: 'appraisal',   label: 'Site Appraisal',  icon: <PoundSterling size={18} /> },
  { view: 'planning',    label: 'Planning',         icon: <ClipboardList size={18} /> },
  { view: 'qs',          label: 'QS / Materials',   icon: <HardHat size={18} /> },
  { view: 'timeline',    label: 'Programme',        icon: <CalendarDays size={18} /> },
  { view: 'cashflow',    label: 'Cash Flow',        icon: <TrendingUp size={18} /> },
  { view: 'risks',       label: 'Risk Register',    icon: <AlertTriangle size={18} /> },
  { view: 'sites',       label: 'Site Comparison',  icon: <MapPin size={18} /> },
  { view: 'contractors', label: 'Contractors',      icon: <Users size={18} /> },
  { view: 'sales',           label: 'Sales & Completions', icon: <Home size={18} /> },
  { view: 'buildingcontrol', label: 'Building Control',    icon: <ShieldCheck size={18} /> },
];

const STATUS_COLOURS: Record<string, string> = {
  appraisal:        'bg-slate-400',
  planning:         'bg-amber-400',
  'pre-construction':'bg-blue-400',
  construction:     'bg-orange-400',
  'fit-out':        'bg-purple-400',
  sales:            'bg-sky-400',
  complete:         'bg-emerald-500',
};

export default function Sidebar() {
  const { activeView, setActiveView, projects, activeProjectId, setActiveProject } = useProjectStore();
  const activeProject = useActiveProject();

  return (
    <aside className="w-60 flex-shrink-0 bg-slate-900 flex flex-col h-screen sticky top-0 overflow-y-auto">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center flex-shrink-0">
            <HardHat size={16} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">PropDev</p>
            <p className="text-slate-400 text-xs">Project Manager</p>
          </div>
        </div>
      </div>

      {/* Project Selector */}
      <div className="px-3 py-3 border-b border-slate-800">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2 px-2">Projects</p>
        <div className="flex flex-col gap-0.5">
          {projects.map(p => (
            <button
              key={p.id}
              onClick={() => setActiveProject(p.id)}
              className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2.5 group ${
                p.id === activeProjectId ? 'bg-slate-700 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_COLOURS[p.status] ?? 'bg-slate-500'}`} />
              <span className="text-xs font-medium truncate">{p.name}</span>
              {p.id === activeProjectId && <ChevronRight size={12} className="ml-auto flex-shrink-0 text-slate-400" />}
            </button>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2 px-2">Navigation</p>
        <div className="flex flex-col gap-0.5">
          {NAV_ITEMS.map(item => (
            <button
              key={item.view}
              onClick={() => setActiveView(item.view)}
              className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-center gap-3 ${
                activeView === item.view
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Active project status footer */}
      {activeProject && (
        <div className="px-4 pt-4 border-t border-slate-800">
          <p className="text-xs text-slate-500 truncate">{activeProject.address}</p>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-1.5 h-1.5 rounded-full ${STATUS_COLOURS[activeProject.status]}`} />
            <p className="text-xs font-medium text-slate-400 capitalize">{activeProject.status.replace('-', ' ')}</p>
          </div>
        </div>
      )}
      {/* Build timestamp */}
      <div className="px-4 py-3 border-t border-slate-800 mt-auto">
        <p className="text-xs text-slate-600">
          Built {new Date(__BUILD_TIME__).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </aside>
  );
}
