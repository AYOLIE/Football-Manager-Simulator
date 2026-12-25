import React, { useState } from 'react';
import { GraduationCap, Handshake, Sparkles, Users } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  ALL_YOUTH_MODULES,
  createDefaultYouthSchedule,
  establishPartnership,
  evaluateYouthScheduleImpact,
  getAvailablePartnerClubs,
  inspectPartnershipEligibility,
  promoteYouthProspect,
  recallLoanedPlayer,
  recallPlayerFromReserve,
  releaseYouthProspect,
  sendPlayerToFarmteamLoan,
  setReserveFocus,
  setYouthProspectTier,
  setYouthScoutingFocus,
  setYouthTrainingFocus,
  terminatePartnership,
  unlockReserveTeam,
  updateYouthSchedule,
  upgradeYouthAcademyLevel,
} from '../engine';
import type { YouthSessionModule, YouthTrainingFocus } from '../types';
import { ClubBadge, CountryFlag, PositionPill, formatEuro } from '../components/Shared';

export const YouthReservePage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [tab, setTab] = useState<'u23' | 'academy' | 'farm'>('u23');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | 'U16' | 'U17' | 'U19'>('ALL');
  const [loanChoice, setLoanChoice] = useState<Record<string, string>>({});
  const [feeOffers, setFeeOffers] = useState<Record<string, number>>({});

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const u23 = gameState.reserveTeam;
  const academy = gameState.youthAcademy;
  const partners = gameState.partnerships ?? [];
  const candidates = getAvailablePartnerClubs(gameState);

  const u23Players = (u23?.playerIds ?? []).map((id) => gameState.players[id]).filter(Boolean);
  const firstTeamLoanables = club.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && p.age <= 24);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-zinc-400" /> Nachwuchs, U23 & Kooperationen
          </h2>
          <p className="text-xs text-zinc-500">
            Eigene Förderrunde für Talente (ohne Blockierung der 5 Regionalligen), U17/U19-Akademie & Leih-Farmteams.
          </p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {([
            ['u23', 'U23 / Zweite'],
            ['academy', 'Jugend (U17/U19)'],
            ['farm', 'Farmteams & Leihen'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-sm border font-medium ${tab === k ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {tab === 'u23' && (
        <div className="space-y-4">
          {!u23.unlocked ? (
            <div className="bg-[#12151a] border border-zinc-800 rounded p-6 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-100">Zweite Mannschaft / U23 einrichten</h3>
              <p className="text-xs text-zinc-400">
                Ab der 2. Bundesliga automatisch aktiv. In tieferen Ligen kannst du eine eigene Förderrunde für 120.000 € beantragen, um Talente Spielpraxis sammeln zu lassen.
              </p>
              <button
                onClick={() => {
                  const res = unlockReserveTeam(gameState);
                  if (res.error) return showToast(res.error, 'error');
                  updateState(() => res.state, false);
                  showToast('Eigene U23-Förderrunde aktiviert.', 'success');
                }}
                className="px-4 py-2 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold"
              >
                U23-Betrieb starten (120.000 €)
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
                  <div className="text-[11px] text-zinc-500">Spiele / Punkte</div>
                  <div className="text-lg font-semibold text-zinc-100">{u23.played} / {u23.points}</div>
                </div>
                <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
                  <div className="text-[11px] text-zinc-500">Tore</div>
                  <div className="text-lg font-semibold text-zinc-100">{u23.goalsFor}:{u23.goalsAgainst}</div>
                </div>
                <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
                  <div className="text-[11px] text-zinc-500">Letztes Spiel</div>
                  <div className="text-sm font-semibold text-zinc-200 mt-1">{u23.lastResult ?? '–'}</div>
                </div>
                <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
                  <div className="text-[11px] text-zinc-500 mb-1">Fokus</div>
                  <select
                    value={u23.focus}
                    onChange={(e) => updateState((prev) => setReserveFocus(prev, e.target.value as typeof u23.focus), false)}
                    className="w-full px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
                  >
                    <option value="Spielpraxis">Spielpraxis (Rost --)</option>
                    <option value="Taktik">Taktik</option>
                    <option value="Physis">Physis</option>
                  </select>
                </div>
              </div>

              <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
                <div className="px-4 py-2.5 border-b border-zinc-800 text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-zinc-400" /> U23-Kader ({u23Players.length})
                </div>
                {u23Players.length === 0 ? (
                  <div className="p-6 text-xs text-zinc-500 text-center">
                    Noch keine Spieler geparkt. Schiebe Spieler über die Seite <strong>Kader</strong> oder befördere Jugendtalente in die U23.
                  </div>
                ) : (
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-zinc-800/70">
                      {u23Players.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 text-zinc-100 font-medium">{p.firstName} {p.lastName}</td>
                          <td className="py-2 px-2"><PositionPill position={p.primaryPosition} size="xs" /></td>
                          <td className="py-2 px-2 text-zinc-400">{p.age} J. • OVR {p.attributes.overall}</td>
                          <td className="py-2 px-2 text-zinc-400">Rost {p.matchRust ?? 0}%</td>
                          <td className="py-2 px-3 text-right">
                            <button
                              onClick={() => {
                                updateState((prev) => recallPlayerFromReserve(prev, p.id), false);
                                showToast(`${p.lastName} zurück im Profikader.`, 'info');
                              }}
                              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[10px]"
                            >
                              Hochziehen
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'academy' && (
        <div className="space-y-4">
          {academy.isGoldenGeneration && (
            <div className="rounded border border-amber-700/80 bg-amber-950/40 p-3.5 text-xs text-amber-200 flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Goldene Generation ({academy.goldenGenSeason}): Dieser Jahrgang enthält außergewöhnliche Nachwuchstalente!
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
              <div className="text-zinc-500">U17- / U19-Tabellenplatz</div>
              <div className="text-lg font-semibold text-zinc-100 mt-0.5">U17: {academy.u17Rank}. • U19: {academy.u19Rank}.</div>
            </div>
            <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-zinc-500">Akademie-Stufe</div>
                <div className="text-lg font-semibold text-emerald-400">Stufe {academy.academyLevel ?? 1} / 5</div>
              </div>
              <button
                onClick={() => {
                  const res = upgradeYouthAcademyLevel(gameState);
                  if (res.error) return showToast(res.error, 'error');
                  updateState(() => res.state, false);
                  showToast('Akademie-Förderstufe erhöht!', 'success');
                }}
                className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-medium"
              >
                Ausbauen
              </button>
            </div>
            <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
              <div className="text-zinc-500">Jugendpokal</div>
              <div className="text-sm font-semibold text-zinc-100 mt-1">{academy.youthCupStage}</div>
            </div>
            <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
              <div className="text-zinc-500 mb-1">Scouting-Fokus</div>
              <select
                value={academy.scoutingFocus}
                onChange={(e) => updateState((prev) => setYouthScoutingFocus(prev, e.target.value as typeof academy.scoutingFocus), false)}
                className="w-full px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                <option value="Ausgewogen">Ausgewogen</option>
                <option value="Defensiv">Defensiv</option>
                <option value="Mittelfeld">Mittelfeld</option>
                <option value="Offensiv">Offensiv</option>
              </select>
            </div>
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-zinc-200">Jahrgangs-Profil</div>
              <div className="text-[11px] text-zinc-400">
                {academy.cohortProfile ? (
                  <>
                    <span className="text-emerald-300">Stärke:</span> {academy.cohortProfile.strengths.join(', ')} •{' '}
                    <span className="text-rose-300">Schwäche:</span> {academy.cohortProfile.weaknesses.join(', ')}
                  </>
                ) : (
                  'Ausgeglichener Nachwuchs-Jahrgang'
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-zinc-500">Förder-Fokus:</label>
              <select
                value={academy.trainingFocus ?? 'Technik & Ballbesitz'}
                onChange={(e) =>
                  updateState((prev) => setYouthTrainingFocus(prev, e.target.value as YouthTrainingFocus), false)
                }
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                <option value="Technik & Ballbesitz">Technik & Ballbesitz</option>
                <option value="Athletik & Tempo">Athletik & Tempo</option>
                <option value="Taktik & Defensive">Taktik & Defensive</option>
                <option value="Torabschluss">Torabschluss</option>
              </select>
            </div>
          </div>

          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 space-y-3 text-xs">
            {(() => {
              const sched = academy.schedule ?? createDefaultYouthSchedule();
              const impact = evaluateYouthScheduleImpact(academy, club);
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b303b] pb-2">
                    <div>
                      <div className="font-semibold text-zinc-100">Akademie-Wochenplan (Mo–Fr)</div>
                      <div className="text-[11px] text-zinc-400">{impact.coachNote}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                      <span className="text-zinc-300">Belastung: <strong>{impact.avgLoad}%</strong></span>
                      <span className="text-zinc-300">Anwesenheit: <strong>{impact.avgAttendance}%</strong></span>
                      <span className="text-zinc-400">Tempo: ×{impact.growthFactor.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-7 gap-2">
                    {(['Mo', 'Di', 'Mi', 'Do', 'Fr'] as const).map((day) => (
                      <div key={day} className="space-y-1">
                        <label className="block text-[10px] font-mono text-zinc-500">{day}</label>
                        <select
                          value={sched[day]}
                          onChange={(e) =>
                            updateState(
                              (prev) => updateYouthSchedule(prev, { [day]: e.target.value as YouthSessionModule }),
                              false
                            )
                          }
                          className="w-full px-1.5 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-[11px] text-zinc-100"
                        >
                          {ALL_YOUTH_MODULES.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-mono text-zinc-500">Einheiten / W.</label>
                      <select
                        value={sched.sessionsPerWeek}
                        onChange={(e) =>
                          updateState(
                            (prev) => updateYouthSchedule(prev, { sessionsPerWeek: Number(e.target.value) as 3 | 4 | 5 | 6 }),
                            false
                          )
                        }
                        className="w-full px-1.5 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-[11px] text-zinc-100"
                      >
                        <option value={3}>3 Einheiten</option>
                        <option value={4}>4 Einheiten</option>
                        <option value={5}>5 Einheiten</option>
                        <option value={6}>6 Einheiten</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-mono text-zinc-500">Intensität</label>
                      <select
                        value={sched.intensity}
                        onChange={(e) =>
                          updateState(
                            (prev) => updateYouthSchedule(prev, { intensity: e.target.value as 'Dosiert' | 'Standard' | 'Intensiv' }),
                            false
                          )
                        }
                        className="w-full px-1.5 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-[11px] text-zinc-100"
                      >
                        <option value="Dosiert">Dosiert</option>
                        <option value="Standard">Standard</option>
                        <option value="Intensiv">Intensiv</option>
                      </select>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
            <div className="px-3.5 py-2 bg-[#111317] border-b border-[#2b303b] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-zinc-200">Nachwuchskader & Entwicklung</span>
              <div className="flex gap-1">
                {(['ALL', 'U16', 'U17', 'U19'] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => setCohortFilter(g)}
                    className={`px-2 py-0.5 rounded-[2px] border text-[10px] font-mono ${
                      cohortFilter === g
                        ? 'bg-[#2a313c] border-[#4c5567] text-white'
                        : 'bg-[#171a20] border-[#2b303b] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {g === 'ALL' ? 'Alle' : g}
                  </button>
                ))}
              </div>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#111317] text-zinc-500 uppercase text-[10px] border-b border-[#2b303b]">
                <tr>
                  <th className="py-2 px-3 text-left">Talent</th>
                  <th className="py-2 px-2 text-center">Jahrgang</th>
                  <th className="py-2 px-2 text-center">Pos</th>
                  <th className="py-2 px-2 text-center">OVR</th>
                  <th className="py-2 px-2 text-center">Förderstufe</th>
                  <th className="py-2 px-2 text-left">Entwicklung / Präsenz</th>
                  <th className="py-2 px-2 text-left">Prognose</th>
                  <th className="py-2 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242832]">
                {academy.prospects
                  .filter((pr) => cohortFilter === 'ALL' || pr.team === cohortFilter)
                  .map((pr) => (
                  <tr key={pr.id}>
                    <td className="py-2 px-3 text-zinc-100 font-medium flex items-center gap-1.5">
                      <CountryFlag code={pr.nationalityCode} size="xs" />
                      {pr.firstName} {pr.lastName} ({pr.age} J.)
                    </td>
                    <td className="py-2 px-2 text-center text-zinc-400 font-mono">{pr.team}</td>
                    <td className="py-2 px-2 text-center"><PositionPill position={pr.position} size="xs" /></td>
                    <td className="py-2 px-2 text-center font-semibold font-mono text-zinc-100">
                      {pr.overall}
                      {(pr.lastGrowthDelta ?? 0) > 0 && (
                        <span className="ml-1 text-[10px] text-[#7db090]">+{pr.lastGrowthDelta}</span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <select
                        value={pr.developmentTier ?? 'Basis'}
                        onChange={(e) => updateState((prev) => setYouthProspectTier(prev, pr.id, e.target.value as 'Basis' | 'Förderkader' | 'Elite-Förderung'), false)}
                        className="px-1.5 py-0.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-[10px] text-zinc-200"
                      >
                        <option value="Basis">Basis</option>
                        <option value="Förderkader">Förderkader</option>
                        <option value="Elite-Förderung">Elite</option>
                      </select>
                    </td>
                    <td className="py-2 px-2 min-w-[120px]">
                      <div className="h-1.5 w-full bg-[#242832] overflow-hidden">
                        <div className="h-full bg-[#4f8665]" style={{ width: `${Math.min(100, pr.developmentProgress ?? 0)}%` }} />
                      </div>
                      <div className="mt-0.5 font-mono text-[9px] text-zinc-400">
                        {pr.developmentProgress ?? 0}% • Anwes. {pr.attendanceRate ?? 92}% • Last {pr.weeklyLoad ?? 60}%
                      </div>
                    </td>
                    <td className="py-2 px-2 text-[11px] text-zinc-400">
                      <span className={pr.talentLabel === 'Goldenes Talent' ? 'text-amber-300 font-medium' : 'text-zinc-300'}>
                        {pr.talentLabel}
                      </span>
                      {pr.prognosis ? ` – ${pr.prognosis}` : ''}
                      {(pr.strengthTag || pr.weaknessTag) && (
                        <div className="flex flex-wrap gap-1 mt-0.5 text-[9px]">
                          {pr.strengthTag && (
                            <span className="px-1 py-0.5 rounded-sm bg-emerald-950/40 border border-emerald-900 text-emerald-300">
                              + {pr.strengthTag}
                            </span>
                          )}
                          {pr.weaknessTag && (
                            <span className="px-1 py-0.5 rounded-sm bg-rose-950/40 border border-rose-900 text-rose-300">
                              - {pr.weaknessTag}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          const res = promoteYouthProspect(gameState, pr.id, 'PROFI');
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`${pr.lastName} in den Profikader befördert.`, 'success');
                        }}
                        className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] mr-1"
                      >
                        Profis
                      </button>
                      <button
                        onClick={() => {
                          const res = promoteYouthProspect(gameState, pr.id, 'U23');
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`${pr.lastName} in die U23 befördert.`, 'info');
                        }}
                        className="px-2 py-1 rounded border border-zinc-700 bg-[#0b0d10] text-zinc-200 text-[10px] mr-1"
                      >
                        U23
                      </button>
                      <button onClick={() => updateState((prev) => releaseYouthProspect(prev, pr.id), false)} className="px-2 py-1 rounded border border-zinc-800 text-zinc-500 text-[10px]">
                        Entl.
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'farm' && (
        <div className="space-y-5">
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Handshake className="w-4 h-4 text-zinc-400" /> Aktive Kooperationen ({partners.length} / 3)
            </h3>
            {partners.length === 0 ? (
              <div className="bg-[#12151a] border border-zinc-800 rounded p-5 text-xs text-zinc-500">
                Noch keine Partnervereine. Schließe unten eine Farmteam- oder Auslands-Kooperation ab.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {partners.map((pt) => {
                  const pc = gameState.clubs[pt.partnerClubId];
                  if (!pc) return null;
                  return (
                    <div key={pt.id} className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ClubBadge shortName={pc.shortName} primaryColor={pc.primaryColor} secondaryColor={pc.secondaryColor} badgeUrl={pc.badgeUrl} size="sm" />
                          <div>
                            <div className="text-xs font-semibold text-zinc-100">{pc.name}</div>
                            <div className="text-[11px] text-zinc-500">
                              {pt.type === 'FARMTEAM_INLAND' ? 'Inland-Farmteam' : 'Auslands-Kooperation'} • {pt.loanedPlayerIds.length}/{pt.maxLoans} verliehen
                            </div>
                          </div>
                        </div>
                        <button onClick={() => updateState((prev) => terminatePartnership(prev, pt.id), false)} className="text-[10px] text-rose-400 hover:underline">Beenden</button>
                      </div>
                      <div className="flex gap-2">
                        <select
                          value={loanChoice[pt.id] ?? ''}
                          onChange={(e) => setLoanChoice((prev) => ({ ...prev, [pt.id]: e.target.value }))}
                          className="flex-1 px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
                        >
                          <option value="">Talent zum Verleihen wählen…</option>
                          {firstTeamLoanables.map((p) => (
                            <option key={p.id} value={p.id}>{p.primaryPosition} – {p.firstName} {p.lastName} ({p.age} J., OVR {p.attributes.overall})</option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            const pid = loanChoice[pt.id];
                            if (!pid) return;
                            const res = sendPlayerToFarmteamLoan(gameState, pid, pt.id);
                            if (res.error) return showToast(res.error, 'error');
                            updateState(() => res.state, false);
                            showToast(`Spieler bis Saisonende an ${pc.name} verliehen.`, 'success');
                          }}
                          className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium"
                        >
                          Verleihen
                        </button>
                      </div>
                      {pt.loanedPlayerIds.length > 0 && (
                        <div className="pt-2 border-t border-zinc-800 space-y-1 text-[11px]">
                          {pt.loanedPlayerIds.map((pid) => {
                            const lp = gameState.players[pid];
                            if (!lp) return null;
                            return (
                              <div key={pid} className="flex items-center justify-between gap-2">
                                <span className="text-zinc-300">
                                  {lp.firstName} {lp.lastName} ({lp.primaryPosition})
                                </span>
                                <button
                                  disabled={lp.loanRecallAllowed === false}
                                  onClick={() => {
                                    const res = recallLoanedPlayer(gameState, pid);
                                    if (res.error) return showToast(res.error, 'error');
                                    updateState(() => res.state, false);
                                    showToast(`${lp.lastName} zurückgerufen.`, 'info');
                                  }}
                                  className="px-2 py-0.5 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-[10px] text-zinc-200"
                                >
                                  Leih-Rückruf
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
            <h3 className="text-xs font-semibold text-zinc-200">Verfügbare Partnervereine</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {candidates.map((c) => {
                const baseEv = inspectPartnershipEligibility(gameState, c.id);
                const draftFee = feeOffers[c.id] ?? baseEv.requiredFee;
                const ev = inspectPartnershipEligibility(gameState, c.id, draftFee);
                return (
                  <div key={c.id} className="rounded-sm bg-[#0b0d10] border border-zinc-800 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} badgeUrl={c.badgeUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-100 truncate">{c.name}</div>
                          <div className="text-[10px] text-zinc-500 flex items-center gap-1">
                            <CountryFlag code={c.countryCode} size="xs" /> Liga {c.tier} • Rep {c.reputation}
                          </div>
                        </div>
                      </div>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-sm border shrink-0 ${
                        ev.status === 'ZUSAGE_MOEGLICH'
                          ? 'border-emerald-900 text-emerald-400 bg-emerald-950/30'
                          : ev.status === 'VERHANDLUNG_NOETIG'
                            ? 'border-amber-900 text-amber-300 bg-amber-950/30'
                            : 'border-rose-900 text-rose-400 bg-rose-950/30'
                      }`}>
                        {ev.status === 'ZUSAGE_MOEGLICH' ? 'Möglich' : ev.status === 'VERHANDLUNG_NOETIG' ? 'Verhandeln' : 'Gesperrt'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 text-[9px]">
                      <span className={`px-1.5 py-0.5 rounded-sm border ${baseEv.checks.reputationOk ? 'border-emerald-900 text-emerald-300' : 'border-rose-900 text-rose-300'}`}>
                        Rep {baseEv.checks.reputationOk ? '✓' : '✗'}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-sm border ${baseEv.checks.leagueDistanceOk ? 'border-emerald-900 text-emerald-300' : 'border-rose-900 text-rose-300'}`}>
                        Liga-Abstand ({baseEv.leagueDistance >= 0 ? `+${baseEv.leagueDistance}` : baseEv.leagueDistance}) {baseEv.checks.leagueDistanceOk ? '✓' : '✗'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-sm border border-zinc-800 text-zinc-400">
                        ab {formatEuro(baseEv.minNegotiableFee)}/J.
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step={2500}
                        value={draftFee}
                        onChange={(e) => setFeeOffers((prev) => ({ ...prev, [c.id]: Math.max(0, Number(e.target.value)) }))}
                        className="w-full px-2 py-1 rounded-sm bg-[#12151a] border border-zinc-700 text-[11px] font-mono text-zinc-100"
                        title="Jahresgebühr-Angebot (€)"
                      />
                      <button
                        onClick={() => {
                          const res = establishPartnership(gameState, c.id, draftFee);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`Kooperation mit ${c.name} (${formatEuro(draftFee)}/J.) geschlossen.`, 'success');
                        }}
                        title={ev.reason}
                        className="px-2.5 py-1 rounded-sm bg-zinc-800 hover:bg-emerald-700 text-[10px] text-zinc-100 shrink-0"
                      >
                        Anfragen
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
