import React, { useEffect, useState } from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';
import type { GeoportalCatalog } from './types/catalog';
import { fetchCatalog, fetchSyncLog, type SyncLogEntry } from './services/catalogService';
import { PortalLayout, type PortalTab } from './layouts/PortalLayout';
import { DashboardPage } from './dashboard/DashboardPage';
import { InteractiveMap } from './map/InteractiveMap';
import { TimelinePage } from './timeline/TimelinePage';
import { TemporalComparison } from './comparison/TemporalComparison';
import { LayersCatalogPage } from './pages/LayersCatalogPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { SyncHistoryPage } from './pages/SyncHistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const [catalog, setCatalog] = useState<GeoportalCatalog | null>(null);
  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [isCustomCatalog, setIsCustomCatalog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTab>('map');
  const [activePeriodId, setActivePeriodId] = useState<string>('');
  const [compareTargetId, setCompareTargetId] = useState<string | undefined>(undefined);

  const loadDefaultCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cat, logs] = await Promise.all([fetchCatalog(), fetchSyncLog()]);
      setCatalog(cat);
      setSyncLog(logs);
      setIsCustomCatalog(false);
      if (cat.periodos.length > 0) {
        setActivePeriodId(cat.periodos[cat.periodos.length - 1].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao carregar o Geoportal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDefaultCatalog();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-gis-bg text-slate-300">
        <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
        <p className="text-sm font-medium">Carregando catálogo geoespacial...</p>
      </div>
    );
  }

  if (error || !catalog) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-gis-bg p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-400" />
        <h1 className="text-lg font-bold text-white">Falha ao inicializar o GEOportal</h1>
        <p className="max-w-md text-xs text-slate-400">{error ?? 'Catálogo indisponível.'}</p>
        <button
          type="button"
          onClick={() => void loadDefaultCatalog()}
          className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <PortalLayout
      projectName={catalog.projeto.nome}
      municipality={catalog.projeto.municipio}
      lastSync={catalog.projeto.ultima_sincronizacao}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'overview' && (
        <DashboardPage
          catalog={catalog}
          onNavigate={(tab) => setActiveTab(tab)}
        />
      )}
      {activeTab === 'map' && (
        <InteractiveMap
          catalog={catalog}
          activePeriodId={activePeriodId}
          onSelectPeriod={setActivePeriodId}
        />
      )}
      {activeTab === 'timeline' && (
        <TimelinePage
          catalog={catalog}
          activePeriodId={activePeriodId}
          onSelectPeriod={setActivePeriodId}
          onOpenInMap={(id) => {
            setActivePeriodId(id);
            setActiveTab('map');
          }}
          onComparePeriod={(id) => {
            setCompareTargetId(id);
            setActiveTab('comparison');
          }}
        />
      )}
      {activeTab === 'comparison' && (
        <TemporalComparison catalog={catalog} initialPeriodBId={compareTargetId} />
      )}
      {activeTab === 'layers' && <LayersCatalogPage catalog={catalog} />}
      {activeTab === 'documents' && <DocumentsPage catalog={catalog} />}
      {activeTab === 'history' && <SyncHistoryPage catalog={catalog} syncLog={syncLog} />}
      {activeTab === 'settings' && (
        <SettingsPage
          catalog={catalog}
          isCustomCatalog={isCustomCatalog}
          onImportCatalog={(next) => {
            setCatalog(next);
            setIsCustomCatalog(true);
            if (next.periodos.length > 0) {
              setActivePeriodId(next.periodos[next.periodos.length - 1].id);
            }
          }}
          onResetCatalog={() => void loadDefaultCatalog()}
        />
      )}
    </PortalLayout>
  );
};

export default App;
