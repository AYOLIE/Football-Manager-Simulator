import React, { useState } from 'react';
import { Upload, X, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import type { GameState } from '../types';
import { applyImportPreview, parseImportPreview, type ImportPreview } from '../data/importer';
import { openImportFile } from '../store/storage';

export const formatEuro = (val: number): string =>
  `${Math.round(val).toLocaleString('de-DE')} €`;

export const AppLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const cls = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  return (
    <img
      src="./logo.png"
      alt="Football Manager Simulator"
      className={`${cls} object-contain shrink-0 select-none ${className}`}
    />
  );
};

export const ClubBadge: React.FC<{
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  badgeUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ shortName, primaryColor, secondaryColor, badgeUrl, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cls =
    size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : size === 'lg'
        ? 'w-12 h-12 text-sm'
        : 'w-9 h-9 text-xs';

  if (badgeUrl && !imgFailed) {
    return (
      <div
        className={`${cls} rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5`}
      >
        <img
          src={badgeUrl}
          alt={shortName}
          className="w-full h-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${cls} rounded-lg font-bold flex items-center justify-center shrink-0 border border-slate-200/80 tracking-tight`}
      style={{
        backgroundColor: primaryColor,
        color: secondaryColor === primaryColor ? '#ffffff' : secondaryColor,
      }}
    >
      {shortName.slice(0, 4)}
    </div>
  );
};

export const PositionPill: React.FC<{ position: string; size?: 'xs' | 'sm' }> = ({
  position,
  size = 'sm',
}) => {
  const tone =
    position === 'TW'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : position === 'LV' || position === 'IV' || position === 'RV'
        ? 'bg-sky-50 text-sky-800 border-sky-200'
        : position === 'ST' || position === 'LF' || position === 'RF'
          ? 'bg-rose-50 text-rose-800 border-rose-200'
          : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  const sz = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]';
  return (
    <span className={`inline-flex items-center justify-center rounded-md border font-semibold ${tone} ${sz}`}>
      {position}
    </span>
  );
};

export const ToastBanner: React.FC<{
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
}> = ({ toast }) => {
  if (!toast) return null;
  const styles =
    toast.type === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : toast.type === 'error'
        ? 'bg-rose-50 border-rose-200 text-rose-900'
        : 'bg-white border-slate-200 text-slate-800';
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-sm text-sm font-medium ${styles}`}
    >
      {toast.message}
    </div>
  );
};

export const ImportDataModal: React.FC<{
  open: boolean;
  onClose: () => void;
  gameState: GameState;
  onApply: (nextState: GameState, summary: string) => void;
}> = ({ open, onClose, gameState, onApply }) => {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleChooseFile = async () => {
    setError(null);
    const file = await openImportFile();
    if (!file) return;
    try {
      const parsed = parseImportPreview(gameState, file);
      setPreview(parsed);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden.');
    }
  };

  const handleConfirm = () => {
    if (!preview) return;
    const report = applyImportPreview(gameState, preview);
    const summary = `Import übernommen: ${report.renamedClubs} Vereine umbenannt, ${report.mappedBadges} Wappen zugeordnet, ${report.importedPlayers} Spieler hinzugefügt.`;
    setPreview(null);
    setError(null);
    onApply(report.updatedState, summary);
    onClose();
  };

  const handleClose = () => {
    setPreview(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/35 z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-slate-700" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daten importieren (Excel / CSV / JSON)
              </h3>
              <p className="text-xs text-slate-500">
                Vereinsnamen, Spieler und Wappen-Zuordnungen aus <code>public/badges/</code>
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-[#f8f9fa] border border-dashed border-slate-300 p-5 text-center space-y-2.5">
            <p className="text-xs text-slate-600">
              Unterstützt <strong>.xlsx</strong>, <strong>.xls</strong>, <strong>.csv</strong> und{' '}
              <strong>.json</strong>. Vor dem Übernehmen wird eine Vorschau angezeigt.
            </p>
            <button
              onClick={handleChooseFile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
            >
              <Upload className="w-3.5 h-3.5" /> Datei auswählen
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {preview && (
            <div className="space-y-3">
              <div className="text-xs font-medium text-slate-700">
                Vorschau für <span className="font-semibold">{preview.fileName}</span> ({preview.format.toUpperCase()})
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg border border-slate-200 bg-[#f8f9fa] p-3">
                  <div className="text-lg font-semibold text-slate-900">{preview.clubRenamesCount}</div>
                  <div className="text-[11px] text-slate-500">Vereinsnamen</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-[#f8f9fa] p-3">
                  <div className="text-lg font-semibold text-slate-900">{preview.badgeMappingsCount}</div>
                  <div className="text-[11px] text-slate-500">Wappen</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-[#f8f9fa] p-3">
                  <div className="text-lg font-semibold text-slate-900">{preview.players.length}</div>
                  <div className="text-[11px] text-slate-500">Spieler</div>
                </div>
              </div>

              {preview.clubUpdates.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
                  {preview.clubUpdates.slice(0, 6).map((c) => (
                    <div key={c.clubId} className="flex items-center justify-between gap-2 text-slate-700">
                      <span className="truncate">
                        {c.currentName}
                        {c.newName ? ` → ${c.newName}` : ''}
                      </span>
                      {c.badgeUrl && (
                        <span className="text-[10px] text-slate-500 font-mono truncate max-w-[160px]">
                          {c.badgeUrl}
                        </span>
                      )}
                    </div>
                  ))}
                  {preview.clubUpdates.length > 6 && (
                    <div className="text-[11px] text-slate-400">
                      … und {preview.clubUpdates.length - 6} weitere Vereine
                    </div>
                  )}
                </div>
              )}

              {preview.players.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
                  {preview.players.slice(0, 5).map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between text-slate-700">
                      <span>
                        {p.firstName} {p.lastName} ({p.position}, {p.nationalityCode})
                      </span>
                      <span className="text-slate-500">
                        {p.clubName} • OVR {p.overall}
                      </span>
                    </div>
                  ))}
                  {preview.players.length > 5 && (
                    <div className="text-[11px] text-slate-400">
                      … und {preview.players.length - 5} weitere Spieler
                    </div>
                  )}
                </div>
              )}

              {preview.rejectedEntries.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 max-h-24 overflow-y-auto space-y-0.5">
                  <div className="font-semibold">
                    Übersprungene Zeilen ({preview.rejectedEntries.length}):
                  </div>
                  {preview.rejectedEntries.slice(0, 5).map((r, i) => (
                    <div key={i}>• {r}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-[#f8f9fa] flex items-center justify-end gap-2">
          <button
            onClick={handleClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            Abbrechen
          </button>
          <button
            onClick={handleConfirm}
            disabled={
              !preview ||
              (preview.clubUpdates.length === 0 && preview.players.length === 0)
            }
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-medium"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Übernehmen
          </button>
        </div>
      </div>
    </div>
  );
};
