import React, { useState } from 'react';
import { UserCog, UserMinus, UserPlus } from 'lucide-react';
import { ALL_STAFF_ROLES, type StaffMember, type StaffRole } from '../types';
import { useGame } from '../store/gameStore';
import { formatEuro } from '../components/Shared';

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
  <div className="rounded-md bg-[#f8f9fa] border border-slate-200 px-2 py-1 text-center">
    <div className="text-[10px] text-slate-500">{label}</div>
    <div className="text-xs font-semibold text-slate-900">{value}</div>
  </div>
);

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
    showToast(`${candidate.role} ${candidate.firstName} ${candidate.lastName} verpflichtet.`, 'success');
  };

  const releaseStaff = (staffId: string) => {
    const member = gameState.staff[staffId];
    if (!member) return;
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, staffIds: c.staffIds.filter((id) => id !== staffId) },
        },
        staff: { ...prev.staff, [staffId]: { ...member, clubId: null } },
        freeAgentStaffIds: [staffId, ...prev.freeAgentStaffIds],
      };
    });
    showToast(`${member.role} ${member.firstName} ${member.lastName} freigestellt.`, 'info');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <UserCog className="w-5 h-5 text-slate-700" /> Mitarbeiter & Betreuerstab
        </h2>
        <p className="text-xs text-slate-500">
          Alle 9 Fachrollen inklusive <strong>Trainer</strong> mit aufgeteilten Unterwerten
          (Taktik, Jugend, Fitness, Kommunikation/Verhandlung).
        </p>
      </div>

      {/* Current 9 Staff Role Slots */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {ALL_STAFF_ROLES.map((role) => {
          const member = myStaff.find((s) => s.role === role);
          const attrs = member ? getSubAttrs(member) : null;
          return (
            <div
              key={role}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">{role}</span>
                {member && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-semibold">
                    Ø {member.skill}
                  </span>
                )}
              </div>

              {member && attrs ? (
                <>
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">
                      {gameState.countries[member.nationalityCode]?.flagEmoji} {member.firstName}{' '}
                      {member.lastName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {member.age} J. • {member.specialty} • bis {member.contractUntil}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Gehalt: {formatEuro(member.salary)} / Jahr
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <AttrChip label="Taktik" value={attrs.taktik} />
                    <AttrChip label="Jugend" value={attrs.jugend} />
                    <AttrChip label="Fitness" value={attrs.fitness} />
                    <AttrChip label="Komm." value={attrs.kommunikation} />
                  </div>

                  <div className="flex gap-1.5 pt-1">
                    <button
                      onClick={() => setRoleFilter(role)}
                      className="flex-1 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] text-slate-700 font-medium"
                    >
                      Ersatz suchen
                    </button>
                    <button
                      onClick={() => releaseStaff(member.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-700"
                      title="Freistellen"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-4 text-xs text-slate-500 flex items-center justify-between">
                  <span>Unbesetzt</span>
                  <button
                    onClick={() => setRoleFilter(role)}
                    className="px-3 py-1 rounded-lg bg-slate-900 text-white font-medium"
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
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Verfügbare Mitarbeiter</h3>
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setRoleFilter('ALL')}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                roleFilter === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Alle
            </button>
            {ALL_STAFF_ROLES.map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-2 py-1 rounded-md border text-[11px] font-medium ${
                  roleFilter === r
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f8f9fa] text-slate-500 uppercase text-[10px] sticky top-0 border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 text-left">Name</th>
                <th className="py-2 px-3 text-left">Rolle</th>
                <th className="py-2 px-2 text-center">Taktik</th>
                <th className="py-2 px-2 text-center">Jugend</th>
                <th className="py-2 px-2 text-center">Fitness</th>
                <th className="py-2 px-2 text-center">Komm.</th>
                <th className="py-2 px-3 text-right">Gehalt / J.</th>
                <th className="py-2 px-3 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {freeAgents.slice(0, 35).map((s) => {
                const a = getSubAttrs(s);
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900">
                        {gameState.countries[s.nationalityCode]?.flagEmoji} {s.firstName}{' '}
                        {s.lastName}
                      </div>
                      <div className="text-[11px] text-slate-500">{s.specialty}</div>
                    </td>
                    <td className="py-2 px-3 text-slate-700 font-medium">{s.role}</td>
                    <td className="py-2 px-2 text-center font-medium text-slate-800">{a.taktik}</td>
                    <td className="py-2 px-2 text-center font-medium text-slate-800">{a.jugend}</td>
                    <td className="py-2 px-2 text-center font-medium text-slate-800">{a.fitness}</td>
                    <td className="py-2 px-2 text-center font-medium text-slate-800">
                      {a.kommunikation}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-700">{formatEuro(s.salary)}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => hireStaff(s.id)}
                        className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium inline-flex items-center gap-1 text-[10px]"
                      >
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
