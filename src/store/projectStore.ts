import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Project, SiteLite } from '../types';
import { SAMPLE_PROJECT, SAMPLE_SITES } from '../utils/sampleData';

export type ActiveView =
  | 'dashboard'
  | 'appraisal'
  | 'planning'
  | 'qs'
  | 'timeline'
  | 'cashflow'
  | 'risks'
  | 'sites'
  | 'contractors'
  | 'sales'
  | 'buildingcontrol';

interface ProjectStore {
  projects: Project[];
  activeProjectId: string | null;
  activeView: ActiveView;
  sites: SiteLite[];

  setActiveProject: (id: string) => void;
  setActiveView: (view: ActiveView) => void;
  updateProject: (updated: Project) => void;
  addProject: (project: Project) => void;
  updateSites: (sites: SiteLite[]) => void;
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set) => ({
      projects: [SAMPLE_PROJECT],
      activeProjectId: SAMPLE_PROJECT.id,
      activeView: 'dashboard',
      sites: SAMPLE_SITES,

      setActiveProject: (id) => set({ activeProjectId: id }),
      setActiveView: (view) => set({ activeView: view }),
      updateProject: (updated) =>
        set((state) => ({
          projects: state.projects.map((p) => (p.id === updated.id ? updated : p)),
        })),
      addProject: (project) =>
        set((state) => ({
          projects: [...state.projects, project],
          activeProjectId: project.id,
        })),
      updateSites: (sites) => set({ sites }),
    }),
    {
      name: 'cpm-storage',
      version: 2,
    }
  )
);

// Derived selectors
export function useActiveProject(): Project | undefined {
  const { projects, activeProjectId } = useProjectStore();
  return projects.find((p) => p.id === activeProjectId);
}
