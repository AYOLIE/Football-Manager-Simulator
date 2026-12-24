import type {
  ArchivedCupWinnerSnapshot,
  ArchivedLeagueSnapshot,
  ArchivedLeagueTableRow,
  ArchivedTopScorerRow,
  GameState,
  SeasonArchiveSnapshot,
} from '../types';
import { recalculateLeagueTable } from './competition';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export function buildSeasonArchiveSnapshot(
  state: GameState,
  seasonLabel?: string
): SeasonArchiveSnapshot {
  const season = seasonLabel ?? formatSeasonLabel(state.seasonStartYear);
  const leagues: Record<string, ArchivedLeagueSnapshot> = {};

  for (const leagueId of Object.keys(state.leagues)) {
    const lg = state.leagues[leagueId];
    const hasPlayed = lg.fixtures.some((f) => f.played);
    const tableSource =
      lg.table.length === lg.clubIds.length
        ? lg.table
        : recalculateLeagueTable(lg.clubIds, lg.fixtures, lg.pointsDeductions);

    const finalTable: ArchivedLeagueTableRow[] = tableSource.map((row, idx) => ({
      rank: idx + 1,
      clubId: row.clubId,
      clubName: state.clubs[row.clubId]?.name ?? row.clubId,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      goalDifference: row.goalDifference,
      points: row.points,
    }));

    const champRow = finalTable[0] ?? null;
    const championClubId = champRow && (hasPlayed || finalTable.length > 0) ? champRow.clubId : null;
    const championClubName = championClubId ? state.clubs[championClubId]?.name ?? championClubId : null;

    const leagueClubSet = new Set(lg.clubIds);
    const leaguePlayers = Object.values(state.players).filter(
      (p) => p.clubId !== null && leagueClubSet.has(p.clubId) && p.seasonStats.goals > 0
    );
    const sortedScorers = [...leaguePlayers]
      .sort(
        (a, b) =>
          b.seasonStats.goals - a.seasonStats.goals ||
          b.seasonStats.assists - a.seasonStats.assists ||
          a.seasonStats.appearances - b.seasonStats.appearances
      )
      .slice(0, 10);

    const topScorers: ArchivedTopScorerRow[] = sortedScorers.map((p, idx) => ({
      rank: idx + 1,
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      clubId: p.clubId,
      clubName: p.clubId ? state.clubs[p.clubId]?.name ?? p.clubId : 'Vereinslos',
      goals: p.seasonStats.goals,
      assists: p.seasonStats.assists,
      appearances: p.seasonStats.appearances,
    }));

    leagues[leagueId] = {
      leagueId,
      leagueName: lg.name,
      countryCode: lg.countryCode,
      tier: lg.tier,
      championClubId,
      championClubName,
      finalTable,
      topScorers,
    };
  }

  const cupWinners: ArchivedCupWinnerSnapshot[] = Object.values(state.tournaments).map((t) => {
    const winnerName = t.winnerId
      ? t.isNationalTeam
        ? state.countries[t.winnerId]?.name ?? t.winnerId
        : state.clubs[t.winnerId]?.name ?? t.winnerId
      : null;

    const lastCompletedRound = [...t.rounds].reverse().find((r) => r.completed && r.fixtures.length > 0);
    const finalFx = lastCompletedRound?.fixtures[0];
    let finalScoreLabel: string | undefined;
    if (finalFx && finalFx.played && finalFx.homeScore !== null && finalFx.awayScore !== null) {
      finalScoreLabel =
        finalFx.decidedBy === 'PENALTIES'
          ? `${finalFx.homeScore}:${finalFx.awayScore} (${finalFx.penaltyHome}:${finalFx.penaltyAway} i.E.)`
          : finalFx.decidedBy === 'EXTRA_TIME'
            ? `${finalFx.homeScore}:${finalFx.awayScore} n.V.`
            : `${finalFx.homeScore}:${finalFx.awayScore}`;
    }

    return {
      tournamentId: t.id,
      tournamentName: t.name,
      isNationalTeam: t.isNationalTeam,
      winnerId: t.winnerId,
      winnerName,
      finalScoreLabel,
    };
  });

  const userClubId = state.manager.currentClubId;
  const userClub = userClubId ? state.clubs[userClubId] : null;
  const userLeagueId = userClub?.leagueId ?? null;
  const userTableRow =
    userLeagueId && leagues[userLeagueId]
      ? leagues[userLeagueId].finalTable.find((r) => r.clubId === userClubId) ?? null
      : null;

  return {
    id: `archive-${state.seasonStartYear}-${Date.now()}`,
    season,
    seasonStartYear: state.seasonStartYear,
    archivedAtDate: state.currentDate,
    userClubId,
    userClubName: userClub?.name ?? null,
    userLeagueId,
    userRank: userTableRow?.rank ?? null,
    userPoints: userTableRow?.points ?? null,
    leagues,
    cupWinners,
  };
}

export function serializeSeasonArchiveJson(
  archive: SeasonArchiveSnapshot[],
  singleSeasonId?: string
): string {
  const seasons = singleSeasonId
    ? archive.filter((entry) => entry.id === singleSeasonId)
    : archive;
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      count: seasons.length,
      seasons,
    },
    null,
    2
  );
}
