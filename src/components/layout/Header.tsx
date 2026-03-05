import React, { useState } from 'react';
import { Bell, Settings, Plus } from 'lucide-react';
import { useProjectStore, ActiveView, useActiveProject } from '../../store/projectStore';
import { Button } from '../ui';
import { ProjectStatus } from '../../types';
import NewProjectWizard from './NewProjectWizard';

const VIEW_LABELS: Record<ActiveView, string> = {
  dashboard:   'Dashboard',
  appraisal:   'Site Appraisal',
  planning:    'Planning Tracker',
  qs:          'QS & Materials',
  timeline:    'Construction Programme',
  cashflow:    'Cash Flow',
  risks:       'Risk Register',
  sites:       'Site Comparison',
  contractors: 'Contractor Directory',
};

const STATUS_BADGE: Record<ProjectStatus, { label: string; cls: string }> = {
  appraisal:          { label: 'Appraisal',         cls: 'bg-slate-100 text-slate-600' },
  planning:           { label: 'Planning',           cls: 'bg-amber-100 text-amber-700' },
  'pre-construction': { label: 'Pre-Construction',   cls: 'bg-blue-100 text-blue-700' },
  construction:       { label: 'Construction',       cls: 'bg-orange-100 text-orange-700' },
  'fit-out':          { label: 'Fit-out',            cls: 'bg-purple-100 text-purple-700' },
  sales:              { label: 'Sales',              cls: 'bg-sky-100 text-sky-700' },
  complete:           { label: 'Complete',           cls: 'bg-emerald-100 text-emerald-700' },
};

export default function Header() {
  const { activeView, addProject } = useProjectStore();
  const project = useActiveProject();
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{VIEW_LABELS[activeView]}</h1>
          {project && (
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-slate-500">{project.name}</span>
              <span className="text-slate-300">·</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[project.status].cls}`}>
                {STATUS_BADGE[project.status].label}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => setWizardOpen(true)}
          >
            New Project
          </Button>
          <button className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
            <Bell size={18} />
          </button>
          <button className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
            <Settings size={18} />
          </button>
        </div>
      </header>

      {wizardOpen && (
        <NewProjectWizard
          onClose={() => setWizardOpen(false)}
          onCreate={project => { addProject(project); setWizardOpen(false); }}
        />
      )}
    </>
  );
}
