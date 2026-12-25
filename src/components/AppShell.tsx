import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Download,
  GraduationCap,
  Home,
  Info,
  Landmark,
  LayoutDashboard,
  Mail,
  Play,
  RotateCcw,
  Save,
  Shield,
  Trophy,
  Undo2,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { NavigationTab } from '../types';
import type { UpdaterState } from '../types/electron';
import { useGame } from '../store/gameStore';
import { openImportFile } from '../store/storage';
import {
  acceptGermanJobOffer,
  computeInitialFanBase,
  isDeadlineDayMatchday,
  isUserSeasonComplete,
  respondPressOptIn,
} from '../engine';
import { AppLogo, ClubBadge, ImportDataModal, formatEuro } from './Shared';
import { PressConferenceOverlay } from './PressConferenceOverlay';

const NAV_ITEMS: {
  id: NavigationTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'postfach', label: 'Postfach', icon: Mail },
  { id: 'kader', label: 'Kader', icon: Users },
  { id: 'taktik', label: 'Taktik', icon: Shield },
  { id: 'nachwuchs', label: 'Jugend & U23', icon: GraduationCap },
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'vereine', label: 'Alle Vereine', icon: Building2 },
  { id: 'finanzen', label: 'Finanzen & Merch', icon: Landmark },
  { id: 'staff', label: 'Staff & Karriere', icon: UserCog },
  { id: 'tabellen', label: 'Tabellen / Stats', icon: Trophy },
  { id: 'rekorde', label: 'Rekorde & Ewige', icon: BarChart3 },
  { id: 'kalender', label: 'Kalender', icon: Calendar },
  { id: 'trophaeen', label: 'Trophäen', icon: Award },
  { id: 'logbuch', label: 'Logbuch', icon: BookOpen },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    gameState,
    activeTab,
    setActiveTab,
    canUndo,
    undoStepsCount,
    undo,
    saveNow,
    exportCurrentSave,
    exportSeasonArchiveJson,
    importSaveFromJsonString,
    resetCurrentCareer,
    exitToMenu,
    toggleAutosave,
    startMatchdayLive,
    completeSeasonAndStartNext,
    skipSummerBreak,
    updateState,
    showToast,
    isSaving,
    lastSavedAt,
  } = useGame();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showErrorLog, setShowErrorLog] = useState(false);
  const [updaterState, setUpdaterState] = useState<UpdaterState>({
    status: 'idle',
    currentVersion: '0.5.2',
    availableVersion: null,
    progressPercent: 0,
    message: 'Offline-Betrieb aktiv. Bei Internetverbindung kann auf neue Releases geprüft werden.',
  });

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
    if (!api?.getUpdateStatus) return;
    let active = true;
    void api.getUpdateStatus().then((st) => {
      if (active && st) setUpdaterState(st);
    });
    const unsubscribe = api.onUpdateStatus?.((st) => {
      if (active && st) setUpdaterState(st);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  if (!gameState) return null;

  const club = gameState.manager.currentClubId
    ? gameState.clubs[gameState.manager.currentClubId]
    : null;
  const league = club ? gameState.leagues[club.leagueId] : null;
  const boardColor =
    gameState.board.confidence >= 60
      ? 'bg-emerald-500'
      : gameState.board.confidence >= 30
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const seasonLabel = `${gameState.seasonStartYear}/${String((gameState.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  const isLiveOpen = Boolean(
    gameState.activeLiveMatch && !gameState.activeLiveMatch.isFinished
  );
  const isDeadlineDay = isDeadlineDayMatchday(gameState.currentMatchday);
  const hasTransferBan =
    (gameState.finances?.transferBanUntilMatchday ?? 0) >= gameState.currentMatchday;
  const unreadCount = (gameState.inbox ?? []).filter((m) => !m.read).length;
  const totalFans = club ? (gameState.attendance?.totalFans ?? computeInitialFanBase(club)) : 0;
  const lastFanDelta = gameState.attendance?.lastFanDelta ?? 0;
  const avgAttendance = gameState.attendance?.avgAttendance ?? 0;
  const showFullPressScreen = Boolean(
    gameState.activePressConference &&
      !gameState.activePressConference.answered &&
      !gameState.activePressConference.optInPending
  );
  const showTopPressPrompt = Boolean(
    club &&
      gameState.activePressConference &&
      !gameState.activePressConference.answered &&
      gameState.activePressConference.optInPending
  );
  const seasonComplete = club ? isUserSeasonComplete(gameState) : false;
  const summerBreakActive = Boolean(gameState.summerBreak?.active);

  return (
    <div className="h-screen flex bg-[#111317] text-[#e6e9ef] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-[#171a20] border-r border-[#2b303b] flex flex-col">
        <div className="px-4 py-3.5 border-b border-[#2b303b] flex items-center gap-2.5">
          <AppLogo size="sm" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-zinc-100 leading-tight truncate">
              Football Manager Simulator
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {club ? club.name : 'Vereinslos'}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded text-[13px] font-medium transition ${
                  active
                    ? 'bg-zinc-800/90 text-zinc-100 border border-zinc-700/80'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-zinc-100' : 'text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'postfach' && unreadCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-sm bg-zinc-900 text-emerald-400 border border-zinc-700">
                    {unreadCount}
                  </span>
                )}
                {item.id === 'trophaeen' && (gameState.trophies?.length ?? 0) > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-sm bg-zinc-900 text-amber-300 border border-zinc-700">
                    {gameState.trophies.length}
                  </span>
                )}
                {item.id === 'transfers' && isDeadlineDay && (
                  <span className="ml-auto px-1.5 py-0.5 text-[9px] font-mono font-semibold rounded-sm bg-zinc-900 text-rose-300 border border-rose-900">
                    DD
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-800/90 space-y-2 text-xs">
          <div className="flex items-center gap-2.5">
            {club ? (
              <ClubBadge
                shortName={club.shortName}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                badgeUrl={club.badgeUrl}
                size="sm"
              />
            ) : (
              <div className="w-7 h-7 rounded bg-amber-950 border border-amber-800 flex items-center justify-center shrink-0">
                <Briefcase className="w-3.5 h-3.5 text-amber-300" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-medium text-zinc-100 truncate">{gameState.manager.name}</div>
              <div className="text-[11px] text-zinc-500 truncate">
                {league ? league.name : 'Deutsche Jobbörse'} • Rep {gameState.manager.reputation}
              </div>
            </div>
          </div>

          <button
            onClick={() => setSaveMenuOpen(true)}
            className="w-full py-1.5 px-2.5 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save & Daten
          </button>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
            <span>{lastSavedAt ? `Gespeichert ${lastSavedAt}` : 'v0.5.2'}</span>
            <button
              onClick={() => setAboutOpen(true)}
              className="hover:text-zinc-300 inline-flex items-center gap-1"
            >
              <Info className="w-3 h-3" /> Info
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 bg-[#171a20] border-b border-[#2b303b] px-4 flex items-center justify-between gap-3">
          {/* Kompakter Top-Bar-Fan-Ticker (schlicht, ohne Pill-/Glow-Effekte) */}
          <div className="flex items-center gap-3 text-xs min-w-0">
            <div className="shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 leading-none">
                Datum • Saison {seasonLabel}
              </div>
              <div className="font-mono font-semibold text-zinc-100 mt-1 leading-none">
                {gameState.currentDate} <span className="text-zinc-500 mx-1">/</span> ST {gameState.currentMatchday}
              </div>
            </div>

            {club && (
              <>
                <div className="h-6 w-px bg-zinc-800 shrink-0" />
                <div className="shrink-0">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 leading-none">
                    Budget
                  </div>
                  <div
                    className={`font-mono font-semibold mt-1 leading-none ${
                      club.transferBudget < 0 ? 'text-rose-400' : 'text-zinc-100'
                    }`}
                  >
                    {formatEuro(club.transferBudget)}
                  </div>
                </div>

                <div className="h-6 w-px bg-zinc-800 shrink-0 hidden md:block" />
                <div className="shrink-0 hidden md:block">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 leading-none">
                    Fans
                  </div>
                  <div className="font-mono font-semibold text-zinc-100 mt-1 leading-none flex items-center gap-1.5">
                    <span>{totalFans.toLocaleString('de-DE')}</span>
                    {lastFanDelta !== 0 && (
                      <span className={`text-[10px] font-mono ${lastFanDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {lastFanDelta > 0 ? `+${lastFanDelta.toLocaleString('de-DE')}` : lastFanDelta.toLocaleString('de-DE')}
                      </span>
                    )}
                    <span className="hidden xl:inline text-[10px] font-normal text-zinc-500">
                      • Ø {avgAttendance.toLocaleString('de-DE')}
                    </span>
                  </div>
                </div>

                <div className="h-6 w-px bg-zinc-800 shrink-0 hidden sm:block" />
                <div className="w-24 shrink-0 hidden sm:block">
                  <div className="flex justify-between text-[10px] uppercase tracking-wider leading-none mb-1.5">
                    <span className="text-zinc-500">Vorstand</span>
                    <span className="font-mono font-semibold text-zinc-200">
                      {gameState.board.confidence}%
                    </span>
                  </div>
                  <div className="w-full h-1 bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full ${boardColor}`}
                      style={{ width: `${gameState.board.confidence}%` }}
                    />
                  </div>
                </div>
              </>
            )}

            {hasTransferBan && (
              <span className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-rose-900 text-rose-300 text-[10px] font-mono shrink-0">
                Transfersperre bis ST {gameState.finances.transferBanUntilMatchday}
              </span>
            )}

            {gameState.board.activeUltimatum && (
              <div className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-rose-900 text-rose-300 flex items-center gap-1.5 text-[10px] font-mono shrink-0">
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                Ultimatum {gameState.board.activeUltimatum.pointsCollected}/
                {gameState.board.activeUltimatum.requiredPoints} ({gameState.board.activeUltimatum.matchesRemaining} Sp.)
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {seasonComplete ? (
              <button
                onClick={() => void completeSeasonAndStartNext()}
                className="px-3.5 py-1.5 rounded border border-amber-700 bg-amber-900 hover:bg-amber-800 text-amber-100 text-xs font-semibold flex items-center gap-1.5"
              >
                Saison abschließen
              </button>
            ) : summerBreakActive ? (
              <button
                onClick={() => void skipSummerBreak()}
                className="px-3.5 py-1.5 rounded border border-zinc-600 bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
              >
                Sommerpause überspringen
              </button>
            ) : (
              <button
                onClick={startMatchdayLive}
                disabled={!club}
                className="px-3.5 py-1.5 rounded border border-emerald-700 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isLiveOpen ? 'Live-Spiel öffnen' : 'Zum Spieltag'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Sofort sichtbare Pressekonferenz-Leiste oben (auf jedem Tab, ohne Spoiler) */}
          {showTopPressPrompt && !showFullPressScreen && (
            <div className="max-w-6xl mx-auto bg-[#12151a] border border-zinc-600 rounded px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-zinc-200">
                <strong className="text-zinc-100">
                  Pressekonferenz ({gameState.activePressConference?.occasion}):
                </strong>{' '}
                Der Pressesprecher möchte mit Ihnen sprechen. Möchten Sie teilnehmen?
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateState((prev) => respondPressOptIn(prev, true), false)}
                  className="px-3 py-1 rounded-sm bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 text-white font-semibold"
                >
                  Ja, teilnehmen
                </button>
                <button
                  onClick={() => {
                    updateState((prev) => respondPressOptIn(prev, false), false);
                    showToast('Pressekonferenz abgesagt.', 'info');
                  }}
                  className="px-3 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300"
                >
                  Nein, ablehnen
                </button>
              </div>
            </div>
          )}
          {!club && gameState.germanJobOffers.length > 0 ? (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="bg-amber-950/50 border border-amber-800/70 rounded p-5">
                <h2 className="text-base font-semibold text-amber-200 flex items-center gap-2">
                  <Briefcase className="w-5 h-5" /> Deutsche Jobbörse (Kein Game Over)
                </h2>
                <p className="text-xs text-amber-100/80 mt-1">
                  Wählen Sie ein neues Engagement bei einem deutschen Club (Ex-Verein ggf. mit
                  Sperrfrist).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {gameState.germanJobOffers.map((offer) => {
                  const oc = gameState.clubs[offer.clubId];
                  const ol = gameState.leagues[offer.leagueId];
                  if (!oc) return null;
                  return (
                    <div
                      key={offer.id}
                      className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <ClubBadge
                          shortName={oc.shortName}
                          primaryColor={oc.primaryColor}
                          secondaryColor={oc.secondaryColor}
                          badgeUrl={oc.badgeUrl}
                        />
                        <div>
                          <div className="font-semibold text-zinc-100 text-sm">{oc.name}</div>
                          <div className="text-xs text-zinc-400">
                            {ol?.name} • Ziel: {offer.expectation}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400">{offer.message}</p>
                      <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-800">
                        <span className="text-zinc-400">
                          Budget:{' '}
                          <strong className="text-zinc-100">
                            {formatEuro(offer.offeredTransferBudget)}
                          </strong>
                        </span>
                        <button
                          onClick={() =>
                            updateState((prev) => acceptGermanJobOffer(prev, offer.id), false)
                          }
                          className="px-3 py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white font-medium"
                        >
                          Angebot annehmen
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : showFullPressScreen ? (
            <PressConferenceOverlay />
          ) : (
            children
          )}
        </main>
      </div>

      {/* Save & Daten Modal (gebündeltes, nüchternes Save-/Daten-Menü) */}
      {saveMenuOpen && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-700 rounded max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Savegame & Daten-Menü</h3>
                <p className="text-[11px] text-zinc-500">
                  {gameState.saveName} • Saison {seasonLabel} • ST {gameState.currentMatchday}
                </p>
              </div>
              <button
                onClick={() => {
                  setSaveMenuOpen(false);
                  setConfirmReset(false);
                  setShowErrorLog(false);
                }}
                className="p-1.5 rounded text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Sektion 1: Spielstand & Undo */}
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wide text-zinc-500 font-semibold">
                  Spielstand & Undo
                </div>
                <button
                  onClick={() => {
                    void saveNow();
                    setSaveMenuOpen(false);
                  }}
                  disabled={isSaving}
                  className="w-full py-2 px-3 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-medium flex items-center gap-2"
                >
                  <Save className="w-4 h-4" /> Spielstand lokal speichern
                </button>
                <button
                  onClick={() => {
                    undo();
                    setSaveMenuOpen(false);
                  }}
                  disabled={!canUndo}
                  className="w-full py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-zinc-200 font-medium flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Undo2 className="w-4 h-4" /> Letzte Aktion rückgängig (Undo)
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">{undoStepsCount}</span>
                </button>
                <label className="flex items-center justify-between px-3 py-2 rounded border border-zinc-800 bg-[#0b0d10] text-zinc-300 cursor-pointer">
                  <span>Autosave nach jedem Spieltag</span>
                  <input
                    type="checkbox"
                    checked={gameState.settings.autosaveAfterMatchday}
                    onChange={toggleAutosave}
                    className="rounded-sm border-zinc-700 bg-zinc-900"
                  />
                </label>
              </div>

              {/* Sektion 2: Import & Export */}
              <div className="space-y-1.5 pt-2 border-t border-zinc-800">
                <div className="text-[10px] uppercase tracking-wide text-zinc-500 font-semibold">
                  Import & Export
                </div>
                <button
                  onClick={() => {
                    void exportCurrentSave();
                  }}
                  className="w-full py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Savegame exportieren (.save.json)
                </button>
                <button
                  onClick={async () => {
                    const file = await openImportFile();
                    if (!file) return;
                    if (!file.fileName.toLowerCase().endsWith('.json')) {
                      showToast('Für Savegames bitte eine JSON-Datei wählen.', 'error');
                      return;
                    }
                    setSaveMenuOpen(false);
                    await importSaveFromJsonString(file.content);
                  }}
                  className="w-full py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" /> Savegame importieren (.json laden)
                </button>
                <button
                  onClick={() => {
                    setSaveMenuOpen(false);
                    setImportOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" /> Daten & Wappen importieren (CSV / Excel / JSON)
                </button>
                <button
                  onClick={() => {
                    void exportSeasonArchiveJson();
                  }}
                  className="w-full py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4" /> Saison-Archiv als JSON-Snapshot
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {gameState.seasonArchive?.length ?? 0}
                  </span>
                </button>
              </div>

              {/* Sektion 3: Reset & Navigation */}
              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <div className="text-[10px] uppercase tracking-wide text-zinc-500 font-semibold">
                  Reset & Navigation
                </div>
                {confirmReset ? (
                  <div className="rounded border border-rose-900 bg-rose-950/35 p-2.5 space-y-2">
                    <div className="text-[11px] text-rose-200">
                      Karriere wirklich auf Saisonstart zurücksetzen? Aktueller Fortschritt wird überschrieben.
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          setConfirmReset(false);
                          setSaveMenuOpen(false);
                          await resetCurrentCareer();
                        }}
                        className="flex-1 py-1.5 rounded bg-rose-800 hover:bg-rose-700 text-white font-semibold"
                      >
                        Ja, Reset
                      </button>
                      <button
                        onClick={() => setConfirmReset(false)}
                        className="flex-1 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200"
                      >
                        Abbrechen
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setSaveMenuOpen(false);
                        exitToMenu();
                      }}
                      className="flex-1 py-2 px-3 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 flex items-center justify-center gap-1.5"
                    >
                      <Home className="w-3.5 h-3.5" /> Hauptmenü
                    </button>
                    <button
                      onClick={() => setConfirmReset(true)}
                      className="flex-1 py-2 px-3 rounded border border-rose-900/70 bg-rose-950/30 hover:bg-rose-950 text-rose-300 flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Karriere-Reset
                    </button>
                  </div>
                )}
              </div>

              {/* Software-Update & App-Info */}
              <div className="pt-2 border-t border-[#2b303b]">
                <button
                  onClick={() => {
                    setSaveMenuOpen(false);
                    setAboutOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-zinc-200 font-medium flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-zinc-400" /> Software-Update & App-Info (v0.5.2)
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">→</span>
                </button>
              </div>

              {/* Engine-Guards & Fehler-Log */}
              <div className="pt-2 border-t border-zinc-800 text-[11px]">
                <button
                  onClick={() => setShowErrorLog((v) => !v)}
                  className="w-full flex items-center justify-between text-zinc-500 hover:text-zinc-300"
                >
                  <span>Engine-Guards: {gameState.engineErrorLog?.length ?? 0} abgefangene Fehler</span>
                  <span>{(gameState.engineErrorLog?.length ?? 0) > 0 ? (showErrorLog ? '−' : '+') : ''}</span>
                </button>
                {showErrorLog && (gameState.engineErrorLog?.length ?? 0) > 0 && (
                  <div className="mt-2 max-h-28 overflow-y-auto space-y-1 bg-[#0b0d10] border border-zinc-800 rounded p-2">
                    {(gameState.engineErrorLog ?? []).map((entry) => (
                      <div key={entry.id} className="text-[10px] text-zinc-400">
                        <span className="font-mono text-zinc-500">ST {entry.matchday} [{entry.module}]</span>{' '}
                        {entry.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* About Dialog */}
      {aboutOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-700 rounded max-w-md w-full p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <AppLogo size="lg" />
                <div>
                  <h3 className="text-base font-semibold text-zinc-100">
                    Football Manager Simulator
                  </h3>
                  <p className="text-xs text-zinc-500">Version 0.5.2 • Desktop (Windows / macOS / Linux)</p>
                </div>
              </div>
              <button
                onClick={() => setAboutOpen(false)}
                className="p-1.5 rounded-sm text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Ruhiger, faktenorientierter Fußball-Manager im Dark Mode mit Fokus auf Deutschland
              (1. Bundesliga bis alle 5 Regionalligen), inklusive DFB-Pokal, Europapokal,
              U16/U17/U19-Akademie, eigener U23, Sponsoren, Merchandising, dynamischen
              Pressekonferenzen (105+ Fragen), Chat-Postfach, Bosman-Regel, Rekorden und Ewiger Tabelle.
            </p>
            <div className="text-[11px] text-zinc-400 bg-[#111317] border border-[#2b303b] rounded-[2px] p-3">
              Eigene Vereinswappen können in <code>public/badges/</code> abgelegt und über{' '}
              <strong>Save & Daten → Import</strong> zugeordnet werden.
            </div>

            {/* Software-Updates (offline- & dev-sicher) */}
            <div className="text-[11px] bg-[#111317] border border-[#2b303b] rounded-[2px] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-200">Software-Update</span>
                <span className="font-mono text-[10px] text-zinc-400">
                  v{updaterState.currentVersion || '0.5.2'}
                </span>
              </div>
              <div className="text-zinc-400">
                {updaterState.message}
              </div>
              {updaterState.status === 'downloading' && (
                <div className="h-1 w-full bg-[#242832] overflow-hidden">
                  <div
                    className="h-full bg-[#5b667a]"
                    style={{ width: `${Math.min(100, updaterState.progressPercent ?? 0)}%` }}
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {typeof window !== 'undefined' && window.electronAPI?.checkForUpdates ? (
                  <>
                    <button
                      onClick={async () => {
                        const res = await window.electronAPI?.checkForUpdates?.();
                        if (res) setUpdaterState(res);
                      }}
                      disabled={updaterState.status === 'checking' || updaterState.status === 'downloading'}
                      className="px-2.5 py-1 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] disabled:opacity-40 text-zinc-100"
                    >
                      Nach Updates suchen
                    </button>
                    {updaterState.status === 'available' && (
                      <button
                        onClick={async () => {
                          const res = await window.electronAPI?.downloadUpdate?.();
                          if (res) setUpdaterState(res);
                        }}
                        className="px-2.5 py-1 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100"
                      >
                        Update laden
                      </button>
                    )}
                    {updaterState.status === 'downloaded' && (
                      <button
                        onClick={() => void window.electronAPI?.installUpdate?.()}
                        className="px-2.5 py-1 rounded-[2px] border border-[#4c5567] bg-[#2a313c] hover:bg-[#353d4b] text-white font-semibold"
                      >
                        Neu starten & installieren
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-[10px] text-zinc-500">Nur in der installierten Desktop-App verfügbar.</span>
                )}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setAboutOpen(false)}
                className="px-4 py-1.5 rounded-sm bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      <ImportDataModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        gameState={gameState}
        onApply={(nextState, summary) => {
          updateState(() => nextState, false);
          showToast(summary, 'success');
        }}
      />
    </div>
  );
};
