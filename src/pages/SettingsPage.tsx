import React, { useState } from 'react';
import { Settings, Upload, HardDrive, Shield, Terminal, RotateCcw } from 'lucide-react';
import type { GeoportalCatalog } from '../types/catalog';
import { validateCatalogPayload } from '../services/catalogService';

interface SettingsPageProps {
  catalog: GeoportalCatalog;
  isCustomCatalog: boolean;
  onImportCatalog: (catalog: GeoportalCatalog) => void;
  onResetCatalog: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  catalog,
  isCustomCatalog,
  onImportCatalog,
  onResetCatalog,
}) => {
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateCatalogPayload(JSON.parse(text));
      onImportCatalog(parsed);
      setImportSuccess(
        `Catálogo "${parsed.projeto.nome}" carregado localmente (${parsed.periodos.length} períodos).`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Erro ao ler arquivo JSON.');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-white">Configurações e Integração Google Drive</h2>
          <p className="mt-1 text-sm text-slate-400">
            Parâmetros públicos do portal, pipeline de sincronização segura e modo alternativo de
            importação de catálogo JSON.
          </p>
        </div>

        {/* Active configuration */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Settings className="h-4 w-4 text-sky-400" />
              <span>Identificação do Projeto</span>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Empreendimento:</dt>
                <dd className="font-semibold text-white">{catalog.projeto.nome}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Município:</dt>
                <dd className="font-semibold text-white">{catalog.projeto.municipio}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">CRS Produção:</dt>
                <dd className="font-mono text-sky-300">{catalog.projeto.crs_original}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">CRS Publicação:</dt>
                <dd className="font-mono text-emerald-300">{catalog.projeto.crs_publicacao}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <HardDrive className="h-4 w-4 text-sky-400" />
              <span>Fonte Google Drive (Somente Leitura)</span>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Root Folder ID:</dt>
                <dd className="font-mono text-[11px] text-slate-200">
                  {catalog.projeto.drive_root_folder_id}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Credenciais no Frontend:</dt>
                <dd className="font-semibold text-emerald-400">Nenhuma (Bloqueado por Arquitetura)</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Schema do Catálogo:</dt>
                <dd className="font-mono text-slate-200">v{catalog.schema_version}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Sync pipeline CLI instructions */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
            <Terminal className="h-4 w-4 text-sky-400" />
            <span>Sincronização Automática a Cada Nova Quinzena</span>
          </div>
          <p className="mb-3 text-xs text-slate-300">
            Ao salvar uma nova pasta <code>YYYY-MM-DD/</code> com <code>ortofoto_final.tif</code> ou
            novos arquivos em <code>vetores_geojson/</code> no Google Drive, execute o orquestrador
            local (sem modificar o código-fonte do portal):
          </p>
          <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-sky-300">
{`python src/integrations/sync_google_drive.py`}
          </pre>
          <p className="mt-2 text-[11px] text-slate-400">
            O script consulta a pasta do Google Drive (via <code>gdrive readonly</code> + espelho
            local), identifica novas quinzenas, gera os tiles XYZ/Web PNG via GDAL, valida geometrias
            GeoJSON em <code>EPSG:4326</code> e atualiza <code>public/data/catalog.json</code> e{' '}
            <code>sync_log.json</code>.
          </p>
        </div>

        {/* Fallback manual JSON catalog import */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Upload className="h-4 w-4 text-sky-400" />
              <span>Modo Alternativo — Importação Manual de Catálogo JSON</span>
            </div>
            {isCustomCatalog && (
              <button
                type="button"
                onClick={onResetCatalog}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar Catálogo Padrão
              </button>
            )}
          </div>
          <p className="mb-3 text-xs text-slate-400">
            Permite carregar um arquivo <code>catalog.json</code> validado diretamente na sessão do
            navegador para testes ou operação desconectada da API.
          </p>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gis-border bg-gis-surface px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            <span>Selecionar catalog.json</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {importSuccess && (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
              {importSuccess}
            </div>
          )}
          {importError && (
            <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
              {importError}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Shield className="h-4 w-4 text-emerald-500" />
          <span>
            Portal público em conformidade com separação de ativos públicos e credenciais privadas.
          </span>
        </div>
      </div>
    </div>
  );
};
