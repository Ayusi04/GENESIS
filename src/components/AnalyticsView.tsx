import React from 'react';
import { BirthRecord, SimulationStats } from '../types/simulation';
import { BarChart3, Users, Zap, GitBranch, Dna, Sparkles } from 'lucide-react';

interface AnalyticsViewProps {
  stats: SimulationStats;
  birthHistory: BirthRecord[];
}

function formatDelta(current: number, base: number): string {
  if (!base) return '0%';
  const pct = ((current - base) / base) * 100;
  const rounded = Math.round(pct * 10) / 10;
  return rounded > 0 ? `+${rounded}%` : `${rounded}%`;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ stats, birthHistory }) => {
  const history = stats.history || [];

  const chartWidth = 700;
  const chartHeight = 220;

  const maxPop = Math.max(10, ...history.map(h => h.population));
  const maxRes = Math.max(20, ...history.map(h => h.resources));

  const popPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - (h.population / maxPop) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const resPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - (h.resources / maxRes) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const genEntries = Object.entries(stats.generationBreakdown || {})
    .map(([gen, count]) => ({ gen: Number(gen), count }))
    .sort((a, b) => a.gen - b.gen);

  const avg = stats.averageGeneticTraits;
  const base = stats.baselineGeneticTraits;

  const geneticRows = [
    { label: 'Movement Speed', current: avg.movementSpeed.toFixed(3), baseline: base.movementSpeed.toFixed(3), delta: formatDelta(avg.movementSpeed, base.movementSpeed) },
    { label: 'Energy Efficiency', current: avg.energyEfficiency.toFixed(3), baseline: base.energyEfficiency.toFixed(3), delta: formatDelta(avg.energyEfficiency, base.energyEfficiency) },
    { label: 'Detection Radius', current: `${avg.resourceDetectionRadius.toFixed(1)}px`, baseline: `${base.resourceDetectionRadius.toFixed(1)}px`, delta: formatDelta(avg.resourceDetectionRadius, base.resourceDetectionRadius) },
    { label: 'Exploration Tendency', current: `${Math.round(avg.explorationTendency * 100)}%`, baseline: `${Math.round(base.explorationTendency * 100)}%`, delta: formatDelta(avg.explorationTendency, base.explorationTendency) },
    { label: 'Curiosity', current: `${Math.round(avg.curiosity * 100)}%`, baseline: `${Math.round(base.curiosity * 100)}%`, delta: formatDelta(avg.curiosity, base.curiosity) },
    { label: 'Env Tolerance', current: `${Math.round(avg.environmentalTolerance * 100)}%`, baseline: `${Math.round(base.environmentalTolerance * 100)}%`, delta: formatDelta(avg.environmentalTolerance, base.environmentalTolerance) },
    { label: 'Lifespan Potential', current: `${avg.lifespanPotential}t`, baseline: `${base.lifespanPotential}t`, delta: formatDelta(avg.lifespanPotential, base.lifespanPotential) },
    { label: 'Reproduction Tendency', current: `${Math.round(avg.reproductionTendency * 100)}%`, baseline: `${Math.round(base.reproductionTendency * 100)}%`, delta: formatDelta(avg.reproductionTendency, base.reproductionTendency) },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            TELEMETRY & GENETIC ANALYTICS
          </div>
          <h1 className="text-2xl font-bold text-white">Ecosystem Analytics</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live simulation telemetry tracking generational distribution, reproduction rate, and genetic inheritance.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#090d16] border border-[#1e293b] px-4 py-2.5 rounded-xl font-mono text-xs">
          <span className="text-slate-400">Elapsed Ticks:</span>
          <span className="text-emerald-400 font-bold">#{stats.timeStep}</span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Living Pop</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.totalPopulation}</div>
          <div className="text-[10px] text-emerald-400 font-mono">Max Gen #{stats.maxGeneration}</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Total Births</div>
          <div className="text-2xl font-bold font-mono text-emerald-400">{stats.totalBirths}</div>
          <div className="text-[10px] text-slate-400 font-mono">Gen 1+ offspring</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Repro Rate</div>
          <div className="text-2xl font-bold font-mono text-cyan-400">{stats.reproductionRate}</div>
          <div className="text-[10px] text-slate-400 font-mono">Births / 100 ticks</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Total Lost</div>
          <div className="text-2xl font-bold font-mono text-amber-400">{stats.totalLost}</div>
          <div className="text-[10px] text-slate-400 font-mono">Deceased</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Avg Energy</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.averageEnergy}</div>
          <div className="text-[10px] text-cyan-400 font-mono">Units / organism</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Avg Lifespan</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.averageLifespan}</div>
          <div className="text-[10px] text-purple-400 font-mono">Ticks mean</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-1.5">
          <div className="text-[11px] font-mono text-slate-400">Resources</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.totalResources}</div>
          <div className="text-[10px] text-blue-400 font-mono">Health: {stats.ecosystemHealth}%</div>
        </div>
      </div>

      {/* Population & Resource History Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Population History
            </h2>
            <span className="text-xs font-mono text-emerald-400">{stats.totalPopulation} living</span>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-52 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting live telemetry data...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-52 overflow-visible">
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points={popPoints} />
              </svg>
            )}
          </div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-400" />
              Resource Availability History
            </h2>
            <span className="text-xs font-mono text-blue-400">{stats.totalResources} nodes</span>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-52 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting live telemetry data...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-52 overflow-visible">
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#3b82f6" strokeWidth="2.5" points={resPoints} />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Generational Distribution & Average Genetic Traits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Population by Generation */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-purple-400" />
              Generational Distribution
            </h2>
            <span className="text-xs font-mono text-purple-400">Highest: Gen #{stats.maxGeneration}</span>
          </div>

          <div className="space-y-3">
            {genEntries.length === 0 ? (
              <div className="text-xs font-mono text-slate-500 py-8 text-center">No living organisms.</div>
            ) : (
              genEntries.map(({ gen, count }) => {
                const pct = stats.totalPopulation > 0 ? Math.round((count / stats.totalPopulation) * 100) : 0;
                return (
                  <div key={gen} className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-200 font-semibold">
                        Generation #{gen} {gen === 0 ? '(Founders)' : ''}
                      </span>
                      <span className="text-slate-400">
                        <span className="text-white font-bold">{count}</span> specimens ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Average Genetic Traits vs Baseline */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-emerald-400" />
              Average Genetic Traits (Live vs Gen 0)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                  <th className="py-2 pr-3">Trait</th>
                  <th className="py-2 pr-3">Current Avg</th>
                  <th className="py-2 pr-3">Gen 0 Baseline</th>
                  <th className="py-2 text-right">Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {geneticRows.map(row => (
                  <tr key={row.label}>
                    <td className="py-2 pr-3 text-slate-300">{row.label}</td>
                    <td className="py-2 pr-3 text-white font-semibold">{row.current}</td>
                    <td className="py-2 pr-3 text-slate-400">{row.baseline}</td>
                    <td className={`py-2 text-right font-semibold ${row.delta.startsWith('+') ? 'text-emerald-400' : row.delta.startsWith('-') ? 'text-amber-400' : 'text-slate-400'}`}>
                      {row.delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Parent-Offspring Trait Comparisons */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            Parent–Offspring Genetic Inheritance Log
          </h2>
          <span className="text-xs font-mono text-slate-400">{birthHistory.length} recent births recorded</span>
        </div>

        {birthHistory.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-500">
            No births recorded yet. Organisms will reproduce once they reach maturity age with sufficient energy.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                  <th className="py-2 pr-3">Tick</th>
                  <th className="py-2 pr-3">Offspring</th>
                  <th className="py-2 pr-3">Parents</th>
                  <th className="py-2 pr-3">Speed (P Avg → Child)</th>
                  <th className="py-2 pr-3">Efficiency (P Avg → Child)</th>
                  <th className="py-2 pr-3">Radius (P Avg → Child)</th>
                  <th className="py-2">Lifespan (P Avg → Child)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {birthHistory.slice(0, 12).map(b => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3 text-slate-500">#{b.tick}</td>
                    <td className="py-2.5 pr-3">
                      <span className="text-emerald-400 font-semibold">{b.offspringName}</span>{' '}
                      <span className="text-slate-400">(G{b.generation})</span>
                    </td>
                    <td className="py-2.5 pr-3 text-cyan-300">
                      {b.parentNames[0]} × {b.parentNames[1]}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {b.parentAverageTraits.movementSpeed.toFixed(2)} → <span className="text-white font-semibold">{b.offspringTraits.movementSpeed.toFixed(2)}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {b.parentAverageTraits.energyEfficiency.toFixed(2)} → <span className="text-white font-semibold">{b.offspringTraits.energyEfficiency.toFixed(2)}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {Math.round(b.parentAverageTraits.resourceDetectionRadius)} → <span className="text-white font-semibold">{Math.round(b.offspringTraits.resourceDetectionRadius)}</span>
                    </td>
                    <td className="py-2.5 text-slate-300">
                      {b.parentAverageTraits.lifespanPotential} → <span className="text-white font-semibold">{b.offspringTraits.lifespanPotential}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
