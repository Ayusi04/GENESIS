import React, { useEffect, useMemo, useState } from 'react';
import {
  BirthRecord,
  GeneticTraitKey,
  MutationEvent,
  Organism,
  SelectionEvent,
  SimulationStats,
} from '../types/simulation';
import {
  ALL_GENETIC_TRAITS,
  GENETIC_TRAIT_META,
} from '../simulation/mutation';
import { GENETIC_LIMITS } from '../simulation/genetics';
import { ResilienceAnalyticsSection } from './ResilienceAnalyticsSection';
import {
  Activity,
  BarChart3,
  Dna,
  GitBranch,
  History,
  Microscope,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';

interface AnalyticsViewProps {
  stats: SimulationStats;
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  selectionHistory: SelectionEvent[];
  organisms: Organism[];
}

function formatDelta(current: number, base: number): string {
  if (!base) return '0%';
  const pct = ((current - base) / base) * 100;
  const rounded = Math.round(pct * 10) / 10;
  return rounded > 0 ? `+${rounded}%` : `${rounded}%`;
}

function formatTraitVal(key: GeneticTraitKey, val: number): string {
  const meta = GENETIC_TRAIT_META[key];
  return `${val.toFixed(meta.decimals)}${meta.unit ? meta.unit : ''}`;
}

function normalizeTrait(val: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, (val - min) / (max - min)));
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  stats,
  birthHistory,
  mutationHistory,
  selectionHistory,
  organisms,
}) => {
  const [selectedBirthId, setSelectedBirthId] = useState<string | null>(null);
  const [selectedMutationId, setSelectedMutationId] = useState<string | null>(null);
  const [selectedSelectionId, setSelectedSelectionId] = useState<string | null>(null);
  const [selectionFilter, setSelectionFilter] = useState<'all' | 'Selected Out' | 'Reproduced' | 'Survived'>('all');
  const [histTraitGroup, setHistTraitGroup] = useState<'core' | 'behavioral'>('core');

  const history = stats.history || [];

  useEffect(() => {
    if (birthHistory.length === 0) {
      setSelectedBirthId(null);
      return;
    }
    if (!selectedBirthId || !birthHistory.some((b) => b.id === selectedBirthId)) {
      setSelectedBirthId(birthHistory[0].id);
    }
  }, [birthHistory, selectedBirthId]);

  useEffect(() => {
    if (mutationHistory.length === 0) {
      setSelectedMutationId(null);
      return;
    }
    if (!selectedMutationId || !mutationHistory.some((m) => m.id === selectedMutationId)) {
      setSelectedMutationId(mutationHistory[0].id);
    }
  }, [mutationHistory, selectedMutationId]);

  const filteredSelectionHistory = useMemo(() => {
    if (selectionFilter === 'all') return selectionHistory;
    if (selectionFilter === 'Reproduced') {
      return selectionHistory.filter((s) => s.reproductiveOutcome === 'Reproduced');
    }
    if (selectionFilter === 'Survived') {
      return selectionHistory.filter(
        (s) => s.survivalOutcome === 'Survived' || s.survivalOutcome === 'Thriving'
      );
    }
    return selectionHistory.filter((s) => s.survivalOutcome === 'Selected Out');
  }, [selectionHistory, selectionFilter]);

  useEffect(() => {
    if (filteredSelectionHistory.length === 0) {
      setSelectedSelectionId(null);
      return;
    }
    if (!selectedSelectionId || !filteredSelectionHistory.some((s) => s.id === selectedSelectionId)) {
      setSelectedSelectionId(filteredSelectionHistory[0].id);
    }
  }, [filteredSelectionHistory, selectedSelectionId]);

  const selectedBirth = useMemo(
    () => birthHistory.find((b) => b.id === selectedBirthId) ?? birthHistory[0] ?? null,
    [birthHistory, selectedBirthId]
  );

  const selectedMutation = useMemo(
    () => mutationHistory.find((m) => m.id === selectedMutationId) ?? mutationHistory[0] ?? null,
    [mutationHistory, selectedMutationId]
  );

  const selectedSelectionEvent = useMemo(
    () =>
      filteredSelectionHistory.find((s) => s.id === selectedSelectionId) ??
      filteredSelectionHistory[0] ??
      null,
    [filteredSelectionHistory, selectedSelectionId]
  );

  const chartWidth = 700;
  const chartHeight = 220;

  const maxPop = Math.max(10, ...history.map((h) => h.population));
  const maxRes = Math.max(20, ...history.map((h) => h.resources));
  const maxMutTimeline = Math.max(5, ...history.map((h) => h.mutations ?? 0));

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

  const mutPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - ((h.mutations ?? 0) / maxMutTimeline) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const divPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - ((h.diversity ?? 0) / 100) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  // Phase 6: Genetic trajectory series normalized to 0..1 across trait limits
  const speedTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const norm = normalizeTrait(
        h.avgMovementSpeed ?? stats.averageGeneticTraits.movementSpeed,
        GENETIC_LIMITS.movementSpeed.min,
        GENETIC_LIMITS.movementSpeed.max
      );
      const y = chartHeight - norm * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const effTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const norm = normalizeTrait(
        h.avgEnergyEfficiency ?? stats.averageGeneticTraits.energyEfficiency,
        GENETIC_LIMITS.energyEfficiency.min,
        GENETIC_LIMITS.energyEfficiency.max
      );
      const y = chartHeight - norm * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const tolTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const norm = normalizeTrait(
        h.avgEnvironmentalTolerance ?? stats.averageGeneticTraits.environmentalTolerance,
        GENETIC_LIMITS.environmentalTolerance.min,
        GENETIC_LIMITS.environmentalTolerance.max
      );
      const y = chartHeight - norm * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const detTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const norm = normalizeTrait(
        h.avgDetectionRadius ?? stats.averageGeneticTraits.resourceDetectionRadius,
        GENETIC_LIMITS.resourceDetectionRadius.min,
        GENETIC_LIMITS.resourceDetectionRadius.max
      );
      const y = chartHeight - norm * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const fitnessTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - ((h.averageFitness ?? 50) / 100) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const survivalTrendPoints = history
    .map((h, i) => {
      const x = (i / Math.max(1, history.length - 1)) * chartWidth;
      const y = chartHeight - ((h.survivalRate ?? 100) / 100) * (chartHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const genEntries = Object.entries(stats.generationBreakdown || {})
    .map(([gen, count]) => ({ gen: Number(gen), count }))
    .sort((a, b) => a.gen - b.gen);

  const mutPerGenEntries = Object.entries(stats.mutationsPerGeneration || {})
    .map(([gen, count]) => ({ gen: Number(gen), count }))
    .sort((a, b) => a.gen - b.gen);
  const maxMutPerGen = Math.max(1, ...mutPerGenEntries.map((e) => e.count));

  const maxTraitMutCount = Math.max(
    1,
    ...ALL_GENETIC_TRAITS.map((t) => stats.mutationsByTrait?.[t] ?? 0)
  );

  const avg = stats.averageGeneticTraits;
  const base = stats.baselineGeneticTraits;

  const geneticRows = [
    {
      label: 'Movement Speed',
      current: avg.movementSpeed.toFixed(3),
      baseline: base.movementSpeed.toFixed(3),
      delta: formatDelta(avg.movementSpeed, base.movementSpeed),
    },
    {
      label: 'Energy Efficiency',
      current: avg.energyEfficiency.toFixed(3),
      baseline: base.energyEfficiency.toFixed(3),
      delta: formatDelta(avg.energyEfficiency, base.energyEfficiency),
    },
    {
      label: 'Detection Radius',
      current: `${avg.resourceDetectionRadius.toFixed(1)}px`,
      baseline: `${base.resourceDetectionRadius.toFixed(1)}px`,
      delta: formatDelta(avg.resourceDetectionRadius, base.resourceDetectionRadius),
    },
    {
      label: 'Exploration Tendency',
      current: `${Math.round(avg.explorationTendency * 100)}%`,
      baseline: `${Math.round(base.explorationTendency * 100)}%`,
      delta: formatDelta(avg.explorationTendency, base.explorationTendency),
    },
    {
      label: 'Curiosity',
      current: `${Math.round(avg.curiosity * 100)}%`,
      baseline: `${Math.round(base.curiosity * 100)}%`,
      delta: formatDelta(avg.curiosity, base.curiosity),
    },
    {
      label: 'Env Tolerance',
      current: `${Math.round(avg.environmentalTolerance * 100)}%`,
      baseline: `${Math.round(base.environmentalTolerance * 100)}%`,
      delta: formatDelta(avg.environmentalTolerance, base.environmentalTolerance),
    },
    {
      label: 'Lifespan Potential',
      current: `${avg.lifespanPotential}t`,
      baseline: `${base.lifespanPotential}t`,
      delta: formatDelta(avg.lifespanPotential, base.lifespanPotential),
    },
    {
      label: 'Reproduction Tendency',
      current: `${Math.round(avg.reproductionTendency * 100)}%`,
      baseline: `${Math.round(base.reproductionTendency * 100)}%`,
      delta: formatDelta(avg.reproductionTendency, base.reproductionTendency),
    },
  ];

  // Live trait histogram distributions across living population
  const activeHistogramTraits: GeneticTraitKey[] =
    histTraitGroup === 'core'
      ? ['movementSpeed', 'energyEfficiency', 'resourceDetectionRadius', 'lifespanPotential']
      : ['explorationTendency', 'curiosity', 'environmentalTolerance', 'reproductionTendency'];

  const traitDistributions = useMemo(() => {
    const binCount = 6;
    return activeHistogramTraits.map((trait) => {
      const meta = GENETIC_TRAIT_META[trait];
      const span = meta.max - meta.min;
      const bins = new Array(binCount).fill(0) as number[];

      for (let i = 0; i < organisms.length; i++) {
        const val = organisms[i].geneticProfile[trait];
        const norm = Math.max(0, Math.min(0.9999, (val - meta.min) / span));
        const idx = Math.floor(norm * binCount);
        bins[idx] += 1;
      }

      const maxBin = Math.max(1, ...bins);
      return {
        trait,
        meta,
        bins,
        maxBin,
      };
    });
  }, [organisms, activeHistogramTraits]);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            TELEMETRY, MUTATION & NATURAL SELECTION ANALYTICS
          </div>
          <h1 className="text-2xl font-bold text-white">Ecosystem & Evolutionary Analytics</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live simulation telemetry tracking environmental pressures, context-dependent fitness, generational selection, and trait shifts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <div className="bg-[#090d16] border border-[#1e293b] px-3.5 py-2 rounded-xl">
            <span className="text-slate-400">Temp: </span>
            <span className="text-cyan-400 font-bold">{stats.effectiveTemperature}°C</span>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] px-3.5 py-2 rounded-xl">
            <span className="text-slate-400">Scarcity: </span>
            <span className="text-amber-400 font-bold">{stats.foodScarcityIndex}%</span>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] px-3.5 py-2 rounded-xl">
            <span className="text-slate-400">Tick: </span>
            <span className="text-emerald-400 font-bold">#{stats.timeStep}</span>
          </div>
        </div>
      </div>

      {/* Ecosystem Summary Cards */}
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

      {/* Phase 6: Natural Selection KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0e1526] border border-cyan-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
            <span>AVERAGE CONTEXT FITNESS</span>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-white">
            {stats.averageFitness}
            <span className="text-sm text-slate-500"> / 100</span>
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Evaluated against live habitat pressures
          </div>
        </div>

        <div className="bg-[#0e1526] border border-emerald-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300">
            <span>OVERALL SURVIVAL RATE</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-emerald-400">
            {stats.overallSurvivalRate}%
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            {stats.totalPopulation} surviving of {stats.totalCreated} total
          </div>
        </div>

        <div className="bg-[#0e1526] border border-blue-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-blue-300">
            <span>REPRODUCTIVE SUCCESS</span>
            <Sparkles className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-blue-300">
            {stats.reproductiveSuccessRate}%
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Share of specimens producing offspring
          </div>
        </div>

        <div className="bg-[#0e1526] border border-amber-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
            <span>ENVIRONMENTAL STRESS</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-amber-300">
            {stats.environmentalStress}%
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Density: {stats.populationDensityRatio}% • Scarcity: {stats.foodScarcityIndex}%
          </div>
        </div>
      </div>

      {/* Phase 5: Mutation Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0e1526] border border-purple-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-purple-300">
            <span>TOTAL MUTATIONS</span>
            <Dna className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-white">{stats.totalMutations}</div>
          <div className="text-[10px] font-mono text-slate-400">
            Recorded genetic events across births
          </div>
        </div>

        <div className="bg-[#0e1526] border border-purple-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-purple-300">
            <span>MUTATION FREQUENCY</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-cyan-300">{stats.mutationFrequency}</div>
          <div className="text-[10px] font-mono text-slate-400">
            Avg mutated traits per birth
          </div>
        </div>

        <div className="bg-[#0e1526] border border-purple-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-purple-300">
            <span>AVG MUTATION MAGNITUDE</span>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-amber-300">
            {stats.averageMutationMagnitude}%
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Mean shift (% of valid trait span)
          </div>
        </div>

        <div className="bg-[#0e1526] border border-emerald-500/30 rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300">
            <span>GENETIC DIVERSITY INDEX</span>
            <GitBranch className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold font-mono text-emerald-400">
            {stats.geneticDiversityIndex}
            <span className="text-sm text-slate-500"> / 100</span>
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Normalized dispersion across 8 traits
          </div>
        </div>
      </div>

      {/* Phase 7.4: Ecosystem Stability, Biodiversity, Resilience & Extinction Monitoring */}
      <ResilienceAnalyticsSection stats={stats} />

      {/* Phase 6: Generational Selection Table */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Generational Selection & Survival Dynamics
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tracks population before vs. after selection, survival rate, reproductive success, and trait composition per generation.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {stats.generationSelection.length} generations tracked
          </span>
        </div>

        {stats.generationSelection.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-500">
            No generation selection records available.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                  <th className="py-2.5 pr-3">Gen</th>
                  <th className="py-2.5 pr-3">Before Sel.</th>
                  <th className="py-2.5 pr-3">After Sel.</th>
                  <th className="py-2.5 pr-3">Survival Rate</th>
                  <th className="py-2.5 pr-3">Repro Success</th>
                  <th className="py-2.5 pr-3">Avg Fitness</th>
                  <th className="py-2.5 pr-3">Compat / Gen.Fit</th>
                  <th className="py-2.5 pr-3">Avg Speed</th>
                  <th className="py-2.5 pr-3">Avg Eff.</th>
                  <th className="py-2.5 pr-3">Avg Tol.</th>
                  <th className="py-2.5 text-right">Avg Detect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {stats.generationSelection.map((g) => (
                  <tr key={g.generation} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-bold text-white">
                      Gen #{g.generation} {g.generation === 0 ? '(F0)' : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{g.populationBeforeSelection}</td>
                    <td className="py-2.5 pr-3 text-emerald-400 font-bold">{g.populationAfterSelection}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`font-semibold ${
                          g.survivalRate >= 70
                            ? 'text-emerald-400'
                            : g.survivalRate >= 40
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }`}
                      >
                        {g.survivalRate}%
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-blue-300">
                      {g.reproductiveSuccessCount} births ({g.reproductiveSuccessRate}%)
                    </td>
                    <td className="py-2.5 pr-3 text-cyan-300 font-bold">
                      {g.populationAfterSelection > 0 ? `${g.averageFitness}/100` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-emerald-300 font-semibold">
                      {g.populationAfterSelection > 0
                        ? `${g.averageCompatibility}% / ${g.averageGeneticAdaptation}%`
                        : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {g.populationAfterSelection > 0 ? g.averageMovementSpeed.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {g.populationAfterSelection > 0 ? g.averageEnergyEfficiency.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {g.populationAfterSelection > 0
                        ? `${Math.round(g.averageEnvironmentalTolerance * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-2.5 text-right text-slate-300">
                      {g.populationAfterSelection > 0 ? `${Math.round(g.averageDetectionRadius)}px` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Phase 6: Genetic Evolution Over Time & Fitness/Survival Trajectory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-emerald-400" />
              Genetic Trait Trajectory Over Time
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Speed
              </span>
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> Efficiency
              </span>
              <span className="flex items-center gap-1 text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Tolerance
              </span>
              <span className="flex items-center gap-1 text-purple-400">
                <span className="w-2 h-2 rounded-full bg-purple-400" /> Detection
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-52 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting trait evolution telemetry...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-52 overflow-visible">
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#10b981" strokeWidth="2.2" points={speedTrendPoints} />
                <polyline fill="none" stroke="#06b6d4" strokeWidth="2.2" points={effTrendPoints} />
                <polyline fill="none" stroke="#f59e0b" strokeWidth="2.2" points={tolTrendPoints} />
                <polyline fill="none" stroke="#a855f7" strokeWidth="2.2" points={detTrendPoints} />
              </svg>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            Normalized to valid trait ranges (0%–100% span) to reveal directional shifts under active selection pressures.
          </p>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Population Fitness & Survival Trajectory
            </h2>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> Avg Fitness
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Survival Rate
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-52 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting selection fitness telemetry...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-52 overflow-visible">
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#10b981" strokeWidth="2.2" strokeDasharray="5 3" points={survivalTrendPoints} />
                <polyline fill="none" stroke="#06b6d4" strokeWidth="2.5" points={fitnessTrendPoints} />
              </svg>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            Tracks mean context fitness (solid cyan) and cumulative cohort survival rate (dashed emerald).
          </p>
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

      {/* Mutation Timeline & Mutations Per Generation + Trait Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Generation-based Mutation Timeline */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" />
              Mutation & Genetic Diversity Timeline
            </h2>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-purple-300">
                <span className="w-2 h-2 rounded-full bg-purple-400" />
                Cumulative Mutations
              </span>
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Diversity (0-100)
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-44 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting live mutation telemetry...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-44 overflow-visible">
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#10b981" strokeWidth="2" strokeDasharray="5 3" points={divPoints} />
                <polyline fill="none" stroke="#a855f7" strokeWidth="2.5" points={mutPoints} />
              </svg>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Mutations Per Generation</span>
              <span>{mutPerGenEntries.length} active generations</span>
            </div>
            {mutPerGenEntries.length === 0 ? (
              <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 text-center text-xs font-mono text-slate-500">
                No generational mutations recorded yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {mutPerGenEntries.map(({ gen, count }) => {
                  const barPct = Math.round((count / maxMutPerGen) * 100);
                  return (
                    <div key={gen} className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5 space-y-1.5 font-mono">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-semibold">Gen #{gen}</span>
                        <span className="text-purple-400 font-bold">{count}</span>
                      </div>
                      <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-purple-500"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Mutation Distribution by Trait */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-purple-400" />
              Mutation Distribution by Trait
            </h2>
            <span className="text-xs font-mono text-purple-400">{stats.totalMutations} total</span>
          </div>

          <div className="space-y-2.5">
            {ALL_GENETIC_TRAITS.map((traitKey) => {
              const meta = GENETIC_TRAIT_META[traitKey];
              const count = stats.mutationsByTrait?.[traitKey] ?? 0;
              const share =
                stats.totalMutations > 0 ? Math.round((count / stats.totalMutations) * 100) : 0;
              const barWidth = stats.totalMutations > 0 ? Math.round((count / maxTraitMutCount) * 100) : 0;
              return (
                <div key={traitKey} className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-200">{meta.label}</span>
                    <span className="text-slate-400">
                      <span className="text-purple-300 font-bold">{count}</span> events ({share}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Population Trait Distribution Graphs */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              Live Population Trait Distribution Graphs
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time trait value histograms across the {organisms.length} living specimens.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-[#090d16] p-1 rounded-xl border border-[#1e293b] font-mono text-xs">
            <button
              onClick={() => setHistTraitGroup('core')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                histTraitGroup === 'core'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Speed / Efficiency / Vision / Lifespan
            </button>
            <button
              onClick={() => setHistTraitGroup('behavioral')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                histTraitGroup === 'behavioral'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Exploration / Curiosity / Tolerance / Repro
            </button>
          </div>
        </div>

        {organisms.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-500">
            No living organisms available to chart trait distributions.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {traitDistributions.map(({ trait, meta, bins, maxBin }) => (
              <div
                key={trait}
                className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-200 font-semibold">{meta.label}</span>
                  <span className="text-slate-500 text-[10px]">
                    {meta.min}–{meta.max}
                    {meta.unit}
                  </span>
                </div>
                <div className="h-24 flex items-end gap-1.5 pt-2">
                  {bins.map((count, idx) => {
                    const heightPct = Math.round((count / maxBin) * 100);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                        <span className="text-[9px] font-mono text-slate-500">
                          {count > 0 ? count : ''}
                        </span>
                        <div className="w-full bg-slate-900 rounded-t h-16 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-cyan-500/80 rounded-t transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[9px] font-mono text-slate-500 border-t border-[#1e293b] pt-1.5">
                  <span>Low ({formatTraitVal(trait, meta.min)})</span>
                  <span>High ({formatTraitVal(trait, meta.max)})</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Generational Distribution & Average Genetic Traits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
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
                {geneticRows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 pr-3 text-slate-300">{row.label}</td>
                    <td className="py-2 pr-3 text-white font-semibold">{row.current}</td>
                    <td className="py-2 pr-3 text-slate-400">{row.baseline}</td>
                    <td
                      className={`py-2 text-right font-semibold ${
                        row.delta.startsWith('+')
                          ? 'text-emerald-400'
                          : row.delta.startsWith('-')
                          ? 'text-amber-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {row.delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Phase 6: Selection History Log & Individual Event Inspector */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Natural Selection History & Event Inspector
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Inspect recorded survival outcomes, reproductive events, environmental snapshots, and fitness evaluations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 bg-[#090d16] p-1 rounded-xl border border-[#1e293b] font-mono text-xs">
            {(['all', 'Selected Out', 'Reproduced', 'Survived'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setSelectionFilter(filter)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  selectionFilter === filter
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {filter === 'all' ? `All (${selectionHistory.length})` : filter}
              </button>
            ))}
          </div>
        </div>

        {filteredSelectionHistory.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-500">
            No matching selection events recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#090d16] border border-[#1e293b] rounded-xl overflow-hidden">
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-xs font-mono">
                  <thead className="sticky top-0 bg-[#0d1424] border-b border-[#1e293b]">
                    <tr className="text-slate-500 text-left">
                      <th className="py-2.5 px-3">Tick</th>
                      <th className="py-2.5 px-3">Organism</th>
                      <th className="py-2.5 px-3">Fitness</th>
                      <th className="py-2.5 px-3">Survival</th>
                      <th className="py-2.5 px-3 text-right">Reproduction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]/60">
                    {filteredSelectionHistory.map((ev) => {
                      const isSelected = selectedSelectionEvent?.id === ev.id;
                      return (
                        <tr
                          key={ev.id}
                          onClick={() => setSelectedSelectionId(ev.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-amber-500/15' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-400">#{ev.tick}</td>
                          <td className="py-2 px-3">
                            <span className="text-white font-semibold">{ev.organismName}</span>{' '}
                            <span className="text-slate-500">(G{ev.generation})</span>
                          </td>
                          <td className="py-2 px-3 text-cyan-300 font-bold">
                            {ev.fitnessEvaluation}/100
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={
                                ev.survivalOutcome === 'Selected Out'
                                  ? 'text-red-400 font-semibold'
                                  : ev.survivalOutcome === 'Thriving'
                                  ? 'text-emerald-400 font-semibold'
                                  : 'text-cyan-300'
                              }
                            >
                              {ev.survivalOutcome}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={
                                ev.reproductiveOutcome === 'Reproduced'
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                              }
                            >
                              {ev.reproductiveOutcome}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedSelectionEvent && (
              <div className="bg-[#090d16] border border-amber-500/30 rounded-xl p-4 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-[#1e293b] pb-2.5">
                  <span className="text-amber-300 font-bold">SELECTION INSPECTOR</span>
                  <span className="text-[10px] text-slate-400">{selectedSelectionEvent.timestamp}</span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Organism ID:</span>
                    <span className="text-slate-300">{selectedSelectionEvent.organismId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Specimen:</span>
                    <span className="text-white font-semibold">
                      {selectedSelectionEvent.organismName} (Gen #{selectedSelectionEvent.generation})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fitness Eval:</span>
                    <span className="text-cyan-400 font-bold">
                      {selectedSelectionEvent.fitnessEvaluation} / 100
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Survival Outcome:</span>
                    <span
                      className={
                        selectedSelectionEvent.survivalOutcome === 'Selected Out'
                          ? 'text-red-400 font-bold'
                          : 'text-emerald-400 font-bold'
                      }
                    >
                      {selectedSelectionEvent.survivalOutcome}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reproductive:</span>
                    <span className="text-blue-300">
                      {selectedSelectionEvent.reproductiveOutcome} ({selectedSelectionEvent.offspringCount})
                    </span>
                  </div>
                </div>

                <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg p-3 space-y-1">
                  <div className="text-[10px] text-slate-500 uppercase">Environmental Snapshot</div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Temp / Toxicity:</span>
                    <span className="text-white">
                      {selectedSelectionEvent.environmentConditions.effectiveTemperature}°C /{' '}
                      {selectedSelectionEvent.environmentConditions.toxicity}%
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Scarcity / Density:</span>
                    <span className="text-white">
                      {Math.round(selectedSelectionEvent.environmentConditions.foodScarcity * 100)}% /{' '}
                      {Math.round(selectedSelectionEvent.environmentConditions.populationDensity * 100)}%
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Stability / Intensity:</span>
                    <span className="text-white">
                      {Math.round(selectedSelectionEvent.environmentConditions.environmentalStability * 100)}% /{' '}
                      {selectedSelectionEvent.environmentConditions.selectionIntensity.toFixed(1)}x
                    </span>
                  </div>
                  <div className="pt-1 border-t border-[#1e293b] text-[10px] text-amber-300">
                    Cause: {selectedSelectionEvent.cause}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Genetic Comparison Interface: Parents vs Inherited vs Offspring */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Microscope className="w-4 h-4 text-cyan-400" />
              Parent–Offspring Genetic Comparison Interface
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare parental profiles against pre-mutation inherited values and final mutated offspring traits.
            </p>
          </div>
          {birthHistory.length > 0 && (
            <select
              value={selectedBirth?.id ?? ''}
              onChange={(e) => setSelectedBirthId(e.target.value)}
              className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {birthHistory.slice(0, 30).map((b) => (
                <option key={b.id} value={b.id}>
                  #{b.tick} • {b.offspringName} (Gen {b.generation}) — {b.mutationCount} mutations
                </option>
              ))}
            </select>
          )}
        </div>

        {!selectedBirth ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-500">
            No births recorded yet. Organisms will reproduce once they reach maturity age with sufficient energy.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#090d16] border border-[#1e293b] rounded-xl p-3.5 text-xs font-mono">
              <div>
                <span className="text-slate-500">Offspring: </span>
                <span className="text-emerald-400 font-bold">{selectedBirth.offspringName}</span>{' '}
                <span className="text-slate-400">({selectedBirth.offspringId})</span>
              </div>
              <div>
                <span className="text-slate-500">Parents: </span>
                <span className="text-cyan-300">
                  {selectedBirth.parentNames[0]} × {selectedBirth.parentNames[1]}
                </span>
              </div>
              <div className="md:text-right">
                <span className="text-slate-500">Gen #{selectedBirth.generation} • </span>
                <span className={selectedBirth.mutationCount > 0 ? 'text-purple-400 font-bold' : 'text-slate-400'}>
                  {selectedBirth.mutationCount} mutated trait{selectedBirth.mutationCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-slate-500 border-b border-[#1e293b] text-left">
                    <th className="py-2 pr-3">Genetic Trait</th>
                    <th className="py-2 pr-3">{selectedBirth.parentNames[0]}</th>
                    <th className="py-2 pr-3">{selectedBirth.parentNames[1]}</th>
                    <th className="py-2 pr-3">Inherited (Pre-Mut)</th>
                    <th className="py-2 pr-3">Offspring (Final)</th>
                    <th className="py-2 text-right">Mutation Δ (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]/60">
                  {ALL_GENETIC_TRAITS.map((trait) => {
                    const meta = GENETIC_TRAIT_META[trait];
                    const pA = selectedBirth.parentATraits[trait];
                    const pB = selectedBirth.parentBTraits[trait];
                    const inh = selectedBirth.inheritedTraits[trait];
                    const child = selectedBirth.offspringTraits[trait];
                    const isMutated = selectedBirth.mutatedTraits.includes(trait);
                    const pct = inh !== 0 ? ((child - inh) / inh) * 100 : 0;
                    const roundedPct = Math.round(pct * 100) / 100;
                    const deltaLabel =
                      !isMutated
                        ? '0% (Unmutated)'
                        : `${roundedPct > 0 ? '+' : ''}${roundedPct}%`;

                    return (
                      <tr
                        key={trait}
                        className={isMutated ? 'bg-purple-500/10' : ''}
                      >
                        <td className="py-2.5 pr-3 font-semibold text-slate-200 flex items-center gap-2">
                          <span>{meta.label}</span>
                          {isMutated && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[9px]">
                              MUTATED
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-400">{formatTraitVal(trait, pA)}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{formatTraitVal(trait, pB)}</td>
                        <td className="py-2.5 pr-3 text-cyan-300">{formatTraitVal(trait, inh)}</td>
                        <td className={`py-2.5 pr-3 font-bold ${isMutated ? 'text-purple-300' : 'text-white'}`}>
                          {formatTraitVal(trait, child)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold ${
                            !isMutated
                              ? 'text-slate-500'
                              : roundedPct > 0
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {deltaLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Mutation History Log & Individual Event Inspector */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-purple-400" />
              Mutation History & Event Inspector
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any recorded mutation event to inspect complete lineage, trait values, and magnitude.
            </p>
          </div>
          <span className="text-xs font-mono text-purple-300">
            {mutationHistory.length} recent events
          </span>
        </div>

        {mutationHistory.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-500">
            No mutation events recorded yet. Increase mutation probability in Research Lab or wait for reproduction.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#090d16] border border-[#1e293b] rounded-xl overflow-hidden">
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-xs font-mono">
                  <thead className="sticky top-0 bg-[#0d1424] border-b border-[#1e293b]">
                    <tr className="text-slate-500 text-left">
                      <th className="py-2.5 px-3">Tick</th>
                      <th className="py-2.5 px-3">Organism</th>
                      <th className="py-2.5 px-3">Trait</th>
                      <th className="py-2.5 px-3">Prev → New</th>
                      <th className="py-2.5 px-3 text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]/60">
                    {mutationHistory.map((m) => {
                      const isSelected = selectedMutation?.id === m.id;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => setSelectedMutationId(m.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-purple-500/15'
                              : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-400">#{m.tick}</td>
                          <td className="py-2 px-3">
                            <span className="text-white font-semibold">{m.organismName}</span>{' '}
                            <span className="text-slate-500">(G{m.generation})</span>
                          </td>
                          <td className="py-2 px-3 text-purple-300">{m.traitLabel}</td>
                          <td className="py-2 px-3 text-slate-300">
                            {formatTraitVal(m.trait, m.previousValue)} →{' '}
                            <span className="text-white font-bold">
                              {formatTraitVal(m.trait, m.newValue)}
                            </span>
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-semibold ${
                              m.percentChange >= 0 ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {m.percentChange >= 0 ? `+${m.percentChange}%` : `${m.percentChange}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedMutation && (
              <div className="bg-[#090d16] border border-purple-500/30 rounded-xl p-4 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-[#1e293b] pb-2.5">
                  <span className="text-purple-300 font-bold">MUTATION INSPECTOR</span>
                  <span className="text-[10px] text-slate-400">{selectedMutation.timestamp}</span>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mutation ID:</span>
                    <span className="text-slate-200">{selectedMutation.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Organism:</span>
                    <span className="text-emerald-400 font-semibold">
                      {selectedMutation.organismName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Organism ID:</span>
                    <span className="text-slate-300">{selectedMutation.organismId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Generation:</span>
                    <span className="text-blue-300">Gen #{selectedMutation.generation}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 shrink-0">Parent IDs:</span>
                    <span className="text-cyan-300 text-right truncate">
                      {selectedMutation.parentIds[0]}, {selectedMutation.parentIds[1]}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Trait Affected:</span>
                    <span className="text-purple-300 font-bold">{selectedMutation.traitLabel}</span>
                  </div>
                </div>

                <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Previous Value:</span>
                    <span className="text-slate-300">
                      {formatTraitVal(selectedMutation.trait, selectedMutation.previousValue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">New Value:</span>
                    <span className="text-white font-bold">
                      {formatTraitVal(selectedMutation.trait, selectedMutation.newValue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Magnitude (|Δ|):</span>
                    <span className="text-amber-300 font-semibold">
                      {formatTraitVal(selectedMutation.trait, selectedMutation.magnitude)} (
                      {selectedMutation.normalizedMagnitude}% span)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Relative Shift:</span>
                    <span
                      className={
                        selectedMutation.percentChange >= 0 ? 'text-emerald-400' : 'text-amber-400'
                      }
                    >
                      {selectedMutation.percentChange >= 0
                        ? `+${selectedMutation.percentChange}%`
                        : `${selectedMutation.percentChange}%`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sim Tick:</span>
                    <span className="text-slate-300">#{selectedMutation.tick}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
