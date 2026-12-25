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
      className={`${cls} rounded-[2px] bg-[#1e222a] p-1 flex items-center justify-center shrink-0 border border-[#2b303b] ${className}`}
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
        className={`${cls} rounded-[2px] bg-[#171a20] border border-[#2b303b] flex items-center justify-center shrink-0 overflow-hidden p-0.5`}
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
  const sz = size === 'xs' ? 'px-1 py-0 text-[10px]' : 'px-1.5 py-0.5 text-[10px]';
  return (
    <span className={`inline-flex items-center justify-center rounded-[2px] border border-[#2b303b] bg-[#1e222a] text-[#d3d8e2] font-mono font-semibold ${sz}`}>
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
      ? 'bg-[#171a20] border-[#3d6b52] text-[#d8eadf]'
      : toast.type === 'error'
        ? 'bg-[#171a20] border-[#7a3a3a] text-[#efd4d4]'
        : 'bg-[#171a20] border-[#3d4452] text-[#e6e9ef]';
  return (
    <div
      className={`fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-[2px] border text-xs font-medium ${styles}`}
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
  const [localReachable, setLocalReachable] = useState<{ ok: number; total: number } | null>(null);

  if (!open) return null;

  const probeLocalBadges = (parsed: ImportPreview) => {
    const localUrls = Array.from(
      new Set(
        parsed.badgeMappingItems
          .filter((b) => b.recognized && b.normalizedBadgeUrl && b.normalizedBadgeUrl.startsWith('./badges/'))
          .map((b) => b.normalizedBadgeUrl as string)
      )
    );
    if (localUrls.length === 0 || typeof Image === 'undefined') {
      setLocalReachable(null);
      return;
    }
    let done = 0;
    let ok = 0;
    setLocalReachable({ ok: 0, total: localUrls.length });
    for (const url of localUrls.slice(0, 60)) {
      const img = new Image();
      const finish = (success: boolean) => {
        done++;
        if (success) ok++;
        setLocalReachable({ ok, total: Math.min(localUrls.length, 60) });
      };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = url;
    }
  };

  const handleChooseFile = async () => {
    setError(null);
    setLocalReachable(null);
    const file = await openImportFile();
    if (!file) return;
    try {
      const parsed = parseImportPreview(gameState, file);
      setPreview(parsed);
      probeLocalBadges(parsed);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden.');
    }
  };

  const handleConfirm = () => {
    if (!preview) return;
    const report = applyImportPreview(gameState, preview);
    const badgeInfo =
      preview.badgeCandidatesTotal > 0 ? ` (${preview.badgeStatusLabel})` : '';
    const summary = `Import übernommen: ${report.renamedClubs} Vereine umbenannt, ${report.mappedBadges} Wappen zugeordnet${badgeInfo}, ${report.importedPlayers} Spieler hinzugefügt.`;
    setPreview(null);
    setError(null);
    setLocalReachable(null);
    onApply(report.updatedState, summary);
    onClose();
  };

  const handleClose = () => {
    setPreview(null);
    setError(null);
    setLocalReachable(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-[#12151a] border border-zinc-700 rounded max-w-xl w-full overflow-hidden">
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
            className="p-1.5 rounded-sm text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-sm bg-[#0b0d10] border border-dashed border-zinc-700 p-5 text-center space-y-2.5">
            <p className="text-xs text-zinc-400">
              Unterstützt <strong className="text-zinc-200">.xlsx</strong>,{' '}
              <strong className="text-zinc-200">.xls</strong>,{' '}
              <strong className="text-zinc-200">.csv</strong> und{' '}
              <strong className="text-zinc-200">.json</strong>. Vor dem Übernehmen wird eine
              Vorschau angezeigt.
            </p>
            <button
              onClick={handleChooseFile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" /> Datei auswählen
            </button>
          </div>

          {error && (
            <div className="rounded-sm border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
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
                <div className="rounded border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">{preview.clubRenamesCount}</div>
                  <div className="text-[11px] text-zinc-500">Vereinsnamen</div>
                </div>
                <div className="rounded border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">
                    {preview.badgeCandidatesTotal > 0
                      ? `${preview.badgeRecognizedCount}/${preview.badgeCandidatesTotal}`
                      : preview.badgeMappingsCount}
                  </div>
                  <div className="text-[11px] text-zinc-500">Wappen erkannt</div>
                </div>
                <div className="rounded border border-zinc-800 bg-[#0b0d10] p-3">
                  <div className="text-lg font-semibold text-zinc-100">{preview.players.length}</div>
                  <div className="text-[11px] text-zinc-500">Spieler</div>
                </div>
              </div>

              {preview.badgeCandidatesTotal > 0 && (() => {
                const hitPct = Math.round(
                  (preview.badgeRecognizedCount / Math.max(1, preview.badgeCandidatesTotal)) * 100
                );
                const failedBadges = preview.badgeMappingItems.filter((b) => !b.recognized);
                return (
                  <div className="rounded border border-zinc-800 bg-[#0b0d10] p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-100">
                        {preview.badgeStatusLabel}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">{hitPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-900 border border-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${hitPct}%` }}
                      />
                    </div>
                    {localReachable && (
                      <div className="text-[11px] text-zinc-500">
                        Lokale Dateien erreichbar: {localReachable.ok}/{localReachable.total} (Export/Übernahme auch vor dem Kopieren möglich)
                      </div>
                    )}
                    {failedBadges.length > 0 && (
                      <div className="pt-1 border-t border-zinc-800 text-[11px] text-amber-200 max-h-20 overflow-y-auto space-y-0.5">
                        <div className="font-medium text-amber-300">
                          Nicht erkannte Wappen ({failedBadges.length}):
                        </div>
                        {failedBadges.slice(0, 6).map((b, i) => (
                          <div key={i} className="truncate">
                            • {b.rawClubKey}: {b.reason}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {preview.clubUpdates.length > 0 && (
                <div className="rounded-sm border border-zinc-800 bg-[#0b0d10] p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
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
                <div className="rounded-sm border border-zinc-800 bg-[#0b0d10] p-2.5 max-h-28 overflow-y-auto text-xs space-y-1">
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
                <div className="rounded-sm border border-amber-800/70 bg-amber-950/40 p-2.5 text-[11px] text-amber-200 max-h-24 overflow-y-auto space-y-0.5">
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
            className="px-3.5 py-1.5 rounded-sm border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200"
          >
            Abbrechen
          </button>
          <button
            onClick={handleConfirm}
            disabled={
              !preview || (preview.clubUpdates.length === 0 && preview.players.length === 0)
            }
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-medium"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Übernehmen
          </button>
        </div>
      </div>
    </div>
  );
};
