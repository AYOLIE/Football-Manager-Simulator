import React, { useMemo, useState } from 'react';
import { FolderOpen, MapPin, Play, Plus, Trash2, Upload, Users } from 'lucide-react';
import type { RegionalligaGroup } from '../types';
import { COUNTRIES_LIST } from '../data/countries';
import { getRegionalligaStartClubsPreview } from '../data/generator';
import { useGame } from '../store/gameStore';
import { openImportFile } from '../store/storage';
import { AppLogo, ClubBadge, formatEuro } from '../components/Shared';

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
    <div className="min-h-screen bg-[#f8f9fa] text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <AppLogo size="lg" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Football Manager Simulator
            </h1>
            <p className="text-xs text-slate-500">
              1. Bundesliga bis 5 Regionalligen • DFB-Pokal • Europapokal • Nationalmannschaften
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('new')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition ${
              mode === 'new'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Neues Save
          </button>
          <button
            onClick={() => setMode('load')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition ${
              mode === 'load'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" /> Spielstände ({savedGames.length})
          </button>
          <button
            onClick={handleImportSave}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 border border-slate-200"
          >
            <Upload className="w-3.5 h-3.5" /> Save JSON laden
          </button>
        </div>
      </header>

      {mode === 'load' ? (
        <main className="flex-1 max-w-4xl w-full mx-auto p-8">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Gespeicherte Karrieren</h2>
          {savedGames.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
              Noch keine lokalen Spielstände vorhanden. Starte eine neue Karriere in einer der 5
              Regionalligen.
            </div>
          ) : (
            <div className="grid gap-2.5">
              {savedGames.map((s) => (
                <div
                  key={s.saveId}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between hover:border-slate-300 transition"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                      {s.saveName}
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        Saison {s.seasonLabel} • ST {s.matchday}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Manager: {s.managerName} • {s.clubName} ({s.leagueName}) • {s.currentDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadSave(s.saveId)}
                      className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Laden
                    </button>
                    <button
                      onClick={() => deleteSave(s.saveId)}
                      className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-700 transition"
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
          {/* Left: Manager profile */}
          <section className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Manager-Profil</h2>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  Rolle: Manager
                </span>
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">Manager-Name</label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-slate-400"
                  placeholder="z. B. Lukas Bergmann"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Alter</label>
                  <input
                    type="number"
                    min={25}
                    max={75}
                    value={managerAge}
                    onChange={(e) => setManagerAge(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Nationalität</label>
                  <select
                    value={managerNationality}
                    onChange={(e) => setManagerNationality(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-slate-400"
                  >
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flagEmoji} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autosave}
                  onChange={(e) => setAutosave(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900"
                />
                Autosave nach jedem Spieltag aktivieren
              </label>
            </div>

            {/* Selected Club Preview */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubBadge
                  shortName={selectedClub.shortName}
                  primaryColor={selectedClub.primaryColor}
                  secondaryColor={selectedClub.secondaryColor}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500">
                    Regionalliga {selectedClub.regionalligaGroup}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 truncate">
                    {selectedClub.name}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" /> {selectedClub.city} •{' '}
                    {selectedClub.stadiumName}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200">
                  <div className="text-slate-500">Transferbudget</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {formatEuro(selectedClub.estimatedTransferBudget)}
                  </div>
                </div>
                <div className="bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200">
                  <div className="text-slate-500">Gehaltsbudget / J.</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {formatEuro(selectedClub.estimatedSalaryBudget)}
                  </div>
                </div>
                <div className="bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200">
                  <div className="text-slate-500">Stadionkapazität</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {selectedClub.stadiumCapacity.toLocaleString('de-DE')}
                  </div>
                </div>
                <div className="bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200">
                  <div className="text-slate-500">Saisonziel</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {selectedClub.objective}
                  </div>
                </div>
              </div>

              <button
                onClick={handleStart}
                disabled={isGenerating}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-medium text-sm flex items-center justify-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {isGenerating
                  ? 'Welt wird generiert…'
                  : `Karriere starten (${selectedClub.shortName})`}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Start immer in einer der 5 deutschen Regionalligen (ohne II/U23-Teams).
              </p>
            </div>
          </section>

          {/* Right: 5 Regionalligen Selector */}
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Startverein wählen (Regionalliga)
                </h2>
                <p className="text-xs text-slate-500">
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      activeGroup === group
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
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
                    className={`text-left p-3 rounded-xl border transition flex items-center gap-2.5 ${
                      active
                        ? 'bg-slate-100 border-slate-900'
                        : 'bg-[#f8f9fa] border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <ClubBadge
                      shortName={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {club.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {club.city} • Ø {club.estimatedAvgOvr}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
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
