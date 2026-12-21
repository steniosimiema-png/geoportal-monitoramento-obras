import React, { useState } from 'react';
import { History, AlertTriangle, Info, CheckCircle2, XCircle } from 'lucide-react';
import type { GeoportalCatalog } from '../types/catalog';
import type { SyncLogEntry } from '../services/catalogService';
import { formatDateTimeBR } from '../utils/formatters';

interface SyncHistoryPageProps {
  catalog: GeoportalCatalog;
  syncLog: SyncLogEntry[];
}

export const SyncHistoryPage: React.FC<SyncHistoryPageProps> = ({ catalog, syncLog }) => {
  const [severity, setSeverity] = useState<'all' | 'info' | 'aviso' | 'erro'>('all');

  const alerts = catalog.alertas_sincronizacao.filter((a) =>
    severity === 'all' ? true : a.nivel === severity
  );

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-white">Histórico de Atualizações e Auditoria</h2>
          <p className="mt-1 text-sm text-slate-400">
            Registro de execuções do pipeline de sincronização, deduplicação de arquivos e validação
            espacial.
          </p>
        </div>

        {/* Sync executions */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <History className="h-4 w-4 text-sky-400" />
            <span>Execuções de Sincronização ({syncLog.length})</span>
          </div>
          {syncLog.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhum registro encontrado em sync_log.json.</p>
          ) : (
            <div className="space-y-2">
              {syncLog.map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gis-border bg-gis-surface/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="font-semibold text-white">
                      {formatDateTimeBR(entry.timestamp)}
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                      {entry.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-300">
                    <span>{entry.periodos_validados} períodos</span>
                    <span>{entry.camadas_reais} camadas GeoJSON</span>
                    <span>{entry.total_alertas} alertas</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audit alerts */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span>Alertas e Logs de Validação ({alerts.length})</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(['all', 'info', 'aviso', 'erro'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSeverity(lvl)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium uppercase ${
                    severity === lvl
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-gis-border bg-gis-surface text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl === 'all' ? 'Todos' : lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {alerts.map((a, idx) => (
              <div
                key={`${a.arquivo}-${idx}`}
                className="flex items-start gap-3 rounded-lg border border-gis-border bg-gis-surface/50 p-3 text-xs"
              >
                {a.nivel === 'erro' ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                ) : a.nivel === 'aviso' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-200">
                      {a.arquivo}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {formatDateTimeBR(a.data_deteccao)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{a.mensagem}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
