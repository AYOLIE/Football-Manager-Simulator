import React from 'react';
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Calendar,
  Download,
  Home,
  LayoutDashboard,
  Play,
  Radio,
  Save,
  Shield,
  Trophy,
  Undo2,
  UserCog,
  Users,
  AlertTriangle,
  Award,
  Briefcase,
} from 'lucide-react';
import type { NavigationTab } from '../types';
import { useGame } from '../store/gameStore';
import { acceptGermanJobOffer } from '../engine';
import { ClubBadge, formatEuro } from './Shared';

const NAV_ITEMS: { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'kader', label: 'Kader', icon: Users },
  { id: 'taktik', label: 'Taktik', icon: Shield },
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'staff', label: 'Staff', icon: UserCog },
  { id: 'tabellen', label: 'Tabellen / Stats', icon: Trophy },
  { id: 'kalender', label: 'Kalender', icon: Calendar },
  { id: 'liveticker', label: 'Live-Ticker', icon: Radio },
  { id: 'trophaeen', label: 'Trophäenraum', icon: Award },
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
    isSaving,
    lastSavedAt,
  } = useGame();

  if (!gameState) return null;

  const club = gameState.manager.currentClubId ? gameState.clubs[gameState.manager.currentClubId] : null;
  const league = club ? gameState.leagues[club.leagueId] : null;
  const boardColor =
    gameState.board.confidence >= 60
      ? 'bg-emerald-500'
      : gameState.board.confidence >= 30
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const seasonLabel = `${gameState.seasonStartYear}/${String((gameState.seasonStartYear + 1) % 100).padStart(2, '0')}`;

  return (
    <div className="h-screen flex bg-slate-950 text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          {club ? (
            <ClubBadge shortName={club.shortName} primaryColor={club.primaryColor} secondaryColor={club.secondaryColor} />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-amber-600/20 border border-amber-500/40 flex items-center justify-center">
              <Briefcase className="w-5 h-5 text-amber-400" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white truncate">
              {club ? club.name : 'Vereinslos'}
            </div>
            <div className="text-[11px] text-emerald-400 truncate">
              {league ? league.name : 'Deutsche Jobbörse'}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isLive = item.id === 'liveticker' && gameState.activeLiveMatch && !gameState.activeLiveMatch.isFinished;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {isLive && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-600 text-white animate-pulse">
                    LIVE
                  </span>
                )}
                {item.id === 'trophaeen' && (gameState.trophies?.length ?? 0) > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-500/25 text-amber-300 border border-amber-500/30">
                    {gameState.trophies.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>{gameState.manager.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">Manager</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Reputation</span>
            <span className="text-amber-300 font-bold">{gameState.manager.reputation} / 100</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              onClick={saveNow}
              disabled={isSaving}
              className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
              title="Speichern"
            >
              <Save className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={exportCurrentSave}
              className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
              title="Als JSON exportieren"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={exitToMenu}
              className="py-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-200 hover:text-rose-200 flex items-center justify-center"
              title="Zum Hauptmenü"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer pt-0.5">
            <input
              type="checkbox"
              checked={gameState.settings.autosaveAfterMatchday}
              onChange={toggleAutosave}
              className="rounded border-slate-600 bg-slate-950 text-emerald-500"
            />
            Autosave {lastSavedAt ? `(${lastSavedAt})` : ''}
          </label>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 shrink-0 bg-slate-900/90 border-b border-slate-800 px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 text-xs">
            <div>
              <div className="text-slate-400">Saison {seasonLabel}</div>
              <div className="font-bold text-white">Spieltag {gameState.currentMatchday} • {gameState.currentDate}</div>
            </div>

            {club && (
              <>
                <div className="h-7 w-px bg-slate-800" />
                <div>
                  <div className="text-slate-400">Transferbudget</div>
                  <div className={`font-bold ${club.transferBudget < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {formatEuro(club.transferBudget)}
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-800" />
                <div className="w-36">
                  <div className="flex justify-between text-[11px] mb-0.5">
                    <span className="text-slate-400">Board-Vertrauen</span>
                    <span className="font-bold text-white">{gameState.board.confidence}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full ${boardColor} transition-all`} style={{ width: `${gameState.board.confidence}%` }} />
                  </div>
                </div>
              </>
            )}

            {gameState.board.activeUltimatum && (
              <div className="px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-500/50 text-rose-200 flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                Ultimatum: {gameState.board.activeUltimatum.pointsCollected}/{gameState.board.activeUltimatum.requiredPoints} Pkt ({gameState.board.activeUltimatum.matchesRemaining} Sp.)
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200 flex items-center gap-1"
              title="Letzte Planungs-Aktion rückgängig machen"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>

            <button
              onClick={startMatchdayLive}
              disabled={!club}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {gameState.activeLiveMatch ? 'Live-Spiel öffnen' : 'Zum Spieltag'}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-5">
          {!club && gameState.germanJobOffers.length > 0 ? (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-5">
                <h2 className="text-xl font-extrabold text-amber-300 flex items-center gap-2">
                  <Briefcase className="w-5 h-5" /> Deutsche Jobbörse (Kein Game Over!)
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Sie sind aktuell vereinslos. Wählen Sie ein neues Engagement bei einem deutschen Club (Ex-Verein ggf. mit Sperrfrist gesperrt).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {gameState.germanJobOffers.map((offer) => {
                  const oc = gameState.clubs[offer.clubId];
                  const ol = gameState.leagues[offer.leagueId];
                  if (!oc) return null;
                  return (
                    <div key={offer.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <ClubBadge shortName={oc.shortName} primaryColor={oc.primaryColor} secondaryColor={oc.secondaryColor} />
                        <div>
                          <div className="font-bold text-white">{oc.name}</div>
                          <div className="text-xs text-emerald-400">{ol?.name} • Ziel: {offer.expectation}</div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">{offer.message}</p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-slate-300">Budget: <b className="text-emerald-400">{formatEuro(offer.offeredTransferBudget)}</b></span>
                        <button
                          onClick={() => updateState((prev) => acceptGermanJobOffer(prev, offer.id), false)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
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
    </div>
  );
};
