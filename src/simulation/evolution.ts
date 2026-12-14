import {
  EvolutionaryIntelligenceData,
  EvolutionaryMilestone,
  EvolutionaryMilestoneCategory,
  EvolutionaryTrendInsight,
  ExtinctionRecord,
  GenerationEvolutionSnapshot,
  GenerationSelectionStats,
  GeneticProfile,
  GeneticTraitKey,
  MutationEvent,
  Organism,
  SpeciesEvolutionComparison,
  SpeciesType,
  TraitEvolutionStats,
  TraitSelectionPattern,
} from '../types/simulation';
import { computeAverageGeneticTraits } from './genetics';
import {
  ALL_GENETIC_TRAITS,
  computeGeneticDiversityIndex,
  GENETIC_TRAIT_META,
} from './mutation';

const SPECIES_LIST: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

const SIGNIFICANT_MUTATION_SPAN_THRESHOLD = 15; // >= 15% of valid trait span
const MILESTONE_CAP = 120;

let evolutionMilestoneCounter = 0;

export function resetEvolutionCounter(): void {
  evolutionMilestoneCounter = 0;
}

function emptyTraitRecord(fill = 0): Record<GeneticTraitKey, number> {
  return {
    movementSpeed: fill,
    energyEfficiency: fill,
    resourceDetectionRadius: fill,
    explorationTendency: fill,
    curiosity: fill,
    environmentalTolerance: fill,
    lifespanPotential: fill,
    reproductionTendency: fill,
  };
}

function cloneGeneticProfile(p: GeneticProfile): GeneticProfile {
  return {
    movementSpeed: p.movementSpeed,
    energyEfficiency: p.energyEfficiency,
    resourceDetectionRadius: p.resourceDetectionRadius,
    explorationTendency: p.explorationTendency,
    curiosity: p.curiosity,
    environmentalTolerance: p.environmentalTolerance,
    lifespanPotential: p.lifespanPotential,
    reproductionTendency: p.reproductionTendency,
  };
}

function roundForTrait(key: GeneticTraitKey, val: number): number {
  const decimals = GENETIC_TRAIT_META[key].decimals;
  if (decimals === 0) return Math.round(val);
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function createZeroProfile(): GeneticProfile {
  return emptyTraitRecord(0);
}

interface GenerationCohortAccumulator {
  generation: number;
  firstObservedTick: number;
  totalEntered: number;
  birthsInGen: number;
  mutationEventsCount: number;
  significantMutationCount: number;
  traitSums: Record<GeneticTraitKey, number>;
  traitSumSquares: Record<GeneticTraitKey, number>;
}

interface SpeciesCohortAccumulator {
  species: SpeciesType;
  totalCreated: number;
  birthsCount: number;
  deathsCount: number;
  reproducers: Set<string>;
  maxGeneration: number;
  mutationCount: number;
  significantMutationCount: number;
  baselineTraits: GeneticProfile;
  hasBaseline: boolean;
}

export interface EvolutionTrackerState {
  cohorts: Map<number, GenerationCohortAccumulator>;
  speciesTrackers: Record<SpeciesType, SpeciesCohortAccumulator>;
  baselineGeneticTraits: GeneticProfile;
  baselineStdTraits: GeneticProfile;
  baselineBandShares: Record<GeneticTraitKey, { low: number; mid: number; high: number }>;
  baselineGeneticDiversity: number;
  milestones: EvolutionaryMilestone[];
  recordedGenerationMilestones: Set<number>;
  recordedTraitShiftMilestones: Set<string>;
  recordedDiversityShiftBuckets: Set<string>;
  totalSignificantMutations: number;
  totalBirthsObserved: number;
  totalMutationsObserved: number;
}

function computeBandShares(
  organisms: Organism[],
  key: GeneticTraitKey
): { low: number; mid: number; high: number } {
  if (organisms.length === 0) {
    return { low: 0, mid: 0, high: 0 };
  }
  const meta = GENETIC_TRAIT_META[key];
  const span = Math.max(1e-6, meta.max - meta.min);
  const lowCut = meta.min + span / 3;
  const highCut = meta.min + (span * 2) / 3;

  let low = 0;
  let mid = 0;
  let high = 0;
  for (let i = 0; i < organisms.length; i++) {
    const val = organisms[i].geneticProfile[key];
    if (val < lowCut) {
      low += 1;
    } else if (val < highCut) {
      mid += 1;
    } else {
      high += 1;
    }
  }
  const n = organisms.length;
  return {
    low: Number(((low / n) * 100).toFixed(1)),
    mid: Number(((mid / n) * 100).toFixed(1)),
    high: Number(((high / n) * 100).toFixed(1)),
  };
}

function computeLivingProfileStd(organisms: Organism[], meanProfile: GeneticProfile): GeneticProfile {
  if (organisms.length < 2) {
    return createZeroProfile();
  }
  const res = createZeroProfile();
  for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
    const key = ALL_GENETIC_TRAITS[t];
    const mean = meanProfile[key];
    let sqDiff = 0;
    for (let i = 0; i < organisms.length; i++) {
      const d = organisms[i].geneticProfile[key] - mean;
      sqDiff += d * d;
    }
    const std = Math.sqrt(sqDiff / organisms.length);
    res[key] = Number(std.toFixed(Math.max(2, GENETIC_TRAIT_META[key].decimals)));
  }
  return res;
}

function createCohortAccumulator(generation: number, tick: number): GenerationCohortAccumulator {
  return {
    generation,
    firstObservedTick: tick,
    totalEntered: 0,
    birthsInGen: 0,
    mutationEventsCount: 0,
    significantMutationCount: 0,
    traitSums: emptyTraitRecord(0),
    traitSumSquares: emptyTraitRecord(0),
  };
}

function addOrganismToCohort(cohort: GenerationCohortAccumulator, org: Organism): void {
  cohort.totalEntered += 1;
  for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
    const key = ALL_GENETIC_TRAITS[t];
    const v = org.geneticProfile[key];
    cohort.traitSums[key] += v;
    cohort.traitSumSquares[key] += v * v;
  }
}

function pushMilestone(
  tracker: EvolutionTrackerState,
  milestone: Omit<EvolutionaryMilestone, 'id'>
): void {
  evolutionMilestoneCounter += 1;
  tracker.milestones.unshift({
    id: `evo_ms_${evolutionMilestoneCounter}`,
    ...milestone,
  });
  if (tracker.milestones.length > MILESTONE_CAP) {
    tracker.milestones.length = MILESTONE_CAP;
  }
}

function shouldRecordGenerationMilestone(gen: number): boolean {
  if (gen <= 5) return true;
  if (gen <= 25) return gen % 5 === 0;
  return gen % 10 === 0;
}

function computePearsonR(xs: number[], ys: number[]): number | null {
  if (xs.length < 2 || ys.length < 2 || xs.length !== ys.length) return null;
  const n = xs.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 1e-12 || varY <= 1e-12) return null;
  const r = Math.max(-1, Math.min(1, cov / Math.sqrt(varX * varY)));
  return Number(r.toFixed(3));
}

export function createInitialEvolutionTracker(
  organisms: Organism[],
  baselineGeneticTraits: GeneticProfile
): EvolutionTrackerState {
  const cohorts = new Map<number, GenerationCohortAccumulator>();
  const gen0 = createCohortAccumulator(0, 0);

  const speciesGroups: Record<SpeciesType, Organism[]> = {
    'Photovore Alpha': [],
    'Omnivore Beta': [],
    'Apex Carnivore': [],
    'Drifter Stalker': [],
  };

  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    if (o.generation === 0) {
      addOrganismToCohort(gen0, o);
    } else {
      let c = cohorts.get(o.generation);
      if (!c) {
        c = createCohortAccumulator(o.generation, 0);
        cohorts.set(o.generation, c);
      }
      addOrganismToCohort(c, o);
    }
    speciesGroups[o.species].push(o);
  }
  if (gen0.totalEntered > 0) {
    cohorts.set(0, gen0);
  }

  const speciesTrackers = {} as Record<SpeciesType, SpeciesCohortAccumulator>;
  for (let s = 0; s < SPECIES_LIST.length; s++) {
    const sp = SPECIES_LIST[s];
    const list = speciesGroups[sp];
    const hasBaseline = list.length > 0;
    speciesTrackers[sp] = {
      species: sp,
      totalCreated: list.length,
      birthsCount: 0,
      deathsCount: 0,
      reproducers: new Set<string>(),
      maxGeneration: list.reduce((mx, o) => Math.max(mx, o.generation), 0),
      mutationCount: 0,
      significantMutationCount: 0,
      baselineTraits: hasBaseline ? computeAverageGeneticTraits(list) : createZeroProfile(),
      hasBaseline,
    };
  }

  const baselineStdTraits = computeLivingProfileStd(organisms, baselineGeneticTraits);
  const baselineBandShares = {} as Record<
    GeneticTraitKey,
    { low: number; mid: number; high: number }
  >;
  for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
    const key = ALL_GENETIC_TRAITS[t];
    baselineBandShares[key] = computeBandShares(organisms, key);
  }

  const baselineDiversity = computeGeneticDiversityIndex(organisms);

  const tracker: EvolutionTrackerState = {
    cohorts,
    speciesTrackers,
    baselineGeneticTraits: cloneGeneticProfile(baselineGeneticTraits),
    baselineStdTraits,
    baselineBandShares,
    baselineGeneticDiversity: baselineDiversity,
    milestones: [],
    recordedGenerationMilestones: new Set<number>(),
    recordedTraitShiftMilestones: new Set<string>(),
    recordedDiversityShiftBuckets: new Set<string>(),
    totalSignificantMutations: 0,
    totalBirthsObserved: 0,
    totalMutationsObserved: 0,
  };

  if (organisms.length > 0) {
    tracker.recordedGenerationMilestones.add(0);
    pushMilestone(tracker, {
      tick: 0,
      generation: 0,
      category: 'generation',
      species: 'Biosphere',
      title: 'Generation 0 Founder Baseline Established',
      description: `${organisms.length} founder organisms recorded across ${
        SPECIES_LIST.filter((sp) => speciesGroups[sp].length > 0).length
      } active species (Diversity ${baselineDiversity}/100).`,
      metricBadge: `Gen #0 • ${organisms.length} orgs`,
      evidenceType: 'Observed Event',
    });
  }

  return tracker;
}

export function recordEvolutionBirth(
  tracker: EvolutionTrackerState,
  child: Organism,
  parentA: Organism,
  parentB: Organism,
  mutationEvents: MutationEvent[],
  tick: number
): void {
  let cohort = tracker.cohorts.get(child.generation);
  const isNewGeneration = !cohort;
  if (!cohort) {
    cohort = createCohortAccumulator(child.generation, tick);
    tracker.cohorts.set(child.generation, cohort);
  }

  addOrganismToCohort(cohort, child);
  cohort.birthsInGen += 1;
  tracker.totalBirthsObserved += 1;

  const spTracker = tracker.speciesTrackers[child.species];
  spTracker.totalCreated += 1;
  spTracker.birthsCount += 1;
  if (child.generation > spTracker.maxGeneration) {
    spTracker.maxGeneration = child.generation;
  }
  spTracker.reproducers.add(parentA.id);
  spTracker.reproducers.add(parentB.id);
  if (!spTracker.hasBaseline) {
    spTracker.baselineTraits = cloneGeneticProfile(child.geneticProfile);
    spTracker.hasBaseline = true;
  }

  let sigInThisBirth = 0;
  let largestEvent: MutationEvent | null = null;
  for (let i = 0; i < mutationEvents.length; i++) {
    const ev = mutationEvents[i];
    cohort.mutationEventsCount += 1;
    tracker.totalMutationsObserved += 1;
    spTracker.mutationCount += 1;
    if (ev.normalizedMagnitude >= SIGNIFICANT_MUTATION_SPAN_THRESHOLD) {
      cohort.significantMutationCount += 1;
      tracker.totalSignificantMutations += 1;
      spTracker.significantMutationCount += 1;
      sigInThisBirth += 1;
    }
    if (!largestEvent || ev.normalizedMagnitude > largestEvent.normalizedMagnitude) {
      largestEvent = ev;
    }
  }

  if (isNewGeneration && shouldRecordGenerationMilestone(child.generation)) {
    if (!tracker.recordedGenerationMilestones.has(child.generation)) {
      tracker.recordedGenerationMilestones.add(child.generation);
      pushMilestone(tracker, {
        tick,
        generation: child.generation,
        category: 'generation',
        species: child.species,
        title: `Generation #${child.generation} Emerged`,
        description: `First offspring of Gen #${child.generation} (${child.name}, ${child.species}) entered via reproduction of ${parentA.name} & ${parentB.name}.`,
        metricBadge: `Gen #${child.generation}`,
        evidenceType: 'Observed Event',
      });
    }
  }

  if (largestEvent && (sigInThisBirth > 0 || mutationEvents.length >= 3)) {
    const sign = largestEvent.percentChange >= 0 ? '+' : '';
    pushMilestone(tracker, {
      tick,
      generation: child.generation,
      category: 'mutation',
      species: child.species,
      title:
        sigInThisBirth > 0
          ? `Significant ${largestEvent.traitLabel} Mutation`
          : `Multi-Trait Mutation Burst (${mutationEvents.length} traits)`,
      description: `${child.name} (Gen #${child.generation}) exhibited ${largestEvent.traitLabel} shift from ${largestEvent.previousValue} to ${largestEvent.newValue} (${sign}${largestEvent.percentChange}%, ${largestEvent.normalizedMagnitude}% of trait span).`,
      metricBadge: `${largestEvent.normalizedMagnitude.toFixed(1)}% span`,
      evidenceType: 'Observed Event',
    });
  }
}

export function recordEvolutionDeath(tracker: EvolutionTrackerState, dead: Organism): void {
  const spTracker = tracker.speciesTrackers[dead.species];
  if (spTracker) {
    spTracker.deathsCount += 1;
  }
}

export function recordManualSpeciesEntry(
  tracker: EvolutionTrackerState,
  org: Organism,
  tick: number
): void {
  let cohort = tracker.cohorts.get(org.generation);
  if (!cohort) {
    cohort = createCohortAccumulator(org.generation, tick);
    tracker.cohorts.set(org.generation, cohort);
  }
  addOrganismToCohort(cohort, org);
  const spTracker = tracker.speciesTrackers[org.species];
  spTracker.totalCreated += 1;
  if (org.generation > spTracker.maxGeneration) {
    spTracker.maxGeneration = org.generation;
  }
  if (!spTracker.hasBaseline) {
    spTracker.baselineTraits = cloneGeneticProfile(org.geneticProfile);
    spTracker.hasBaseline = true;
  }
}

function buildCohortStats(cohort: GenerationCohortAccumulator): {
  meanTraits: GeneticProfile;
  stdTraits: GeneticProfile;
} {
  const n = cohort.totalEntered;
  if (n <= 0) {
    return {
      meanTraits: createZeroProfile(),
      stdTraits: createZeroProfile(),
    };
  }
  const meanTraits = createZeroProfile();
  const stdTraits = createZeroProfile();
  for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
    const key = ALL_GENETIC_TRAITS[t];
    const mean = cohort.traitSums[key] / n;
    const rawVar = Math.max(0, cohort.traitSumSquares[key] / n - mean * mean);
    const std = n >= 2 ? Math.sqrt(rawVar) : 0;
    meanTraits[key] = roundForTrait(key, mean);
    stdTraits[key] = Number(std.toFixed(Math.max(2, GENETIC_TRAIT_META[key].decimals)));
  }
  return { meanTraits, stdTraits };
}

export interface EvolutionStepParams {
  tick: number;
  organisms: Organism[];
  generationSelection: GenerationSelectionStats[];
  speciesBreakdown: Record<SpeciesType, number>;
  geneticDiversityIndex: number;
  newExtinctions: ExtinctionRecord[];
}

export function stepEvolutionAnalytics(
  tracker: EvolutionTrackerState,
  params: EvolutionStepParams
): EvolutionaryIntelligenceData {
  const {
    tick,
    organisms,
    generationSelection,
    speciesBreakdown,
    geneticDiversityIndex,
    newExtinctions,
  } = params;

  // Record authentic extinction events forwarded from Phase 7.4 resilience monitor
  for (let i = 0; i < newExtinctions.length; i++) {
    const ext = newExtinctions[i];
    pushMilestone(tracker, {
      tick: ext.tick,
      generation: ext.generationAtExtinction,
      category: 'extinction',
      species: ext.isTotalCollapse ? 'Biosphere' : (ext.species as SpeciesType),
      title: ext.isTotalCollapse ? 'Ecosystem Collapse (Pop 0)' : `${ext.species} Extinction`,
      description: `${ext.species} dropped to 0 living specimens (peak ${ext.peakPopulation}). Observed context: ${ext.cause}.`,
      metricBadge: `Richness ${ext.richnessAfter}/4`,
      evidenceType: 'Observed Event',
    });
  }

  // Group living organisms by generation and by species for live cross-sections
  const livingByGen = new Map<number, Organism[]>();
  const livingBySpecies: Record<SpeciesType, Organism[]> = {
    'Photovore Alpha': [],
    'Omnivore Beta': [],
    'Apex Carnivore': [],
    'Drifter Stalker': [],
  };
  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    let gList = livingByGen.get(o.generation);
    if (!gList) {
      gList = [];
      livingByGen.set(o.generation, gList);
    }
    gList.push(o);
    livingBySpecies[o.species].push(o);
  }

  // Map existing generationSelection to reuse fitness, compatibility, and diversity calculations
  const genSelMap = new Map<number, GenerationSelectionStats>();
  for (let i = 0; i < generationSelection.length; i++) {
    genSelMap.set(generationSelection[i].generation, generationSelection[i]);
  }

  const allGenKeys = Array.from(tracker.cohorts.keys()).sort((a, b) => a - b);
  const generations: GenerationEvolutionSnapshot[] = allGenKeys.map((gen) => {
    const cohort = tracker.cohorts.get(gen)!;
    const living = livingByGen.get(gen) ?? [];
    const sel = genSelMap.get(gen);
    const { meanTraits, stdTraits } = buildCohortStats(cohort);

    const avgFit =
      sel && living.length > 0
        ? sel.averageFitness
        : living.length > 0
        ? Math.round(living.reduce((s, o) => s + o.fitnessScore, 0) / living.length)
        : 0;
    const avgCompat =
      sel && living.length > 0
        ? sel.averageCompatibility
        : living.length > 0
        ? Math.round(living.reduce((s, o) => s + (o.compatibility?.overall ?? 50), 0) / living.length)
        : 0;
    const genDiv =
      gen === 0 && living.length < 2
        ? tracker.baselineGeneticDiversity
        : sel && living.length >= 2
        ? sel.geneticDiversity
        : computeGeneticDiversityIndex(living);

    const mutationRatePerBirth =
      cohort.birthsInGen > 0
        ? Number((cohort.mutationEventsCount / cohort.birthsInGen).toFixed(2))
        : 0;

    return {
      generation: gen,
      firstObservedTick: cohort.firstObservedTick,
      totalEntered: cohort.totalEntered,
      livingCount: living.length,
      birthsInGen: cohort.birthsInGen,
      mutationEventsCount: cohort.mutationEventsCount,
      significantMutationCount: cohort.significantMutationCount,
      mutationRatePerBirth,
      meanTraits,
      stdTraits,
      geneticDiversity: genDiv,
      averageFitness: avgFit,
      averageCompatibility: avgCompat,
    };
  });

  // Compute live trait means & stds across current living population (or zero if extinct)
  const liveMeans = computeAverageGeneticTraits(organisms);
  const liveStds = computeLivingProfileStd(organisms, liveMeans);
  const genIndices = generations.map((g) => g.generation);

  const traitAnalytics: TraitEvolutionStats[] = ALL_GENETIC_TRAITS.map((key) => {
    const meta = GENETIC_TRAIT_META[key];
    const span = Math.max(1e-6, meta.max - meta.min);
    const baselineMean = tracker.baselineGeneticTraits[key];
    const currentMean = organisms.length > 0 ? liveMeans[key] : baselineMean;
    const baselineStd = tracker.baselineStdTraits[key];
    const currentStd = organisms.length > 0 ? liveStds[key] : 0;

    const meanShiftPercentOfSpan =
      organisms.length > 0
        ? Number((((currentMean - baselineMean) / span) * 100).toFixed(2))
        : 0;

    const variabilityChangePct =
      organisms.length >= 2 && baselineStd > 1e-6
        ? Number((((currentStd - baselineStd) / baselineStd) * 100).toFixed(1))
        : 0;

    const liveBands =
      organisms.length > 0 ? computeBandShares(organisms, key) : { low: 0, mid: 0, high: 0 };
    const baseBands = tracker.baselineBandShares[key] ?? { low: 0, mid: 0, high: 0 };
    const highBandShiftPct =
      organisms.length > 0
        ? Number((liveBands.high - baseBands.high).toFixed(1))
        : 0;

    let selectionPattern: TraitSelectionPattern = 'Drift / Stable';
    if (meanShiftPercentOfSpan >= 5) {
      selectionPattern = 'Directional (+)';
    } else if (meanShiftPercentOfSpan <= -5) {
      selectionPattern = 'Directional (-)';
    } else if (variabilityChangePct <= -15 && organisms.length >= 4) {
      selectionPattern = 'Stabilizing';
    } else if (variabilityChangePct >= 15 && organisms.length >= 4) {
      selectionPattern = 'Diversifying';
    }

    const genMeans = generations.map((g) => g.meanTraits[key]);
    const timeCorrelationR = computePearsonR(genIndices, genMeans);

    // Record sustained trait-shift milestones when a real shift >= 10% of span is observed
    if (organisms.length >= 4 && Math.abs(meanShiftPercentOfSpan) >= 10) {
      const dirKey = `${key}:${meanShiftPercentOfSpan > 0 ? 'up' : 'down'}`;
      if (!tracker.recordedTraitShiftMilestones.has(dirKey)) {
        tracker.recordedTraitShiftMilestones.add(dirKey);
        const maxGenNow = generations.length > 0 ? generations[generations.length - 1].generation : 0;
        pushMilestone(tracker, {
          tick,
          generation: maxGenNow,
          category: 'trait-shift',
          species: 'Biosphere',
          title: `Observed ${meta.label} Shift (${meanShiftPercentOfSpan > 0 ? '+' : ''}${meanShiftPercentOfSpan.toFixed(1)}%)`,
          description: `Living population mean ${meta.label.toLowerCase()} moved from Gen #0 baseline (${baselineMean}${meta.unit}) to ${currentMean}${meta.unit}. Associated with survival/reproduction differences across ticks, not isolated proof of direct single-trait causation.`,
          metricBadge: `${meanShiftPercentOfSpan > 0 ? '+' : ''}${meanShiftPercentOfSpan.toFixed(1)}% span`,
          evidenceType: 'Observed Correlation',
        });
      }
    }

    return {
      trait: key,
      label: meta.label,
      unit: meta.unit,
      min: meta.min,
      max: meta.max,
      baselineMean,
      currentMean,
      baselineStd,
      currentStd,
      variabilityChangePct,
      meanShiftPercentOfSpan,
      lowBandShare: liveBands.low,
      midBandShare: liveBands.mid,
      highBandShare: liveBands.high,
      baselineHighBandShare: baseBands.high,
      highBandShiftPct,
      selectionPattern,
      timeCorrelationR,
    };
  });

  // Detect notable genetic diversity shift (>= 15 points from baseline)
  if (organisms.length >= 4 && tracker.baselineGeneticDiversity > 0) {
    const divDelta = geneticDiversityIndex - tracker.baselineGeneticDiversity;
    if (Math.abs(divDelta) >= 15) {
      const bucket = divDelta > 0 ? 'diversity_gain' : 'diversity_loss';
      if (!tracker.recordedDiversityShiftBuckets.has(bucket)) {
        tracker.recordedDiversityShiftBuckets.add(bucket);
        const maxGenNow = generations.length > 0 ? generations[generations.length - 1].generation : 0;
        pushMilestone(tracker, {
          tick,
          generation: maxGenNow,
          category: 'diversity',
          species: 'Biosphere',
          title:
            divDelta > 0
              ? `Genetic Diversity Expansion (+${divDelta} pts)`
              : `Genetic Diversity Bottleneck (${divDelta} pts)`,
          description: `Population genetic diversity index shifted from Gen #0 (${tracker.baselineGeneticDiversity}/100) to ${geneticDiversityIndex}/100 across ${organisms.length} living organisms.`,
          metricBadge: `${geneticDiversityIndex}/100`,
          evidenceType: 'Observed Correlation',
        });
      }
    }
  }

  // Species comparison using actual cohort accumulators & live organisms
  const speciesComparison: SpeciesEvolutionComparison[] = SPECIES_LIST.map((sp) => {
    const st = tracker.speciesTrackers[sp];
    const living = livingBySpecies[sp];
    const livingCount = speciesBreakdown[sp] ?? living.length;
    const currentTraits =
      living.length > 0 ? computeAverageGeneticTraits(living) : createZeroProfile();

    const avgFit =
      living.length > 0
        ? Math.round(living.reduce((s, o) => s + o.fitnessScore, 0) / living.length)
        : 0;
    const avgCompat =
      living.length > 0
        ? Math.round(living.reduce((s, o) => s + (o.compatibility?.overall ?? 50), 0) / living.length)
        : 0;
    const avgGenAdapt =
      living.length > 0
        ? Math.round(
            living.reduce((s, o) => s + (o.compatibility?.geneticAdaptationScore ?? 50), 0) /
              living.length
          )
        : 0;
    const avgGen =
      living.length > 0
        ? Number((living.reduce((s, o) => s + o.generation, 0) / living.length).toFixed(2))
        : st.maxGeneration;

    const traitDeltasPercentOfSpan = emptyTraitRecord(0);
    for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
      const key = ALL_GENETIC_TRAITS[t];
      const meta = GENETIC_TRAIT_META[key];
      const span = Math.max(1e-6, meta.max - meta.min);
      if (living.length > 0 && st.hasBaseline) {
        traitDeltasPercentOfSpan[key] = Number(
          (((currentTraits[key] - st.baselineTraits[key]) / span) * 100).toFixed(2)
        );
      } else {
        traitDeltasPercentOfSpan[key] = 0;
      }
    }

    const reproRate =
      st.totalCreated > 0
        ? Math.round((st.reproducers.size / st.totalCreated) * 100)
        : 0;

    return {
      species: sp,
      livingCount,
      totalCreated: st.totalCreated,
      birthsCount: st.birthsCount,
      deathsCount: st.deathsCount,
      reproducersCount: st.reproducers.size,
      reproductiveSuccessRate: reproRate,
      maxGeneration: st.maxGeneration,
      avgGeneration: avgGen,
      averageFitness: avgFit,
      averageCompatibility: avgCompat,
      averageGeneticAdaptation: avgGenAdapt,
      mutationCount: st.mutationCount,
      significantMutationCount: st.significantMutationCount,
      baselineTraits: cloneGeneticProfile(st.baselineTraits),
      currentTraits,
      traitDeltasPercentOfSpan,
    };
  });

  // Evolutionary Trends & Unusual Developments (strictly grounded in actual records with correlation vs causation caveats)
  const trends: EvolutionaryTrendInsight[] = [];

  if (organisms.length === 0) {
    trends.push({
      id: 'trend_collapsed',
      type: 'diversity-shift',
      title: 'Living Population Collapsed to Zero',
      summary: `All ${tracker.totalBirthsObserved + (generations[0]?.totalEntered ?? 0)} recorded organisms have perished by tick #${tick}. Historical generation cohorts (${generations.length}) remain preserved for post-collapse inspection.`,
      correlationR: null,
      evidenceCaveat:
        'Observed demographic state; multiple environmental, metabolic, and stochastic factors may have contributed concurrently.',
    });
  } else {
    // 1. Strongest directional / correlated trait shift
    const sortedByShift = [...traitAnalytics].sort(
      (a, b) => Math.abs(b.meanShiftPercentOfSpan) - Math.abs(a.meanShiftPercentOfSpan)
    );
    const topTrait = sortedByShift[0];
    if (topTrait && Math.abs(topTrait.meanShiftPercentOfSpan) >= 3) {
      const sign = topTrait.meanShiftPercentOfSpan >= 0 ? '+' : '';
      trends.push({
        id: `trend_dir_${topTrait.trait}`,
        type: 'directional-shift',
        title: `${topTrait.label} Shifted ${sign}${topTrait.meanShiftPercentOfSpan.toFixed(1)}% vs Gen #0`,
        summary: `Living population average changed from ${topTrait.baselineMean}${topTrait.unit} (Gen #0) to ${topTrait.currentMean}${topTrait.unit}; high-band frequency shifted ${
          topTrait.highBandShiftPct >= 0 ? '+' : ''
        }${topTrait.highBandShiftPct}% (${topTrait.selectionPattern}).`,
        correlationR: topTrait.timeCorrelationR,
        evidenceCaveat:
          topTrait.timeCorrelationR !== null
            ? `Observed correlation across ${generations.length} generations (r = ${topTrait.timeCorrelationR}); correlation with generation number reflects co-occurring selection, drift, and species composition changes rather than isolated single-trait causation.`
            : 'Insufficient multi-generation span for trend correlation; reflects baseline-to-current difference only.',
      });
    }

    // 2. Strongest trait variability change (canalization vs diversification)
    const sortedByVar = [...traitAnalytics].sort(
      (a, b) => Math.abs(b.variabilityChangePct) - Math.abs(a.variabilityChangePct)
    );
    const varTrait = sortedByVar[0];
    if (varTrait && Math.abs(varTrait.variabilityChangePct) >= 12) {
      trends.push({
        id: `trend_var_${varTrait.trait}`,
        type: 'variability-change',
        title:
          varTrait.variabilityChangePct < 0
            ? `${varTrait.label} Variability Narrowed (${varTrait.variabilityChangePct}%)`
            : `${varTrait.label} Variability Expanded (+${varTrait.variabilityChangePct}%)`,
        summary: `Phenotypic spread (σ) moved from ${varTrait.baselineStd} at Gen #0 to ${varTrait.currentStd} in living organisms.`,
        correlationR: varTrait.timeCorrelationR,
        evidenceCaveat:
          'Observed variance change across living specimens; narrowing can arise from bottlenecks or species loss as well as stabilizing selection.',
      });
    }

    // 3. Diversity shift vs Gen #0
    const divDelta = geneticDiversityIndex - tracker.baselineGeneticDiversity;
    if (Math.abs(divDelta) >= 8 || generations.length >= 2) {
      trends.push({
        id: 'trend_diversity',
        type: 'diversity-shift',
        title: `Genetic Diversity ${divDelta >= 0 ? `+${divDelta}` : divDelta} pts vs Founder Baseline`,
        summary: `Current living diversity index is ${geneticDiversityIndex}/100 compared to ${tracker.baselineGeneticDiversity}/100 at tick #0 across ${generations.length} observed generations.`,
        correlationR: computePearsonR(
          generations.map((g) => g.generation),
          generations.map((g) => g.geneticDiversity)
        ),
        evidenceCaveat:
          'Observed summary of within-population trait standard deviations; reflects combined mutation input, lineage turnover, and demographic fluctuations.',
      });
    }

    // 4. Unusual mutation bursts or species divergence
    if (tracker.totalSignificantMutations > 0) {
      trends.push({
        id: 'trend_outlier_mut',
        type: 'outlier-mutation',
        title: `${tracker.totalSignificantMutations} Significant Trait Mutations Recorded`,
        summary: `${tracker.totalSignificantMutations} out of ${tracker.totalMutationsObserved} total mutations exceeded ≥15% of their valid trait span across ${tracker.totalBirthsObserved} observed births.`,
        correlationR: null,
        evidenceCaveat:
          'Observed count of large-magnitude mutation events from birth records; individual mutation persistence depends on subsequent mate pairing and survival.',
      });
    }

    const activeSpecies = speciesComparison.filter((s) => s.livingCount > 0);
    if (activeSpecies.length >= 2) {
      const byCompat = [...activeSpecies].sort(
        (a, b) => b.averageCompatibility - a.averageCompatibility
      );
      const topSp = byCompat[0];
      const lowSp = byCompat[byCompat.length - 1];
      const gap = topSp.averageCompatibility - lowSp.averageCompatibility;
      if (gap >= 8) {
        trends.push({
          id: 'trend_species_div',
          type: 'species-divergence',
          title: `Species Compatibility Gap: ${topSp.species} vs ${lowSp.species}`,
          summary: `${topSp.species} averages ${topSp.averageCompatibility}% compatibility (${topSp.reproductiveSuccessRate}% repro success) vs ${lowSp.species} at ${lowSp.averageCompatibility}% (${lowSp.reproductiveSuccessRate}% repro success).`,
          correlationR: null,
          evidenceCaveat:
            'Observed inter-species difference under current environmental parameters; reflects baseline species archetypes combined with inherited drift.',
        });
      }
    }
  }

  const meanMutationRatePerBirth =
    tracker.totalBirthsObserved > 0
      ? Number((tracker.totalMutationsObserved / tracker.totalBirthsObserved).toFixed(2))
      : 0;

  return {
    timeline: tracker.milestones.map((m) => ({ ...m })),
    generations,
    traitAnalytics,
    speciesComparison,
    trends,
    significantMutationCount: tracker.totalSignificantMutations,
    totalObservedGenerations: generations.length,
    meanMutationRatePerBirth,
  };
}

export function cloneEvolutionData(
  data: EvolutionaryIntelligenceData
): EvolutionaryIntelligenceData {
  return {
    timeline: data.timeline.map((m) => ({ ...m })),
    generations: data.generations.map((g) => ({
      ...g,
      meanTraits: { ...g.meanTraits },
      stdTraits: { ...g.stdTraits },
    })),
    traitAnalytics: data.traitAnalytics.map((t) => ({ ...t })),
    speciesComparison: data.speciesComparison.map((s) => ({
      ...s,
      baselineTraits: { ...s.baselineTraits },
      currentTraits: { ...s.currentTraits },
      traitDeltasPercentOfSpan: { ...s.traitDeltasPercentOfSpan },
    })),
    trends: data.trends.map((tr) => ({ ...tr })),
    significantMutationCount: data.significantMutationCount,
    totalObservedGenerations: data.totalObservedGenerations,
    meanMutationRatePerBirth: data.meanMutationRatePerBirth,
  };
}

export function filterEvolutionTimeline(
  timeline: EvolutionaryMilestone[],
  category: EvolutionaryMilestoneCategory | 'all'
): EvolutionaryMilestone[] {
  if (category === 'all') return timeline;
  return timeline.filter((m) => m.category === category);
}
