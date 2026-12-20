import React, { useMemo, useState } from 'react';
import { FolderOpen, Play, Plus, Trash2, Upload, Shield, MapPin, Users, Trophy } from 'lucide-react';
import type { RegionalligaGroup } from '../types';
import { COUNTRIES_LIST } from '../data/countries';
import { getRegionalligaStartClubsPreview } from '../data/generator';
import { useGame } from '../store/gameStore';
import { openImportFile } from '../store/storage';
import { ClubBadge, formatEuro } from '../components/Shared';

const RL_GROUPS: readonly RegionalligaGroup[] = ['Nord', 'Nordost', 'West', 'Südwest', 'Bayern'];

export const StartMenuPage: React.FC = () => {
  const { savedGames, createNewSave, loadSave, deleteSave, importSaveFromJsonString, showToast } = useGame();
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
    await importSaveFromJsonString(file.content);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-gradient-to-r from-slate-950 via-emerald-950/30 to-slate-950 px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shadow-lg">
            <Trophy className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Fußball-Manager <span className="text-emerald-400">Deutschland</span>
            </h1>
            <p className="text-xs text-slate-400">
              1. Bundesliga bis 5 Regionalligen • DFB-Pokal • Europapokal • Nationalmannschaften • Scouting-Nebel
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('new')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition ${
              mode === 'new'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Plus className="w-4 h-4" /> Neues Save
          </button>
          <button
            onClick={() => setMode('load')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition ${
              mode === 'load'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <FolderOpen className="w-4 h-4" /> Spielstände ({savedGames.length})
          </button>
          <button
            onClick={handleImportSave}
            className="px-3 py-2 rounded-lg text-sm font-medium bg-slate-800/80 text-slate-300 hover:bg-slate-700 flex items-center gap-2 border border-slate-700"
          >
            <Upload className="w-4 h-4" /> JSON laden
          </button>
        </div>
      </header>

      {mode === 'load' ? (
        <main className="flex-1 max-w-5xl w-full mx-auto p-8">
          <h2 className="text-lg font-bold mb-4">Gespeicherte Karrieren</h2>
          {savedGames.length === 0 ? (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              Noch keine lokalen Spielstände vorhanden. Starte eine neue Karriere in einer der 5 Regionalligen!
            </div>
          ) : (
            <div className="grid gap-3">
              {savedGames.map((s) => (
                <div
                  key={s.saveId}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between hover:border-emerald-500/40 transition"
                >
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      {s.saveName}
                      <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Saison {s.seasonLabel} • ST {s.matchday}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Manager: {s.managerName} • {s.clubName} ({s.leagueName}) • Datum: {s.currentDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadSave(s.saveId)}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-1.5"
                    >
                      <Play className="w-4 h-4" /> Laden
                    </button>
                    <button
                      onClick={() => deleteSave(s.saveId)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 transition"
                      title="Savegame löschen"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Manager profile */}
          <section className="lg:col-span-4 space-y-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Manager-Profil</h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Rolle: Manager
                </span>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Manager-Name</label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  placeholder="z. B. Lukas Bergmann"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Alter</label>
                  <input
                    type="number"
                    min={25}
                    max={75}
                    value={managerAge}
                    onChange={(e) => setManagerAge(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nationalität</label>
                  <select
                    value={managerNationality}
                    onChange={(e) => setManagerNationality(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flagEmoji} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autosave}
                  onChange={(e) => setAutosave(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                />
                Autosave nach jedem Spieltag aktivieren
              </label>
            </div>

            {/* Selected Club Preview Card */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-900/70 border border-emerald-500/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <ClubBadge
                  shortName={selectedClub.shortName}
                  primaryColor={selectedClub.primaryColor}
                  secondaryColor={selectedClub.secondaryColor}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                    Regionalliga {selectedClub.regionalligaGroup}
                  </div>
                  <h3 className="text-lg font-extrabold text-white truncate">{selectedClub.name}</h3>
                  <div className="text-xs text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {selectedClub.city} • {selectedClub.stadiumName}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                  <div className="text-slate-400">Transferbudget</div>
                  <div className="font-bold text-emerald-400 text-sm">{formatEuro(selectedClub.estimatedTransferBudget)}</div>
                </div>
                <div className="bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                  <div className="text-slate-400">Gehaltsbudget / J.</div>
                  <div className="font-bold text-white text-sm">{formatEuro(selectedClub.estimatedSalaryBudget)}</div>
                </div>
                <div className="bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                  <div className="text-slate-400">Stadionkapazität</div>
                  <div className="font-bold text-white text-sm">{selectedClub.stadiumCapacity.toLocaleString('de-DE')}</div>
                </div>
                <div className="bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                  <div className="text-slate-400">Saisonziel Vorstand</div>
                  <div className="font-bold text-amber-300 text-sm">{selectedClub.objective}</div>
                </div>
              </div>

              <button
                onClick={handleStart}
                disabled={isGenerating}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-900/40 flex items-center justify-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {isGenerating ? 'Welt & Ligen werden generiert…' : `Karriere starten (${selectedClub.shortName})`}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Start immer in einer der 5 deutschen Regionalligen (ohne blockierende U23-Teams).
              </p>
            </div>
          </section>

          {/* Right: 5 Regionalligen Selector */}
          <section className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  Startverein wählen (Regionalliga)
                </h2>
                <p className="text-xs text-slate-400">
                  90 wählbare Traditions- & Regionalligavereine – verteilt auf alle 5 Staffeln.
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      activeGroup === group
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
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
                    className={`text-left p-3 rounded-xl border transition flex items-center gap-3 ${
                      active
                        ? 'bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/40'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <ClubBadge
                      shortName={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{club.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {club.city} • Ø {club.estimatedAvgOvr}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-0.5">
                          <Users className="w-3 h-3" /> {club.stadiumCapacity.toLocaleString('de-DE')}
                        </span>
                        <span className="text-amber-400/90">{club.objective}</span>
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
