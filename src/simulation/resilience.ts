import {
  DynamicEnvironmentState,
  EnvironmentalEvent,
  EnvironmentalEventType,
  ExtinctionRecord,
  GenerationBiodiversityPoint,
  Organism,
  ResilienceDisturbanceSummary,
  ResilienceHistoryPoint,
  ResilienceMonitoringMetrics,
  SpeciesResilienceProfile,
  SpeciesType,
  SpeciesVulnerabilityStatus,
  StabilityStatus,
} from '../types/simulation';

const SPECIES_LIST: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

const WINDOW_SIZE = 60;

let extinctionCounter = 0;

export function resetResilienceCounter(): void {
  extinctionCounter = 0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function meanAndStd(values: number[]): { mean: number; std: number; cv: number } {
  if (values.length === 0) return { mean: 0, std: 0, cv: 0 };
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  const mean = sum / values.length;
  if (values.length < 2 || mean <= 0) {
    return { mean, std: 0, cv: 0 };
  }
  let sqDiff = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - mean;
    sqDiff += d * d;
  }
  const std = Math.sqrt(sqDiff / values.length);
  const cv = std / mean;
  return { mean, std, cv };
}

export interface SpeciesTrackerInternal {
  everExisted: boolean;
  peakCount: number;
  lastCount: number;
  inCriticalDecline: boolean;
  passedThroughDecline: boolean;
  extinct: boolean;
  lastMaxGeneration: number;
}

export interface ResilienceMonitorState {
  populationWindow: number[];
  resourceWindow: number[];
  speciesWindows: Record<SpeciesType, number[]>;
  speciesTrackers: Record<SpeciesType, SpeciesTrackerInternal>;
  initialSpeciesRichness: number;
  totalEcosystemExtinct: boolean;
  lastPopulation: number;
  lastBiodiversity: number;
  lastStability: number;
  lastResources: number;
  disturbanceOrder: string[];
  disturbances: Map<string, ResilienceDisturbanceSummary>;
  extinctionHistory: ExtinctionRecord[];
  latestMetrics: ResilienceMonitoringMetrics;
}

/**
 * Computes Shannon-Wiener index H', Simpson diversity (1 - D), Pielou evenness J',
 * species richness S, and normalized Biodiversity Index B in [0, 100].
 *
 * Formulas:
 * - Richness S = |{ i : n_i > 0 }|
 * - H' = -sum_{n_i > 0} p_i * ln(p_i), where p_i = n_i / N
 * - J' = H' / ln(S) for S > 1 (0 otherwise)
 * - 1 - D = 1 - sum_i p_i^2
 * - B = 100 * H' / ln(S_max), with S_max = 4 species
 */
export function computeBiodiversityFromCounts(
  speciesCounts: Record<SpeciesType, number>,
  maxSpecies = SPECIES_LIST.length
): {
  speciesRichness: number;
  shannonIndex: number;
  simpsonDiversity: number;
  evenness: number;
  biodiversityIndex: number;
} {
  let total = 0;
  let richness = 0;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const c = Math.max(0, speciesCounts[SPECIES_LIST[i]] ?? 0);
    total += c;
    if (c > 0) richness += 1;
  }

  if (total === 0 || richness === 0) {
    return {
      speciesRichness: 0,
      shannonIndex: 0,
      simpsonDiversity: 0,
      evenness: 0,
      biodiversityIndex: 0,
    };
  }

  let shannon = 0;
  let simpsonSumSq = 0;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const c = Math.max(0, speciesCounts[SPECIES_LIST[i]] ?? 0);
    if (c <= 0) continue;
    const p = c / total;
    shannon -= p * Math.log(p);
    simpsonSumSq += p * p;
  }

  const simpsonDiversity = clamp(1 - simpsonSumSq, 0, 1);
  const evenness = richness > 1 ? clamp(shannon / Math.log(richness), 0, 1) : 0;
  const maxEntropy = Math.log(Math.max(2, maxSpecies));
  const biodiversityIndex = Math.round(clamp((shannon / maxEntropy) * 100, 0, 100));

  return {
    speciesRichness: richness,
    shannonIndex: Number(shannon.toFixed(3)),
    simpsonDiversity: Number(simpsonDiversity.toFixed(3)),
    evenness: Number(evenness.toFixed(3)),
    biodiversityIndex,
  };
}

export function computeGenerationBiodiversity(
  organisms: Organism[]
): GenerationBiodiversityPoint[] {
  const byGen = new Map<number, Record<SpeciesType, number>>();
  const popByGen = new Map<number, number>();

  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    let counts = byGen.get(o.generation);
    if (!counts) {
      counts = {
        'Photovore Alpha': 0,
        'Omnivore Beta': 0,
        'Apex Carnivore': 0,
        'Drifter Stalker': 0,
      };
      byGen.set(o.generation, counts);
    }
    counts[o.species] += 1;
    popByGen.set(o.generation, (popByGen.get(o.generation) ?? 0) + 1);
  }

  const gens = Array.from(byGen.keys()).sort((a, b) => a - b);
  return gens.map((gen) => {
    const counts = byGen.get(gen)!;
    const bio = computeBiodiversityFromCounts(counts);
    return {
      generation: gen,
      population: popByGen.get(gen) ?? 0,
      speciesRichness: bio.speciesRichness,
      shannonIndex: bio.shannonIndex,
      evenness: bio.evenness,
      biodiversityIndex: bio.biodiversityIndex,
    };
  });
}

function classifyVulnerability(score: number, extinct: boolean): SpeciesVulnerabilityStatus {
  if (extinct) return 'Extinct';
  if (score >= 70) return 'Critical';
  if (score >= 48) return 'Vulnerable';
  if (score >= 25) return 'Moderate';
  return 'Resilient';
}

function classifyStabilityStatus(
  totalPopulation: number,
  stabilityIndex: number,
  populationCVPercent: number,
  resourceCount: number
): { status: StabilityStatus; reasons: string[] } {
  const reasons: string[] = [];
  if (totalPopulation === 0) {
    return { status: 'Collapsed', reasons: ['Zero living organisms remain in the biosphere'] };
  }

  if (populationCVPercent > 26) {
    reasons.push(`High population oscillation (CV ${populationCVPercent.toFixed(1)}%)`);
  } else if (populationCVPercent > 12) {
    reasons.push(`Moderate population variability (CV ${populationCVPercent.toFixed(1)}%)`);
  }

  const minHealthyResources = Math.max(5, totalPopulation * 0.35);
  if (resourceCount < minHealthyResources) {
    reasons.push(`Resource bottleneck (${resourceCount} nodes for ${totalPopulation} organisms)`);
  }

  if (stabilityIndex < 45 || populationCVPercent > 28 || resourceCount < Math.max(3, totalPopulation * 0.2)) {
    return {
      status: 'Unstable',
      reasons: reasons.length > 0 ? reasons : ['Ecosystem stability index below critical 45% threshold'],
    };
  }
  if (stabilityIndex < 70 || reasons.length > 0) {
    return {
      status: 'Fluctuating',
      reasons: reasons.length > 0 ? reasons : ['Dynamic adjustment across trophic cohorts'],
    };
  }
  return { status: 'Stable', reasons: [] };
}

export function createInitialResilienceMonitor(
  organisms: Organism[],
  resourcesCount: number,
  dynamicEnv: DynamicEnvironmentState,
  geneticDiversityIndex: number,
  averageCompatibility: number
): ResilienceMonitorState {
  const counts: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };
  const compatSums: Record<SpeciesType, { sum: number; count: number }> = {
    'Photovore Alpha': { sum: 0, count: 0 },
    'Omnivore Beta': { sum: 0, count: 0 },
    'Apex Carnivore': { sum: 0, count: 0 },
    'Drifter Stalker': { sum: 0, count: 0 },
  };
  const maxGenBySpecies: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };

  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    counts[o.species] += 1;
    compatSums[o.species].sum += o.compatibility?.overall ?? 70;
    compatSums[o.species].count += 1;
    if (o.generation > maxGenBySpecies[o.species]) {
      maxGenBySpecies[o.species] = o.generation;
    }
  }

  const speciesWindows = {} as Record<SpeciesType, number[]>;
  const speciesTrackers = {} as Record<SpeciesType, SpeciesTrackerInternal>;
  const speciesProfiles: SpeciesResilienceProfile[] = [];

  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    const c = counts[sp];
    speciesWindows[sp] = [c];
    speciesTrackers[sp] = {
      everExisted: c > 0,
      peakCount: c,
      lastCount: c,
      inCriticalDecline: false,
      passedThroughDecline: false,
      extinct: false,
      lastMaxGeneration: maxGenBySpecies[sp],
    };
    const avgCompat = compatSums[sp].count > 0 ? Math.round(compatSums[sp].sum / compatSums[sp].count) : 0;
    const vuln = c === 0 ? 100 : Math.round(clamp((100 - avgCompat) * 0.55, 0, 100));
    speciesProfiles.push({
      species: sp,
      currentCount: c,
      peakCount: c,
      fluctuationCV: 0,
      avgCompatibility: avgCompat,
      disturbanceDropPct: 0,
      vulnerabilityScore: vuln,
      status: classifyVulnerability(vuln, c === 0 && speciesTrackers[sp].everExisted),
      bottlenecked: false,
      extinct: false,
    });
  }

  const bio = computeBiodiversityFromCounts(counts);
  const resSupplyRatio =
    organisms.length > 0 ? clamp(resourcesCount / Math.max(8, organisms.length * 1.25), 0, 1) : 1;
  const resourceStabilityScore = Math.round((0.55 * resSupplyRatio + 0.45) * 100);
  const envStab = clamp(dynamicEnv.environmentalStability, 0, 100);
  const stabilityIndex =
    organisms.length === 0
      ? 0
      : Math.round(0.38 * 100 + 0.27 * 100 + 0.20 * resourceStabilityScore + 0.15 * envStab);

  const resilienceIndex =
    organisms.length === 0
      ? 0
      : Math.round(
          clamp(
            0.35 * bio.biodiversityIndex +
              0.30 * averageCompatibility +
              0.20 * geneticDiversityIndex +
              0.15 * stabilityIndex,
            0,
            100
          )
        );

  const { status, reasons } = classifyStabilityStatus(
    organisms.length,
    stabilityIndex,
    0,
    resourcesCount
  );

  const latestMetrics: ResilienceMonitoringMetrics = {
    ecosystemStabilityIndex: stabilityIndex,
    populationStabilityScore: organisms.length > 0 ? 100 : 0,
    speciesStabilityScore: organisms.length > 0 ? 100 : 0,
    resourceStabilityScore: organisms.length > 0 ? resourceStabilityScore : 0,
    populationCV: 0,
    stabilityStatus: status,
    instabilityReasons: reasons,
    speciesRichness: bio.speciesRichness,
    initialSpeciesRichness: bio.speciesRichness,
    speciesDiversityLoss: 0,
    shannonIndex: bio.shannonIndex,
    simpsonDiversity: bio.simpsonDiversity,
    evenness: bio.evenness,
    biodiversityIndex: bio.biodiversityIndex,
    ecosystemResilienceIndex: resilienceIndex,
    meanRecoveryTimeTicks: null,
    completedDisturbanceCount: 0,
    temporaryDeclinesActive: 0,
    extinctionCount: 0,
    speciesProfiles,
    generationBiodiversity: computeGenerationBiodiversity(organisms),
    disturbanceResilience: [],
  };

  return {
    populationWindow: [organisms.length],
    resourceWindow: [resourcesCount],
    speciesWindows,
    speciesTrackers,
    initialSpeciesRichness: bio.speciesRichness,
    totalEcosystemExtinct: organisms.length === 0,
    lastPopulation: organisms.length,
    lastBiodiversity: bio.biodiversityIndex,
    lastStability: stabilityIndex,
    lastResources: resourcesCount,
    disturbanceOrder: [],
    disturbances: new Map(),
    extinctionHistory: [],
    latestMetrics,
  };
}

export function stepResilienceMonitor(
  monitor: ResilienceMonitorState,
  params: {
    tick: number;
    organisms: Organism[];
    speciesBreakdown: Record<SpeciesType, number>;
    resourcesCount: number;
    dynamicEnv: DynamicEnvironmentState;
    averageCompatibility: number;
    geneticDiversityIndex: number;
    recentCausesBySpecies?: Partial<Record<SpeciesType, string>>;
    startedEvent?: EnvironmentalEvent | null;
    endedEvent?: EnvironmentalEvent | null;
    completedRecoveryEvent?: EnvironmentalEvent | null;
    environmentalEvents?: EnvironmentalEvent[];
  }
): {
  metrics: ResilienceMonitoringMetrics;
  newExtinctions: ExtinctionRecord[];
} {
  const {
    tick,
    organisms,
    speciesBreakdown,
    resourcesCount,
    dynamicEnv,
    averageCompatibility,
    geneticDiversityIndex,
    recentCausesBySpecies,
    startedEvent,
    endedEvent,
    completedRecoveryEvent,
    environmentalEvents,
  } = params;

  const totalPop = organisms.length;
  const newExtinctions: ExtinctionRecord[] = [];

  // 1. Update rolling windows (real simulation counts only)
  monitor.populationWindow.push(totalPop);
  if (monitor.populationWindow.length > WINDOW_SIZE) monitor.populationWindow.shift();

  monitor.resourceWindow.push(resourcesCount);
  if (monitor.resourceWindow.length > WINDOW_SIZE) monitor.resourceWindow.shift();

  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    const w = monitor.speciesWindows[sp];
    w.push(speciesBreakdown[sp]);
    if (w.length > WINDOW_SIZE) w.shift();
  }

  // 2. Ecosystem Stability Equations
  const popStats = meanAndStd(monitor.populationWindow);
  const populationCV = Number((popStats.cv * 100).toFixed(1));
  const populationStabilityScore =
    totalPop === 0 ? 0 : Math.round(clamp(100 * Math.exp(-2.5 * popStats.cv), 0, 100));

  let cvSum = 0;
  let activeSpeciesWindows = 0;
  const speciesCVMap = {} as Record<SpeciesType, number>;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    const spStats = meanAndStd(monitor.speciesWindows[sp]);
    speciesCVMap[sp] = Number((spStats.cv * 100).toFixed(1));
    if (spStats.mean >= 0.5) {
      cvSum += spStats.cv;
      activeSpeciesWindows += 1;
    }
  }
  const meanSpeciesCV = activeSpeciesWindows > 0 ? cvSum / activeSpeciesWindows : 0;
  const speciesStabilityScore =
    totalPop === 0 ? 0 : Math.round(clamp(100 * Math.exp(-1.8 * meanSpeciesCV), 0, 100));

  const resStats = meanAndStd(monitor.resourceWindow);
  const resAdequacy = totalPop > 0 ? clamp(resourcesCount / Math.max(8, totalPop * 1.25), 0, 1) : 1;
  const resourceStabilityScore =
    totalPop === 0
      ? 0
      : Math.round(
          clamp((0.55 * resAdequacy + 0.45 * Math.exp(-1.5 * resStats.cv)) * 100, 0, 100)
        );

  const envStab = clamp(dynamicEnv.environmentalStability, 0, 100);
  const ecosystemStabilityIndex =
    totalPop === 0
      ? 0
      : Math.round(
          clamp(
            0.38 * populationStabilityScore +
              0.27 * speciesStabilityScore +
              0.20 * resourceStabilityScore +
              0.15 * envStab,
            0,
            100
          )
        );

  const { status: stabilityStatus, reasons: instabilityReasons } = classifyStabilityStatus(
    totalPop,
    ecosystemStabilityIndex,
    populationCV,
    resourcesCount
  );

  // 3. Biodiversity Metrics
  const bio = computeBiodiversityFromCounts(speciesBreakdown);
  const speciesDiversityLoss = Math.max(0, monitor.initialSpeciesRichness - bio.speciesRichness);
  const generationBiodiversity = computeGenerationBiodiversity(organisms);

  // 4. Extinction Monitoring (strictly distinguishing temporary decline vs actual extinction)
  const maxGenBySpecies: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };
  const compatBySpecies: Record<SpeciesType, { sum: number; count: number }> = {
    'Photovore Alpha': { sum: 0, count: 0 },
    'Omnivore Beta': { sum: 0, count: 0 },
    'Apex Carnivore': { sum: 0, count: 0 },
    'Drifter Stalker': { sum: 0, count: 0 },
  };
  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    if (o.generation > maxGenBySpecies[o.species]) maxGenBySpecies[o.species] = o.generation;
    compatBySpecies[o.species].sum += o.compatibility?.overall ?? 50;
    compatBySpecies[o.species].count += 1;
  }

  let temporaryDeclinesActive = 0;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    const count = speciesBreakdown[sp];
    const tr = monitor.speciesTrackers[sp];

    if (count > 0) {
      if (!tr.everExisted) {
        tr.everExisted = true;
        monitor.initialSpeciesRichness = Math.max(monitor.initialSpeciesRichness, bio.speciesRichness);
      }
      if (tr.extinct) {
        // Species was manually re-introduced after an earlier extinction
        tr.extinct = false;
        for (let k = 0; k < monitor.extinctionHistory.length; k++) {
          if (monitor.extinctionHistory[k].species === sp) {
            monitor.extinctionHistory[k].reintroduced = true;
          }
        }
      }
      tr.peakCount = Math.max(tr.peakCount, count);
      tr.lastMaxGeneration = maxGenBySpecies[sp];

      const criticalThreshold = tr.peakCount >= 5 ? Math.max(2, Math.round(tr.peakCount * 0.2)) : tr.peakCount >= 3 ? 1 : 0;
      const recoveryThreshold = Math.max(criticalThreshold + 1, Math.round(tr.peakCount * 0.35));

      if (criticalThreshold > 0 && count <= criticalThreshold) {
        tr.inCriticalDecline = true;
        tr.passedThroughDecline = true;
        temporaryDeclinesActive += 1;
      } else if (tr.inCriticalDecline && count >= recoveryThreshold) {
        // Recovered from a temporary decline without going extinct
        tr.inCriticalDecline = false;
      } else if (tr.inCriticalDecline) {
        temporaryDeclinesActive += 1;
      }
    } else if (tr.everExisted && !tr.extinct && tr.lastCount > 0) {
      // Actual species extinction (living count fell to 0)
      tr.extinct = true;
      tr.inCriticalDecline = false;
      extinctionCounter += 1;
      const activeEvType: EnvironmentalEventType | null = dynamicEnv.activeEvent?.type ?? null;
      const record: ExtinctionRecord = {
        id: `ext_${extinctionCounter.toString(36)}_${tick}`,
        species: sp,
        isTotalCollapse: false,
        tick,
        timestamp: new Date().toLocaleTimeString(),
        generationAtExtinction: tr.lastMaxGeneration,
        peakPopulation: tr.peakCount,
        previousCount: tr.lastCount,
        activeEventType: activeEvType,
        biodiversityBefore: monitor.lastBiodiversity,
        biodiversityAfter: bio.biodiversityIndex,
        richnessAfter: bio.speciesRichness,
        biodiversityLoss: Math.max(0, monitor.lastBiodiversity - bio.biodiversityIndex),
        passedThroughDecline: tr.passedThroughDecline,
        reintroduced: false,
        cause:
          recentCausesBySpecies?.[sp] ??
          (activeEvType ? `${activeEvType} stress & resource depletion` : 'Environmental & competitive selection'),
      };
      monitor.extinctionHistory.unshift(record);
      newExtinctions.push(record);
    }

    tr.lastCount = count;
  }

  // Detect Total Ecosystem Collapse when living pop drops from > 0 to 0
  if (totalPop === 0 && !monitor.totalEcosystemExtinct && monitor.lastPopulation > 0) {
    monitor.totalEcosystemExtinct = true;
    extinctionCounter += 1;
    const activeEvType: EnvironmentalEventType | null = dynamicEnv.activeEvent?.type ?? null;
    const collapseRecord: ExtinctionRecord = {
      id: `ext_${extinctionCounter.toString(36)}_${tick}`,
      species: 'Total Ecosystem',
      isTotalCollapse: true,
      tick,
      timestamp: new Date().toLocaleTimeString(),
      generationAtExtinction: 0,
      peakPopulation: Math.max(...monitor.populationWindow, monitor.lastPopulation),
      previousCount: monitor.lastPopulation,
      activeEventType: activeEvType,
      biodiversityBefore: monitor.lastBiodiversity,
      biodiversityAfter: 0,
      richnessAfter: 0,
      biodiversityLoss: monitor.lastBiodiversity,
      passedThroughDecline: true,
      reintroduced: false,
      cause: activeEvType
        ? `Biosphere collapse following ${activeEvType}`
        : 'Total population depletion',
    };
    monitor.extinctionHistory.unshift(collapseRecord);
    newExtinctions.push(collapseRecord);
  } else if (totalPop > 0 && monitor.totalEcosystemExtinct) {
    monitor.totalEcosystemExtinct = false;
  }

  if (monitor.extinctionHistory.length > 40) {
    monitor.extinctionHistory.length = 40;
  }

  // 5. Disturbance Resilience Analysis (Before -> During -> After + Recovery Time)
  const ensureDisturbanceRecord = (ev: EnvironmentalEvent): ResilienceDisturbanceSummary => {
    let summary = monitor.disturbances.get(ev.id);
    if (!summary) {
      summary = {
        eventId: ev.id,
        eventType: ev.type,
        severity: ev.severity,
        intensity: ev.intensity,
        startTick: ev.startTick,
        endTick: ev.endTick,
        popBefore: ev.populationAtStart,
        popMinDuring: ev.populationMinDuring,
        popEnd: ev.populationAtEnd,
        popPostRecovery: ev.populationAfterRecovery,
        biodiversityBefore: monitor.lastBiodiversity,
        biodiversityMinDuring: bio.biodiversityIndex,
        biodiversityPostRecovery: null,
        stabilityBefore: monitor.lastStability,
        stabilityMinDuring: ecosystemStabilityIndex,
        stabilityPostRecovery: null,
        resourcesBefore: monitor.lastResources,
        resourcesMinDuring: resourcesCount,
        recoveryTimeTicks: null,
        resistanceScore: 100,
        recoveryScore: 100,
        resilienceScore: 100,
      };
      monitor.disturbances.set(ev.id, summary);
      monitor.disturbanceOrder.unshift(ev.id);
      if (monitor.disturbanceOrder.length > 25) {
        const droppedId = monitor.disturbanceOrder.pop();
        if (droppedId) monitor.disturbances.delete(droppedId);
      }
    }
    return summary;
  };

  const scoreDisturbance = (s: ResilienceDisturbanceSummary, currentBio: number) => {
    const resistanceScore =
      s.popBefore > 0 ? Math.round(clamp((s.popMinDuring / s.popBefore) * 100, 0, 100)) : 0;
    const postPop = s.popPostRecovery ?? s.popEnd ?? s.popMinDuring;
    let recoveryScore = 100;
    if (s.popBefore <= 0) {
      recoveryScore = 0;
    } else if (postPop === 0) {
      recoveryScore = 0;
    } else if (s.popMinDuring < s.popBefore) {
      recoveryScore = Math.round(
        clamp(((postPop - s.popMinDuring) / Math.max(1, s.popBefore - s.popMinDuring)) * 100, 0, 100)
      );
    }
    const postBio = s.biodiversityPostRecovery ?? currentBio;
    const bioRetention =
      s.biodiversityBefore > 0 ? clamp(postBio / s.biodiversityBefore, 0, 1) * 100 : currentBio > 0 ? 100 : 0;
    const resilienceScore = Math.round(
      clamp(0.45 * resistanceScore + 0.40 * recoveryScore + 0.15 * bioRetention, 0, 100)
    );
    s.resistanceScore = resistanceScore;
    s.recoveryScore = recoveryScore;
    s.resilienceScore = resilienceScore;
  };

  if (startedEvent) {
    ensureDisturbanceRecord(startedEvent);
  }

  if (dynamicEnv.activeEvent) {
    const active = dynamicEnv.activeEvent;
    const s = ensureDisturbanceRecord(active);
    s.popMinDuring = Math.min(s.popMinDuring, totalPop);
    s.biodiversityMinDuring = Math.min(s.biodiversityMinDuring, bio.biodiversityIndex);
    s.stabilityMinDuring = Math.min(s.stabilityMinDuring, ecosystemStabilityIndex);
    s.resourcesMinDuring = Math.min(s.resourcesMinDuring, resourcesCount);
    scoreDisturbance(s, bio.biodiversityIndex);
  }

  if (endedEvent) {
    const s = ensureDisturbanceRecord(endedEvent);
    s.endTick = endedEvent.endTick ?? tick;
    s.popEnd = totalPop;
    scoreDisturbance(s, bio.biodiversityIndex);
  }

  if (dynamicEnv.activeRecoveryEvent) {
    const rec = dynamicEnv.activeRecoveryEvent;
    const s = ensureDisturbanceRecord(rec);
    s.endTick = rec.endTick ?? s.endTick;
    s.popEnd = rec.populationAtEnd ?? s.popEnd;
    s.popPostRecovery = totalPop;
    s.biodiversityPostRecovery = bio.biodiversityIndex;
    s.stabilityPostRecovery = ecosystemStabilityIndex;
    const recoveryTarget = Math.max(1, Math.round(s.popBefore * 0.90));
    if (s.recoveryTimeTicks === null && s.endTick !== null && totalPop >= recoveryTarget) {
      s.recoveryTimeTicks = Math.max(1, tick - s.endTick);
    }
    scoreDisturbance(s, bio.biodiversityIndex);
  }

  if (completedRecoveryEvent) {
    const s = ensureDisturbanceRecord(completedRecoveryEvent);
    s.endTick = completedRecoveryEvent.endTick ?? s.endTick;
    s.popPostRecovery = totalPop;
    s.biodiversityPostRecovery = bio.biodiversityIndex;
    s.stabilityPostRecovery = ecosystemStabilityIndex;
    const recoveryTarget = Math.max(1, Math.round(s.popBefore * 0.90));
    if (s.recoveryTimeTicks === null && s.endTick !== null && totalPop >= recoveryTarget) {
      s.recoveryTimeTicks = Math.max(1, tick - s.endTick);
    }
    scoreDisturbance(s, bio.biodiversityIndex);
  }

  const disturbanceResilience = monitor.disturbanceOrder
    .map((id) => monitor.disturbances.get(id)!)
    .filter(Boolean)
    .map((d) => ({ ...d }));

  // Compute empirical mean resilience & recovery time across recorded disturbances
  const finishedOrRecovering = disturbanceResilience.filter((d) => d.endTick !== null);
  let meanRecoveryTimeTicks: number | null = null;
  const recoveredDurations = finishedOrRecovering
    .map((d) => d.recoveryTimeTicks)
    .filter((v): v is number => v !== null);
  if (recoveredDurations.length > 0) {
    meanRecoveryTimeTicks = Math.round(
      recoveredDurations.reduce((a, b) => a + b, 0) / recoveredDurations.length
    );
  }

  const adaptiveCapacity = Math.round(
    clamp(
      0.35 * bio.biodiversityIndex +
        0.30 * averageCompatibility +
        0.20 * geneticDiversityIndex +
        0.15 * ecosystemStabilityIndex,
      0,
      100
    )
  );

  let ecosystemResilienceIndex = adaptiveCapacity;
  if (totalPop === 0) {
    ecosystemResilienceIndex = 0;
  } else if (disturbanceResilience.length > 0) {
    const meanEventRes =
      disturbanceResilience.reduce((acc, d) => acc + d.resilienceScore, 0) /
      disturbanceResilience.length;
    ecosystemResilienceIndex = Math.round(clamp(0.65 * meanEventRes + 0.35 * adaptiveCapacity, 0, 100));
  }

  // 6. Per-Species Vulnerability Profiles
  const speciesProfiles: SpeciesResilienceProfile[] = SPECIES_LIST.map((sp) => {
    const tr = monitor.speciesTrackers[sp];
    const currentCount = speciesBreakdown[sp];
    const avgCompat =
      compatBySpecies[sp].count > 0
        ? Math.round(compatBySpecies[sp].sum / compatBySpecies[sp].count)
        : 0;
    const fluctuationCV = speciesCVMap[sp] ?? 0;

    // Empirical disturbance sensitivity from tracked historical and active events
    let dropSum = 0;
    let dropSamples = 0;
    const eventsToInspect: EnvironmentalEvent[] = [];
    if (environmentalEvents && environmentalEvents.length > 0) {
      const limit = Math.min(12, environmentalEvents.length);
      for (let e = 0; e < limit; e++) {
        eventsToInspect.push(environmentalEvents[e]);
      }
    } else {
      if (dynamicEnv.activeEvent) eventsToInspect.push(dynamicEnv.activeEvent);
      if (dynamicEnv.activeRecoveryEvent) eventsToInspect.push(dynamicEnv.activeRecoveryEvent);
    }
    for (let e = 0; e < eventsToInspect.length; e++) {
      const spImp = eventsToInspect[e].speciesImpact?.[sp];
      if (spImp && spImp.start > 0) {
        dropSum += clamp(((spImp.start - spImp.minDuring) / spImp.start) * 100, 0, 100);
        dropSamples += 1;
      }
    }
    const disturbanceDropPct = dropSamples > 0 ? Math.round(dropSum / dropSamples) : 0;

    let vulnerabilityScore = 0;
    if (tr.extinct || (currentCount === 0 && tr.everExisted)) {
      vulnerabilityScore = 100;
    } else if (currentCount === 0) {
      vulnerabilityScore = 50;
    } else {
      const demographicRisk = tr.peakCount > 0 ? clamp(1 - currentCount / tr.peakCount, 0, 1) * 100 : 0;
      const compatDeficit = clamp(100 - avgCompat, 0, 100);
      const cvRisk = clamp(fluctuationCV * 1.4, 0, 100);
      vulnerabilityScore = Math.round(
        clamp(
          0.35 * compatDeficit +
            0.25 * demographicRisk +
            0.20 * cvRisk +
            0.20 * disturbanceDropPct,
          0,
          99
        )
      );
    }

    return {
      species: sp,
      currentCount,
      peakCount: tr.peakCount,
      fluctuationCV,
      avgCompatibility: avgCompat,
      disturbanceDropPct,
      vulnerabilityScore,
      status: classifyVulnerability(vulnerabilityScore, tr.extinct),
      bottlenecked: tr.inCriticalDecline && currentCount > 0,
      extinct: tr.extinct,
    };
  });

  // Update reference snapshots for next tick's before-event capture
  monitor.lastPopulation = totalPop;
  monitor.lastBiodiversity = bio.biodiversityIndex;
  monitor.lastStability = ecosystemStabilityIndex;
  monitor.lastResources = resourcesCount;

  const metrics: ResilienceMonitoringMetrics = {
    ecosystemStabilityIndex,
    populationStabilityScore,
    speciesStabilityScore,
    resourceStabilityScore,
    populationCV,
    stabilityStatus,
    instabilityReasons,
    speciesRichness: bio.speciesRichness,
    initialSpeciesRichness: monitor.initialSpeciesRichness,
    speciesDiversityLoss,
    shannonIndex: bio.shannonIndex,
    simpsonDiversity: bio.simpsonDiversity,
    evenness: bio.evenness,
    biodiversityIndex: bio.biodiversityIndex,
    ecosystemResilienceIndex,
    meanRecoveryTimeTicks,
    completedDisturbanceCount: finishedOrRecovering.length,
    temporaryDeclinesActive,
    extinctionCount: monitor.extinctionHistory.length,
    speciesProfiles,
    generationBiodiversity,
    disturbanceResilience,
  };

  monitor.latestMetrics = metrics;
  return { metrics, newExtinctions };
}

export function createResilienceHistoryPoint(
  timeStep: number,
  metrics: ResilienceMonitoringMetrics
): ResilienceHistoryPoint {
  return {
    timeStep,
    stabilityIndex: metrics.ecosystemStabilityIndex,
    biodiversityIndex: metrics.biodiversityIndex,
    resilienceIndex: metrics.ecosystemResilienceIndex,
    speciesRichness: metrics.speciesRichness,
    populationCV: metrics.populationCV,
  };
}

export function cloneResilienceMetrics(m: ResilienceMonitoringMetrics): ResilienceMonitoringMetrics {
  return {
    ...m,
    instabilityReasons: [...m.instabilityReasons],
    speciesProfiles: m.speciesProfiles.map((p) => ({ ...p })),
    generationBiodiversity: m.generationBiodiversity.map((g) => ({ ...g })),
    disturbanceResilience: m.disturbanceResilience.map((d) => ({ ...d })),
  };
}
