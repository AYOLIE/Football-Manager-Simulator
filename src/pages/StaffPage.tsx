import React, { useState } from 'react';
import { UserCog, UserMinus, UserPlus } from 'lucide-react';
import { ALL_STAFF_ROLES, type StaffRole } from '../types';
import { useGame } from '../store/gameStore';
import { formatEuro } from '../components/Shared';

export const StaffPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'ALL'>('ALL');

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];

  const myStaff = club.staffIds.map((id) => gameState.staff[id]).filter(Boolean);
  const freeAgents = gameState.freeAgentStaffIds
    .map((id) => gameState.staff[id])
    .filter((s) => s && (roleFilter === 'ALL' || s.role === roleFilter))
    .sort((a, b) => b.skill - a.skill);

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
      if (existingRoleStaffId) {
        staffMap[existingRoleStaffId] = { ...staffMap[existingRoleStaffId], clubId: null };
      }

      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, staffIds: nextStaffIds } },
        staff: staffMap,
        freeAgentStaffIds: nextFreeAgents,
      };
    });
    showToast(`${candidate.role} ${candidate.firstName} ${candidate.lastName} verpflichtet!`, 'success');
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
    <div className="max-w-7xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <UserCog className="w-5 h-5 text-emerald-400" /> Mitarbeiter & Betreuerstab
        </h2>
        <p className="text-xs text-slate-400">
          Alle 9 Fachrollen inklusive Trainer, Athletiktrainer, Physio, Teamarzt, Scout, Sportdirektor, Jugendleiter, Jugendcoach & Jugendscout.
        </p>
      </div>

      {/* Current 9 Staff Role Slots */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {ALL_STAFF_ROLES.map((role) => {
          const member = myStaff.find((s) => s.role === role);
          return (
            <div key={role} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">{role}</span>
                {member && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black">
                    Skill {member.skill}
                  </span>
                )}
              </div>
              {member ? (
                <>
                  <div>
                    <div className="font-bold text-white text-sm">
                      {gameState.countries[member.nationalityCode]?.flagEmoji} {member.firstName} {member.lastName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {member.age} J. • {member.specialty} • bis {member.contractUntil}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">Gehalt: {formatEuro(member.salary)} / Jahr</div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => setRoleFilter(role)}
                      className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 font-semibold"
                    >
                      Ersatz suchen
                    </button>
                    <button
                      onClick={() => releaseStaff(member.id)}
                      className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300"
                      title="Freistellen"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-3 text-xs text-slate-500 flex items-center justify-between">
                  <span>Unbesetzt</span>
                  <button
                    onClick={() => setRoleFilter(role)}
                    className="px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 font-semibold"
                  >
                    Besetzen
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Free Agent Staff Market */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">Verfügbare Mitarbeiter auf dem Markt</h3>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setRoleFilter('ALL')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold ${roleFilter === 'ALL' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
            >
              Alle
            </button>
            {ALL_STAFF_ROLES.map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-2 py-1 rounded text-[11px] font-semibold ${roleFilter === r ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] sticky top-0">
              <tr>
                <th className="py-2 px-3 text-left">Name</th>
                <th className="py-2 px-3 text-left">Rolle</th>
                <th className="py-2 px-3 text-left">Spezialgebiet</th>
                <th className="py-2 px-2 text-center">Skill</th>
                <th className="py-2 px-3 text-right">Gehalt / J.</th>
                <th className="py-2 px-3 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {freeAgents.slice(0, 35).map((s) => (
                <tr key={s.id} className="hover:bg-slate-800/40">
                  <td className="py-2 px-3 font-semibold text-white">
                    {gameState.countries[s.nationalityCode]?.flagEmoji} {s.firstName} {s.lastName}
                  </td>
                  <td className="py-2 px-3 text-emerald-300 font-semibold">{s.role}</td>
                  <td className="py-2 px-3 text-slate-400">{s.specialty}</td>
                  <td className="py-2 px-2 text-center font-black text-amber-300">{s.skill}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatEuro(s.salary)}</td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() => hireStaff(s.id)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 text-[10px]"
                    >
                      <UserPlus className="w-3 h-3" /> Einstellen
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
