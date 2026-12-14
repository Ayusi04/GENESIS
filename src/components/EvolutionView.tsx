import React, { useEffect, useMemo, useState } from 'react';
import {
  BirthRecord,
  EvolutionaryMilestoneCategory,
  GeneticTraitKey,
  MutationEvent,
  Organism,
  SimulationStats,
  SpeciesType,
} from '../types/simulation';
import { ALL_GENETIC_TRAITS, GENETIC_TRAIT_META } from '../simulation/mutation';
import { filterEvolutionTimeline } from '../simulation/evolution';
import { getSpeciesColor } from '../simulation/engine';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Dna,
  GitBranch,
  History,
  Info,
  Microscope,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';

interface EvolutionViewProps {
  stats: SimulationStats;
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  organisms: Organism[];
}

const ALL_SPECIES: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

const TIMELINE_CATEGORIES: { id: EvolutionaryMilestoneCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Events' },
  { id: 'generation', label: 'Generations' },
  { id: 'mutation', label: 'Mutations' },
  { id: 'trait-shift', label: 'Trait Shifts' },
  { id: 'diversity', label: 'Diversity' },
  { id: 'extinction', label: 'Extinctions' },
];

function formatTraitVal(key: GeneticTraitKey, val: number): string {
  const meta = GENETIC_TRAIT_META[key];
  return `${val.toFixed(meta.decimals)}${meta.unit ? meta.unit : ''}`;
}

export const EvolutionView: React.FC<EvolutionViewProps> = ({
  stats,
  birthHistory,
  mutationHistory,
  organisms,
}) => {
  const evo = stats.evolution;
  const generations = evo.generations;
  const history = stats.history || [];

  const [timelineFilter, setTimelineFilter] = useState<EvolutionaryMilestoneCategory | 'all'>('all');
  const [selectedGenNumber, setSelectedGenNumber] = useState<number>(0);
  const [selectedTrait, setSelectedTrait] = useState<GeneticTraitKey>('environmentalTolerance');
  const [visibleSpecies, setVisibleSpecies] = useState<Record<SpeciesType, boolean>>({
    'Photovore Alpha': true,
    'Omnivore Beta': true,
    'Apex Carnivore': true,
    'Drifter Stalker': true,
  });
  const [speciesViewMode, setSpeciesViewMode] = useState<'overview' | 'traits'>('overview');

  useEffect(() => {
    if (generations.length === 0) {
      setSelectedGenNumber(0);
      return;
    }
    if (!generations.some((g) => g.generation === selectedGenNumber)) {
      setSelectedGenNumber(generations[generations.length - 1].generation);
    }
  }, [generations, selectedGenNumber]);

  const filteredMilestones = useMemo(
    () => filterEvolutionTimeline(evo.timeline, timelineFilter),
    [evo.timeline, timelineFilter]
  );

  const selectedGenSnapshot = useMemo(
    () =>
      generations.find((g) => g.generation === selectedGenNumber) ??
      generations[generations.length - 1] ??
      null,
    [generations, selectedGenNumber]
  );

  const genSelectionMap = useMemo(() => {
    const map = new Map<number, (typeof stats.generationSelection)[number]>();
    for (let i = 0; i < stats.generationSelection.length; i++) {
      map.set(stats.generationSelection[i].generation, stats.generationSelection[i]);
    }
    return map;
  }, [stats.generationSelection]);

  const selectedTraitStats = useMemo(
    () =>
      evo.traitAnalytics.find((t) => t.trait === selectedTrait) ?? evo.traitAnalytics[0] ?? null,
    [evo.traitAnalytics, selectedTrait]
  );

  const significantMutationEvents = useMemo(
    () => mutationHistory.filter((m) => m.normalizedMagnitude >= 15),
    [mutationHistory]
  );

  // Trait Trajectory SVG geometry (Mean +- 1 SD across observed generations)
  const traitChartW = 660;
  const traitChartH = 210;
  const traitSeries = useMemo(() => {
    if (!selectedTraitStats || generations.length === 0) {
      return {
        meanPoints: '',
        bandPolygon: '',
        baselineY: traitChartH / 2,
        dots: [] as { x: number; y: number; gen: number; mean: number; std: number }[],
      };
    }
    const meta = GENETIC_TRAIT_META[selectedTraitStats.trait];
    const span = Math.max(1e-6, meta.max - meta.min);
    const padX = 24;
    const padY = 18;
    const usableW = traitChartW - padX * 2;
    const usableH = traitChartH - padY * 2;

    const toY = (val: number) => {
      const norm = Math.max(0, Math.min(1, (val - meta.min) / span));
      return padY + (1 - norm) * usableH;
    };

    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    const meanPts: string[] = [];
    const dots: { x: number; y: number; gen: number; mean: number; std: number }[] = [];

    for (let i = 0; i < generations.length; i++) {
      const g = generations[i];
      const x =
        generations.length === 1
          ? traitChartW / 2
          : padX + (i / (generations.length - 1)) * usableW;
      const mean = g.meanTraits[selectedTraitStats.trait];
      const std = g.stdTraits[selectedTraitStats.trait];
      const yMean = toY(mean);
      const yUpper = toY(mean + std);
      const yLower = toY(mean - std);
      meanPts.push(`${x},${yMean}`);
      upperPts.push(`${x},${yUpper}`);
      lowerPts.unshift(`${x},${yLower}`);
      dots.push({ x, y: yMean, gen: g.generation, mean, std });
    }

    return {
      meanPoints: meanPts.join(' '),
      bandPolygon: generations.length >= 2 ? [...upperPts, ...lowerPts].join(' ') : '',
      baselineY: toY(selectedTraitStats.baselineMean),
      dots,
    };
  }, [generations, selectedTraitStats]);

  // Population & Diversity History SVG geometry reusing stats.history
  const histChartW = 660;
  const histChartH = 195;
  const maxHistPop = Math.max(10, ...history.map((h) => h.population));
  const maxHistMut = Math.max(4, ...history.map((h) => h.mutations));

  const buildHistPoints = (getter: (h: (typeof history)[number]) => number, maxVal: number) =>
    history
      .map((h, i) => {
        const x = history.length === 1 ? histChartW / 2 : (i / (history.length - 1)) * histChartW;
        const y = histChartH - (getter(h) / Math.max(1, maxVal)) * (histChartH - 28) - 14;
        return `${x},${y}`;
      })
      .join(' ');

  const totalPopLine = buildHistPoints((h) => h.population, maxHistPop);
  const diversityLine = buildHistPoints((h) => h.diversity, 100);
  const mutationLine = buildHistPoints((h) => h.mutations, maxHistMut);

  const toggleSpecies = (sp: SpeciesType) => {
    setVisibleSpecies((prev) => ({ ...prev, [sp]: !prev[sp] }));
  };

  const maxMutByTrait = Math.max(
    1,
    ...ALL_GENETIC_TRAITS.map((k) => stats.mutationsByTrait?.[k] ?? 0)
  );
  const maxGenMutRate = Math.max(0.5, ...generations.map((g) => g.mutationRatePerBirth));

  const activeSpeciesList = evo.speciesComparison.filter((s) => visibleSpecies[s.species]);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Dna className="w-4 h-4" />
            </div>
            <h1 className="text-lg font-mono font-bold text-slate-100 tracking-wide">
              EVOLUTIONARY INTELLIGENCE DASHBOARD
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 border border-purple-500/30 text-purple-300">
              PHASE 8.1 • EMPIRICAL RECORDS
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1.5">
            Cohort-preserved generational analytics, trait distribution shifts, species divergence,
            and mutation telemetry computed directly from simulation history at tick #{stats.timeStep}.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Observed Gens</div>
            <div className="text-lg font-mono font-bold text-emerald-400">
              {evo.totalObservedGenerations}
              <span className="text-[11px] text-slate-500 ml-1">max #{stats.maxGeneration}</span>
            </div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Sig. Mutations</div>
            <div className="text-lg font-mono font-bold text-purple-400">
              {evo.significantMutationCount}
              <span className="text-[11px] text-slate-500 ml-1">/ {stats.totalMutations}</span>
            </div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Mut / Birth</div>
            <div className="text-lg font-mono font-bold text-cyan-400">
              {evo.meanMutationRatePerBirth.toFixed(2)}
              <span className="text-[11px] text-slate-500 ml-1">({stats.totalBirths}b)</span>
            </div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-mono text-slate-400 uppercase">Gen. Diversity</div>
            <div className="text-lg font-mono font-bold text-amber-400">
              {stats.geneticDiversityIndex}
              <span className="text-[11px] text-slate-500 ml-1">/ 100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Evolutionary Timeline & Generation Scrubber */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Evolutionary Timeline
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                ({filteredMilestones.length} recorded)
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {TIMELINE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setTimelineFilter(cat.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-mono transition-colors ${
                    timelineFilter === cat.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#090d16] text-slate-400 border border-[#1e293b] hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {filteredMilestones.length === 0 ? (
              <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-400">
                No {timelineFilter === 'all' ? '' : `${timelineFilter} `}milestones recorded yet.
                Allow simulation ticks and reproductions to accumulate authentic evolutionary records.
              </div>
            ) : (
              filteredMilestones.map((ms) => {
                const badgeTone =
                  ms.category === 'extinction'
                    ? 'bg-red-500/15 text-red-300 border-red-500/30'
                    : ms.category === 'mutation'
                    ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                    : ms.category === 'trait-shift'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                    : ms.category === 'diversity'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

                return (
                  <div
                    key={ms.id}
                    className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${badgeTone}`}>
                          {ms.category.toUpperCase()}
                        </span>
                        <span className="text-xs font-mono font-semibold text-slate-100">
                          {ms.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                            ms.evidenceType === 'Observed Event'
                              ? 'bg-slate-800 text-slate-300 border-slate-700'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {ms.evidenceType}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          t#{ms.tick}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{ms.description}</p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                      <span>Scope: {ms.species}</span>
                      <span className="text-slate-300">{ms.metricBadge}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Interactive Generation Inspector / Scrubber */}
        <div className="lg:col-span-5 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                  Generation Scrubber
                </h2>
              </div>
              <span className="text-xs font-mono text-cyan-300">
                {selectedGenSnapshot ? `Gen #${selectedGenSnapshot.generation}` : 'No Data'}
              </span>
            </div>

            {generations.length > 0 && selectedGenSnapshot ? (
              <>
                <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 mb-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                    <span>Gen #0</span>
                    <span>First seen at tick #{selectedGenSnapshot.firstObservedTick}</span>
                    <span>Gen #{generations[generations.length - 1].generation}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, generations.length - 1)}
                    value={Math.max(
                      0,
                      generations.findIndex((g) => g.generation === selectedGenSnapshot.generation)
                    )}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      if (generations[idx]) setSelectedGenNumber(generations[idx].generation);
                    }}
                    disabled={generations.length <= 1}
                    className="w-full accent-cyan-400 cursor-pointer disabled:opacity-40"
                  />
                  <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                    <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                      <div className="text-[9px] font-mono text-slate-400">ENTERED</div>
                      <div className="text-sm font-mono font-bold text-slate-100">
                        {selectedGenSnapshot.totalEntered}
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                      <div className="text-[9px] font-mono text-slate-400">LIVING</div>
                      <div className="text-sm font-mono font-bold text-emerald-400">
                        {selectedGenSnapshot.livingCount}
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                      <div className="text-[9px] font-mono text-slate-400">MUTATIONS</div>
                      <div className="text-sm font-mono font-bold text-purple-400">
                        {selectedGenSnapshot.mutationEventsCount}
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                      <div className="text-[9px] font-mono text-slate-400">SIG. MUT</div>
                      <div className="text-sm font-mono font-bold text-amber-400">
                        {selectedGenSnapshot.significantMutationCount}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-400 uppercase mb-1">
                    Cohort Inherited Trait Means (μ ± σ)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ALL_GENETIC_TRAITS.map((key) => {
                      const meta = GENETIC_TRAIT_META[key];
                      const mean = selectedGenSnapshot.meanTraits[key];
                      const std = selectedGenSnapshot.stdTraits[key];
                      const gen0Mean = generations[0]?.meanTraits[key] ?? mean;
                      const span = Math.max(1e-6, meta.max - meta.min);
                      const deltaPct = ((mean - gen0Mean) / span) * 100;
                      return (
                        <div
                          key={key}
                          className="bg-[#090d16] border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]">
                              {meta.label}
                            </div>
                            <div className="text-xs font-mono font-semibold text-slate-100">
                              {formatTraitVal(key, mean)}
                              <span className="text-[10px] text-slate-500 ml-1">±{std}</span>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-mono ${
                              Math.abs(deltaPct) < 0.5
                                ? 'text-slate-500'
                                : deltaPct > 0
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {deltaPct >= 0 ? '+' : ''}
                            {deltaPct.toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-xs font-mono text-slate-400 text-center">
                No generation cohorts recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Trait Evolution Analytics */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Microscope className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Trait Evolution Analytics Across Generations
              </h2>
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              Mean trait trajectories (μ ± 1σ dispersion), phenotypic band frequencies vs Gen #0,
              and Pearson correlation (r) with generation index.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_GENETIC_TRAITS.map((key) => (
              <button
                key={key}
                onClick={() => setSelectedTrait(key)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-colors ${
                  selectedTrait === key
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-[#090d16] text-slate-400 border border-[#1e293b] hover:text-slate-200'
                }`}
              >
                {GENETIC_TRAIT_META[key].label}
              </button>
            ))}
          </div>
        </div>

        {selectedTraitStats && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* SVG Trajectory Chart */}
            <div className="lg:col-span-7 bg-[#090d16] border border-[#1e293b] rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-xs font-mono text-slate-200 font-semibold">
                  {selectedTraitStats.label} — Generational Mean (μ) & Spread (μ ± σ)
                </div>
                <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400">
                  <span>
                    Range: {selectedTraitStats.min}–{selectedTraitStats.max}
                    {selectedTraitStats.unit}
                  </span>
                  <span>
                    Pearson r:{' '}
                    <strong className="text-cyan-300">
                      {selectedTraitStats.timeCorrelationR !== null
                        ? selectedTraitStats.timeCorrelationR
                        : 'N/A (<2 gens)'}
                    </strong>
                  </span>
                </div>
              </div>

              {generations.length === 0 ? (
                <div className="h-[210px] flex items-center justify-center text-xs font-mono text-slate-500">
                  No trait observations available.
                </div>
              ) : (
                <svg
                  viewBox={`0 0 ${traitChartW} ${traitChartH}`}
                  className="w-full h-[210px] overflow-visible"
                >
                  {/* Baseline Gen 0 reference line */}
                  <line
                    x1={20}
                    y1={traitSeries.baselineY}
                    x2={traitChartW - 20}
                    y2={traitSeries.baselineY}
                    stroke="#475569"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {/* +- 1 SD shaded envelope */}
                  {traitSeries.bandPolygon && (
                    <polygon
                      points={traitSeries.bandPolygon}
                      fill="rgba(34, 211, 238, 0.14)"
                    />
                  )}
                  {/* Mean trajectory */}
                  {generations.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                      points={traitSeries.meanPoints}
                    />
                  )}
                  {/* Data vertices */}
                  {traitSeries.dots.map((d) => (
                    <g key={d.gen}>
                      <circle cx={d.x} cy={d.y} r={4} fill="#22d3ee" stroke="#090d16" strokeWidth={1.5} />
                      <text
                        x={d.x}
                        y={traitChartH - 2}
                        textAnchor="middle"
                        className="fill-slate-500 text-[9px] font-mono"
                      >
                        G{d.gen}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-2">
                <span>Dashed line: Gen #0 baseline ({formatTraitVal(selectedTraitStats.trait, selectedTraitStats.baselineMean)})</span>
                <span>Shaded envelope: ±1σ phenotypic dispersion</span>
              </div>
            </div>

            {/* Distribution Band Frequencies & Trait Summary */}
            <div className="lg:col-span-5 bg-[#090d16] border border-[#1e293b] rounded-xl p-4 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-semibold text-slate-200">
                    Phenotypic Band Frequencies
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 border border-slate-700 text-slate-300">
                    {selectedTraitStats.selectionPattern}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400 mb-3">
                  Share of {organisms.length} living organisms across Low / Mid / High thirds of the
                  valid trait range vs Gen #0 baseline.
                </p>

                <div className="space-y-2.5">
                  {[
                    {
                      label: 'Low Band (Bottom 1/3)',
                      value: selectedTraitStats.lowBandShare,
                      color: 'bg-rose-400',
                    },
                    {
                      label: 'Mid Band (Middle 1/3)',
                      value: selectedTraitStats.midBandShare,
                      color: 'bg-amber-400',
                    },
                    {
                      label: 'High Band (Upper 1/3)',
                      value: selectedTraitStats.highBandShare,
                      color: 'bg-emerald-400',
                    },
                  ].map((band) => (
                    <div key={band.label}>
                      <div className="flex justify-between text-[11px] font-mono mb-1">
                        <span className="text-slate-300">{band.label}</span>
                        <span className="text-slate-200">{band.value.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${band.color} transition-all`}
                          style={{ width: `${Math.min(100, band.value)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#1e293b]">
                <div className="bg-[#0e1526] rounded-lg p-2.5 border border-[#1e293b]">
                  <div className="text-[10px] font-mono text-slate-400">Mean Shift vs Gen #0</div>
                  <div
                    className={`text-sm font-mono font-bold ${
                      selectedTraitStats.meanShiftPercentOfSpan >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {selectedTraitStats.meanShiftPercentOfSpan >= 0 ? '+' : ''}
                    {selectedTraitStats.meanShiftPercentOfSpan.toFixed(2)}% span
                  </div>
                </div>
                <div className="bg-[#0e1526] rounded-lg p-2.5 border border-[#1e293b]">
                  <div className="text-[10px] font-mono text-slate-400">Variability (σ) Change</div>
                  <div className="text-sm font-mono font-bold text-cyan-300">
                    {selectedTraitStats.variabilityChangePct >= 0 ? '+' : ''}
                    {selectedTraitStats.variabilityChangePct.toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[#0e1526] rounded-lg p-2.5 border border-[#1e293b]">
                  <div className="text-[10px] font-mono text-slate-400">High-Band Shift</div>
                  <div className="text-sm font-mono font-bold text-slate-100">
                    {selectedTraitStats.highBandShiftPct >= 0 ? '+' : ''}
                    {selectedTraitStats.highBandShiftPct.toFixed(1)} pts
                  </div>
                </div>
                <div className="bg-[#0e1526] rounded-lg p-2.5 border border-[#1e293b]">
                  <div className="text-[10px] font-mono text-slate-400">Live Mean ± σ</div>
                  <div className="text-sm font-mono font-bold text-slate-100">
                    {formatTraitVal(selectedTraitStats.trait, selectedTraitStats.currentMean)} ±
                    {selectedTraitStats.currentStd}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 8-Trait Summary Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1e293b] text-[10px] text-slate-400 uppercase">
                <th className="py-2 pr-3">Trait</th>
                <th className="py-2 px-3">Gen #0 Mean ± σ</th>
                <th className="py-2 px-3">Live Mean ± σ</th>
                <th className="py-2 px-3">Mean Shift</th>
                <th className="py-2 px-3">σ Change</th>
                <th className="py-2 px-3">High Band (vs G0)</th>
                <th className="py-2 px-3">Pearson r</th>
                <th className="py-2 pl-3">Observed Pattern</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e293b]/60">
              {evo.traitAnalytics.map((t) => (
                <tr
                  key={t.trait}
                  onClick={() => setSelectedTrait(t.trait)}
                  className={`cursor-pointer transition-colors ${
                    selectedTrait === t.trait ? 'bg-cyan-500/10' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <td className="py-2 pr-3 text-slate-100 font-semibold">{t.label}</td>
                  <td className="py-2 px-3 text-slate-400">
                    {formatTraitVal(t.trait, t.baselineMean)} ± {t.baselineStd}
                  </td>
                  <td className="py-2 px-3 text-slate-200">
                    {formatTraitVal(t.trait, t.currentMean)} ± {t.currentStd}
                  </td>
                  <td
                    className={`py-2 px-3 ${
                      Math.abs(t.meanShiftPercentOfSpan) < 1
                        ? 'text-slate-400'
                        : t.meanShiftPercentOfSpan > 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {t.meanShiftPercentOfSpan >= 0 ? '+' : ''}
                    {t.meanShiftPercentOfSpan.toFixed(1)}%
                  </td>
                  <td className="py-2 px-3 text-slate-300">
                    {t.variabilityChangePct >= 0 ? '+' : ''}
                    {t.variabilityChangePct.toFixed(1)}%
                  </td>
                  <td className="py-2 px-3 text-slate-300">
                    {t.highBandShare.toFixed(1)}% ({t.highBandShiftPct >= 0 ? '+' : ''}
                    {t.highBandShiftPct.toFixed(1)})
                  </td>
                  <td className="py-2 px-3 text-cyan-300">
                    {t.timeCorrelationR !== null ? t.timeCorrelationR : 'N/A'}
                  </td>
                  <td className="py-2 pl-3">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-[#090d16] border border-[#1e293b] text-slate-300">
                      {t.selectionPattern}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Mutation Frequency Visualization & Population History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mutation Frequency Visualization */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Mutation Frequency & Load
              </h2>
            </div>
            <span className="text-[11px] font-mono text-purple-300">
              Avg Mag: {stats.averageMutationMagnitude.toFixed(1)}% span
            </span>
          </div>

          {/* Per-generation mutation rate bars */}
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 mb-2">
              Mutations per Birth & Significant Mutations (≥15% span) by Generation
            </div>
            {generations.length <= 1 && stats.totalBirths === 0 ? (
              <div className="py-6 text-center text-xs font-mono text-slate-500">
                No offspring births yet — mutation frequency begins at Generation #1.
              </div>
            ) : (
              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                {generations
                  .filter((g) => g.birthsInGen > 0 || g.mutationEventsCount > 0)
                  .map((g) => (
                    <div key={g.generation} className="flex items-center gap-3 text-[11px] font-mono">
                      <span className="w-10 text-slate-400 shrink-0">Gen #{g.generation}</span>
                      <div className="flex-1 h-2.5 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-purple-500 rounded-full"
                          style={{
                            width: `${Math.min(100, (g.mutationRatePerBirth / maxGenMutRate) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="w-28 text-right text-slate-300 shrink-0">
                        {g.mutationRatePerBirth.toFixed(2)}/b ({g.significantMutationCount} sig)
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Per-trait mutation distribution */}
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 mb-2">
              Observed Trait Mutation Counts ({stats.totalMutations} total, {significantMutationEvents.length} recent significant)
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {ALL_GENETIC_TRAITS.map((key) => {
                const count = stats.mutationsByTrait?.[key] ?? 0;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-slate-400 truncate max-w-[130px]">
                        {GENETIC_TRAIT_META[key].label}
                      </span>
                      <span className="text-slate-200">{count}</span>
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-400"
                        style={{ width: `${(count / maxMutByTrait) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Population, Diversity & Cumulative Mutations Over Time */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Population & Diversity History
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-emerald-400">● Pop ({stats.totalPopulation})</span>
              <span className="text-amber-400">● Diversity ({stats.geneticDiversityIndex})</span>
              <span className="text-purple-400">● Mut ({stats.totalMutations})</span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4">
            {history.length < 2 ? (
              <div className="h-[195px] flex items-center justify-center text-xs font-mono text-slate-500">
                Tick #0 snapshot recorded ({history[0]?.population ?? stats.totalPopulation} organisms). History series populates every 15 simulation ticks.
              </div>
            ) : (
              <svg viewBox={`0 0 ${histChartW} ${histChartH}`} className="w-full h-[195px]">
                <polyline fill="none" stroke="#10b981" strokeWidth="2.2" points={totalPopLine} />
                <polyline fill="none" stroke="#f59e0b" strokeWidth="1.8" points={diversityLine} />
                <polyline
                  fill="none"
                  stroke="#a855f7"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                  points={mutationLine}
                />
              </svg>
            )}
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-2">
              <span>Start: tick #{history[0]?.timeStep ?? 0}</span>
              <span>Samples: {history.length}</span>
              <span>Latest: tick #{history[history.length - 1]?.timeStep ?? stats.timeStep}</span>
            </div>
          </div>

          {/* Birth history summary bar */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
              <div className="text-[10px] font-mono text-slate-400">TOTAL BIRTHS</div>
              <div className="text-sm font-mono font-bold text-emerald-400">{stats.totalBirths}</div>
            </div>
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
              <div className="text-[10px] font-mono text-slate-400">RECENT BIRTH LOGS</div>
              <div className="text-sm font-mono font-bold text-cyan-300">{birthHistory.length}</div>
            </div>
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
              <div className="text-[10px] font-mono text-slate-400">REPRO SUCCESS</div>
              <div className="text-sm font-mono font-bold text-amber-300">
                {stats.reproductiveSuccessRate}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Interactive Species Comparison */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Species Evolutionary Comparison
              </h2>
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              Compare species populations, reproductive success rates, environmental compatibility,
              and inherited trait divergence from founder baselines.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {ALL_SPECIES.map((sp) => (
                <button
                  key={sp}
                  onClick={() => toggleSpecies(sp)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono border transition-colors ${
                    visibleSpecies[sp]
                      ? 'bg-[#090d16] text-slate-100 border-slate-600'
                      : 'bg-[#090d16]/40 text-slate-500 border-[#1e293b]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getSpeciesColor(sp) }}
                  />
                  {sp}
                </button>
              ))}
            </div>

            <div className="flex bg-[#090d16] p-0.5 rounded-lg border border-[#1e293b]">
              <button
                onClick={() => setSpeciesViewMode('overview')}
                className={`px-2.5 py-1 rounded text-[10px] font-mono ${
                  speciesViewMode === 'overview'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setSpeciesViewMode('traits')}
                className={`px-2.5 py-1 rounded text-[10px] font-mono ${
                  speciesViewMode === 'traits'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Trait Profiles
              </button>
            </div>
          </div>
        </div>

        {speciesViewMode === 'overview' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {activeSpeciesList.map((sp) => (
              <div
                key={sp.species}
                className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: getSpeciesColor(sp.species) }}
                    />
                    <span className="text-xs font-mono font-bold text-slate-100">{sp.species}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      sp.livingCount > 0
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-red-500/15 text-red-300'
                    }`}
                  >
                    {sp.livingCount > 0 ? `${sp.livingCount} living` : 'Extinct'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                    <div className="text-[9px] text-slate-400">REPRO SUCCESS</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {sp.reproductiveSuccessRate}%
                    </div>
                    <div className="text-[9px] text-slate-500">
                      {sp.reproducersCount}/{sp.totalCreated} repro
                    </div>
                  </div>
                  <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                    <div className="text-[9px] text-slate-400">COMPATIBILITY</div>
                    <div className="text-sm font-bold text-cyan-300">
                      {sp.averageCompatibility}%
                    </div>
                    <div className="text-[9px] text-slate-500">
                      Gen adapt {sp.averageGeneticAdaptation}%
                    </div>
                  </div>
                  <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                    <div className="text-[9px] text-slate-400">AVG FITNESS</div>
                    <div className="text-sm font-bold text-amber-300">{sp.averageFitness}</div>
                    <div className="text-[9px] text-slate-500">Max Gen #{sp.maxGeneration}</div>
                  </div>
                  <div className="bg-[#0e1526] rounded-lg p-2 border border-[#1e293b]">
                    <div className="text-[9px] text-slate-400">MUTATIONS</div>
                    <div className="text-sm font-bold text-purple-300">{sp.mutationCount}</div>
                    <div className="text-[9px] text-slate-500">
                      {sp.significantMutationCount} sig • {sp.birthsCount}b
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[#1e293b] text-[10px] text-slate-400 uppercase">
                  <th className="py-2 pr-3">Genetic Trait</th>
                  {activeSpeciesList.map((sp) => (
                    <th key={sp.species} className="py-2 px-3">
                      {sp.species}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {ALL_GENETIC_TRAITS.map((key) => (
                  <tr key={key} className="hover:bg-white/[0.02]">
                    <td className="py-2 pr-3 text-slate-200 font-semibold">
                      {GENETIC_TRAIT_META[key].label}
                    </td>
                    {activeSpeciesList.map((sp) => {
                      const delta = sp.traitDeltasPercentOfSpan[key] ?? 0;
                      return (
                        <td key={sp.species} className="py-2 px-3">
                          {sp.livingCount > 0 ? (
                            <div className="flex items-center gap-2">
                              <span className="text-slate-100">
                                {formatTraitVal(key, sp.currentTraits[key])}
                              </span>
                              <span
                                className={`text-[10px] ${
                                  Math.abs(delta) < 0.5
                                    ? 'text-slate-500'
                                    : delta > 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                ({delta >= 0 ? '+' : ''}
                                {delta.toFixed(1)}%)
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-500">Extinct (base {formatTraitVal(key, sp.baselineTraits[key])})</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 5: Evolutionary Trends & Generational Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Evolutionary Trends & Unusual Developments */}
        <div className="lg:col-span-5 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
              Evolutionary Trends & Developments
            </h2>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2.5 text-[11px] font-mono text-amber-200/90">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Scientific Note: Patterns below report observed empirical associations across actual
              simulation cohorts and are not isolated proof of single-factor causation.
            </span>
          </div>

          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {evo.trends.length === 0 ? (
              <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-5 text-xs font-mono text-slate-400 text-center">
                Insufficient longitudinal change yet for trend extraction. Let the ecosystem run
                across additional ticks and generations.
              </div>
            ) : (
              evo.trends.map((tr) => (
                <div
                  key={tr.id}
                  className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-100">
                      {tr.title}
                    </span>
                    {tr.correlationR !== null && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                        r = {tr.correlationR}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{tr.summary}</p>
                  <div className="flex items-start gap-1.5 text-[10px] font-mono text-slate-400 pt-1 border-t border-[#1e293b]/70">
                    <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                    <span>{tr.evidenceCaveat}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Generational Statistics Table */}
        <div className="lg:col-span-7 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Generational Statistics
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {generations.length} cohort{generations.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="overflow-x-auto max-h-[370px]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[#1e293b] text-[10px] text-slate-400 uppercase sticky top-0 bg-[#0e1526]">
                  <th className="py-2 pr-2">Gen</th>
                  <th className="py-2 px-2">First Tick</th>
                  <th className="py-2 px-2">Entered / Live</th>
                  <th className="py-2 px-2">Survival</th>
                  <th className="py-2 px-2">Repro %</th>
                  <th className="py-2 px-2">Mutations (Sig)</th>
                  <th className="py-2 px-2">Avg Fit</th>
                  <th className="py-2 px-2">Compat</th>
                  <th className="py-2 pl-2">Diversity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {generations.map((g) => {
                  const sel = genSelectionMap.get(g.generation);
                  return (
                    <tr
                      key={g.generation}
                      onClick={() => setSelectedGenNumber(g.generation)}
                      className={`cursor-pointer transition-colors ${
                        selectedGenNumber === g.generation
                          ? 'bg-emerald-500/10'
                          : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      <td className="py-2 pr-2 font-bold text-emerald-400">#{g.generation}</td>
                      <td className="py-2 px-2 text-slate-400">t#{g.firstObservedTick}</td>
                      <td className="py-2 px-2 text-slate-200">
                        {g.totalEntered} / <span className="text-emerald-300">{g.livingCount}</span>
                      </td>
                      <td className="py-2 px-2 text-slate-300">
                        {sel ? `${sel.survivalRate}%` : '—'}
                      </td>
                      <td className="py-2 px-2 text-amber-300">
                        {sel ? `${sel.reproductiveSuccessRate}%` : '—'}
                      </td>
                      <td className="py-2 px-2 text-purple-300">
                        {g.mutationEventsCount} ({g.significantMutationCount})
                      </td>
                      <td className="py-2 px-2 text-slate-200">
                        {g.livingCount > 0 ? g.averageFitness : '—'}
                      </td>
                      <td className="py-2 px-2 text-cyan-300">
                        {g.livingCount > 0 ? `${g.averageCompatibility}%` : '—'}
                      </td>
                      <td className="py-2 pl-2 text-slate-300">{g.geneticDiversity}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
