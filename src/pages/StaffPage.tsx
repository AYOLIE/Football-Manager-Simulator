import React, { useState } from 'react';
import { Briefcase, Flag, UserCog, UserMinus, UserPlus } from 'lucide-react';
import { ALL_STAFF_ROLES, type StaffMember, type StaffRole } from '../types';
import { useGame } from '../store/gameStore';
import { acceptProactiveCareerOffer, nominateNationalSquad } from '../engine';
import { COUNTRIES_LIST } from '../data/countries';
import { CountryFlag, formatCountryOptionLabel, formatEuro } from '../components/Shared';

function getSubAttrs(member: StaffMember) {
  return (
    member.attributes ?? {
      taktik: member.skill,
      jugend: member.skill,
      fitness: member.tacticalOrMedicalSkill ?? member.skill,
      kommunikation: member.skill,
    }
  );
}

const AttrChip: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded bg-[#0b0d10] border border-zinc-800 px-2 py-1 text-center">
    <div className="text-[10px] text-zinc-500">{label}</div>
    <div className="text-xs font-semibold text-zinc-100">{value}</div>
  </div>
);

export const StaffPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'ALL'>('ALL');
  const [natCode, setNatCode] = useState('DE');

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const myStaff = club.staffIds.map((id) => gameState.staff[id]).filter(Boolean);
  const freeAgents = gameState.freeAgentStaffIds
    .map((id) => gameState.staff[id])
    .filter((s) => s && (roleFilter === 'ALL' || s.role === roleFilter))
    .sort((a, b) => b.skill - a.skill);
  const offers = gameState.careerOffers ?? [];
  const natUnlocked = gameState.manager.reputation >= 75;

  const hireStaff = (staffId: string) => {
    const candidate = gameState.staff[staffId];
    if (!candidate) return;
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const existingRoleStaffId = c.staffIds.find((id) => prev.staff[id]?.role === candidate.role);
      const nextStaffIds = existingRoleStaffId
        ? c.staffIds.map((id) => (id === existingRoleStaffId ? staffId : id))
        : [...c.staffIds, staffId];
      const nextFreeAgents = prev.freeAgentStaffIds.filter((id) => id !== staffId);
      if (existingRoleStaffId) nextFreeAgents.push(existingRoleStaffId);

      const staffMap = { ...prev.staff, [staffId]: { ...candidate, clubId: club.id } };
      if (existingRoleStaffId) staffMap[existingRoleStaffId] = { ...staffMap[existingRoleStaffId], clubId: null };

      return { ...prev, clubs: { ...prev.clubs, [club.id]: { ...c, staffIds: nextStaffIds } }, staff: staffMap, freeAgentStaffIds: nextFreeAgents };
    });
    showToast(`${candidate.role} ${candidate.firstName} ${candidate.lastName} verpflichtet.`, 'success');
  };

  const releaseStaff = (staffId: string) => {
    const member = gameState.staff[staffId];
    if (!member) return;
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, staffIds: c.staffIds.filter((id) => id !== staffId) } },
        staff: { ...prev.staff, [staffId]: { ...member, clubId: null } },
        freeAgentStaffIds: [staffId, ...prev.freeAgentStaffIds],
      };
    });
    showToast(`${member.role} ${member.firstName} ${member.lastName} freigestellt.`, 'info');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
          <UserCog className="w-4 h-4 text-zinc-400" /> Staff, Karriereleiter & Nationalteam
        </h2>
        <p className="text-xs text-zinc-500">
          Alle 9 Fachrollen inklusive <strong>Trainer</strong> mit 4 Unterwerten (Taktik, Jugend, Fitness, Kommunikation).
        </p>
      </div>

      {/* Career Offers & National Team */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-zinc-400" /> Trainer-Karriereleiter ({offers.length} Angebote)
          </div>
          {offers.length === 0 ? (
            <div className="text-zinc-500">Aktuell keine aktiven Abwerbe-Angebote. Erfolge und steigende Reputation ziehen größere Klubs an.</div>
          ) : (
            <div className="space-y-2">
              {offers.map((o) => (
                <div key={o.id} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-zinc-100">{o.title}</div>
                    <div className="text-[11px] text-zinc-500">Ablöse: {formatEuro(o.buyoutFeeRequired)} • bis ST {o.expiresMatchday}</div>
                  </div>
                  <button
                    onClick={() => {
                      const res = acceptProactiveCareerOffer(gameState, o.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`Wechsel vollzogen: ${o.title}`, 'success');
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-medium shrink-0"
                  >
                    Annehmen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-zinc-400" /> Nationalmannschafts-Mandat
          </div>
          {gameState.manager.nationalTeamCode ? (
            <div className="flex items-center gap-2 text-zinc-200">
              <CountryFlag code={gameState.manager.nationalTeamCode} size="md" />
              <span>
                {gameState.countries[gameState.manager.nationalTeamCode]?.name} •{' '}
                {gameState.manager.nationalSquadPlayerIds.length} Nominierte
              </span>
            </div>
          ) : natUnlocked ? (
            <div className="flex items-center gap-2">
              <CountryFlag code={natCode} size="sm" />
              <select value={natCode} onChange={(e) => setNatCode(e.target.value)} className="flex-1 px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                {COUNTRIES_LIST.map((c) => (
                  <option key={c.code} value={c.code}>{formatCountryOptionLabel(c)}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  const squad = Object.values(gameState.players)
                    .filter((p) => p.nationalityCode === natCode)
                    .sort((a, b) => b.attributes.overall - a.attributes.overall)
                    .slice(0, 23)
                    .map((p) => p.id);
                  updateState((prev) => nominateNationalSquad(prev, natCode, squad, false), false);
                  showToast(`Nationalkader (${squad.length} Spieler) nominiert.`, 'success');
                }}
                className="px-3 py-1.5 rounded bg-emerald-700 text-white font-medium"
              >
                Übernehmen
              </button>
            </div>
          ) : (
            <div className="text-zinc-500">Freischaltung ab Reputation 75 (aktuell {gameState.manager.reputation}/75).</div>
          )}
        </div>
      </div>

      {/* 9 Staff Role Slots */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {ALL_STAFF_ROLES.map((role) => {
          const member = myStaff.find((s) => s.role === role);
          const attrs = member ? getSubAttrs(member) : null;
          return (
            <div key={role} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">{role}</span>
                {member && (
                  <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200 text-[11px] font-semibold">
                    Ø {member.skill}
                  </span>
                )}
              </div>

              {member && attrs ? (
                <>
                  <div>
                    <div className="font-semibold text-zinc-100 text-sm flex items-center gap-1.5">
                      <CountryFlag code={member.nationalityCode} size="xs" />
                      {member.firstName} {member.lastName}
                    </div>
                    <div className="text-[11px] text-zinc-500">{member.age} J. • {member.specialty} • bis {member.contractUntil}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Gehalt: {formatEuro(member.salary)} / Jahr</div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <AttrChip label="Taktik" value={attrs.taktik} />
                    <AttrChip label="Jugend" value={attrs.jugend} />
                    <AttrChip label="Fitness" value={attrs.fitness} />
                    <AttrChip label="Komm." value={attrs.kommunikation} />
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <button onClick={() => setRoleFilter(role)} className="flex-1 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-[11px] text-zinc-200 font-medium">
                      Ersatz suchen
                    </button>
                    <button onClick={() => releaseStaff(member.id)} className="px-2.5 py-1.5 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-rose-950 text-zinc-500 hover:text-rose-300">
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-4 text-xs text-zinc-500 flex items-center justify-between">
                  <span>Unbesetzt</span>
                  <button onClick={() => setRoleFilter(role)} className="px-3 py-1 rounded bg-emerald-700 text-white font-medium">
                    Besetzen
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Staff Market */}
      <section className="bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-200">Verfügbare Mitarbeiter</h3>
          <div className="flex flex-wrap gap-1">
            <button onClick={() => setRoleFilter('ALL')} className={`px-2 py-1 rounded border text-[11px] ${roleFilter === 'ALL' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>Alle</button>
            {ALL_STAFF_ROLES.map((r) => (
              <button key={r} onClick={() => setRoleFilter(r)} className={`px-2 py-1 rounded border text-[11px] ${roleFilter === r ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>{r}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] sticky top-0 border-b border-zinc-800">
              <tr>
                <th className="py-2 px-3 text-left">Name</th>
                <th className="py-2 px-3 text-left">Rolle</th>
                <th className="py-2 px-2 text-center">Taktik</th>
                <th className="py-2 px-2 text-center">Jugend</th>
                <th className="py-2 px-2 text-center">Fitness</th>
                <th className="py-2 px-2 text-center">Komm.</th>
                <th className="py-2 px-3 text-right">Gehalt</th>
                <th className="py-2 px-3 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {freeAgents.slice(0, 35).map((s) => {
                const a = getSubAttrs(s);
                return (
                  <tr key={s.id} className="hover:bg-zinc-900/70">
                    <td className="py-2 px-3 text-zinc-100 flex items-center gap-1.5">
                      <CountryFlag code={s.nationalityCode} size="xs" />
                      <span>{s.firstName} {s.lastName}</span>
                    </td>
                    <td className="py-2 px-3 text-zinc-300">{s.role}</td>
                    <td className="py-2 px-2 text-center text-zinc-200">{a.taktik}</td>
                    <td className="py-2 px-2 text-center text-zinc-200">{a.jugend}</td>
                    <td className="py-2 px-2 text-center text-zinc-200">{a.fitness}</td>
                    <td className="py-2 px-2 text-center text-zinc-200">{a.kommunikation}</td>
                    <td className="py-2 px-3 text-right text-zinc-400">{formatEuro(s.salary)}</td>
                    <td className="py-2 px-3 text-right">
                      <button onClick={() => hireStaff(s.id)} className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] inline-flex items-center gap-1">
                        <UserPlus className="w-3 h-3" /> Einstellen
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
