import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Mail, MessageSquare, Star } from 'lucide-react';
import type { InboxSenderType, PlayerPosition, WishlistProfile } from '../types';
import { useGame } from '../store/gameStore';
import {
  createDefaultWishlistProfile,
  getDisplayedPlayerCard,
  markInboxMessageRead,
  openBosmanNegotiation,
  openTransferNegotiation,
  replyToInboxMessage,
  startPlayerScouting,
  toggleWatchlistPlayer,
  updateWishlistProfile,
} from '../engine';
import { PositionPill, formatEuro } from '../components/Shared';

const ALL_POSITIONS: readonly PlayerPosition[] = ['TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'];

export const InboxPage: React.FC = () => {
  const { gameState, updateState, setActiveTab, showToast } = useGame();
  const [filter, setFilter] = useState<'ALL' | InboxSenderType>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const userClub = gameState.clubs[gameState.manager.currentClubId];
  const openIncidentsCount = (gameState.inbox ?? []).filter(
    (m) => m.senderType === 'DISZIPLIN_SKANDAL' && !m.resolved
  ).length;
  const messages = useMemo(
    () => (gameState.inbox ?? []).filter((m) => filter === 'ALL' || m.senderType === filter),
    [gameState.inbox, filter]
  );
  const activeMsg = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;
  const wishlist: WishlistProfile = gameState.wishlistProfile ?? createDefaultWishlistProfile();
  const relatedPlayer = activeMsg?.relatedPlayerId ? gameState.players[activeMsg.relatedPlayerId] : null;
  const watchedSet = useMemo(() => new Set(gameState.watchlistPlayerIds ?? []), [gameState.watchlistPlayerIds]);

  const toggleDesiredPos = (pos: PlayerPosition) => {
    const has = wishlist.desiredPositions.includes(pos);
    const next = has ? wishlist.desiredPositions.filter((p) => p !== pos) : [...wishlist.desiredPositions, pos];
    updateState((prev) => updateWishlistProfile(prev, { desiredPositions: next }), false);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Mail className="w-4 h-4 text-zinc-400" /> Postfach & Chat
          </h2>
          <p className="text-xs text-zinc-500">
            Nachrichten von Vorstand, Presse, Kapitän/Spielern sowie Berater-Angebote passend zur Wunschliste.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {([
            ['ALL', 'Alle'],
            ['DISZIPLIN_SKANDAL', openIncidentsCount > 0 ? `Disziplin & Skandale (${openIncidentsCount})` : 'Disziplin & Skandale'],
            ['VORSTAND', 'Vorstand'],
            ['PRESSE', 'Presse'],
            ['KAPITAEN_SPIELER', 'Spieler'],
            ['BERATER', 'Berater'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`px-2.5 py-1 rounded-sm border font-medium ${
                filter === k
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : k === 'DISZIPLIN_SKANDAL' && openIncidentsCount > 0
                    ? 'bg-[#12151a] text-rose-300 border-rose-800'
                    : 'bg-[#12151a] text-zinc-400 border-zinc-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Wishlist Configurator for Agent Offers */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 text-xs flex flex-wrap items-center gap-3">
        <span className="font-semibold text-zinc-200">Berater-Wunschliste:</span>
        <div className="flex flex-wrap gap-1">
          {ALL_POSITIONS.map((pos) => (
            <button
              key={pos}
              onClick={() => toggleDesiredPos(pos)}
              className={`px-1.5 py-0.5 rounded border text-[10px] ${
                wishlist.desiredPositions.includes(pos)
                  ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                  : 'bg-[#0b0d10] border-zinc-800 text-zinc-500'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
        <select
          value={wishlist.focus}
          onChange={(e) => updateState((prev) => updateWishlistProfile(prev, { focus: e.target.value as WishlistProfile['focus'] }), false)}
          className="px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-200"
        >
          <option value="Talente">Fokus: Talente</option>
          <option value="Ablösefrei">Fokus: Ablösefrei</option>
          <option value="Soforthilfe">Fokus: Soforthilfe</option>
        </select>
        <label className="text-zinc-400 flex items-center gap-1.5">
          Max. Alter:
          <input
            type="number"
            min={17}
            max={38}
            value={wishlist.maxAge}
            onChange={(e) => updateState((prev) => updateWishlistProfile(prev, { maxAge: Number(e.target.value) }), false)}
            className="w-14 px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
          />
        </label>
      </div>

      {/* 2-Column Chat Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 bg-[#171a20] border border-[#2b303b] rounded-[2px] p-2 space-y-1 max-h-[520px] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">Keine Nachrichten in dieser Kategorie.</div>
          ) : (
            messages.map((m) => {
              const active = activeMsg?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedId(m.id);
                    if (!m.read) updateState((prev) => markInboxMessageRead(prev, m.id), false);
                  }}
                  className={`w-full text-left p-3 rounded-[2px] border transition space-y-1 ${
                    active ? 'bg-[#2a313c] border-[#4c5567]' : 'bg-transparent border-transparent hover:bg-[#1e222a]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-zinc-400">{m.senderName}</span>
                    <span className="text-zinc-500">{m.date}</span>
                  </div>
                  <div className={`text-xs truncate flex items-center gap-1.5 ${m.read ? 'text-zinc-300' : 'text-zinc-100 font-semibold'}`}>
                    {!m.read && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                    <span className="truncate">{m.subject}</span>
                  </div>
                </button>
              );
            })
          )}
        </section>

        <section className="lg:col-span-7 bg-[#171a20] border border-[#2b303b] rounded-[2px] p-5 space-y-4">
          {activeMsg ? (
            <>
              <div className="border-b border-zinc-800 pb-3 space-y-1">
                <div className="text-[11px] text-zinc-400 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" /> {activeMsg.senderName} ({activeMsg.senderType})
                  </span>
                  <span>{activeMsg.date}</span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-100">{activeMsg.subject}</h3>
              </div>

              <div className="bg-[#0b0d10] border border-zinc-800 rounded p-4 text-xs text-zinc-200 leading-relaxed">
                {activeMsg.body}
              </div>

              {activeMsg.options && activeMsg.options.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] text-zinc-400 font-semibold">Antwort wählen:</div>
                  {activeMsg.resolved ? (
                    <div className="space-y-1.5 text-xs">
                      <div className="text-emerald-400 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Bereits entschieden / beantwortet.
                      </div>
                      {activeMsg.outcomeSummary && (
                        <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm px-3 py-2 text-zinc-300">
                          {activeMsg.outcomeSummary}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeMsg.options.map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => {
                            updateState((prev) => replyToInboxMessage(prev, activeMsg.id, opt.id), false);
                            showToast(`Antwort gesendet: ${opt.label}`, 'success');
                          }}
                          className="text-left p-3 rounded bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-700 text-xs"
                        >
                          <div className="font-semibold text-zinc-100">{opt.label}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeMsg.senderType === 'BERATER' && relatedPlayer && (
                <div className="bg-[#0b0d10] border border-zinc-800 rounded p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PositionPill position={relatedPlayer.primaryPosition} size="xs" />
                      <span className="font-semibold text-zinc-100">
                        {relatedPlayer.firstName} {relatedPlayer.lastName}
                      </span>
                      <span className="text-zinc-500">
                        {relatedPlayer.age} J. • OVR {getDisplayedPlayerCard(relatedPlayer, userClub.id).overall.label}
                      </span>
                      {activeMsg.agentAgendaLabel && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-sm border border-zinc-700 bg-zinc-900 text-zinc-300">
                          Agenda: {activeMsg.agentAgendaLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-zinc-400">{formatEuro(relatedPlayer.marketValue)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        if (relatedPlayer.clubId === null) {
                          updateState((prev) => openBosmanNegotiation(prev, relatedPlayer.id, activeMsg.agentAgenda), false);
                        } else {
                          updateState(
                            (prev) =>
                              openTransferNegotiation(
                                prev,
                                relatedPlayer.id,
                                activeMsg.agentOfferType === 'LOAN' ? 'LOAN' : 'BUY',
                                activeMsg.agentAgenda
                              ),
                            false
                          );
                        }
                        setActiveTab('transfers');
                      }}
                      className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-medium"
                    >
                      Verhandlung öffnen
                    </button>
                    <button
                      onClick={() => {
                        const res = startPlayerScouting(gameState, relatedPlayer.id);
                        if (res.error) return showToast(res.error, 'error');
                        updateState(() => res.state);
                        showToast('Scouting gestartet.', 'success');
                      }}
                      className="px-3 py-1.5 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Scouten
                    </button>
                    <button
                      onClick={() => updateState((prev) => toggleWatchlistPlayer(prev, relatedPlayer.id), false)}
                      className="px-3 py-1.5 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 inline-flex items-center gap-1"
                    >
                      <Star className={`w-3.5 h-3.5 ${watchedSet.has(relatedPlayer.id) ? 'fill-amber-400 text-amber-400' : ''}`} /> Watchlist
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-xs text-zinc-500">Wähle links eine Nachricht aus.</div>
          )}
        </section>
      </div>
    </div>
  );
};
