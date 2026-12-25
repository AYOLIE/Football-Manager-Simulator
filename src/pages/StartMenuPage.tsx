import React, { useMemo, useState } from 'react';
import { FolderOpen, MapPin, Play, Plus, Trash2, Upload, Users } from 'lucide-react';
import type { RegionalligaGroup } from '../types';
import { COUNTRIES_LIST } from '../data/countries';
import { getRegionalligaStartClubsPreview } from '../data/generator';
import { useGame } from '../store/gameStore';
import { openImportFile } from '../store/storage';
import {
  AppLogo,
  ClubBadge,
  CountryFlag,
  formatCountryOptionLabel,
  formatEuro,
} from '../components/Shared';

const RL_GROUPS: readonly RegionalligaGroup[] = ['Nord', 'Nordost', 'West', 'Südwest', 'Bayern'];

export const StartMenuPage: React.FC = () => {
  const { savedGames, createNewSave, loadSave, deleteSave, importSaveFromJsonString, showToast } =
    useGame();
  const rlPreview = useMemo(() => getRegionalligaStartClubsPreview(), []);

  const [mode, setMode] = useState<'new' | 'load'>('new');
  const [managerName, setManagerName] = useState('Alexander Brenner');
  const [managerAge, setManagerAge] = useState(35);
  const [managerNationality, setManagerNationality] = useState('DE');
  const [autosave, setAutosave] = useState(true);
  const [activeGroup, setActiveGroup] = useState<RegionalligaGroup>('West');
  const [selectedClubId, setSelectedClubId] = useState<string>(rlPreview.West[0].id);
  const [isGenerating, setIsGenerating] = useState(false);

  const selectedClub = useMemo(() => {
    for (const g of RL_GROUPS) {
      const found = rlPreview[g].find((c) => c.id === selectedClubId);
      if (found) return found;
    }
    return rlPreview.West[0];
  }, [rlPreview, selectedClubId]);

  const handleStart = async () => {
    if (!managerName.trim()) {
      showToast('Bitte gib einen Manager-Namen ein.', 'error');
      return;
    }
    setIsGenerating(true);
    try {
      await new Promise((r) => setTimeout(r, 30));
      await createNewSave({
        managerName: managerName.trim(),
        managerAge: Math.max(25, Math.min(75, Number(managerAge) || 35)),
        managerNationality,
        startingClubId: selectedClub.id,
        autosaveAfterMatchday: autosave,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportSave = async () => {
    const file = await openImportFile();
    if (!file) return;
    if (!file.fileName.toLowerCase().endsWith('.json')) {
      showToast('Bitte wähle hier eine Savegame-JSON-Datei (Excel/CSV-Import im Spiel).', 'error');
      return;
    }
    await importSaveFromJsonString(file.content);
  };

  return (
    <div className="min-h-screen bg-[#111317] text-[#e6e9ef] flex flex-col">
      {/* Header */}
      <header className="bg-[#171a20] border-b border-[#2b303b] px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <AppLogo size="lg" />
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
              Football Manager Simulator <span className="text-xs font-mono font-normal text-zinc-500">v0.5.2</span>
            </h1>
            <p className="text-xs text-zinc-400">
              1. Bundesliga bis 5 Regionalligen • DFB-Pokal • Europapokal • Nationalmannschaften
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('new')}
            className={`px-3.5 py-2 rounded-sm text-xs font-medium flex items-center gap-1.5 border transition ${
              mode === 'new'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'bg-[#0b0d10] text-zinc-300 border-zinc-800 hover:bg-zinc-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Neues Save
          </button>
          <button
            onClick={() => setMode('load')}
            className={`px-3.5 py-2 rounded-sm text-xs font-medium flex items-center gap-1.5 border transition ${
              mode === 'load'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'bg-[#0b0d10] text-zinc-300 border-zinc-800 hover:bg-zinc-900'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" /> Spielstände ({savedGames.length})
          </button>
          <button
            onClick={handleImportSave}
            className="px-3.5 py-2 rounded-sm text-xs font-medium bg-[#0b0d10] text-zinc-300 hover:bg-zinc-900 flex items-center gap-1.5 border border-zinc-800"
          >
            <Upload className="w-3.5 h-3.5" /> Save JSON laden
          </button>
        </div>
      </header>

      {mode === 'load' ? (
        <main className="flex-1 max-w-4xl w-full mx-auto p-8">
          <h2 className="text-sm font-semibold text-zinc-200 mb-4">Gespeicherte Karrieren</h2>
          {savedGames.length === 0 ? (
            <div className="bg-[#12151a] border border-zinc-800 rounded p-12 text-center text-xs text-zinc-500">
              Noch keine lokalen Spielstände vorhanden. Starte eine neue Karriere in einer der 5
              Regionalligen.
            </div>
          ) : (
            <div className="grid gap-2.5">
              {savedGames.map((s) => (
                <div
                  key={s.saveId}
                  className="bg-[#12151a] border border-zinc-800 rounded p-4 flex items-center justify-between hover:border-zinc-700 transition"
                >
                  <div>
                    <div className="font-semibold text-sm text-zinc-100 flex items-center gap-2">
                      {s.saveName}
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800">
                        Saison {s.seasonLabel} • ST {s.matchday}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      {s.managerName} • {s.clubName} ({s.leagueName}) • {s.currentDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadSave(s.saveId)}
                      className="px-4 py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Laden
                    </button>
                    <button
                      onClick={() => deleteSave(s.saveId)}
                      className="p-2 rounded-sm border border-zinc-800 bg-[#0b0d10] hover:bg-rose-950 text-zinc-400 hover:text-rose-300 transition"
                      title="Savegame löschen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      ) : (
        <main className="flex-1 max-w-6xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Manager Profile (OHNE redundantes "Rolle: Manager") */}
          <section className="lg:col-span-4 space-y-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded p-5 space-y-4">
              <h2 className="text-sm font-semibold text-zinc-100">Manager-Profil</h2>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Name</label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-[#0b0d10] border border-zinc-800 text-zinc-100 text-sm focus:outline-none focus:border-zinc-600"
                  placeholder="z. B. Lukas Bergmann"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Alter</label>
                  <input
                    type="number"
                    min={25}
                    max={75}
                    value={managerAge}
                    onChange={(e) => setManagerAge(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-sm bg-[#0b0d10] border border-zinc-800 text-zinc-100 text-sm focus:outline-none focus:border-zinc-600"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Nationalität</label>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-sm bg-[#0b0d10] border border-zinc-800">
                    <CountryFlag code={managerNationality} size="sm" />
                    <select
                      value={managerNationality}
                      onChange={(e) => setManagerNationality(e.target.value)}
                      className="flex-1 bg-transparent text-zinc-100 text-xs focus:outline-none min-w-0"
                    >
                      {COUNTRIES_LIST.map((c) => (
                        <option key={c.code} value={c.code}>
                          {formatCountryOptionLabel(c)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autosave}
                  onChange={(e) => setAutosave(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900"
                />
                Autosave nach jedem Spieltag aktivieren
              </label>
            </div>

            {/* Selected Club Preview */}
            <div className="bg-[#12151a] border border-zinc-800 rounded p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubBadge
                  shortName={selectedClub.shortName}
                  primaryColor={selectedClub.primaryColor}
                  secondaryColor={selectedClub.secondaryColor}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Regionalliga {selectedClub.regionalligaGroup}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-100 truncate">
                    {selectedClub.name}
                  </h3>
                  <div className="text-xs text-zinc-500 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" /> {selectedClub.city} •{' '}
                    {selectedClub.stadiumName}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#0b0d10] rounded-sm p-2.5 border border-zinc-800">
                  <div className="text-zinc-500">Transferbudget</div>
                  <div className="font-semibold text-zinc-100 text-sm">
                    {formatEuro(selectedClub.estimatedTransferBudget)}
                  </div>
                </div>
                <div className="bg-[#0b0d10] rounded-sm p-2.5 border border-zinc-800">
                  <div className="text-zinc-500">Gehaltsbudget / J.</div>
                  <div className="font-semibold text-zinc-100 text-sm">
                    {formatEuro(selectedClub.estimatedSalaryBudget)}
                  </div>
                </div>
                <div className="bg-[#0b0d10] rounded-sm p-2.5 border border-zinc-800">
                  <div className="text-zinc-500">Stadionkapazität</div>
                  <div className="font-semibold text-zinc-100 text-sm">
                    {selectedClub.stadiumCapacity.toLocaleString('de-DE')}
                  </div>
                </div>
                <div className="bg-[#0b0d10] rounded-sm p-2.5 border border-zinc-800">
                  <div className="text-zinc-500">Saisonziel</div>
                  <div className="font-semibold text-zinc-100 text-sm">
                    {selectedClub.objective}
                  </div>
                </div>
              </div>

              <button
                onClick={handleStart}
                disabled={isGenerating}
                className="w-full py-2.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] disabled:opacity-50 text-zinc-100 font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {isGenerating
                  ? 'Welt wird generiert…'
                  : `Karriere starten (${selectedClub.shortName})`}
              </button>
              <p className="text-[11px] text-zinc-500 text-center">
                Start immer in einer der 5 deutschen Regionalligen (ohne II/U23-Teams).
              </p>
            </div>
          </section>

          {/* Right: 5 Regionalligen Selector */}
          <section className="lg:col-span-8 bg-[#12151a] border border-zinc-800 rounded p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Startverein wählen (Regionalliga)
                </h2>
                <p className="text-xs text-zinc-500">
                  90 wählbare Vereine – verteilt auf alle 5 Staffeln.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RL_GROUPS.map((group) => (
                  <button
                    key={group}
                    onClick={() => {
                      setActiveGroup(group);
                      setSelectedClubId(rlPreview[group][0].id);
                    }}
                    className={`px-3 py-1.5 rounded-sm text-xs font-medium border transition ${
                      activeGroup === group
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-[#0b0d10] text-zinc-400 border-zinc-800 hover:text-zinc-100'
                    }`}
                  >
                    RL {group}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 overflow-y-auto max-h-[520px] pr-1">
              {rlPreview[activeGroup].map((club) => {
                const active = club.id === selectedClub.id;
                return (
                  <button
                    key={club.id}
                    onClick={() => setSelectedClubId(club.id)}
                    className={`text-left p-3 rounded-[2px] border transition flex items-center gap-2.5 ${
                      active
                        ? 'bg-[#2a313c] border-[#4c5567]'
                        : 'bg-[#111317] border-[#2b303b] hover:border-[#3d4452]'
                    }`}
                  >
                    <ClubBadge
                      shortName={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-100 truncate">
                        {club.name}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {club.city} • Ø {club.estimatedAvgOvr}
                      </div>
                      <div className="text-[10px] text-zinc-500 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-0.5">
                          <Users className="w-3 h-3" />{' '}
                          {club.stadiumCapacity.toLocaleString('de-DE')}
                        </span>
                        <span>{club.objective}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      )}
    </div>
  );
};
