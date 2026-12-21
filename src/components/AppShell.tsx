import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Download,
  Home,
  Info,
  LayoutDashboard,
  Play,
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
import { acceptGermanJobOffer } from '../engine';
import { AppLogo, ClubBadge, ImportDataModal, formatEuro } from './Shared';

const NAV_ITEMS: {
  id: NavigationTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'kader', label: 'Kader', icon: Users },
  { id: 'taktik', label: 'Taktik', icon: Shield },
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'staff', label: 'Staff', icon: UserCog },
  { id: 'tabellen', label: 'Tabellen / Stats', icon: Trophy },
  { id: 'kalender', label: 'Kalender', icon: Calendar },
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
    showToast,
    isSaving,
    lastSavedAt,
  } = useGame();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  if (!gameState) return null;

  const club = gameState.manager.currentClubId
    ? gameState.clubs[gameState.manager.currentClubId]
    : null;
  const league = club ? gameState.leagues[club.leagueId] : null;
  const boardColor =
    gameState.board.confidence >= 60
      ? 'bg-emerald-600'
      : gameState.board.confidence >= 30
        ? 'bg-amber-500'
        : 'bg-rose-600';

  const seasonLabel = `${gameState.seasonStartYear}/${String((gameState.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  const isLiveOpen = Boolean(
    gameState.activeLiveMatch && !gameState.activeLiveMatch.isFinished
  );

  return (
    <div className="h-screen flex bg-[#f8f9fa] text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center gap-2.5">
          <AppLogo size="sm" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-slate-900 leading-tight truncate">
              Football Manager Simulator
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {club ? club.name : 'Vereinslos'}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition ${
                  active
                    ? 'bg-slate-100 text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-slate-900' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'trophaeen' && (gameState.trophies?.length ?? 0) > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 text-amber-800 border border-amber-200">
                    {gameState.trophies.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2.5 text-xs">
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
              <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <Briefcase className="w-3.5 h-3.5 text-amber-700" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-medium text-slate-900 truncate">{gameState.manager.name}</div>
              <div className="text-[11px] text-slate-500 truncate">
                {league ? league.name : 'Deutsche Jobbörse'} • Rep {gameState.manager.reputation}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button
              onClick={saveNow}
              disabled={isSaving}
              className="py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
              title="Speichern"
            >
              <Save className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={exportCurrentSave}
              className="py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
              title="Savegame als JSON exportieren"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setAboutOpen(true)}
              className="py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
              title="Über Football Manager Simulator"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={exitToMenu}
              className="py-1.5 rounded-md border border-slate-200 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 flex items-center justify-center"
              title="Zum Hauptmenü"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={gameState.settings.autosaveAfterMatchday}
              onChange={toggleAutosave}
              className="rounded border-slate-300 text-slate-900"
            />
            Autosave {lastSavedAt ? `(${lastSavedAt})` : ''}
          </label>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs min-w-0">
            <div className="shrink-0">
              <div className="text-[11px] text-slate-500">Saison {seasonLabel}</div>
              <div className="font-semibold text-slate-900">
                Spieltag {gameState.currentMatchday} • {gameState.currentDate}
              </div>
            </div>

            {club && (
              <>
                <div className="h-6 w-px bg-slate-200 shrink-0" />
                <div className="shrink-0">
                  <div className="text-[11px] text-slate-500">Transferbudget</div>
                  <div
                    className={`font-semibold ${
                      club.transferBudget < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {formatEuro(club.transferBudget)}
                  </div>
                </div>
                <div className="h-6 w-px bg-slate-200 shrink-0 hidden sm:block" />
                <div className="w-32 shrink-0 hidden sm:block">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-500">Vorstand</span>
                    <span className="font-semibold text-slate-900">
                      {gameState.board.confidence}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${boardColor} transition-all`}
                      style={{ width: `${gameState.board.confidence}%` }}
                    />
                  </div>
                </div>
              </>
            )}

            {gameState.board.activeUltimatum && (
              <div className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-1.5 font-medium shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                Ultimatum: {gameState.board.activeUltimatum.pointsCollected}/
                {gameState.board.activeUltimatum.requiredPoints} Pkt (
                {gameState.board.activeUltimatum.matchesRemaining} Sp.)
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setImportOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
              title="Excel, CSV oder JSON importieren (Vereine, Spieler, Wappen)"
            >
              <Upload className="w-3.5 h-3.5" /> Import
            </button>

            <button
              onClick={undo}
              disabled={!canUndo}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-slate-700 flex items-center gap-1"
              title="Letzte Planungs-Aktion rückgängig machen"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>

            <button
              onClick={startMatchdayLive}
              disabled={!club}
              className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isLiveOpen ? 'Live-Spiel fortsetzen' : 'Zum Spieltag'}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-6">
          {!club && gameState.germanJobOffers.length > 0 ? (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                <h2 className="text-lg font-semibold text-amber-950 flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-amber-700" /> Deutsche Jobbörse (Kein Game Over)
                </h2>
                <p className="text-sm text-amber-900/80 mt-1">
                  Sie sind aktuell vereinslos. Wählen Sie ein neues Engagement bei einem deutschen
                  Club (Ex-Verein ggf. mit Sperrfrist gesperrt).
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
                      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <ClubBadge
                          shortName={oc.shortName}
                          primaryColor={oc.primaryColor}
                          secondaryColor={oc.secondaryColor}
                          badgeUrl={oc.badgeUrl}
                        />
                        <div>
                          <div className="font-semibold text-slate-900">{oc.name}</div>
                          <div className="text-xs text-slate-500">
                            {ol?.name} • Ziel: {offer.expectation}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600">{offer.message}</p>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                        <span className="text-slate-600">
                          Budget:{' '}
                          <strong className="text-slate-900">
                            {formatEuro(offer.offeredTransferBudget)}
                          </strong>
                        </span>
                        <button
                          onClick={() =>
                            updateState((prev) => acceptGermanJobOffer(prev, offer.id), false)
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium"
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

      {/* About Dialog */}
      {aboutOpen && (
        <div className="fixed inset-0 bg-slate-900/35 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <AppLogo size="lg" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Football Manager Simulator
                  </h3>
                  <p className="text-xs text-slate-500">Version 0.1.0 • Desktop (Windows)</p>
                </div>
              </div>
              <button
                onClick={() => setAboutOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Schlichter, klar strukturierter Fußball-Manager mit Fokus auf Deutschland
              (1. Bundesliga bis alle 5 Regionalligen), inklusive DFB-Pokal, Europapokal,
              Nationalmannschafts-Turnieren, Scouting-Nebel und Excel-/CSV-/JSON-Datenimport.
            </p>
            <div className="text-[11px] text-slate-500 bg-[#f8f9fa] border border-slate-200 rounded-lg p-3">
              Eigene Vereinswappen können im Ordner <code>public/badges/</code> abgelegt und über
              den Import-Dialog zugeordnet werden.
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setAboutOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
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
