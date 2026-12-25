import type { AgentAgendaType, GameState, InboxMessage, WishlistProfile } from '../types';
import { applyClubFanDelta } from './financeAndSponsors';
import { answerMediaScandalEvent, resolveDisciplineCase } from './dressingRoomAndMedia';

const AGENT_AGENDAS: ReadonlyArray<{ key: AgentAgendaType; label: string }> = [
  { key: 'PROVISION_MAXIMIEREN', label: 'Agenda: Hohe Beraterprovision' },
  { key: 'SPIELZEIT_GARANTIE', label: 'Agenda: Stammplatz-Garantie' },
  { key: 'SCHAUFENSTER_KLAUSEL', label: 'Agenda: Niedrige Ausstiegsklausel' },
  { key: 'LETZTER_GROSSVERTRAG', label: 'Agenda: Hohes Grundgehalt / Laufzeit' },
];

function pickAgendaForPlayer(seedNum: number): { key: AgentAgendaType; label: string } {
  return AGENT_AGENDAS[Math.abs(seedNum) % AGENT_AGENDAS.length];
}

export function createDefaultWishlistProfile(): WishlistProfile {
  return {
    desiredPositions: ['ST', 'ZM', 'IV'],
    maxAge: 25,
    focus: 'Talente',
  };
}

export function createInitialInbox(state: GameState): InboxMessage[] {
  const clubId = state.manager.currentClubId;
  const club = clubId ? state.clubs[clubId] : null;
  if (!club) return [];

  const captainId = club.tactics.captainId ?? club.rosterIds[0];
  const captain = captainId ? state.players[captainId] : null;

  const messages: InboxMessage[] = [
    {
      id: `msg-board-start-${state.seasonStartYear}`,
      date: state.currentDate,
      senderType: 'VORSTAND',
      senderName: 'Vereinsvorstand',
      subject: `Willkommen bei ${club.name}`,
      body: `Unser gemeinsames Saisonziel lautet „${state.board.seasonObjective}“. Wie möchten Sie die ersten Wochen angehen?`,
      read: false,
      resolved: false,
      options: [
        { id: 'calm', label: 'Strukturiert aufbauen', effectHint: 'Vorstand +3, Kohäsion +2' },
        { id: 'ambitious', label: 'Vollgas versprechen', effectHint: 'Fans +4, Moral +3, Vorstand +1' },
        { id: 'youth', label: 'Eigene Jugend einbauen', effectHint: 'Fans +3, Vorstand +2' },
      ],
    },
  ];

  if (captain) {
    messages.push({
      id: `msg-cap-start-${state.seasonStartYear}`,
      date: state.currentDate,
      senderType: 'KAPITAEN_SPIELER',
      senderName: `${captain.firstName} ${captain.lastName} (Kapitän)`,
      subject: 'Vorbereitung & Stimmung in der Kabine',
      body: `Coach, die Mannschaft ist heiß auf den Saisonstart. Ein kurzes Signal von Ihnen würde die Kabine noch enger zusammenschweißen.`,
      read: false,
      resolved: false,
      relatedPlayerId: captain.id,
      options: [
        { id: 'praise', label: 'Vertrauen aussprechen', effectHint: 'Moral +3, Kohäsion +3' },
        { id: 'focus', label: 'Fokus auf Disziplin', effectHint: 'Vorstand +2, Moral +1' },
      ],
    });
  }

  // Initial agent offer (free agent if available)
  const freeAgent = Object.values(state.players).find((p) => p.clubId === null);
  if (freeAgent) {
    const agenda = pickAgendaForPlayer(freeAgent.age + freeAgent.attributes.overall);
    messages.push({
      id: `msg-agent-fa-${freeAgent.id}`,
      date: state.currentDate,
      senderType: 'BERATER',
      senderName: 'Berater-Agentur Nord',
      subject: `Ablösefreier Tipp: ${freeAgent.firstName} ${freeAgent.lastName} (${freeAgent.primaryPosition})`,
      body: `Mein Klient (${freeAgent.age} J., Position ${freeAgent.primaryPosition}) ist aktuell ablösefrei auf dem Markt und offen für Gespräche mit ${club.shortName}. (${agenda.label})`,
      read: false,
      resolved: false,
      relatedPlayerId: freeAgent.id,
      agentOfferType: 'FREE_AGENT',
      agentAgenda: agenda.key,
      agentAgendaLabel: agenda.label,
    });
  }

  return messages;
}

export function generateWeeklyInboxMessages(state: GameState): InboxMessage[] {
  const clubId = state.manager.currentClubId;
  const club = clubId ? state.clubs[clubId] : null;
  if (!club) return state.inbox ?? [];

  const existing = [...(state.inbox ?? [])];
  const md = state.currentMatchday;
  const wishlist = state.wishlistProfile ?? createDefaultWishlistProfile();

  // 1. Tired captain/player warning
  const tired = club.rosterIds
    .map((id) => state.players[id])
    .filter((p) => p && p.freshness < 58 && p.injuryDaysRemaining === 0)
    .sort((a, b) => a.freshness - b.freshness)[0];

  if (tired && !existing.some((m) => m.id === `msg-tired-${md}-${tired.id}`)) {
    existing.unshift({
      id: `msg-tired-${md}-${tired.id}`,
      date: state.currentDate,
      senderType: 'KAPITAEN_SPIELER',
      senderName: `${tired.firstName} ${tired.lastName}`,
      subject: 'Hohe Belastung / Bitte um Pause',
      body: `Ich fühle mich nach den letzten Wochen etwas platt (Energie ${tired.freshness}%). Besteht die Chance auf einen freien Tag oder eine kleine Pause?`,
      read: false,
      resolved: false,
      relatedPlayerId: tired.id,
      options: [
        { id: 'rest', label: 'Pause zusagen', effectHint: 'Spieler-Energie +10, Moral +4' },
        { id: 'push', label: 'Zähne zusammenbeißen', effectHint: 'Vorstand +1, Spieler-Moral -4' },
      ],
    });
  }

  // 2. Press chat question every 3 matchdays
  if (md % 3 === 0 && !existing.some((m) => m.id === `msg-press-chat-${md}`)) {
    existing.unshift({
      id: `msg-press-chat-${md}`,
      date: state.currentDate,
      senderType: 'PRESSE',
      senderName: 'Lokalredaktion Sport',
      subject: `Kurze Nachfrage vor Spieltag ${md}`,
      body: `Für unsere Vorberichterstattung: Wie bewerten Sie die aktuelle Entwicklung bei ${club.shortName}?`,
      read: false,
      resolved: false,
      options: [
        { id: 'optimistic', label: 'Optimistisch', effectHint: 'Fans +3, Moral +2' },
        { id: 'sober', label: 'Sachlich bleiben', effectHint: 'Vorstand +3' },
        { id: 'sharp', label: 'Mehr fordern', effectHint: 'Fans +2, Moral -1, Vorstand +2' },
      ],
    });
  }

  // 3. Board check-in every 5 matchdays
  if (md % 5 === 0 && !existing.some((m) => m.id === `msg-board-chk-${md}`)) {
    const ok = state.board.confidence >= 55;
    existing.unshift({
      id: `msg-board-chk-${md}`,
      date: state.currentDate,
      senderType: 'VORSTAND',
      senderName: 'Vereinsvorstand',
      subject: ok ? 'Zwischenfazit: Gute Arbeit' : 'Zwischenfazit: Sorge um Ergebnisse',
      body: ok
        ? `Das Präsidium ist mit der Entwicklung zufrieden (Vertrauen ${state.board.confidence}%). Weiter so!`
        : `Wir beobachten die Lage aufmerksam (Vertrauen ${state.board.confidence}%). Wie lautet Ihr Fokus für die nächsten Wochen?`,
      read: false,
      resolved: false,
      options: ok
        ? [
            { id: 'thanks', label: 'Kurs bestätigen', effectHint: 'Vorstand +2' },
            { id: 'team', label: 'Team loben', effectHint: 'Moral +3' },
          ]
        : [
            { id: 'defense', label: 'Defensive stabilisieren', effectHint: 'Vorstand +3' },
            { id: 'unity', label: 'Kabine schließen', effectHint: 'Kohäsion +4, Moral +2' },
          ],
    });
  }

  // 4. Agent offer matching wishlist every 2 matchdays
  if (md % 2 === 0 && !existing.some((m) => m.id.startsWith(`msg-agent-md-${md}-`))) {
    const candidates = Object.values(state.players).filter((p) => {
      if (p.clubId === clubId) return false;
      if (p.age > wishlist.maxAge + 3) return false;
      if (wishlist.desiredPositions.length > 0 && !wishlist.desiredPositions.includes(p.primaryPosition)) {
        return false;
      }
      if (wishlist.focus === 'Ablösefrei') return p.clubId === null || p.contractUntil <= state.seasonStartYear + 1;
      if (wishlist.focus === 'Talente') return p.age <= 22;
      return Boolean(p.transferListed || p.loanListed || p.clubId === null);
    });

    const pick = candidates[md % Math.max(1, candidates.length)];
    if (pick) {
      const offerType: InboxMessage['agentOfferType'] =
        pick.clubId === null
          ? 'FREE_AGENT'
          : pick.loanListed
            ? 'LOAN'
            : 'UNHAPPY_STAR';
      const label =
        offerType === 'FREE_AGENT'
          ? 'Ablösefrei'
          : offerType === 'LOAN'
            ? 'Leih-Option'
            : 'Wechselwilliger Spieler';
      const agenda = pickAgendaForPlayer(md + pick.age + pick.attributes.overall);
      existing.unshift({
        id: `msg-agent-md-${md}-${pick.id}`,
        date: state.currentDate,
        senderType: 'BERATER',
        senderName: 'Spielerberatung',
        subject: `${label}: ${pick.firstName} ${pick.lastName} (${pick.primaryPosition})`,
        body: `Passend zu Ihrer Wunschliste: ${pick.firstName} ${pick.lastName} (${pick.age} J., ${pick.primaryPosition}) wäre für ${club.shortName} verfügbar. (${agenda.label})`,
        read: false,
        resolved: false,
        relatedPlayerId: pick.id,
        agentOfferType: offerType,
        agentAgenda: agenda.key,
        agentAgendaLabel: agenda.label,
      });
    }
  }

  return existing.slice(0, 40);
}

/**
 * Überträgt offene Disziplin-/Skandal-Fälle und Medien-Ereignisse direkt in das Postfach,
 * damit keine kritischen Entscheidungen in versteckten Unterseiten untergehen.
 * Bewusst OHNE effectHint/Spoiler auf den Antwortoptionen.
 */
export function syncIncidentMessagesToInbox(state: GameState): GameState {
  const existing = [...(state.inbox ?? [])];
  let changed = false;

  const dc = state.activeDisciplineCase;
  if (dc && !dc.resolved) {
    const msgId = `msg-disc-${dc.id}`;
    if (!existing.some((m) => m.id === msgId)) {
      const options = [
        { id: 'disc:FINE', label: 'Geldstrafe verhängen' },
        { id: 'disc:SUSPEND', label: 'Intern suspendieren (2 Spiele)' },
        ...(dc.severity === 'DOPING_VERSTOSS'
          ? [{ id: 'disc:REPORT_OFFICIAL', label: 'Offiziell beim Verband melden' }]
          : []),
        { id: 'disc:COVER_UP', label: 'Intern vertuschen' },
      ];
      existing.unshift({
        id: msgId,
        date: dc.date || state.currentDate,
        senderType: 'DISZIPLIN_SKANDAL',
        senderName:
          dc.severity === 'DOPING_VERSTOSS'
            ? 'Medizinische Abteilung & Compliance'
            : 'Teammanagement / Disziplin',
        subject: dc.headline,
        body: dc.description,
        read: false,
        resolved: false,
        relatedPlayerId: dc.playerId,
        disciplineCaseId: dc.id,
        disciplineSeverity: dc.severity,
        isImportantStop: true,
        options,
      });
      changed = true;
    }
  }

  const ev = state.activeMediaEvent;
  if (ev && !ev.resolved && ev.options.length > 0) {
    const msgId = `msg-media-${ev.id}`;
    if (!existing.some((m) => m.id === msgId)) {
      existing.unshift({
        id: msgId,
        date: ev.date || state.currentDate,
        senderType: 'DISZIPLIN_SKANDAL',
        senderName: 'Pressestelle / Umfeld',
        subject: ev.headline,
        body: ev.description,
        read: false,
        resolved: false,
        mediaEventId: ev.id,
        isImportantStop: true,
        options: ev.options.map((opt) => ({
          id: `media:${opt.id}`,
          label: `${opt.label} — „${opt.quote}“`,
        })),
      });
      changed = true;
    }
  }

  return changed ? { ...state, inbox: existing.slice(0, 45) } : state;
}

export function markInboxMessageRead(state: GameState, messageId: string): GameState {
  return {
    ...state,
    inbox: (state.inbox ?? []).map((m) => (m.id === messageId ? { ...m, read: true } : m)),
  };
}

export function replyToInboxMessage(state: GameState, messageId: string, optionId: string): GameState {
  const inbox = state.inbox ?? [];
  const msg = inbox.find((m) => m.id === messageId);
  if (!msg || msg.resolved) return state;

  // Handle Disziplin- & Skandal-Entscheidungen direkt im Postfach
  if (optionId.startsWith('disc:')) {
    const action = optionId.slice(5) as 'FINE' | 'SUSPEND' | 'REPORT_OFFICIAL' | 'COVER_UP';
    const res = resolveDisciplineCase(state, action);
    return {
      ...res.state,
      inbox: (res.state.inbox ?? inbox).map((m) =>
        m.id === messageId
          ? { ...m, read: true, resolved: true, outcomeSummary: res.summary }
          : m
      ),
    };
  }

  // Handle Medien-/Leak-Entscheidungen direkt im Postfach
  if (optionId.startsWith('media:')) {
    const rawOptId = optionId.slice(6);
    const chosen = msg.options?.find((o) => o.id === optionId);
    const updated = answerMediaScandalEvent(state, rawOptId);
    return {
      ...updated,
      inbox: (updated.inbox ?? inbox).map((m) =>
        m.id === messageId
          ? {
              ...m,
              read: true,
              resolved: true,
              outcomeSummary: chosen ? `Statement abgegeben: ${chosen.label}` : 'Statement abgegeben.',
            }
          : m
      ),
    };
  }

  const clubId = state.manager.currentClubId;
  const clubs = { ...state.clubs };
  const players = { ...state.players };
  let confidence = state.board.confidence;
  let cohesion = state.dressingRoom.cohesion;

  const club = clubId ? clubs[clubId] : null;

  let fanDelta = 0;

  if (optionId === 'rest' && msg.relatedPlayerId && players[msg.relatedPlayerId]) {
    const p = players[msg.relatedPlayerId];
    players[msg.relatedPlayerId] = {
      ...p,
      freshness: Math.min(100, p.freshness + 10),
      morale: Math.min(100, p.morale + 4),
    };
  } else if (optionId === 'push' && msg.relatedPlayerId && players[msg.relatedPlayerId]) {
    const p = players[msg.relatedPlayerId];
    players[msg.relatedPlayerId] = { ...p, morale: Math.max(20, p.morale - 4) };
    confidence = Math.min(100, confidence + 1);
  } else if (optionId === 'calm') {
    confidence = Math.min(100, confidence + 3);
    cohesion = Math.min(100, cohesion + 2);
  } else if (optionId === 'ambitious' && club) {
    fanDelta = 4;
    confidence = Math.min(100, confidence + 1);
    for (const pid of club.rosterIds) {
      if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 3) };
    }
  } else if (optionId === 'youth' && club) {
    fanDelta = 3;
    confidence = Math.min(100, confidence + 2);
  } else if (optionId === 'praise' && club) {
    cohesion = Math.min(100, cohesion + 3);
    for (const pid of club.rosterIds) {
      if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 3) };
    }
  } else if (optionId === 'focus') {
    confidence = Math.min(100, confidence + 2);
  } else if (optionId === 'optimistic' && club) {
    fanDelta = 3;
    for (const pid of club.rosterIds) {
      if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 2) };
    }
  } else if (optionId === 'sober' || optionId === 'defense') {
    confidence = Math.min(100, confidence + 3);
  } else if (optionId === 'sharp' && club) {
    fanDelta = 2;
    confidence = Math.min(100, confidence + 2);
  } else if (optionId === 'thanks') {
    confidence = Math.min(100, confidence + 2);
  } else if (optionId === 'team' && club) {
    for (const pid of club.rosterIds) {
      if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 3) };
    }
  } else if (optionId === 'unity' && club) {
    cohesion = Math.min(100, cohesion + 4);
    for (const pid of club.rosterIds) {
      if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 2) };
    }
  }

  const nextState: GameState = {
    ...state,
    clubs,
    players,
    board: { ...state.board, confidence },
    dressingRoom: { ...state.dressingRoom, cohesion },
    inbox: inbox.map((m) => (m.id === messageId ? { ...m, read: true, resolved: true } : m)),
  };
  return clubId && fanDelta !== 0 ? applyClubFanDelta(nextState, clubId, fanDelta) : nextState;
}

export function updateWishlistProfile(state: GameState, patch: Partial<WishlistProfile>): GameState {
  const current = state.wishlistProfile ?? createDefaultWishlistProfile();
  return {
    ...state,
    wishlistProfile: { ...current, ...patch },
  };
}
