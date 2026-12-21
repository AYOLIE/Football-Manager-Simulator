import React, { useState } from 'react';
import { Upload, X, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import type { GameState } from '../types';
import { applyImportPreview, parseImportPreview, type ImportPreview } from '../data/importer';
import { openImportFile } from '../store/storage';
import { CountryFlag, formatCountryOptionLabel, HeraldicCrestSvg } from './FlagsAndCrests';

export { CountryFlag, formatCountryOptionLabel, HeraldicCrestSvg };

export const formatEuro = (val: number): string =>
  `${Math.round(val).toLocaleString('de-DE')} €`;

export const AppLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const cls = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  return (
    <div
      className={`${cls} rounded-lg bg-zinc-200/95 p-1 flex items-center justify-center shrink-0 border border-zinc-700 ${className}`}
    >
      <img
        src="./logo.png"
        alt="Football Manager Simulator"
        className="w-full h-full object-contain select-none"
      />
    </div>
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
      ? 'w-7 h-8'
      : size === 'lg'
        ? 'w-12 h-14'
        : 'w-9 h-10';

  if (badgeUrl && !imgFailed) {
    return (
      <div
        className={`${cls} rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 overflow-hidden p-0.5`}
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
    <HeraldicCrestSvg
      shortName={shortName}
      primaryColor={primaryColor}
      secondaryColor={secondaryColor}
      size={size}
    />
  );
};

export const PositionPill: React.FC<{ position: string; size?: 'xs' | 'sm' }> = ({
  position,
  size = 'sm',
}) => {
  const tone =
    position === 'TW'
      ? 'bg-amber-950/70 text-amber-300 border-amber-800/80'
      : position === 'LV' || position === 'IV' || position === 'RV'
        ? 'bg-sky-950/70 text-sky-300 border-sky-800/80'
        : position === 'ST' || position === 'LF' || position === 'RF'
          ? 'bg-rose-950/70 text-rose-300 border-rose-800/80'
          : 'bg-emerald-950/70 text-emerald-300 border-emerald-800/80';
  const sz = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]';
  return (
    <span className={`inline-flex items-center justify-center rounded border font-semibold ${tone} ${sz}`}>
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
      ? 'bg-emerald-950 border-emerald-700 text-emerald-100'
      : toast.type === 'error'
        ? 'bg-rose-950 border-rose-700 text-rose-100'
        : 'bg-[#181b22] border-zinc-700 text-zinc-100';
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border shadow-lg text-xs font-medium ${styles}`}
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
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl max-w-xl w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-zinc-300" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Daten importieren (Excel / CSV / JSON)
              </h3>
              <p className="text-xs text-zinc-400">
                Vereinsnamen, Spieler und Wappen-Zuordnungen aus <code>public/badges/</code>
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg bg-[#0b0d10] border border-dashed border-zinc-700 p-5 text-center space-y-2.5">
            <p className="text-xs text-zinc-400">
              Unterstützt <strong className="text-zinc-200">.xlsx</strong>,{' '}
              <strong className="text-zinc-200">.xls</strong>,{' '}
              <strong className="text-zinc-200">.csv</strong> und{' '}
              <strong className="text-zinc-200">.json</strong>. Vor dem Übernehmen wird eine
              Vorschau angezeigt.
            </p>
            <button
              onClick={handleChooseFile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" /> Datei auswählen
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {preview && (
            <div className="space-y-3">
              <div className="text-xs font-medium text-zinc-300">
                Vorschau für <span className="font-semibold text-zinc-100">{preview.fileName}</span>{' '}
                ({preview.format.toUpperCase()})
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">{preview.clubRenamesCount}</div>
                  <div className="text-[11px] text-zinc-500">Vereinsnamen</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">{preview.badgeMappingsCount}</div>
                  <div className="text-[11px] text-zinc-500">Wappen</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">{preview.players.length}</div>
                  <div className="text-[11px] text-zinc-500">Spieler</div>
                </div>
              </div>

              {preview.clubUpdates.length > 0 && (
                <div className="rounded-lg border border-zinc-800 bg-[#0b0d10] p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
                  {preview.clubUpdates.slice(0, 6).map((c) => (
                    <div key={c.clubId} className="flex items-center justify-between gap-2 text-zinc-300">
                      <span className="truncate">
                        {c.currentName}
                        {c.newName ? ` → ${c.newName}` : ''}
                      </span>
                      {c.badgeUrl && (
                        <span className="text-[10px] text-zinc-500 font-mono truncate max-w-[160px]">
                          {c.badgeUrl}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {preview.players.length > 0 && (
                <div className="rounded-lg border border-zinc-800 bg-[#0b0d10] p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
                  {preview.players.slice(0, 5).map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between text-zinc-300">
                      <span>
                        {p.firstName} {p.lastName} ({p.position}, {p.nationalityCode})
                      </span>
                      <span className="text-zinc-500">
                        {p.clubName} • OVR {p.overall}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {preview.rejectedEntries.length > 0 && (
                <div className="rounded-lg border border-amber-800/70 bg-amber-950/40 p-2.5 text-[11px] text-amber-200 max-h-24 overflow-y-auto space-y-0.5">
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

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-[#0b0d10] flex items-center justify-end gap-2">
          <button
            onClick={handleClose}
            className="px-3.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200"
          >
            Abbrechen
          </button>
          <button
            onClick={handleConfirm}
            disabled={
              !preview || (preview.clubUpdates.length === 0 && preview.players.length === 0)
            }
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-medium"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Übernehmen
          </button>
        </div>
      </div>
    </div>
  );
};
