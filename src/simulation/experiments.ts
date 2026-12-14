import {
  ExperimentComparisonOutcome,
  ExperimentDifferenceFinding,
  ExperimentGroupSummary,
  ExperimentParameterDiff,
  ExperimentRecord,
  ExperimentSetupInput,
  ExperimentSpeciesOutcome,
  ExperimentStatus,
  ExperimentTimePoint,
  ExperimentTraitComparison,
  SimulationConfig,
  SpeciesType,
} from '../types/simulation';
import {
  createDefaultConfig,
  initializeSimulation,
  SimulationRuntimeState,
  stepSimulation,
} from './engine';
import { ALL_GENETIC_TRAITS, GENETIC_TRAIT_META } from './mutation';

const SPECIES_LIST: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

export const EXPERIMENT_STORAGE_KEY = 'genesis_experiments_v1';

const CONFIG_DIFF_FIELDS: {
  key: keyof SimulationConfig;
  label: string;
  format: (v: unknown) => string;
}[] = [
  { key: 'initialOrganisms', label: 'Initial Population', format: (v) => `${v}` },
  { key: 'maxPopulation', label: 'Max Population Cap', format: (v) => `${v}` },
  { key: 'temperature', label: 'Ambient Temperature', format: (v) => `${v}°C` },
  { key: 'temperatureVariation', label: 'Temperature Variation', format: (v) => `±${v}°C` },
  { key: 'baseWaterAvailability', label: 'Water Availability', format: (v) => `${v}%` },
  { key: 'baseHumidity', label: 'Atmospheric Humidity', format: (v) => `${v}%` },
  {
    key: 'environmentalStability',
    label: 'Environmental Stability',
    format: (v) => `${Math.round(Number(v) * 100)}%`,
  },
  { key: 'toxicity', label: 'Toxicity', format: (v) => `${v}%` },
  { key: 'gravity', label: 'Gravity', format: (v) => `${Number(v).toFixed(1)}x` },
  { key: 'foodAvailability', label: 'Food Multiplier', format: (v) => `${Number(v).toFixed(2)}x` },
  { key: 'initialResources', label: 'Initial Resources', format: (v) => `${v}` },
  { key: 'resourceSpawnRate', label: 'Resource Spawn Rate', format: (v) => `${v}/100t` },
  {
    key: 'resourceDistribution',
    label: 'Resource Distribution',
    format: (v) => String(v).toUpperCase(),
  },
  { key: 'selectionIntensity', label: 'Selection Intensity', format: (v) => `${Number(v).toFixed(1)}x` },
  { key: 'populationDensityLimit', label: 'Density Sensitivity', format: (v) => `${Number(v).toFixed(1)}x` },
  { key: 'eventFrequency', label: 'Event Frequency', format: (v) => `${Number(v).toFixed(1)}x` },
  { key: 'eventIntensity', label: 'Event Intensity', format: (v) => `${Number(v).toFixed(1)}x` },
  { key: 'eventDuration', label: 'Event Duration', format: (v) => `${v}t` },
  { key: 'reproductionProbability', label: 'Reproduction Prob.', format: (v) => `${Math.round(Number(v) * 100)}%` },
  { key: 'mutationMode', label: 'Mutation Mode', format: (v) => String(v).toUpperCase() },
  { key: 'mutationProbability', label: 'Mutation Prob.', format: (v) => `${Math.round(Number(v) * 100)}%` },
  { key: 'mutationStrength', label: 'Mutation Strength', format: (v) => `${Math.round(Number(v) * 100)}%` },
  { key: 'dayNightCycle', label: 'Day/Night Cycle', format: (v) => (v ? 'ON' : 'OFF') },
];

export type ExperimentPresetId =
  | 'thermal-stress'
  | 'resource-scarcity'
  | 'mutation-load'
  | 'arid-drought'
  | 'high-selection';

export interface ExperimentPresetTemplate {
  id: ExperimentPresetId;
  label: string;
  name: string;
  description: string;
  applyExperimental: (base: SimulationConfig) => SimulationConfig;
}

export const EXPERIMENT_PRESETS: ExperimentPresetTemplate[] = [
  {
    id: 'thermal-stress',
    label: 'Thermal Stress',
    name: 'Ambient Heat Stress vs Temperate Baseline',
    description:
      'Compares a temperate 22°C control ecosystem against a 37°C thermally stressed experimental group with ±6°C seasonal oscillation.',
    applyExperimental: (base) => ({
      ...base,
      temperature: 37,
      temperatureVariation: 6,
    }),
  },
  {
    id: 'resource-scarcity',
    label: 'Resource Scarcity',
    name: 'Sparse Resource Scarcity vs Balanced Supply',
    description:
      'Tests how reduced food availability (0.45x), halved resource spawn rate, and sparse distribution affect population survival and trait evolution.',
    applyExperimental: (base) => ({
      ...base,
      foodAvailability: 0.45,
      resourceSpawnRate: Math.max(15, Math.round(base.resourceSpawnRate * 0.5)),
      resourceDistribution: 'sparse',
    }),
  },
  {
    id: 'mutation-load',
    label: 'High Mutation',
    name: 'High Mutation Load vs Minor Baseline Mutation',
    description:
      'Evaluates genetic diversity, trait variability, and population fitness under high mutation mode (48% prob, 30% strength) vs minor mutation.',
    applyExperimental: (base) => ({
      ...base,
      mutationMode: 'high',
      mutationProbability: 0.48,
      mutationStrength: 0.3,
    }),
  },
  {
    id: 'arid-drought',
    label: 'Arid Instability',
    name: 'Arid Low-Stability Habitat vs Stable Temperate',
    description:
      'Reduces water availability (25%), humidity (22%), and environmental stability (45%) to measure adaptation compatibility and ecosystem stability.',
    applyExperimental: (base) => ({
      ...base,
      baseWaterAvailability: 25,
      baseHumidity: 22,
      environmentalStability: 0.45,
      eventFrequency: 1.5,
    }),
  },
  {
    id: 'high-selection',
    label: 'Intense Selection',
    name: 'Elevated Toxicity & Selection Pressure',
    description:
      'Increases selection intensity (1.8x) and habitat toxicity (50%) while holding initial founders, resources, and seed identical.',
    applyExperimental: (base) => ({
      ...base,
      selectionIntensity: 1.8,
      toxicity: 50,
    }),
  },
];

let experimentUidCounter = 0;

export function generateExperimentSeed(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `EXP-${num}-${chars}`;
}

export function createDefaultExperimentSetup(
  baseConfig?: SimulationConfig,
  presetId: ExperimentPresetId = 'thermal-stress'
): ExperimentSetupInput {
  const base = { ...(baseConfig ?? createDefaultConfig()), isRunning: true };
  const preset =
    EXPERIMENT_PRESETS.find((p) => p.id === presetId) ?? EXPERIMENT_PRESETS[0];
  const seed = base.randomSeed?.trim() ? base.randomSeed.trim() : generateExperimentSeed();
  const controlConfig: SimulationConfig = { ...base, randomSeed: seed, isRunning: true };
  const experimentalConfig: SimulationConfig = {
    ...preset.applyExperimental(controlConfig),
    randomSeed: seed,
    isRunning: true,
  };

  return {
    name: preset.name,
    description: preset.description,
    durationTicks: 300,
    randomSeed: seed,
    sharedSeed: true,
    experimentalSeedOverride: seed,
    controlConfig,
    experimentalConfig,
  };
}

export function computeExperimentParameterDiffs(
  controlConfig: SimulationConfig,
  experimentalConfig: SimulationConfig
): ExperimentParameterDiff[] {
  const diffs: ExperimentParameterDiff[] = [];
  for (let i = 0; i < CONFIG_DIFF_FIELDS.length; i++) {
    const f = CONFIG_DIFF_FIELDS[i];
    const cVal = controlConfig[f.key];
    const eVal = experimentalConfig[f.key];
    if (cVal !== eVal) {
      diffs.push({
        key: f.key,
        label: f.label,
        controlValue: f.format(cVal),
        experimentalValue: f.format(eVal),
      });
    }
  }
  if ((controlConfig.randomSeed || '') !== (experimentalConfig.randomSeed || '')) {
    diffs.push({
      key: 'randomSeed',
      label: 'Random Seed',
      controlValue: controlConfig.randomSeed || 'NONE',
      experimentalValue: experimentalConfig.randomSeed || 'NONE',
    });
  }
  return diffs;
}

interface GroupAccumulator {
  initialPopulation: number;
  initialSpeciesCounts: Record<SpeciesType, number>;
  peakPopulation: number;
  populationSum: number;
  stabilitySum: number;
  sampleCount: number;
  timeSeries: ExperimentTimePoint[];
}

export interface ExperimentRunner {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  completedAt: string | null;
  status: ExperimentStatus;
  durationTicks: number;
  currentTick: number;
  sampleInterval: number;
  randomSeed: string;
  experimentalSeed: string;
  controlConfig: SimulationConfig;
  experimentalConfig: SimulationConfig;
  parameterDiffs: ExperimentParameterDiff[];
  controlState: SimulationRuntimeState;
  experimentalState: SimulationRuntimeState;
  controlAcc: GroupAccumulator;
  experimentalAcc: GroupAccumulator;
}

function captureTimePoint(state: SimulationRuntimeState): ExperimentTimePoint {
  const st = state.stats;
  return {
    tick: st.timeStep,
    population: st.totalPopulation,
    resources: st.totalResources,
    biodiversityIndex: st.resilience.biodiversityIndex,
    shannonIndex: st.resilience.shannonIndex,
    speciesRichness: st.resilience.speciesRichness,
    stabilityIndex: st.resilience.ecosystemStabilityIndex,
    geneticDiversity: st.geneticDiversityIndex,
    averageFitness: st.averageFitness,
    averageCompatibility: st.averageCompatibility,
    totalBirths: st.totalBirths,
    totalMutations: st.totalMutations,
    mutationFrequency: st.mutationFrequency,
    maxGeneration: st.maxGeneration,
    species: { ...st.speciesBreakdown },
  };
}

function createGroupAccumulator(state: SimulationRuntimeState): GroupAccumulator {
  const st = state.stats;
  return {
    initialPopulation: st.totalPopulation,
    initialSpeciesCounts: { ...st.speciesBreakdown },
    peakPopulation: st.totalPopulation,
    populationSum: st.totalPopulation,
    stabilitySum: st.resilience.ecosystemStabilityIndex,
    sampleCount: 1,
    timeSeries: [captureTimePoint(state)],
  };
}

function updateGroupAccumulator(
  acc: GroupAccumulator,
  state: SimulationRuntimeState,
  shouldRecordSeriesPoint: boolean
): void {
  const st = state.stats;
  if (st.totalPopulation > acc.peakPopulation) {
    acc.peakPopulation = st.totalPopulation;
  }
  acc.populationSum += st.totalPopulation;
  acc.stabilitySum += st.resilience.ecosystemStabilityIndex;
  acc.sampleCount += 1;

  if (shouldRecordSeriesPoint) {
    const last = acc.timeSeries[acc.timeSeries.length - 1];
    if (!last || last.tick !== st.timeStep) {
      acc.timeSeries.push(captureTimePoint(state));
    }
  }
}

export function createExperimentRunner(input: ExperimentSetupInput): ExperimentRunner {
  experimentUidCounter += 1;
  const seed = input.randomSeed.trim() || generateExperimentSeed();
  const expSeed = input.sharedSeed
    ? seed
    : (input.experimentalSeedOverride ?? '').trim() || `${seed}-EXP`;

  const durationTicks = Math.max(30, Math.min(3000, Math.round(input.durationTicks)));
  const sampleInterval = Math.max(5, Math.floor(durationTicks / 60));

  const controlConfig: SimulationConfig = {
    ...input.controlConfig,
    randomSeed: seed,
    isRunning: true,
  };
  const experimentalConfig: SimulationConfig = {
    ...input.experimentalConfig,
    randomSeed: expSeed,
    isRunning: true,
  };

  // Initialize each simulation independently with the identical engine initializer
  const controlState = initializeSimulation(controlConfig);
  const experimentalState = initializeSimulation(experimentalConfig);

  const parameterDiffs = computeExperimentParameterDiffs(controlConfig, experimentalConfig);

  return {
    id: `exp_${Date.now().toString(36)}_${experimentUidCounter}`,
    name: input.name.trim() || `Controlled Experiment #${experimentUidCounter}`,
    description:
      input.description.trim() ||
      'Controlled comparison between Control and Experimental GENESIS ecosystems.',
    createdAt: new Date().toISOString(),
    completedAt: null,
    status: 'running',
    durationTicks,
    currentTick: 0,
    sampleInterval,
    randomSeed: seed,
    experimentalSeed: expSeed,
    controlConfig,
    experimentalConfig,
    parameterDiffs,
    controlState,
    experimentalState,
    controlAcc: createGroupAccumulator(controlState),
    experimentalAcc: createGroupAccumulator(experimentalState),
  };
}

function buildGroupSummary(
  groupLabel: 'Control' | 'Experimental',
  state: SimulationRuntimeState,
  acc: GroupAccumulator
): ExperimentGroupSummary {
  const st = state.stats;
  const meanPopulation = Number((acc.populationSum / Math.max(1, acc.sampleCount)).toFixed(1));
  const meanStabilityIndex = Number((acc.stabilitySum / Math.max(1, acc.sampleCount)).toFixed(1));
  const netGrowthPct =
    acc.initialPopulation > 0
      ? Number(
          (((st.totalPopulation - acc.initialPopulation) / acc.initialPopulation) * 100).toFixed(1)
        )
      : 0;

  const evoSpeciesMap = new Map(st.evolution.speciesComparison.map((s) => [s.species, s]));
  const speciesOutcomes: ExperimentSpeciesOutcome[] = SPECIES_LIST.map((sp) => {
    const initialCount = acc.initialSpeciesCounts[sp] ?? 0;
    const finalCount = st.speciesBreakdown[sp] ?? 0;
    const evoSp = evoSpeciesMap.get(sp);
    const survivalRatePct =
      initialCount > 0 ? Math.round((finalCount / initialCount) * 100) : finalCount > 0 ? 100 : 0;
    return {
      species: sp,
      initialCount,
      finalCount,
      survivalRatePct,
      totalCreated: evoSp?.totalCreated ?? initialCount,
      birthsCount: evoSp?.birthsCount ?? 0,
      reproductiveSuccessRate: evoSp?.reproductiveSuccessRate ?? 0,
      averageFitness: evoSp?.averageFitness ?? 0,
      averageCompatibility: evoSp?.averageCompatibility ?? 0,
      extinct: finalCount === 0,
    };
  });

  return {
    groupLabel,
    tick: st.timeStep,
    initialPopulation: acc.initialPopulation,
    finalPopulation: st.totalPopulation,
    peakPopulation: acc.peakPopulation,
    meanPopulation,
    netGrowthPct,
    totalBirths: st.totalBirths,
    totalLost: st.totalLost,
    maxGeneration: st.maxGeneration,
    totalMutations: st.totalMutations,
    significantMutations: st.evolution.significantMutationCount,
    mutationFrequency: st.mutationFrequency,
    averageMutationMagnitude: st.averageMutationMagnitude,
    mutationsByTrait: { ...st.mutationsByTrait },
    speciesRichness: st.resilience.speciesRichness,
    biodiversityIndex: st.resilience.biodiversityIndex,
    shannonIndex: st.resilience.shannonIndex,
    geneticDiversityIndex: st.geneticDiversityIndex,
    ecosystemStabilityIndex: st.resilience.ecosystemStabilityIndex,
    meanStabilityIndex,
    populationCV: st.resilience.populationCV,
    ecosystemResilienceIndex: st.resilience.ecosystemResilienceIndex,
    ecosystemHealth: st.ecosystemHealth,
    averageFitness: st.averageFitness,
    averageCompatibility: st.averageCompatibility,
    extinctionCount: st.resilience.extinctionCount,
    speciesOutcomes,
    timeSeries: acc.timeSeries.map((pt) => ({
      ...pt,
      species: { ...pt.species },
    })),
  };
}

function buildTraitComparisons(
  controlState: SimulationRuntimeState,
  experimentalState: SimulationRuntimeState
): ExperimentTraitComparison[] {
  const cTraits = new Map(
    controlState.stats.evolution.traitAnalytics.map((t) => [t.trait, t])
  );
  const eTraits = new Map(
    experimentalState.stats.evolution.traitAnalytics.map((t) => [t.trait, t])
  );

  return ALL_GENETIC_TRAITS.map((key) => {
    const meta = GENETIC_TRAIT_META[key];
    const span = Math.max(1e-6, meta.max - meta.min);
    const ct = cTraits.get(key);
    const et = eTraits.get(key);

    const cMean = ct?.currentMean ?? controlState.stats.averageGeneticTraits[key] ?? 0;
    const eMean = et?.currentMean ?? experimentalState.stats.averageGeneticTraits[key] ?? 0;
    const meanDifference = Number((eMean - cMean).toFixed(Math.max(2, meta.decimals)));
    const differencePercentOfSpan = Number(((meanDifference / span) * 100).toFixed(2));

    return {
      trait: key,
      label: meta.label,
      unit: meta.unit,
      controlMean: cMean,
      controlStd: ct?.currentStd ?? 0,
      experimentalMean: eMean,
      experimentalStd: et?.currentStd ?? 0,
      meanDifference,
      differencePercentOfSpan,
      controlLowShare: ct?.lowBandShare ?? 0,
      controlMidShare: ct?.midBandShare ?? 0,
      controlHighShare: ct?.highBandShare ?? 0,
      experimentalLowShare: et?.lowBandShare ?? 0,
      experimentalMidShare: et?.midBandShare ?? 0,
      experimentalHighShare: et?.highBandShare ?? 0,
    };
  });
}

function formatSignedDelta(delta: number, suffix = ''): string {
  const rounded = Math.round(delta * 100) / 100;
  if (rounded > 0) return `+${rounded}${suffix}`;
  return `${rounded}${suffix}`;
}

function buildObservedDifferences(
  control: ExperimentGroupSummary,
  experimental: ExperimentGroupSummary,
  traitComparisons: ExperimentTraitComparison[],
  diffs: ExperimentParameterDiff[]
): ExperimentDifferenceFinding[] {
  const diffContext =
    diffs.length > 0
      ? `between Control and Experimental (${diffs.map((d) => d.label).join(', ')})`
      : 'between identical Control and Experimental configurations';

  const findings: ExperimentDifferenceFinding[] = [];

  const popDelta = experimental.finalPopulation - control.finalPopulation;
  findings.push({
    id: 'diff_population',
    metric: 'Final Population',
    controlValue: `${control.finalPopulation} (${control.netGrowthPct >= 0 ? '+' : ''}${control.netGrowthPct}%)`,
    experimentalValue: `${experimental.finalPopulation} (${experimental.netGrowthPct >= 0 ? '+' : ''}${experimental.netGrowthPct}%)`,
    deltaLabel: formatSignedDelta(popDelta, ' orgs'),
    direction: popDelta > 0 ? 'higher' : popDelta < 0 ? 'lower' : 'equal',
    interpretation: `Observed final population difference ${diffContext}; includes cumulative birth/mortality differences over ${control.tick} ticks.`,
  });

  const bioDelta = experimental.biodiversityIndex - control.biodiversityIndex;
  findings.push({
    id: 'diff_biodiversity',
    metric: 'Biodiversity Index (H′)',
    controlValue: `${control.biodiversityIndex}/100 (S=${control.speciesRichness})`,
    experimentalValue: `${experimental.biodiversityIndex}/100 (S=${experimental.speciesRichness})`,
    deltaLabel: formatSignedDelta(bioDelta, ' pts'),
    direction: bioDelta > 0 ? 'higher' : bioDelta < 0 ? 'lower' : 'equal',
    interpretation: `Observed Shannon-normalized biodiversity divergence (${control.extinctionCount} vs ${experimental.extinctionCount} extinction events).`,
  });

  const stabDelta = experimental.ecosystemStabilityIndex - control.ecosystemStabilityIndex;
  findings.push({
    id: 'diff_stability',
    metric: 'Ecosystem Stability Index',
    controlValue: `${control.ecosystemStabilityIndex}/100 (mean ${control.meanStabilityIndex})`,
    experimentalValue: `${experimental.ecosystemStabilityIndex}/100 (mean ${experimental.meanStabilityIndex})`,
    deltaLabel: formatSignedDelta(stabDelta, ' pts'),
    direction: stabDelta > 0 ? 'higher' : stabDelta < 0 ? 'lower' : 'equal',
    interpretation: `Population CV% reached ${control.populationCV}% in Control vs ${experimental.populationCV}% in Experimental.`,
  });

  const mutRateDelta = Number((experimental.mutationFrequency - control.mutationFrequency).toFixed(2));
  findings.push({
    id: 'diff_mutation',
    metric: 'Mutation Rate / Birth',
    controlValue: `${control.mutationFrequency.toFixed(2)}/b (${control.totalMutations} mut)`,
    experimentalValue: `${experimental.mutationFrequency.toFixed(2)}/b (${experimental.totalMutations} mut)`,
    deltaLabel: formatSignedDelta(mutRateDelta, '/b'),
    direction: mutRateDelta > 0 ? 'higher' : mutRateDelta < 0 ? 'lower' : 'equal',
    interpretation: `Significant mutations (>=15% span): ${control.significantMutations} in Control vs ${experimental.significantMutations} in Experimental.`,
  });

  const compatDelta = experimental.averageCompatibility - control.averageCompatibility;
  findings.push({
    id: 'diff_compat',
    metric: 'Environmental Compatibility',
    controlValue: `${control.averageCompatibility}% (fit ${control.averageFitness})`,
    experimentalValue: `${experimental.averageCompatibility}% (fit ${experimental.averageFitness})`,
    deltaLabel: formatSignedDelta(compatDelta, '%'),
    direction: compatDelta > 0 ? 'higher' : compatDelta < 0 ? 'lower' : 'equal',
    interpretation: `Live realized compatibility reflecting genetic adaptation plus temporary acclimation under each group's environment.`,
  });

  const sortedTraits = [...traitComparisons].sort(
    (a, b) => Math.abs(b.differencePercentOfSpan) - Math.abs(a.differencePercentOfSpan)
  );
  const topTrait = sortedTraits[0];
  if (topTrait && Math.abs(topTrait.differencePercentOfSpan) > 0) {
    findings.push({
      id: 'diff_top_trait',
      metric: `Largest Trait Divergence (${topTrait.label})`,
      controlValue: `${topTrait.controlMean}${topTrait.unit} ±${topTrait.controlStd}`,
      experimentalValue: `${topTrait.experimentalMean}${topTrait.unit} ±${topTrait.experimentalStd}`,
      deltaLabel: formatSignedDelta(topTrait.differencePercentOfSpan, '% span'),
      direction:
        topTrait.differencePercentOfSpan > 0
          ? 'higher'
          : topTrait.differencePercentOfSpan < 0
          ? 'lower'
          : 'equal',
      interpretation: `Associated with selection, mutation, and demographic turnover across ticks; downstream ecological interactions mean differences across multiple traits co-vary.`,
    });
  }

  return findings;
}

export function buildExperimentComparison(runner: ExperimentRunner): ExperimentComparisonOutcome {
  const control = buildGroupSummary('Control', runner.controlState, runner.controlAcc);
  const experimental = buildGroupSummary(
    'Experimental',
    runner.experimentalState,
    runner.experimentalAcc
  );
  const traitComparisons = buildTraitComparisons(runner.controlState, runner.experimentalState);
  const observedDifferences = buildObservedDifferences(
    control,
    experimental,
    traitComparisons,
    runner.parameterDiffs
  );

  const methodologyNote =
    runner.randomSeed === runner.experimentalSeed
      ? `Both groups executed with identical simulation rules and matched random seed "${runner.randomSeed}", isolating manipulated parameters (${
          runner.parameterDiffs.length > 0
            ? runner.parameterDiffs.map((d) => d.label).join(', ')
            : 'none'
        }) at initialization; subsequent divergence combines parameter effects with stochastic branching and demographic feedback.`
      : `Control used seed "${runner.randomSeed}" and Experimental used seed "${runner.experimentalSeed}" under identical simulation rules; both manipulated parameters and initial RNG differences contribute to observed divergence.`;

  return {
    currentTick: runner.currentTick,
    durationTicks: runner.durationTicks,
    control,
    experimental,
    traitComparisons,
    observedDifferences,
    methodologyNote,
  };
}

export function toExperimentRecord(runner: ExperimentRunner): ExperimentRecord {
  return {
    id: runner.id,
    name: runner.name,
    description: runner.description,
    createdAt: runner.createdAt,
    completedAt: runner.completedAt,
    status: runner.status,
    durationTicks: runner.durationTicks,
    randomSeed: runner.randomSeed,
    experimentalSeed: runner.experimentalSeed,
    controlConfig: { ...runner.controlConfig },
    experimentalConfig: { ...runner.experimentalConfig },
    parameterDiffs: runner.parameterDiffs.map((d) => ({ ...d })),
    outcome: buildExperimentComparison(runner),
  };
}

export function stepExperimentRunner(
  runner: ExperimentRunner,
  ticksToAdvance = 1
): ExperimentRecord {
  if (runner.status !== 'running' || runner.currentTick >= runner.durationTicks) {
    if (runner.currentTick >= runner.durationTicks && runner.status !== 'completed') {
      runner.status = 'completed';
      if (!runner.completedAt) runner.completedAt = new Date().toISOString();
    }
    return toExperimentRecord(runner);
  }

  const steps = Math.max(1, Math.min(ticksToAdvance, runner.durationTicks - runner.currentTick));
  for (let i = 0; i < steps; i++) {
    stepSimulation(runner.controlState, runner.controlConfig);
    stepSimulation(runner.experimentalState, runner.experimentalConfig);
    runner.currentTick += 1;

    const isSampleTick =
      runner.currentTick % runner.sampleInterval === 0 ||
      runner.currentTick >= runner.durationTicks;

    updateGroupAccumulator(runner.controlAcc, runner.controlState, isSampleTick);
    updateGroupAccumulator(runner.experimentalAcc, runner.experimentalState, isSampleTick);

    if (runner.currentTick >= runner.durationTicks) {
      runner.status = 'completed';
      runner.completedAt = new Date().toISOString();
      break;
    }
  }

  return toExperimentRecord(runner);
}

export function pauseExperimentRunner(runner: ExperimentRunner): ExperimentRecord {
  if (runner.status === 'running') {
    runner.status = 'paused';
  }
  return toExperimentRecord(runner);
}

export function resumeExperimentRunner(runner: ExperimentRunner): ExperimentRecord {
  if (runner.status === 'paused' && runner.currentTick < runner.durationTicks) {
    runner.status = 'running';
  }
  return toExperimentRecord(runner);
}

export function loadExperimentHistory(): ExperimentRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(EXPERIMENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExperimentRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveExperimentHistory(records: ExperimentRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(EXPERIMENT_STORAGE_KEY, JSON.stringify(records.slice(0, 25)));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertExperimentRecord(
  history: ExperimentRecord[],
  record: ExperimentRecord
): ExperimentRecord[] {
  const idx = history.findIndex((r) => r.id === record.id);
  const next =
    idx === -1
      ? [record, ...history]
      : history.map((r, i) => (i === idx ? record : r));
  const capped = next.slice(0, 25);
  saveExperimentHistory(capped);
  return capped;
}

export function deleteExperimentRecord(
  history: ExperimentRecord[],
  id: string
): ExperimentRecord[] {
  const next = history.filter((r) => r.id !== id);
  saveExperimentHistory(next);
  return next;
}
