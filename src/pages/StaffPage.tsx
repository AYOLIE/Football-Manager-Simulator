import React, { useState } from 'react';
import { Briefcase, Flag, Search, Sliders, UserCog, UserMinus, UserPlus, X } from 'lucide-react';
import { ALL_STAFF_ROLES, type StaffMember, type StaffRole } from '../types';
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

const StatBarRow: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const barColor = value >= 75 ? 'bg-[#4f8665]' : value >= 55 ? 'bg-[#9c8a47]' : 'bg-[#6b7485]';
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-400 truncate pr-2" title={label}>{label}</span>
        <span className="font-mono font-semibold text-zinc-200">{value}</span>
      </div>
      <div className="h-1 w-full bg-[#111317] border border-[#242832] overflow-hidden">
        <div className={`h-full ${barColor}`} style={{ width: `${Math.max(5, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
};

export const StaffPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [viewTab, setViewTab] = useState<'mein' | 'markt'>('mein');
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [natCode, setNatCode] = useState('DE');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [draftSalary, setDraftSalary] = useState(30000);
  const [draftExtraYears, setDraftExtraYears] = useState(1);
  const [severanceStaffId, setSeveranceStaffId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const myStaff = club.staffIds.map((id) => gameState.staff[id]).filter(Boolean);
  const q = searchQuery.trim().toLowerCase();

  const matchesSearch = (s: StaffMember) =>
    !q ||
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
    s.role.toLowerCase().includes(q) ||
    s.specialty.toLowerCase().includes(q);

  const visibleMyRoles = ALL_STAFF_ROLES.filter((role) => {
    if (roleFilter !== 'ALL' && role !== roleFilter) return false;
    const member = myStaff.find((s) => s.role === role);
    if (!q) return true;
    if (role.toLowerCase().includes(q)) return true;
    return member ? matchesSearch(member) : false;
  });

  const freeAgents = gameState.freeAgentStaffIds
    .map((id) => gameState.staff[id])
    .filter((s) => s && (roleFilter === 'ALL' || s.role === roleFilter) && matchesSearch(s))
    .sort((a, b) => getStaffRoleOverall(b) - getStaffRoleOverall(a));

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

  const openAdjust = (member: StaffMember) => {
    setEditingStaffId(member.id);
    setDraftSalary(member.salary);
    setDraftExtraYears(1);
  };

  const editingStaff = editingStaffId ? gameState.staff[editingStaffId] : null;

  const renderStaffCard = (member: StaffMember, mode: 'owned' | 'market') => {
    const roleStats = getRoleSpecificStats(member);
    const ovr = getStaffRoleOverall(member);
    const bestStat = [...roleStats].sort((a, b) => b.value - a.value)[0];
    const blockedRep = mode === 'market' && (member.minClubReputation ?? 0) > club.reputation + 4;

    return (
      <div
        key={member.id}
        className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 flex flex-col justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-zinc-100 text-sm flex items-center gap-1.5 flex-wrap">
                <span className="truncate">{member.firstName} {member.lastName}</span>
                <span className="px-1.5 py-0.5 rounded-[2px] bg-[#1e222a] border border-[#2b303b] text-zinc-200 text-[10px] font-mono font-semibold shrink-0">
                  Ø {ovr} • {getStaffQualityLabel(ovr)}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span className="text-zinc-200 font-medium">{member.role}</span>
                <span>•</span>
                <span>{member.age} J.</span>
                <span>•</span>
                <CountryFlag code={member.nationalityCode} size="xs" />
                <span>{gameState.countries[member.nationalityCode]?.name ?? member.nationalityCode}</span>
              </div>
            </div>
            {mode === 'owned' && (
              <button
                onClick={() => setSeveranceStaffId(member.id)}
                title={`Vertrag auflösen (Abfindung: ${formatEuro(calculateStaffSeverance(member, gameState.seasonStartYear))})`}
                className="p-1.5 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#2a1919] text-zinc-500 hover:text-[#d9a6a6] shrink-0"
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="text-[10px] text-zinc-500 flex flex-wrap gap-x-2 gap-y-0.5">
            <span>{member.qualificationLabel ?? 'Zertifikat'}</span>
            <span>• {member.experienceYears ?? 5} J. Erf.</span>
            <span>• {member.specialty}</span>
          </div>
        </div>

        <div className="space-y-2 pt-1 border-t border-[#242832]">
          {roleStats.map((st) => (
            <StatBarRow key={st.label} label={st.label} value={st.value} />
          ))}
          {bestStat && (
            <div className="text-[11px] text-zinc-400 pt-0.5">
              Stärkste Kompetenz: <strong className="text-zinc-200">{bestStat.label} ({bestStat.value})</strong>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#242832] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="font-mono text-zinc-400">
            {formatEuro(member.salary)} / J.
            {mode === 'owned' && <span className="text-zinc-500"> • bis {member.contractUntil}</span>}
            {blockedRep && (
              <div className="text-[10px] text-[#cbb068] font-sans">Mind. Ansehen {member.minClubReputation}</div>
            )}
          </div>

          {mode === 'owned' ? (
            <div className="flex gap-1.5">
              <button
                onClick={() => openAdjust(member)}
                className="px-2 py-1 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-zinc-200 inline-flex items-center gap-1"
              >
                <Sliders className="w-3 h-3" /> Gehalt
              </button>
              <button
                onClick={() => {
                  setRoleFilter(member.role);
                  setViewTab('markt');
                }}
                className="px-2.5 py-1 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] text-zinc-200"
              >
                Ersatz suchen
              </button>
            </div>
          ) : (
            <button
              onClick={() => hireStaff(member.id)}
              disabled={blockedRep}
              className="px-3 py-1 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] disabled:opacity-40 text-zinc-100 inline-flex items-center gap-1 font-medium"
            >
              <UserPlus className="w-3 h-3" /> Einstellen
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <UserCog className="w-4 h-4 text-zinc-400" /> Staff, Karriereleiter & Nationalteam
          </h2>
          <p className="text-xs text-zinc-500">
            Alle 9 Fachrollen inklusive <strong>Trainer</strong> mit rollenspezifischen Kompetenzen (kein Taktik-Wert für Physios).
          </p>
        </div>
        <div className="text-xs bg-[#171a20] border border-[#2b303b] rounded-[2px] px-3 py-1.5 text-zinc-400">
          Staff-Gehälter/Jahr: <strong className="text-zinc-100 font-mono">{formatEuro(staffWageBill)}</strong>
        </div>
      </div>

      {/* Karriereleiter & Nationalteam */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-zinc-400" /> Trainer-Karriereleiter ({offers.length} Angebote)
          </div>
          {offers.length === 0 ? (
            <div className="text-zinc-500">Aktuell keine aktiven Abwerbe-Angebote. Erfolge ziehen größere Klubs an.</div>
          ) : (
            <div className="space-y-2">
              {offers.map((o) => (
                <div key={o.id} className="rounded-[2px] bg-[#111317] border border-[#2b303b] p-2.5 flex items-center justify-between gap-2">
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
                    className="px-2.5 py-1 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100 font-medium shrink-0"
                  >
                    Annehmen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 space-y-2.5 text-xs">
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
              <select value={natCode} onChange={(e) => setNatCode(e.target.value)} className="flex-1 px-2 py-1.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100">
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
                className="px-3 py-1.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] text-zinc-100 font-medium"
              >
                Übernehmen
              </button>
            </div>
          ) : (
            <div className="text-zinc-500">Freischaltung ab Reputation 75 (aktuell {gameState.manager.reputation}/75).</div>
          )}
        </div>
      </div>

      {/* Filter- & Tab-Leiste (Openfoot-inspiriert, nüchterner Desktop-Stil) */}
      <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <button
              onClick={() => setViewTab('mein')}
              className={`px-3 py-1.5 rounded-[2px] border font-semibold ${
                viewTab === 'mein'
                  ? 'border-[#3d6b52] bg-[#1e3528] text-zinc-100'
                  : 'border-[#2b303b] bg-[#111317] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Mein Staff ({myStaff.length}/9)
            </button>
            <button
              onClick={() => setViewTab('markt')}
              className={`px-3 py-1.5 rounded-[2px] border font-semibold ${
                viewTab === 'markt'
                  ? 'border-[#3d6b52] bg-[#1e3528] text-zinc-100'
                  : 'border-[#2b303b] bg-[#111317] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Verfügbar ({freeAgents.length})
            </button>
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Mitarbeiter suchen…"
              className="w-full pl-8 pr-3 py-1.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#4c5567]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1 pt-1 border-t border-[#242832]">
          <button
            onClick={() => setRoleFilter('ALL')}
            className={`px-2 py-1 rounded-[2px] border text-[11px] ${
              roleFilter === 'ALL'
                ? 'bg-[#2a313c] text-white border-[#4c5567]'
                : 'bg-[#111317] text-zinc-400 border-[#2b303b] hover:text-zinc-200'
            }`}
          >
            Alle
          </button>
          {ALL_STAFF_ROLES.map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-2 py-1 rounded-[2px] border text-[11px] ${
                roleFilter === r
                  ? 'bg-[#2a313c] text-white border-[#4c5567]'
                  : 'bg-[#111317] text-zinc-400 border-[#2b303b] hover:text-zinc-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Karten-Grid */}
      {viewTab === 'mein' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleMyRoles.map((role) => {
            const member = myStaff.find((s) => s.role === role);
            if (member) return renderStaffCard(member, 'owned');
            return (
              <div
                key={role}
                className="bg-[#171a20] border border-dashed border-[#3d4452] rounded-[2px] p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-zinc-200">{role}</div>
                  <div className="text-zinc-500 mt-1">Diese Position ist aktuell unbesetzt.</div>
                </div>
                <button
                  onClick={() => {
                    setRoleFilter(role);
                    setViewTab('markt');
                  }}
                  className="px-3 py-1.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100 font-medium w-fit"
                >
                  Auf dem Markt suchen
                </button>
              </div>
            );
          })}
        </div>
      ) : freeAgents.length === 0 ? (
        <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-8 text-center text-xs text-zinc-500">
          Keine verfügbaren Mitarbeiter für diesen Filter gefunden.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {freeAgents.slice(0, 36).map((s) => renderStaffCard(s, 'market'))}
        </div>
      )}

      {/* Staff Salary Adjustment Modal */}
      {editingStaff && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Gehalt anpassen: {editingStaff.role} {editingStaff.lastName}
              </h3>
              <button onClick={() => setEditingStaffId(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400">Jahresgehalt</span>
                <span className="font-semibold font-mono text-zinc-100">{formatEuro(draftSalary)}</span>
              </div>
              <input
                type="range"
                min={Math.max(8000, Math.round(editingStaff.salary * 0.8))}
                max={Math.round(editingStaff.salary * 1.8)}
                step={500}
                value={draftSalary}
                onChange={(e) => setDraftSalary(Number(e.target.value))}
                className="w-full accent-[#4f8665]"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[-2000, -1000, -500, 500, 1000, 2000].map((d) => (
                  <button key={d} onClick={() => setDraftSalary((v) => Math.max(8000, v + d))} className="px-2 py-0.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-[10px] text-zinc-300">
                    {d > 0 ? `+${d}` : d} €
                  </button>
                ))}
              </div>
              <div className="mt-2 bg-[#111317] border border-[#2b303b] rounded-[2px] p-2 text-zinc-400">
                Budget-Impact Staff: {formatEuro(staffWageBill - editingStaff.salary + draftSalary)} / Jahr ({draftSalary - editingStaff.salary >= 0 ? '+' : ''}{formatEuro(draftSalary - editingStaff.salary)})
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Verlängerung (zusätzl. Jahre)</label>
              <select value={draftExtraYears} onChange={(e) => setDraftExtraYears(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100">
                <option value={0}>Keine Verlängerung (nur Gehalt)</option>
                <option value={1}>+1 Jahr (bis {editingStaff.contractUntil + 1})</option>
                <option value={2}>+2 Jahre (bis {editingStaff.contractUntil + 2})</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditingStaffId(null)} className="px-3 py-1.5 rounded-[2px] border border-[#2b303b] bg-[#111317] text-zinc-300">Abbrechen</button>
              <button
                onClick={() => {
                  const res = adjustStaffSalaryAndContract(gameState, editingStaff.id, draftSalary, draftExtraYears);
                  if (res.error) return showToast(res.error, 'error');
                  updateState(() => res.state, false);
                  setEditingStaffId(null);
                  showToast('Staff-Vertrag aktualisiert.', 'success');
                }}
                className="px-4 py-1.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100 font-semibold"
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
