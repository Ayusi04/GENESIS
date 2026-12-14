import React from 'react';
import {
  SimulationStats,
  SpeciesType,
  SpeciesVulnerabilityStatus,
  StabilityStatus,
} from '../types/simulation';
import { getSpeciesColor } from '../simulation/engine';
import {
  Activity,
  AlertTriangle,
  Leaf,
  RefreshCw,
  ShieldCheck,
  Skull,
  TrendingUp,
} from 'lucide-react';

interface ResilienceAnalyticsSectionProps {
  stats: SimulationStats;
}

const SPECIES_LIST: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

function getStabilityBadge(status: StabilityStatus): string {
  switch (status) {
    case 'Stable':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'Fluctuating':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35';
    case 'Unstable':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case 'Collapsed':
      return 'bg-red-500/15 text-red-300 border-red-500/35';
  }
}

function getVulnerabilityBadge(status: SpeciesVulnerabilityStatus): string {
  switch (status) {
    case 'Resilient':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'Moderate':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35';
    case 'Vulnerable':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case 'Critical':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/35';
    case 'Extinct':
      return 'bg-red-500/15 text-red-300 border-red-500/35';
  }
}

export const ResilienceAnalyticsSection: React.FC<ResilienceAnalyticsSectionProps> = ({
  stats,
}) => {
  const res = stats.resilience;
  const resHistory = stats.resilienceHistory || [];
  const history = stats.history || [];
  const extinctionHistory = stats.extinctionHistory || [];

  const chartWidth = 700;
  const chartHeight = 200;

  const stabilityLine = resHistory
    .map((p, i) => {
      const x = (i / Math.max(1, resHistory.length - 1)) * chartWidth;
      const y = chartHeight - (p.stabilityIndex / 100) * (chartHeight - 28) - 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const biodiversityLine = resHistory
    .map((p, i) => {
      const x = (i / Math.max(1, resHistory.length - 1)) * chartWidth;
      const y = chartHeight - (p.biodiversityIndex / 100) * (chartHeight - 28) - 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const resilienceLine = resHistory
    .map((p, i) => {
      const x = (i / Math.max(1, resHistory.length - 1)) * chartWidth;
      const y = chartHeight - (p.resilienceIndex / 100) * (chartHeight - 28) - 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const maxSpeciesCount = Math.max(
    8,
    ...history.flatMap((h) => SPECIES_LIST.map((sp) => h.species?.[sp] ?? 0))
  );

  const speciesSeries = SPECIES_LIST.map((sp) => {
    const color = getSpeciesColor(sp);
    const points = history
      .map((h, i) => {
        const x = (i / Math.max(1, history.length - 1)) * chartWidth;
        const count = h.species?.[sp] ?? 0;
        const y = chartHeight - (count / maxSpeciesCount) * (chartHeight - 28) - 14;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { species: sp, color, points };
  });

  return (
    <div className="space-y-8">
      {/* Phase 7.4 Header Strip */}
      <div className="bg-[#0e1526] border border-emerald-500/30 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              ECOSYSTEM RESILIENCE, BIODIVERSITY & STABILITY MONITORING
            </div>
            <h2 className="text-lg font-bold text-white">
              Long-Term Ecosystem Resilience & Extinction Diagnostics
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Quantitative stability indices, Shannon-Wiener biodiversity, disturbance recovery ratios, and species extinction tracking computed directly from live simulation cohorts.
            </p>
          </div>
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-mono border uppercase font-semibold self-start ${getStabilityBadge(
              res.stabilityStatus
            )}`}
          >
            System State: {res.stabilityStatus}
          </span>
        </div>

        {/* 4 Core Scientific KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-emerald-300">
              <span>ECOSYSTEM STABILITY INDEX</span>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-white">
              {res.ecosystemStabilityIndex}
              <span className="text-sm text-slate-500"> / 100</span>
            </div>
            <div className="text-[10px] text-slate-400">
              Pop {res.populationStabilityScore}% • Species {res.speciesStabilityScore}% • Res {res.resourceStabilityScore}% (CV {res.populationCV}%)
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-cyan-300">
              <span>BIODIVERSITY INDEX (H&apos;/ln Smax)</span>
              <Leaf className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-3xl font-bold text-cyan-300">
              {res.biodiversityIndex}
              <span className="text-sm text-slate-500"> / 100</span>
            </div>
            <div className="text-[10px] text-slate-400">
              Richness {res.speciesRichness}/{res.initialSpeciesRichness} • H&apos;={res.shannonIndex} • J&apos;={res.evenness} • 1-D={res.simpsonDiversity}
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-purple-300">
              <span>ECOSYSTEM RESILIENCE INDEX</span>
              <RefreshCw className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-3xl font-bold text-purple-300">
              {res.ecosystemResilienceIndex}
              <span className="text-sm text-slate-500"> / 100</span>
            </div>
            <div className="text-[10px] text-slate-400">
              {res.meanRecoveryTimeTicks !== null
                ? `Mean recovery: ${res.meanRecoveryTimeTicks} ticks (${res.completedDisturbanceCount} events)`
                : res.completedDisturbanceCount > 0
                ? `${res.completedDisturbanceCount} event(s) recovering`
                : 'Adaptive baseline capacity (awaiting disturbance)'}
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-amber-300">
              <span>EXTINCTION & DECLINE MONITOR</span>
              <Skull className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-white">{res.extinctionCount}</span>
              <span className="text-xs text-slate-400">
                extinct •{' '}
                <span className="text-amber-300 font-semibold">
                  {res.temporaryDeclinesActive} temporary decline
                </span>
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              Diversity loss: -{res.speciesDiversityLoss} species from baseline ({res.initialSpeciesRichness})
            </div>
          </div>
        </div>

        {/* Instability Alert Diagnostics */}
        {res.instabilityReasons.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-xs font-mono text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold">Instability Signals:</span>
            <span>{res.instabilityReasons.join(' • ')}</span>
          </div>
        )}
      </div>

      {/* Trends Charts: Stability/Biodiversity/Resilience & Species Population Fluctuations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Stability, Biodiversity & Resilience Trends
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Stability
              </span>
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> Biodiversity
              </span>
              <span className="flex items-center gap-1 text-purple-400">
                <span className="w-2 h-2 rounded-full bg-purple-400" /> Resilience
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {resHistory.length < 2 ? (
              <div className="h-48 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting ecosystem stability & biodiversity checkpoints...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-48 overflow-visible">
                <line x1="0" y1="28" x2={chartWidth} y2="28" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 28} x2={chartWidth} y2={chartHeight - 28} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#10b981" strokeWidth="2.3" points={stabilityLine} />
                <polyline fill="none" stroke="#06b6d4" strokeWidth="2.3" points={biodiversityLine} />
                <polyline fill="none" stroke="#a855f7" strokeWidth="2.1" strokeDasharray="5 3" points={resilienceLine} />
              </svg>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            All series normalized 0–100 from rolling cohort variance (CV), Shannon entropy, and empirical disturbance recovery.
          </p>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              Species Population Distribution & Fluctuations
            </h3>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-mono">
              {SPECIES_LIST.map((sp) => (
                <span key={sp} className="flex items-center gap-1" style={{ color: getSpeciesColor(sp) }}>
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getSpeciesColor(sp) }}
                  />
                  {sp.split(' ')[0]}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-48 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting per-species population trajectories...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-48 overflow-visible">
                <line x1="0" y1="28" x2={chartWidth} y2="28" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 28} x2={chartWidth} y2={chartHeight - 28} stroke="#1e293b" strokeDasharray="4 4" />
                {speciesSeries.map((s) => (
                  <polyline
                    key={s.species}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.2"
                    points={s.points}
                  />
                ))}
              </svg>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            Tracks individual species abundance fluctuations over simulation time (max observed cohort: {maxSpeciesCount}).
          </p>
        </div>
      </div>

      {/* Species Vulnerability Matrix & Biodiversity Across Generations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Species Vulnerability & Fluctuation Assessment
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {res.speciesRichness} / 4 active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                  <th className="py-2 pr-3">Species</th>
                  <th className="py-2 pr-3">Count / Peak</th>
                  <th className="py-2 pr-3">Fluct. CV</th>
                  <th className="py-2 pr-3">Compat</th>
                  <th className="py-2 pr-3">Dist. Drop</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {res.speciesProfiles.map((p) => (
                  <tr key={p.species} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-semibold flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: getSpeciesColor(p.species) }}
                      />
                      <span className="text-slate-200">{p.species}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      <span className="text-white font-bold">{p.currentCount}</span> / {p.peakCount}
                    </td>
                    <td className="py-2.5 pr-3 text-cyan-300">{p.fluctuationCV.toFixed(1)}%</td>
                    <td className="py-2.5 pr-3 text-emerald-300">
                      {p.currentCount > 0 ? `${p.avgCompatibility}%` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-amber-300">{p.disturbanceDropPct}%</td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] border ${getVulnerabilityBadge(
                          p.status
                        )}`}
                      >
                        {p.bottlenecked ? `${p.status} (Decline)` : p.status} ({p.vulnerabilityScore})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Biodiversity Across Generations */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Leaf className="w-4 h-4 text-cyan-400" />
              Biodiversity Across Living Generations
            </h3>
            <span className="text-xs font-mono text-cyan-300">
              {res.generationBiodiversity.length} living cohort{res.generationBiodiversity.length === 1 ? '' : 's'}
            </span>
          </div>

          {res.generationBiodiversity.length === 0 ? (
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-500">
              No living generation cohorts remain.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs font-mono">
                <thead className="sticky top-0 bg-[#0e1526]">
                  <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                    <th className="py-2 pr-3">Gen</th>
                    <th className="py-2 pr-3">Pop</th>
                    <th className="py-2 pr-3">Richness</th>
                    <th className="py-2 pr-3">Shannon H&apos;</th>
                    <th className="py-2 pr-3">Evenness J&apos;</th>
                    <th className="py-2 text-right">Biodiversity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]/60">
                  {res.generationBiodiversity.map((g) => (
                    <tr key={g.generation} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-3 text-white font-bold">
                        Gen #{g.generation} {g.generation === 0 ? '(F0)' : ''}
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{g.population}</td>
                      <td className="py-2 pr-3 text-emerald-300">{g.speciesRichness} / 4</td>
                      <td className="py-2 pr-3 text-cyan-300">{g.shannonIndex.toFixed(3)}</td>
                      <td className="py-2 pr-3 text-slate-300">{g.evenness.toFixed(3)}</td>
                      <td className="py-2 text-right font-bold text-cyan-300">
                        {g.biodiversityIndex}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Disturbance Resilience Comparison & Extinction History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-purple-400" />
              Disturbance Resilience & Recovery Patterns
            </h3>
            <span className="text-xs font-mono text-purple-300">
              {res.disturbanceResilience.length} tracked
            </span>
          </div>

          {res.disturbanceResilience.length === 0 ? (
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-500">
              No environmental disturbances analyzed yet. Trigger or wait for an environmental event in the Environment tab to record before/during/after resilience scores.
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {res.disturbanceResilience.map((d) => (
                <div
                  key={d.eventId}
                  className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-2.5 font-mono text-xs"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-bold">{d.eventType}</span>
                      <span className="text-[10px] text-slate-400">
                        {d.severity} ({d.intensity.toFixed(2)}x) • #{d.startTick}
                        {d.endTick !== null ? `–#${d.endTick}` : ' (Active)'}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/35 text-purple-300 text-[10px] font-bold">
                      Resilience {d.resilienceScore}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">Population</div>
                      <div className="text-slate-200">
                        {d.popBefore} → {d.popMinDuring} → {d.popPostRecovery ?? d.popEnd ?? '—'}
                      </div>
                    </div>
                    <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">Biodiversity</div>
                      <div className="text-cyan-300">
                        {d.biodiversityBefore}% → {d.biodiversityMinDuring}% →{' '}
                        {d.biodiversityPostRecovery !== null ? `${d.biodiversityPostRecovery}%` : '—'}
                      </div>
                    </div>
                    <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">Stability</div>
                      <div className="text-emerald-300">
                        {d.stabilityBefore}% → {d.stabilityMinDuring}% →{' '}
                        {d.stabilityPostRecovery !== null ? `${d.stabilityPostRecovery}%` : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400">
                    <span>
                      Resistance: <strong className="text-slate-200">{d.resistanceScore}%</strong> • Recovery:{' '}
                      <strong className="text-cyan-300">{d.recoveryScore}%</strong>
                    </span>
                    <span>
                      Recovery time:{' '}
                      <strong className="text-white">
                        {d.recoveryTimeTicks !== null
                          ? `${d.recoveryTimeTicks} ticks`
                          : d.endTick !== null
                          ? 'Below 90% baseline'
                          : 'Ongoing'}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Extinction History & Diversity Loss */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Skull className="w-4 h-4 text-red-400" />
              Extinction History & Diversity Loss Log
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {extinctionHistory.length} recorded
            </span>
          </div>

          {extinctionHistory.length === 0 ? (
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-400 space-y-2">
              <div className="text-emerald-400 font-semibold">
                No species extinctions recorded.
              </div>
              <div>
                {res.temporaryDeclinesActive > 0
                  ? `${res.temporaryDeclinesActive} species currently experiencing temporary critical population decline (still viable and distinct from true extinction).`
                  : 'All initial lineages remain extant. Temporary bottlenecks are monitored separately from confirmed zero-population extinction.'}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 font-mono text-xs">
              {extinctionHistory.map((ext) => (
                <div
                  key={ext.id}
                  className="bg-[#090d16] border border-red-500/35 rounded-xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-red-300 font-bold">{ext.species}</span>
                      {ext.reintroduced && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-[10px]">
                          REINTRODUCED
                        </span>
                      )}
                      {ext.passedThroughDecline && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px]">
                          Post-Decline
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Tick #{ext.tick} • Gen #{ext.generationAtExtinction}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Peak pop {ext.peakPopulation} → 0 • Biodiversity {ext.biodiversityBefore}% →{' '}
                    {ext.biodiversityAfter}% (-{ext.biodiversityLoss}%) • Richness {ext.richnessAfter}/4
                  </div>
                  <div className="text-[10px] text-amber-300">Cause: {ext.cause}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
