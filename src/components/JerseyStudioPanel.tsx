import React, { useState } from 'react';
import { Download, FileJson, Shirt, Upload } from 'lucide-react';
import type { Club, JerseyDesignConfig } from '../types';
import {
  buildJerseySvgString,
  createDefaultJerseyDesign,
  parseJerseyDesignJson,
  serializeJerseyDesignJson,
} from '../engine';

interface JerseyStudioPanelProps {
  club: Club;
  sponsorName: string;
  design?: JerseyDesignConfig;
  onChange: (patch: Partial<JerseyDesignConfig>) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const JerseyStudioPanel: React.FC<JerseyStudioPanelProps> = ({
  club,
  sponsorName,
  design,
  onChange,
  onNotify,
}) => {
  const active = design ?? createDefaultJerseyDesign(club);
  const [importOpen, setImportOpen] = useState(false);
  const [rawJson, setRawJson] = useState('');

  const frontSvg = buildJerseySvgString(active, 'FRONT', sponsorName, club.shortName);
  const backSvg = buildJerseySvgString(active, 'BACK', sponsorName, club.shortName);

  const downloadFile = (fileName: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const json = serializeJerseyDesignJson(active);
    downloadFile(`trikot_${club.shortName.toLowerCase()}.json`, json, 'application/json');
    onNotify('Trikot-Konfiguration als JSON exportiert.', 'success');
  };

  const handleExportSvg = (view: 'FRONT' | 'BACK') => {
    const svg = view === 'FRONT' ? frontSvg : backSvg;
    downloadFile(
      `trikot_${club.shortName.toLowerCase()}_${view.toLowerCase()}.svg`,
      svg,
      'image/svg+xml'
    );
    onNotify(`Trikot-${view === 'FRONT' ? 'Vorderseite' : 'Rückseite'} als SVG gespeichert.`, 'success');
  };

  const handleImportJson = () => {
    const parsed = parseJerseyDesignJson(rawJson);
    if (parsed.error || !parsed.design) {
      onNotify(parsed.error ?? 'Ungültiges JSON.', 'error');
      return;
    }
    onChange(parsed.design);
    setImportOpen(false);
    setRawJson('');
    onNotify('Trikot-Design aus JSON übernommen.', 'success');
  };

  return (
    <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Shirt className="w-4 h-4 text-zinc-400" /> Trikot-Design-Studio (light)
          </h3>
          <p className="text-[11px] text-zinc-500">
            Kragen, Muster, Rückennummer und Sponsoren-Platzierung als SVG/JSON verwalten.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 inline-flex items-center gap-1"
          >
            <FileJson className="w-3.5 h-3.5" /> JSON Export
          </button>
          <button
            type="button"
            onClick={() => setImportOpen((v) => !v)}
            className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 inline-flex items-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" /> JSON Import
          </button>
          <button
            type="button"
            onClick={() => handleExportSvg('FRONT')}
            className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> SVG Vorne
          </button>
          <button
            type="button"
            onClick={() => handleExportSvg('BACK')}
            className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> SVG Hinten
          </button>
        </div>
      </div>

      {importOpen && (
        <div className="bg-[#0b0d10] border border-zinc-700 rounded-sm p-3 space-y-2">
          <div className="text-[11px] text-zinc-400">JSON-Trikotdaten einfügen:</div>
          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            rows={4}
            placeholder='{"collar":"V_KRAGEN","pattern":"LAENGSSTREIFEN","primaryColor":"#111827","secondaryColor":"#dc2626"}'
            className="w-full px-2.5 py-1.5 rounded-sm bg-[#12151a] border border-zinc-700 text-zinc-200 font-mono text-[11px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-2.5 py-1 rounded-sm border border-zinc-700 text-zinc-300"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={handleImportJson}
              className="px-3 py-1 rounded-sm bg-zinc-200 hover:bg-white text-zinc-950 font-semibold"
            >
              Übernehmen
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 grid grid-cols-2 gap-3">
          <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-3 flex flex-col items-center gap-2">
            <div className="text-[10px] text-zinc-500 uppercase tracking-wide">Vorderseite</div>
            <div dangerouslySetInnerHTML={{ __html: frontSvg }} className="w-[180px] h-[180px] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full" />
          </div>
          <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-3 flex flex-col items-center gap-2">
            <div className="text-[10px] text-zinc-500 uppercase tracking-wide">Rückseite</div>
            <div dangerouslySetInnerHTML={{ __html: backSvg }} className="w-[180px] h-[180px] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full" />
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Kragen</label>
            <select
              value={active.collar}
              onChange={(e) => onChange({ collar: e.target.value as JerseyDesignConfig['collar'] })}
              className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
            >
              <option value="RUNDHALS">Rundhals</option>
              <option value="V_KRAGEN">V-Kragen</option>
              <option value="POLO">Polokragen</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Streifen / Muster</label>
            <select
              value={active.pattern}
              onChange={(e) => onChange({ pattern: e.target.value as JerseyDesignConfig['pattern'] })}
              className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
            >
              <option value="UNI">Uni / Schlicht</option>
              <option value="LAENGSSTREIFEN">Längsstreifen</option>
              <option value="QUERSTREIFEN">Querstreifen</option>
              <option value="SCHAERPE">Schärpe (Diagonal)</option>
              <option value="HALBIERT">Halbiert</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Sponsoren-Platzierung</label>
            <select
              value={active.sponsorPlacement}
              onChange={(e) =>
                onChange({ sponsorPlacement: e.target.value as JerseyDesignConfig['sponsorPlacement'] })
              }
              className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
            >
              <option value="BRUST_MITTE">Brust Mitte</option>
              <option value="BRUST_HOCH">Brust Hoch</option>
              <option value="KOMPAKT_LINKS">Kompakt Links</option>
              <option value="KEIN_AUFDRUCK">Kein Aufdruck</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Nummern-Stil</label>
            <select
              value={active.numberStyle}
              onChange={(e) =>
                onChange({ numberStyle: e.target.value as JerseyDesignConfig['numberStyle'] })
              }
              className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
            >
              <option value="KLASSISCH">Klassisch</option>
              <option value="BLOCK">Block</option>
              <option value="KOMPAKT">Kompakt</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 col-span-2">
            <label className="space-y-1">
              <span className="block text-[10px] text-zinc-400">Hauptfarbe</span>
              <input
                type="color"
                value={active.primaryColor}
                onChange={(e) => onChange({ primaryColor: e.target.value })}
                className="w-full h-8 bg-[#0b0d10] border border-zinc-700 rounded-sm cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] text-zinc-400">Zweitfarbe</span>
              <input
                type="color"
                value={active.secondaryColor}
                onChange={(e) => onChange({ secondaryColor: e.target.value })}
                className="w-full h-8 bg-[#0b0d10] border border-zinc-700 rounded-sm cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] text-zinc-400">Nummer</span>
              <input
                type="color"
                value={active.numberColor}
                onChange={(e) => onChange({ numberColor: e.target.value })}
                className="w-full h-8 bg-[#0b0d10] border border-zinc-700 rounded-sm cursor-pointer"
              />
            </label>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Vorschau-Nummer (1–99)</label>
            <input
              type="number"
              min={1}
              max={99}
              value={active.previewNumber}
              onChange={(e) => onChange({ previewNumber: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
            />
          </div>
          <label className="flex items-center gap-2 text-zinc-300 pt-5">
            <input
              type="checkbox"
              checked={active.sleevePatch}
              onChange={(e) => onChange({ sleevePatch: e.target.checked })}
            />
            Ärmel-Badge anzeigen
          </label>
        </div>
      </div>
    </div>
  );
};
