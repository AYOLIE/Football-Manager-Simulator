import React, { useState } from 'react';
import { Briefcase, Flag, Sliders, UserCog, UserMinus, UserPlus, X } from 'lucide-react';
import { ALL_STAFF_ROLES, STAFF_ROLE_STAT_LABELS, type StaffMember, type StaffRole } from '../types';
import { useGame } from '../store/gameStore';
import {
  acceptProactiveCareerOffer,
  adjustStaffSalaryAndContract,
  calculateDetailedStaffSeverance,
  calculateStaffSeverance,
  getRoleSpecificStats,
  getStaffQualityLabel,
  getStaffRoleOverall,
  hireStaffCandidate,
  nominateNationalSquad,
  terminateStaffWithSeverance,
} from '../engine';
import { COUNTRIES_LIST } from '../data/countries';
import { CountryFlag, formatCountryOptionLabel, formatEuro } from '../components/Shared';
import { SeveranceCalculatorModal } from '../components/SeveranceCalculatorModal';

const AttrChip: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded bg-[#0b0d10] border border-zinc-800 px-2 py-1 text-center">
    <div className="text-[10px] text-zinc-500 truncate" title={label}>{label}</div>
    <div className="text-xs font-semibold text-zinc-100">{value}</div>
  </div>
);

export const StaffPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'ALL'>('ALL');
  const [natCode, setNatCode] = useState('DE');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [draftSalary, setDraftSalary] = useState(30000);
  const [draftExtraYears, setDraftExtraYears] = useState(1);
  const [severanceStaffId, setSeveranceStaffId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const myStaff = club.staffIds.map((id) => gameState.staff[id]).filter(Boolean);
  const freeAgents = gameState.freeAgentStaffIds
    .map((id) => gameState.staff[id])
    .filter((s) => s && (roleFilter === 'ALL' || s.role === roleFilter))
    .sort((a, b) => b.skill - a.skill);
  const offers = gameState.careerOffers ?? [];
  const natUnlocked = gameState.manager.reputation >= 75;
  const staffWageBill = myStaff.reduce((sum, s) => sum + s.salary, 0);

  const hireStaff = (staffId: string) => {
    const candidate = gameState.staff[staffId];
    if (!candidate) return;
    const res = hireStaffCandidate(gameState, staffId);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    updateState(() => res.state, false);
    showToast(`${candidate.role} ${candidate.firstName} ${candidate.lastName} verpflichtet.`, 'success');
  };

  const releaseStaff = (member: StaffMember) => {
    setSeveranceStaffId(member.id);
  };

  const openAdjust = (member: StaffMember) => {
    setEditingStaffId(member.id);
    setDraftSalary(member.salary);
    setDraftExtraYears(1);
  };

  const editingStaff = editingStaffId ? gameState.staff[editingStaffId] : null;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <UserCog className="w-4 h-4 text-zinc-400" /> Staff, Karriereleiter & Nationalteam
          </h2>
          <p className="text-xs text-zinc-500">
            Alle 9 Fachrollen inklusive <strong>Trainer</strong> mit <strong>rollenspezifischen Kennzahlen</strong> (z. B. kein Taktik-Wert für Physios).
          </p>
        </div>
        <div className="text-xs bg-[#12151a] border border-zinc-800 rounded-sm px-3 py-1.5 text-zinc-400">
          Staff-Gehälter/Jahr: <strong className="text-zinc-100">{formatEuro(staffWageBill)}</strong>
        </div>
      </div>

      {/* Career Offers & National Team */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-zinc-400" /> Trainer-Karriereleiter ({offers.length} Angebote)
          </div>
          {offers.length === 0 ? (
            <div className="text-zinc-500">Aktuell keine aktiven Abwerbe-Angebote. Erfolge ziehen größere Klubs an.</div>
          ) : (
            <div className="space-y-2">
              {offers.map((o) => (
                <div key={o.id} className="rounded-sm bg-[#0b0d10] border border-zinc-800 p-2.5 flex items-center justify-between gap-2">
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

        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5 text-xs">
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

      {/* 9 Staff Role Slots with Role-Specific Attributes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {ALL_STAFF_ROLES.map((role) => {
          const member = myStaff.find((s) => s.role === role);
          const roleStats = member ? getRoleSpecificStats(member) : [];
          return (
            <div key={role} className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">{role}</span>
                {member && (
                  <span className="px-2 py-0.5 rounded-[2px] bg-[#1e222a] border border-[#2b303b] text-zinc-200 text-[10px] font-mono font-semibold">
                    Ø {getStaffRoleOverall(member)} • {getStaffQualityLabel(getStaffRoleOverall(member))}
                  </span>
                )}
              </div>

              {member ? (
                <>
                  <div>
                    <div className="font-semibold text-zinc-100 text-sm flex items-center gap-1.5 flex-wrap">
                      <CountryFlag code={member.nationalityCode} size="xs" />
                      <span>{member.firstName} {member.lastName}</span>
                      {member.specialty.startsWith('Ex-Profi') && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-sm border border-amber-800 bg-amber-950/40 text-amber-300 font-mono">
                          Ex-Profi
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {member.age} J. • {member.qualificationLabel ?? 'Zertifikat'} • {member.experienceYears ?? 5} J. Erf. • bis {member.contractUntil}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{member.specialty} • Gehalt: {formatEuro(member.salary)} / Jahr</div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {roleStats.map((st) => (
                      <AttrChip key={st.label} label={st.label} value={st.value} />
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <button onClick={() => openAdjust(member)} className="px-2 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-[11px] text-zinc-200 inline-flex items-center gap-1">
                      <Sliders className="w-3 h-3" /> Gehalt
                    </button>
                    <button onClick={() => setRoleFilter(role)} className="flex-1 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-[11px] text-zinc-200 font-medium">
                      Ersatz
                    </button>
                    <button
                      onClick={() => releaseStaff(member)}
                      title={`Vertrag auflösen (Abfindung: ${formatEuro(calculateStaffSeverance(member, gameState.seasonStartYear))})`}
                      className="px-2.5 py-1.5 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-rose-950 text-zinc-500 hover:text-rose-300"
                    >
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
      <section className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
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
                <th className="py-2 px-3 text-left">Qualifikation & Kompetenzen ({roleFilter !== 'ALL' ? STAFF_ROLE_STAT_LABELS[roleFilter].join(' / ') : 'rollenspezifisch'})</th>
                <th className="py-2 px-3 text-right">Gehalt</th>
                <th className="py-2 px-3 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242832]">
              {freeAgents.slice(0, 35).map((s) => {
                const stats = getRoleSpecificStats(s);
                const ovr = getStaffRoleOverall(s);
                const blockedRep = (s.minClubReputation ?? 0) > club.reputation + 4;
                return (
                  <tr key={s.id} className="hover:bg-[#1e222a]">
                    <td className="py-2 px-3 text-zinc-100 flex items-center gap-1.5">
                      <CountryFlag code={s.nationalityCode} size="xs" />
                      <span>{s.firstName} {s.lastName}</span>
                    </td>
                    <td className="py-2 px-3 text-zinc-300">
                      {s.role}
                      <div className="text-[10px] text-zinc-500">{s.qualificationLabel ?? 'Lizenz'} • {s.experienceYears ?? 5} J.</div>
                    </td>
                    <td className="py-2 px-3 text-zinc-400">
                      <span className="text-zinc-200 font-mono mr-1.5">Ø {ovr} ({getStaffQualityLabel(ovr)})</span>
                      {stats.map((st) => `${st.label}: ${st.value}`).join(' • ')}
                      {blockedRep && (
                        <div className="text-[10px] text-amber-300/90">Mind. Vereinsansehen {s.minClubReputation}</div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-400 font-mono">{formatEuro(s.salary)}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => hireStaff(s.id)}
                        disabled={blockedRep}
                        className="px-2 py-1 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] disabled:opacity-40 text-zinc-100 text-[10px] inline-flex items-center gap-1"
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

      {/* Staff Salary Adjustment Modal */}
      {editingStaff && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded max-w-md w-full p-5 space-y-4  text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Gehalt anpassen: {editingStaff.role} {editingStaff.lastName}
              </h3>
              <button onClick={() => setEditingStaffId(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400">Jahresgehalt</span>
                <span className="font-semibold text-zinc-100">{formatEuro(draftSalary)}</span>
              </div>
              <input
                type="range"
                min={Math.max(8000, Math.round(editingStaff.salary * 0.8))}
                max={Math.round(editingStaff.salary * 1.8)}
                step={500}
                value={draftSalary}
                onChange={(e) => setDraftSalary(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[-2000, -1000, -500, 500, 1000, 2000].map((d) => (
                  <button key={d} onClick={() => setDraftSalary((v) => Math.max(8000, v + d))} className="px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-800 text-[10px] text-zinc-300">
                    {d > 0 ? `+${d}` : d} €
                  </button>
                ))}
              </div>
              <div className="mt-2 bg-[#0b0d10] border border-zinc-800 rounded p-2 text-zinc-400">
                Budget-Impact Staff: {formatEuro(staffWageBill - editingStaff.salary + draftSalary)} / Jahr ({draftSalary - editingStaff.salary >= 0 ? '+' : ''}{formatEuro(draftSalary - editingStaff.salary)})
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Verlängerung (zusätzl. Jahre)</label>
              <select value={draftExtraYears} onChange={(e) => setDraftExtraYears(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                <option value={0}>Keine Verlängerung (nur Gehalt)</option>
                <option value={1}>+1 Jahr (bis {editingStaff.contractUntil + 1})</option>
                <option value={2}>+2 Jahre (bis {editingStaff.contractUntil + 2})</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditingStaffId(null)} className="px-3 py-1.5 rounded border border-zinc-700 text-zinc-300">Abbrechen</button>
              <button
                onClick={() => {
                  const res = adjustStaffSalaryAndContract(gameState, editingStaff.id, draftSalary, draftExtraYears);
                  if (res.error) return showToast(res.error, 'error');
                  updateState(() => res.state, false);
                  setEditingStaffId(null);
                  showToast('Staff-Vertrag aktualisiert.', 'success');
                }}
                className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold"
              >
                Übernehmen
              </button>
            </div>
          </div>
        </div>
      )}
      <SeveranceCalculatorModal
        breakdown={severanceStaffId ? calculateDetailedStaffSeverance(gameState, severanceStaffId) : null}
        onCancel={() => setSeveranceStaffId(null)}
        onConfirm={() => {
          if (!severanceStaffId) return;
          const res = terminateStaffWithSeverance(gameState, severanceStaffId);
          if (res.error) {
            showToast(res.error, 'error');
            return;
          }
          updateState(() => res.state, false);
          setSeveranceStaffId(null);
          showToast(`Vertrag aufgelöst (${formatEuro(res.severance ?? 0)} Abfindung).`, 'info');
        }}
      />
    </div>
  );
};
