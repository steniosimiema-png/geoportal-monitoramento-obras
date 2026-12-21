import React, { useState } from 'react';
import {
  LayoutDashboard,
  Map as MapIcon,
  CalendarClock,
  GitCompare,
  Layers,
  FileText,
  History,
  Settings,
  Menu,
  X,
  Globe2,
} from 'lucide-react';
import { formatDateTimeBR } from '../utils/formatters';

export type PortalTab =
  | 'overview'
  | 'map'
  | 'timeline'
  | 'comparison'
  | 'layers'
  | 'documents'
  | 'history'
  | 'settings';

interface PortalLayoutProps {
  projectName: string;
  municipality: string;
  lastSync: string;
  activeTab: PortalTab;
  onSelectTab: (tab: PortalTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'map', label: 'Mapa Interativo', icon: MapIcon },
  { id: 'timeline', label: 'Evolução Quinzenal', icon: CalendarClock },
  { id: 'comparison', label: 'Comparação Temporal', icon: GitCompare },
  { id: 'layers', label: 'Camadas Geográficas', icon: Layers },
  { id: 'documents', label: 'Documentos', icon: FileText },
  { id: 'history', label: 'Histórico de Atualizações', icon: History },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  projectName,
  municipality,
  lastSync,
  activeTab,
  onSelectTab,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-gis-bg text-slate-100">
      {/* Top corporate GIS header */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-gis-border bg-slate-950 px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-md border border-gis-border p-1.5 text-slate-300 hover:bg-slate-800 lg:hidden"
            aria-label="Abrir menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 ring-1 ring-sky-500/40">
            <Globe2 className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight text-white sm:text-base">
              GEOportal <span className="font-normal text-slate-400">|</span> {projectName}
            </h1>
            <div className="text-[11px] text-slate-400">{municipality} • Monitoramento Quinzenal</div>
          </div>
        </div>

        <div className="hidden items-center gap-3 sm:flex">
          <div className="text-right text-[11px]">
            <div className="text-slate-400">Última sincronização</div>
            <div className="font-mono text-slate-200">{formatDateTimeBR(lastSync)}</div>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            Portal Público
          </span>
        </div>
      </header>

      <div className="relative flex flex-1 overflow-hidden">
        {/* Desktop & Mobile Sidebar */}
        <nav
          className={`z-30 flex w-60 shrink-0 flex-col border-r border-gis-border bg-gis-panel p-3 transition-transform max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:shadow-2xl ${
            mobileMenuOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'
          }`}
        >
          <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Módulos do Geoportal
          </div>
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-sky-500/20 text-white ring-1 ring-sky-500/40'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto rounded-lg border border-gis-border bg-gis-surface/50 p-3 text-[11px] text-slate-400">
            <div className="font-semibold text-slate-200">Base Cartográfica</div>
            <div className="mt-1">Produção: SIRGAS 2000 / UTM 22S</div>
            <div>Web: WGS 84 (EPSG:4326)</div>
          </div>
        </nav>

        {/* Backdrop on mobile */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Active view */}
        <main className="flex-1 overflow-hidden bg-gis-bg">{children}</main>
      </div>
    </div>
  );
};
