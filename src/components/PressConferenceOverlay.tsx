import React from 'react';
import { MessageSquare } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { answerPressConference } from '../engine';
import { ClubBadge } from './Shared';

/**
 * Vollbild-Pressekonferenz (Phase 2).
 * Fragenummer & Fortschritt klar sichtbar — Wirkungs-Deltas komplett versteckt!
 */
export const PressConferenceOverlay: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  if (!gameState) return null;

  const pk = gameState.activePressConference;
  if (!pk || pk.answered || pk.optInPending) return null;

  const club = gameState.manager.currentClubId
    ? gameState.clubs[gameState.manager.currentClubId]
    : null;
  const totalQuestions = pk.questionsQueue?.length ?? 1;
  const currentNum = (pk.currentQuestionIndex ?? 0) + 1;

  const handleCloseEarly = () => {
    updateState(
      (prev) =>
        prev.activePressConference
          ? {
              ...prev,
              activePressConference: { ...prev.activePressConference, answered: true },
            }
          : prev,
      false
    );
    showToast('Pressekonferenz beendet.', 'info');
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#0b0d10] overflow-y-auto p-6 flex flex-col justify-center">
      <div className="max-w-4xl w-full mx-auto space-y-5">
        {/* Header */}
        <div className="bg-[#12151a] border border-zinc-800 rounded p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {club && (
                <ClubBadge
                  shortName={club.shortName}
                  primaryColor={club.primaryColor}
                  secondaryColor={club.secondaryColor}
                  badgeUrl={club.badgeUrl}
                  size="md"
                />
              )}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> Pressekonferenz
                </div>
                <h2 className="text-base font-semibold text-zinc-100 mt-0.5">{pk.occasion}</h2>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="px-3 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] text-zinc-100 font-mono font-semibold">
                Frage {currentNum} von {totalQuestions}
              </span>
              <button
                onClick={handleCloseEarly}
                className="px-3 py-1.5 rounded-sm border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              >
                PK beenden
              </button>
            </div>
          </div>

          {/* Segmentierte Fortschrittsleiste */}
          <div className="flex gap-1" aria-label={`Fortschritt Frage ${currentNum} von ${totalQuestions}`}>
            {Array.from({ length: totalQuestions }, (_, idx) => (
              <div
                key={idx}
                className={`h-1 flex-1 ${
                  idx < currentNum ? 'bg-zinc-200' : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Question Block */}
        <div className="bg-[#12151a] border border-zinc-700 rounded p-6 space-y-2">
          <div className="text-[11px] text-zinc-500 uppercase tracking-wider">Journalist</div>
          <p className="text-lg font-medium text-zinc-100 leading-relaxed">
            „{pk.question}“
          </p>
        </div>

        {/* Answer Options — STRICTLY NO DELTAS / NO EFFECT SPOILERS */}
        <div className="space-y-2.5">
          <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
            Wählen Sie Ihre Antwort
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pk.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerPressConference(prev, opt.id), false);
                }}
                className="text-left p-4 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-900 hover:border-zinc-600 transition space-y-1.5"
              >
                <div className="text-xs font-semibold text-zinc-100">{opt.label}</div>
                <p className="text-xs text-zinc-400 leading-relaxed">„{opt.quote}“</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
