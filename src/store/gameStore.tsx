import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { GameState, LiveMatchSession, NavigationTab, SaveMetadata } from '../types';
import { ensureSaveCompatibility, generateWorld, type GenerateWorldOptions } from '../data/generator';
import {
  advanceMatchdayOrchestrator,
  buildSeasonArchiveSnapshot,
  createLiveMatchSession,
  executeFullSeasonTransition,
  recalculateLeagueTable,
  recordEngineError,
  serializeSeasonArchiveJson,
  skipSummerBreakToPreseason,
  validateAndRepairMatchdayState,
} from '../engine';
import {
  deleteSaveFromStorage,
  exportJsonSnapshotFile,
  exportSaveFile,
  listSavedGames,
  loadGameFromStorage,
  saveGameToStorage,
} from './storage';

const MAX_UNDO_STEPS = 10;

interface GameContextValue {
  gameState: GameState | null;
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;
  savedGames: SaveMetadata[];
  refreshSavedGames: () => Promise<void>;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  isSaving: boolean;
  lastSavedAt: string | null;
  canUndo: boolean;
  undoStepsCount: number;
  undo: () => void;
  createNewSave: (options: GenerateWorldOptions) => Promise<void>;
  resetCurrentCareer: () => Promise<void>;
  loadSave: (saveId: string) => Promise<void>;
  deleteSave: (saveId: string) => Promise<void>;
  saveNow: () => Promise<void>;
  exportCurrentSave: () => Promise<void>;
  exportSeasonArchiveJson: (singleSeasonId?: string) => Promise<void>;
  importSaveFromJsonString: (rawJson: string) => Promise<void>;
  exitToMenu: () => void;
  /** Mutiert State mit Undo-Snapshot (für Planung, Taktik, Training, Staff). */
  updateState: (updater: (prev: GameState) => GameState, recordUndo?: boolean) => void;
  toggleAutosave: () => void;
  startMatchdayLive: () => void;
  finishMatchdayAndAdvance: (completedSession?: LiveMatchSession) => Promise<void>;
  completeSeasonAndStartNext: () => Promise<void>;
  skipSummerBreak: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const gameStateRef = useRef<GameState | null>(null);
  const isAdvancingRef = useRef(false);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [savedGames, setSavedGames] = useState<SaveMetadata[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const refreshSavedGames = useCallback(async () => {
    const list = await listSavedGames();
    setSavedGames(list);
  }, []);

  useEffect(() => {
    void refreshSavedGames();
  }, [refreshSavedGames]);

  const persist = useCallback(
    async (stateToSave: GameState, silent = false) => {
      setIsSaving(true);
      try {
        await saveGameToStorage(stateToSave);
        setLastSavedAt(new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
        await refreshSavedGames();
        if (!silent) showToast('Spielstand lokal gespeichert.', 'success');
      } catch (e) {
        showToast(`Speicherfehler: ${e instanceof Error ? e.message : String(e)}`, 'error');
      } finally {
        setIsSaving(false);
      }
    },
    [refreshSavedGames, showToast]
  );

  const createNewSave = useCallback(
    async (options: GenerateWorldOptions) => {
      const world = generateWorld(options);
      setGameState(world);
      setUndoStack([]);
      setActiveTab('dashboard');
      await persist(world, true);
      showToast(`Karriere gestartet bei ${world.clubs[options.startingClubId]?.name ?? 'deinem Verein'}!`, 'success');
    },
    [persist, showToast]
  );

  const loadSave = useCallback(
    async (saveId: string) => {
      const loaded = await loadGameFromStorage(saveId);
      if (!loaded) {
        showToast('Savegame konnte nicht geladen werden.', 'error');
        return;
      }
      const compatible = ensureSaveCompatibility(loaded);
      setGameState(compatible);
      setUndoStack([]);
      setActiveTab('dashboard');
      showToast(`Savegame "${loaded.saveName}" geladen.`, 'success');
    },
    [showToast]
  );

  const deleteSave = useCallback(
    async (saveId: string) => {
      await deleteSaveFromStorage(saveId);
      await refreshSavedGames();
      showToast('Savegame gelöscht.', 'info');
    },
    [refreshSavedGames, showToast]
  );

  const saveNow = useCallback(async () => {
    if (!gameState) return;
    await persist(gameState, false);
  }, [gameState, persist]);

  const exportCurrentSave = useCallback(async () => {
    if (!gameState) return;
    const ok = await exportSaveFile(gameState);
    if (ok) showToast('Savegame als JSON exportiert.', 'success');
  }, [gameState, showToast]);

  const exportSeasonArchiveJson = useCallback(
    async (singleSeasonId?: string) => {
      if (!gameState) return;
      const existing = gameState.seasonArchive ?? [];
      const source =
        existing.length > 0 && singleSeasonId !== '__LIVE__'
          ? existing
          : [buildSeasonArchiveSnapshot(gameState), ...existing];
      const targetId = singleSeasonId === '__LIVE__' ? source[0].id : singleSeasonId;
      const payload = serializeSeasonArchiveJson(source, targetId);
      const baseSlug = gameState.saveName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName =
        targetId && source.find((s) => s.id === targetId)
          ? `${baseSlug}_archiv_${source.find((s) => s.id === targetId)!.season.replace('/', '-')}.json`
          : `${baseSlug}_saison_archiv.json`;
      const ok = await exportJsonSnapshotFile(fileName, payload);
      if (ok) showToast('Saison-Archiv als JSON-Snapshot exportiert.', 'success');
    },
    [gameState, showToast]
  );

  const resetCurrentCareer = useCallback(async () => {
    const current = gameStateRef.current;
    if (!current) return;
    const currentClub = current.manager.currentClubId
      ? current.clubs[current.manager.currentClubId]
      : null;
    const fallbackRlClub = Object.values(current.clubs).find(
      (c) => c.countryCode === 'DE' && c.tier === 4 && c.isSelectableStart
    );
    const startClubId =
      currentClub && currentClub.tier === 4 && currentClub.countryCode === 'DE'
        ? currentClub.id
        : fallbackRlClub?.id;
    if (!startClubId) {
      showToast('Kein Regionalliga-Startverein für Reset gefunden.', 'error');
      return;
    }
    const fresh = generateWorld({
      managerName: current.manager.name,
      managerAge: current.manager.age,
      managerNationality: current.manager.nationalityCode,
      startingClubId: startClubId,
      autosaveAfterMatchday: current.settings.autosaveAfterMatchday,
    });
    const resetWorld: GameState = {
      ...fresh,
      saveId: current.saveId,
      saveName: current.saveName,
      createdAt: current.createdAt,
    };
    gameStateRef.current = resetWorld;
    setGameState(resetWorld);
    setUndoStack([]);
    setActiveTab('dashboard');
    await persist(resetWorld, true);
    showToast('Karriere auf Saisonstart zurückgesetzt.', 'success');
  }, [persist, showToast]);

  const importSaveFromJsonString = useCallback(
    async (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson) as GameState;
        if (!parsed.clubs || !parsed.leagues || !parsed.players || !parsed.manager) {
          throw new Error('Kein gültiges Savegame-Format');
        }
        const compatible = ensureSaveCompatibility(parsed);
        setGameState(compatible);
        setUndoStack([]);
        setActiveTab('dashboard');
        await persist(compatible, true);
        showToast(`Savegame "${parsed.saveName}" importiert!`, 'success');
      } catch (e) {
        showToast(`Import fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`, 'error');
      }
    },
    [persist, showToast]
  );

  const exitToMenu = useCallback(() => {
    setGameState(null);
    setUndoStack([]);
    void refreshSavedGames();
  }, [refreshSavedGames]);

  const updateState = useCallback(
    (updater: (prev: GameState) => GameState, recordUndo = true) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordUndo) {
          setUndoStack((stack) => [...stack.slice(-(MAX_UNDO_STEPS - 1)), prev]);
        }
        return next;
      });
    },
    []
  );

  const undo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setGameState(previous);
      showToast('Letzte Aktion rückgängig gemacht.', 'info');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  const toggleAutosave = useCallback(() => {
    updateState(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          autosaveAfterMatchday: !prev.settings.autosaveAfterMatchday,
        },
      }),
      false
    );
  }, [updateState]);

  const startMatchdayLive = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const baseState = current.summerBreak?.active ? skipSummerBreakToPreseason(current) : current;
    const clubId = baseState.manager.currentClubId;
    if (!clubId) {
      showToast('Bitte zuerst einen Verein aus der deutschen Jobbörse wählen.', 'info');
      return;
    }
    const club = baseState.clubs[clubId];
    const league = baseState.leagues[club.leagueId];
    const fixture = league?.fixtures.find(
      (f) => f.matchday === baseState.currentMatchday && !f.played && (f.homeClubId === clubId || f.awayClubId === clubId)
    );
    if (!fixture) {
      showToast('Kein offenes Ligaspiel mehr offen — Saison kann abgeschlossen werden.', 'info');
      return;
    }
    const session: LiveMatchSession = {
      ...createLiveMatchSession(baseState, fixture, league.name),
      introConfirmed: false,
    };
    const next = { ...baseState, activeLiveMatch: session };
    gameStateRef.current = next;
    setGameState(next);
    setActiveTab('liveticker');
  }, [showToast]);

  const completeSeasonAndStartNext = useCallback(async () => {
    const current = gameStateRef.current;
    if (!current) return;
    const res = executeFullSeasonTransition(current);
    gameStateRef.current = res.nextState;
    setGameState(res.nextState);
    setUndoStack([]);
    setActiveTab('dashboard');
    if (res.nextState.settings.autosaveAfterMatchday) {
      void persist(res.nextState, true);
    }
    showToast(
      `Saison ${res.nextState.summerBreak?.previousSeason ?? ''} archiviert! Sommerpause gestartet.`,
      'success'
    );
  }, [persist, showToast]);

  const skipSummerBreak = useCallback(async () => {
    const current = gameStateRef.current;
    if (!current) return;
    const next = skipSummerBreakToPreseason(current);
    gameStateRef.current = next;
    setGameState(next);
    if (next.settings.autosaveAfterMatchday) {
      void persist(next, true);
    }
    showToast(`Sommerpause übersprungen — Spieltag 1 (${next.currentDate}) steht bereit.`, 'success');
  }, [persist, showToast]);

  const finishMatchdayAndAdvance = useCallback(
    async (completedSession?: LiveMatchSession) => {
      if (isAdvancingRef.current) return;
      const current = gameStateRef.current;
      if (!current) return;
      isAdvancingRef.current = true;

      const prevMatchday = current.currentMatchday;
      try {
        const rawSession = completedSession ?? current.activeLiveMatch ?? undefined;
        const guard = validateAndRepairMatchdayState(current, rawSession);
        if (!guard.canAdvance) {
          const stopped: GameState = {
            ...guard.state,
            activeLiveMatch: null,
          };
          gameStateRef.current = stopped;
          setGameState(stopped);
          if (guard.seasonCompletedForUserLeague) {
            setActiveTab('kalender');
          }
          showToast(
            guard.blockReason ?? 'Spieltag kann aktuell nicht abgeschlossen werden.',
            'info'
          );
          return;
        }
        const safeCurrent = guard.state;
        const finalSession = guard.repairedSession;

        let next: GameState;
        try {
          next = advanceMatchdayOrchestrator(safeCurrent, finalSession);
        } catch (err) {
          console.error('[finishMatchdayAndAdvance] Orchestrator-Fehler – nutze Fallback:', err);
          const nextMd = safeCurrent.currentMatchday + 1;
          const updatedLeagues = { ...safeCurrent.leagues };
          for (const lid of Object.keys(updatedLeagues)) {
            const lg = updatedLeagues[lid];
            const fixtures = lg.fixtures.map((f) => {
              if (f.matchday !== safeCurrent.currentMatchday || f.played) return f;
              if (finalSession && finalSession.fixtureId === f.id) {
                return { ...f, played: true, homeScore: finalSession.homeScore, awayScore: finalSession.awayScore };
              }
              return { ...f, played: true, homeScore: 1, awayScore: 1 };
            });
            updatedLeagues[lid] = {
              ...lg,
              fixtures,
              table: recalculateLeagueTable(lg.clubIds, fixtures, lg.pointsDeductions),
            };
          }
          const userClubId = safeCurrent.manager.currentClubId;
          const nextDate =
            (userClubId &&
              updatedLeagues[safeCurrent.clubs[userClubId]?.leagueId]?.fixtures.find((f) => f.matchday === nextMd)?.date) ||
            safeCurrent.currentDate;
          next = recordEngineError(
            {
              ...safeCurrent,
              leagues: updatedLeagues,
              currentMatchday: nextMd,
              currentDate: nextDate,
              activeLiveMatch: null,
              updatedAt: new Date().toISOString(),
            },
            'Spieltags-Abschluss',
            err
          );
        }

        // Immediately advance UI state before async storage write so slow/quota I/O never freezes transitions
        gameStateRef.current = next;
        setGameState(next);
        setUndoStack([]);
        setActiveTab('dashboard');

        if (next.settings.autosaveAfterMatchday) {
          void persist(next, true);
          showToast(`Spieltag ${prevMatchday} abgeschlossen & gespeichert.`, 'success');
        } else {
          showToast(`Spieltag ${prevMatchday} abgeschlossen.`, 'success');
        }
      } finally {
        isAdvancingRef.current = false;
      }
    },
    [persist, showToast]
  );

  return (
    <GameContext.Provider
      value={{
        gameState,
        activeTab,
        setActiveTab,
        savedGames,
        refreshSavedGames,
        toast,
        showToast,
        isSaving,
        lastSavedAt,
        canUndo: undoStack.length > 0,
        undoStepsCount: undoStack.length,
        undo,
        createNewSave,
        resetCurrentCareer,
        loadSave,
        deleteSave,
        saveNow,
        exportCurrentSave,
        exportSeasonArchiveJson,
        importSaveFromJsonString,
        exitToMenu,
        updateState,
        toggleAutosave,
        startMatchdayLive,
        finishMatchdayAndAdvance,
        completeSeasonAndStartNext,
        skipSummerBreak,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame muss innerhalb von GameProvider verwendet werden.');
  return ctx;
}
