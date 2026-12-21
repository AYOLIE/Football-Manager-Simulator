import React, { useState } from 'react';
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
import { useGame } from '../store/gameStore';
import { acceptGermanJobOffer, isDeadlineDayMatchday } from '../engine';
import { AppLogo, ClubBadge, ImportDataModal, formatEuro } from './Shared';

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
    undo,
    saveNow,
    exportCurrentSave,
    exitToMenu,
    toggleAutosave,
    startMatchdayLive,
    updateState,
    showToast,
    isSaving,
    lastSavedAt,
  } = useGame();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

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

  return (
    <div className="h-screen flex bg-[#0b0d10] text-zinc-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-[#12151a] border-r border-zinc-800/90 flex flex-col">
        <div className="px-4 py-3.5 border-b border-zinc-800/90 flex items-center gap-2.5">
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
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition ${
                  active
                    ? 'bg-zinc-800/90 text-zinc-100 border border-zinc-700/80'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-zinc-100' : 'text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'postfach' && unreadCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-950 text-emerald-300 border border-emerald-800/70">
                    {unreadCount}
                  </span>
                )}
                {item.id === 'trophaeen' && (gameState.trophies?.length ?? 0) > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-950 text-amber-300 border border-amber-800/70">
                    {gameState.trophies.length}
                  </span>
                )}
                {item.id === 'transfers' && isDeadlineDay && (
                  <span className="ml-auto px-1.5 py-0.5 text-[9px] font-semibold rounded bg-rose-950 text-rose-300 border border-rose-800/70">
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
            className="w-full py-1.5 px-2.5 rounded-lg border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save & Daten
          </button>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
            <span>{lastSavedAt ? `Gespeichert ${lastSavedAt}` : 'v0.4.0'}</span>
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
        <header className="h-14 shrink-0 bg-[#12151a] border-b border-zinc-800/90 px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs min-w-0">
            <div className="shrink-0">
              <div className="text-[11px] text-zinc-500">Saison {seasonLabel}</div>
              <div className="font-semibold text-zinc-100">
                Spieltag {gameState.currentMatchday} • {gameState.currentDate}
              </div>
            </div>

            {club && (
              <>
                <div className="h-6 w-px bg-zinc-800 shrink-0" />
                <div className="shrink-0">
                  <div className="text-[11px] text-zinc-500">Transferbudget</div>
                  <div
                    className={`font-semibold ${
                      club.transferBudget < 0 ? 'text-rose-400' : 'text-zinc-100'
                    }`}
                  >
                    {formatEuro(club.transferBudget)}
                  </div>
                </div>
                <div className="h-6 w-px bg-zinc-800 shrink-0 hidden sm:block" />
                <div className="w-28 shrink-0 hidden sm:block">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-zinc-500">Vorstand</span>
                    <span className="font-semibold text-zinc-200">
                      {gameState.board.confidence}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${boardColor} transition-all`}
                      style={{ width: `${gameState.board.confidence}%` }}
                    />
                  </div>
                </div>
              </>
            )}

            {hasTransferBan && (
              <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-800 text-rose-200 text-[11px] font-medium shrink-0">
                Transfersperre bis ST {gameState.finances.transferBanUntilMatchday}
              </span>
            )}

            {gameState.board.activeUltimatum && (
              <div className="px-2.5 py-1 rounded-lg bg-rose-950 border border-rose-800 text-rose-200 flex items-center gap-1.5 font-medium shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                Ultimatum: {gameState.board.activeUltimatum.pointsCollected}/
                {gameState.board.activeUltimatum.requiredPoints} Pkt (
                {gameState.board.activeUltimatum.matchesRemaining} Sp.)
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={startMatchdayLive}
              disabled={!club}
              className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isLiveOpen ? 'Live-Spiel öffnen' : 'Zum Spieltag'}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5">
          {!club && gameState.germanJobOffers.length > 0 ? (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="bg-amber-950/50 border border-amber-800/70 rounded-xl p-5">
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
                      className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex flex-col justify-between gap-3"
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
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-medium"
                        >
                          Angebot annehmen
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Save & Daten Modal (ruhiges Save-/Daten-Menü) */}
      {saveMenuOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Savegame & Daten-Verwaltung</h3>
                <p className="text-[11px] text-zinc-500">
                  {gameState.saveName} • Saison {seasonLabel}
                </p>
              </div>
              <button
                onClick={() => setSaveMenuOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                onClick={() => {
                  void saveNow();
                  setSaveMenuOpen(false);
                }}
                disabled={isSaving}
                className="w-full py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-medium flex items-center gap-2"
              >
                <Save className="w-4 h-4" /> Spielstand lokal speichern
              </button>

              <button
                onClick={() => {
                  undo();
                  setSaveMenuOpen(false);
                }}
                disabled={!canUndo}
                className="w-full py-2 px-3 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-zinc-200 font-medium flex items-center gap-2"
              >
                <Undo2 className="w-4 h-4" /> Letzte Planungs-Aktion rückgängig (Undo)
              </button>

              <button
                onClick={() => {
                  void exportCurrentSave();
                }}
                className="w-full py-2 px-3 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Savegame als JSON exportieren
              </button>

              <button
                onClick={() => {
                  setSaveMenuOpen(false);
                  setImportOpen(true);
                }}
                className="w-full py-2 px-3 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium flex items-center gap-2"
              >
                <Upload className="w-4 h-4" /> Excel / CSV / JSON / Wappen importieren
              </button>

              <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-800 bg-[#0b0d10] text-zinc-300 cursor-pointer">
                <span>Autosave nach jedem Spieltag</span>
                <input
                  type="checkbox"
                  checked={gameState.settings.autosaveAfterMatchday}
                  onChange={toggleAutosave}
                  className="rounded border-zinc-700 bg-zinc-900"
                />
              </label>

              <div className="pt-2 border-t border-zinc-800 flex gap-2">
                <button
                  onClick={() => {
                    setSaveMenuOpen(false);
                    exitToMenu();
                  }}
                  className="flex-1 py-2 px-3 rounded-lg border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 flex items-center justify-center gap-1.5"
                >
                  <Home className="w-3.5 h-3.5" /> Hauptmenü
                </button>
                <button
                  onClick={() => {
                    setSaveMenuOpen(false);
                    exitToMenu();
                    showToast('Wähle im Hauptmenü „Neues Save“ für einen Neustart.', 'info');
                  }}
                  className="py-2 px-3 rounded-lg border border-rose-900/70 bg-rose-950/30 hover:bg-rose-950 text-rose-300 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Neustart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* About Dialog */}
      {aboutOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <AppLogo size="lg" />
                <div>
                  <h3 className="text-base font-semibold text-zinc-100">
                    Football Manager Simulator
                  </h3>
                  <p className="text-xs text-zinc-500">Version 0.4.0 • Desktop (Windows)</p>
                </div>
              </div>
              <button
                onClick={() => setAboutOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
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
            <div className="text-[11px] text-zinc-400 bg-[#0b0d10] border border-zinc-800 rounded-lg p-3">
              Eigene Vereinswappen können in <code>public/badges/</code> abgelegt und über{' '}
              <strong>Save & Daten → Import</strong> zugeordnet werden.
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setAboutOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold"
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
