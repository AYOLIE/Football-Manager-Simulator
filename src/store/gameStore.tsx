import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { GameState, LiveMatchSession, NavigationTab, SaveMetadata } from '../types';
import { ensureSaveCompatibility, generateWorld, type GenerateWorldOptions } from '../data/generator';
import { advanceMatchdayOrchestrator, createLiveMatchSession } from '../engine';
import {
  deleteSaveFromStorage,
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
  undo: () => void;
  createNewSave: (options: GenerateWorldOptions) => Promise<void>;
  loadSave: (saveId: string) => Promise<void>;
  deleteSave: (saveId: string) => Promise<void>;
  saveNow: () => Promise<void>;
  exportCurrentSave: () => Promise<void>;
  importSaveFromJsonString: (rawJson: string) => Promise<void>;
  exitToMenu: () => void;
  /** Mutiert State mit Undo-Snapshot (für Planung, Taktik, Training, Staff). */
  updateState: (updater: (prev: GameState) => GameState, recordUndo?: boolean) => void;
  toggleAutosave: () => void;
  startMatchdayLive: () => void;
  finishMatchdayAndAdvance: (completedSession?: LiveMatchSession) => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [savedGames, setSavedGames] = useState<SaveMetadata[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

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
    if (!gameState) return;
    const clubId = gameState.manager.currentClubId;
    if (!clubId) {
      showToast('Bitte zuerst einen Verein aus der deutschen Jobbörse wählen.', 'info');
      return;
    }
    const club = gameState.clubs[clubId];
    const league = gameState.leagues[club.leagueId];
    const fixture = league?.fixtures.find(
      (f) => f.matchday === gameState.currentMatchday && !f.played && (f.homeClubId === clubId || f.awayClubId === clubId)
    );
    if (!fixture) {
      showToast('Kein offenes Ligaspiel für diesen Spieltag gefunden.', 'info');
      return;
    }
    const session = createLiveMatchSession(gameState, fixture, league.name);
    setGameState((prev) => (prev ? { ...prev, activeLiveMatch: session } : prev));
    setActiveTab('liveticker');
  }, [gameState, showToast]);

  const finishMatchdayAndAdvance = useCallback(
    async (completedSession?: LiveMatchSession) => {
      if (!gameState) return;
      const next = advanceMatchdayOrchestrator(gameState, completedSession);
      setGameState(next);
      setUndoStack([]); // Matchday progression commits the timeline
      if (next.settings.autosaveAfterMatchday) {
        await persist(next, true);
        showToast(`Spieltag ${gameState.currentMatchday} abgeschlossen & automatisch gespeichert.`, 'success');
      } else {
        showToast(`Spieltag ${gameState.currentMatchday} abgeschlossen.`, 'success');
      }
      setActiveTab('dashboard');
    },
    [gameState, persist, showToast]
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
        undo,
        createNewSave,
        loadSave,
        deleteSave,
        saveNow,
        exportCurrentSave,
        importSaveFromJsonString,
        exitToMenu,
        updateState,
        toggleAutosave,
        startMatchdayLive,
        finishMatchdayAndAdvance,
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
