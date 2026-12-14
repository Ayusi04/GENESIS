import {
  BirthRecord,
  GeneticProfile,
  GeneticTraitKey,
  Genome,
  LineageNode,
  MutationEvent,
  Obstacle,
  Organism,
  OrganismTraits,
  Resource,
  SimulationConfig,
  SimulationLog,
  SimulationStats,
  SpeciesType,
} from '../types/simulation';
import {
  areCompatibleMates,
  computeAverageGeneticTraits,
  createFounderGeneticProfile,
  createGeneticId,
  inheritGeneticProfile,
  resetGeneticCounter,
} from './genetics';
import {
  applyIntelligentSteering,
  buildSpatialGrid,
  computeSurvivalStatus,
  createPersonalityTraits,
  decideOrganismBehaviour,
  evaluateEnvironment,
} from './intelligence';
import {
  applyGeneticMutations,
  computeGeneticDiversityIndex,
  createEmptyTraitMutationMap,
  createSeededRng,
  resetMutationCounter,
} from './mutation';
import {
  computeEnvironmentContext,
  computeEnvironmentalStressPercent,
  computeSelectionReproductionMultiplier,
  createSelectionEvent,
  evaluateOrganismFitness,
  evaluateProbabilisticSelectionHazard,
  resetSelectionCounter,
} from './selection';
import {
  cloneEnvironmentalEvent,
  createInitialDynamicEnvironment,
  EnvironmentDriverState,
  resetEnvironmentCounter,
  stepDynamicEnvironment,
} from './environment';
import {
  computePopulationAdaptationMetrics,
  createAdaptationHistoryPoint,
  createDefaultAcclimation,
  evaluateEnvironmentalCompatibility,
  updatePlasticAcclimation,
} from './adaptation';
import {
  cloneResilienceMetrics,
  createInitialResilienceMonitor,
  createResilienceHistoryPoint,
  resetResilienceCounter,
  ResilienceMonitorState,
  stepResilienceMonitor,
} from './resilience';
import {
  cloneEvolutionData,
  createInitialEvolutionTracker,
  EvolutionTrackerState,
  recordEvolutionBirth,
  recordEvolutionDeath,
  resetEvolutionCounter,
  stepEvolutionAnalytics,
} from './evolution';
import type {
  AdaptationHistoryPoint,
  EnvironmentContextSnapshot,
  EnvironmentalEvent,
  EnvironmentHistoryPoint,
  ExtinctionRecord,
  GenerationSelectionStats,
  ResilienceHistoryPoint,
  SelectionEvent,
} from '../types/simulation';

const NAMES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
  'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon',
  'Phi', 'Chi', 'Psi', 'Omega', 'Nova', 'Pulsar', 'Quasar', 'Nexus', 'Helix', 'Quantum'
];

let uidCounter = 0;

function generateUniqueId(prefix: string, rng: () => number = Math.random): string {
  uidCounter += 1;
  const randSuffix = Math.floor(rng() * 1679616).toString(36).padStart(4, '0');
  return `${prefix}_${uidCounter.toString(36)}_${randSuffix}`;
}

function randomName(rng: () => number = Math.random): string {
  const prefix = NAMES[Math.floor(rng() * NAMES.length)];
  const suffix = Math.floor(rng() * 900) + 100;
  return `${prefix}-${suffix}`;
}

export function createDefaultConfig(): SimulationConfig {
  return {
    width: 1800,
    height: 1100,
    initialOrganisms: 55,
    initialResources: 95,
    maxPopulation: 220,
    maxResources: 250,
    resourceSpawnRate: 70,
    foodAvailability: 1.0,
    resourceDistribution: 'clustered',
    reproductionProbability: 0.4,
    mutationRate: 0.14,
    mutationProbability: 0.14,
    mutationStrength: 0.10,
    mutationMode: 'minor',
    randomSeed: '',
    temperature: 22,
    temperatureVariation: 2,
    baseWaterAvailability: 75,
    baseHumidity: 58,
    environmentalStability: 0.85,
    eventIntensity: 1.0,
    eventDuration: 120,
    eventFrequency: 1.0,
    populationDensityLimit: 1.0,
    selectionIntensity: 1.0,
    toxicity: 0,
    gravity: 1.0,
    dayNightCycle: false,
    speed: 1,
    isRunning: true,
  };
}

export function createDefaultGenome(species: SpeciesType): Genome {
  switch (species) {
    case 'Photovore Alpha':
      return { aggression: 0.06, speed: 1.15, metabolism: 0.78, size: 8, perception: 155, mutationRate: 0.05 };
    case 'Omnivore Beta':
      return { aggression: 0.38, speed: 1.38, metabolism: 1.02, size: 10, perception: 175, mutationRate: 0.08 };
    case 'Apex Carnivore':
      return { aggression: 0.88, speed: 1.65, metabolism: 1.38, size: 14, perception: 220, mutationRate: 0.1 };
    case 'Drifter Stalker':
      return { aggression: 0.52, speed: 0.92, metabolism: 0.68, size: 12.5, perception: 190, mutationRate: 0.06 };
  }
}

export function getSpeciesColor(species: SpeciesType): string {
  switch (species) {
    case 'Photovore Alpha': return '#10b981';
    case 'Omnivore Beta': return '#06b6d4';
    case 'Apex Carnivore': return '#ef4444';
    case 'Drifter Stalker': return '#8b5cf6';
  }
}

function createIndividualTraits(efficiencyOverride?: number, rng: () => number = Math.random): OrganismTraits {
  return {
    turnRate: 0.18 + rng() * 0.42,
    foragingBias: 0.75 + rng() * 0.65,
    curiosity: 0.55 + rng() * 0.9,
    efficiency: efficiencyOverride ?? 0.85 + rng() * 0.35,
  };
}

function createDefaultObstacles(worldWidth: number, worldHeight: number): Obstacle[] {
  return [
    { id: 'obs_1', x: worldWidth * 0.25, y: worldHeight * 0.32, radius: 44, label: 'Basalt Ridge A' },
    { id: 'obs_2', x: worldWidth * 0.74, y: worldHeight * 0.30, radius: 48, label: 'Basalt Ridge B' },
    { id: 'obs_3', x: worldWidth * 0.50, y: worldHeight * 0.52, radius: 56, label: 'Central Monolith' },
    { id: 'obs_4', x: worldWidth * 0.28, y: worldHeight * 0.74, radius: 42, label: 'Silicate Formation' },
    { id: 'obs_5', x: worldWidth * 0.72, y: worldHeight * 0.72, radius: 46, label: 'Thermal Outcrop' },
  ];
}

function avoidObstaclesPosition(
  x: number,
  y: number,
  radius: number,
  obstacles: Obstacle[],
  rng: () => number = Math.random
): { x: number; y: number } {
  let px = x;
  let py = y;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const minDist = obs.radius + radius + 14;
    const dx = px - obs.x;
    const dy = py - obs.y;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist) {
      const angle = dist > 0.01 ? Math.atan2(dy, dx) : rng() * Math.PI * 2;
      px = obs.x + Math.cos(angle) * minDist;
      py = obs.y + Math.sin(angle) * minDist;
    }
  }
  return { x: px, y: py };
}

function syncOrganismWithGeneticProfile(org: Organism): void {
  const gp = org.geneticProfile;
  org.genome.speed = gp.movementSpeed;
  org.genome.perception = gp.resourceDetectionRadius;
  org.traits.efficiency = gp.energyEfficiency;
  org.personality.curiosity = gp.curiosity;
  org.personality.explorationTendency = gp.explorationTendency;
  org.maxAge = Math.round(gp.lifespanPotential);
  org.maturityAge = Math.max(140, Math.round(org.maxAge * 0.09));
}

export function spawnOrganism(
  worldWidth: number,
  worldHeight: number,
  species: SpeciesType = 'Photovore Alpha',
  generation = 0,
  parentGenome?: Genome,
  x?: number,
  y?: number,
  _mutationScale = 0.08,
  obstacles: Obstacle[] = [],
  inheritedGeneticProfile?: GeneticProfile,
  parentIds: [string, string] | null = null,
  birthTick = 0,
  rng: () => number = Math.random,
  mutatedProfileOverride?: GeneticProfile,
  mutatedTraits: GeneticTraitKey[] = [],
  customId?: string,
  customName?: string
): Organism {
  const base = createDefaultGenome(species);
  const personality = createPersonalityTraits(species, rng);

  const initialGenome: Genome = parentGenome
    ? { ...parentGenome }
    : {
        ...base,
        speed: Math.max(0.55, Math.min(2.4, base.speed + (rng() - 0.5) * 0.28)),
        perception: Math.max(75, Math.min(290, base.perception + (rng() - 0.5) * 32)),
        size: Math.max(4.5, Math.min(18, base.size + (rng() - 0.5) * 1.2)),
      };

  const baseProfile =
    inheritedGeneticProfile ?? createFounderGeneticProfile(species, initialGenome, personality, rng);
  const finalProfile = mutatedProfileOverride ? { ...mutatedProfileOverride } : { ...baseProfile };

  const genome: Genome = {
    ...initialGenome,
    speed: finalProfile.movementSpeed,
    perception: finalProfile.resourceDetectionRadius,
  };
  personality.curiosity = finalProfile.curiosity;
  personality.explorationTendency = finalProfile.explorationTendency;

  const margin = 45;
  const rawX = x !== undefined ? Math.max(margin, Math.min(worldWidth - margin, x)) : margin + rng() * Math.max(10, worldWidth - margin * 2);
  const rawY = y !== undefined ? Math.max(margin, Math.min(worldHeight - margin, y)) : margin + rng() * Math.max(10, worldHeight - margin * 2);
  const safePos = avoidObstaclesPosition(rawX, rawY, genome.size, obstacles, rng);
  const posX = Math.max(margin, Math.min(worldWidth - margin, safePos.x));
  const posY = Math.max(margin, Math.min(worldHeight - margin, safePos.y));

  const direction = rng() * Math.PI * 2 - Math.PI;
  const initialSpeed = genome.speed * (0.75 + personality.movementTendency * 0.45);
  const vx = Math.cos(direction) * initialSpeed;
  const vy = Math.sin(direction) * initialSpeed;
  const maxEnergy = 180 + Math.round(genome.size * 3);
  const startingEnergy = parentIds ? maxEnergy * 0.54 : maxEnergy * (0.58 + rng() * 0.26);
  const maxAge = Math.round(finalProfile.lifespanPotential);
  const maturityAge = Math.max(140, Math.round(maxAge * 0.09));

  const org: Organism = {
    id: customId ?? generateUniqueId('org', rng),
    geneticId: createGeneticId(rng),
    name: customName ?? randomName(rng),
    species,
    x: posX,
    y: posY,
    vx,
    vy,
    direction,
    speed: initialSpeed,
    wanderAngle: rng() * Math.PI * 2,
    energy: startingEnergy,
    maxEnergy,
    health: 100,
    age: 0,
    maxAge,
    maturityAge,
    reproductionCooldown: parentIds ? 140 : 40,
    generation,
    parentId: parentIds ? parentIds[0] : undefined,
    parentIds,
    offspringIds: [],
    birthTick,
    birthTimestamp: new Date().toLocaleTimeString(),
    color: getSpeciesColor(species),
    genome,
    geneticProfile: finalProfile,
    inheritedProfile: { ...baseProfile },
    mutatedTraits: [...mutatedTraits],
    mutationCount: mutatedTraits.length,
    traits: createIndividualTraits(finalProfile.energyEfficiency, rng),
    personality,
    fitnessScore: 50,
    fitnessBreakdown: {
      overall: 50,
      efficiencyScore: 50,
      toleranceScore: 50,
      detectionScore: 50,
      survivalScore: 50,
      reproductiveScore: 50,
      contextSummary: 'Initializing environmental fit',
    },
    acclimation: createDefaultAcclimation(),
    compatibility: {
      overall: 70,
      geneticAdaptationScore: 70,
      plasticityGain: 0,
      temperatureScore: 70,
      waterScore: 70,
      resourceScore: 70,
      humidityScore: 70,
      thermalOptimum: 22,
      waterRequirement: 30,
      resourceRequirement: 45,
      humidityOptimum: 55,
      status: 'Adapted',
    },
    state: 'EXPLORING',
    stateTicks: 0,
    currentActivity: parentIds
      ? mutatedTraits.length > 0
        ? `Newborn Gen #${generation} (${mutatedTraits.length} mutated traits)`
        : `Newborn Gen #${generation} entering ecosystem`
      : 'Initializing sector exploration',
    survivalStatus: 'Stable',
    offspringCount: 0,
    killsCount: 0,
    foodEaten: 0,
    pathHistory: [{ x: posX, y: posY }],
  };
  syncOrganismWithGeneticProfile(org);
  org.survivalStatus = computeSurvivalStatus(org);
  return org;
}

export function spawnResource(
  worldWidth: number,
  worldHeight: number,
  type?: 'biomass' | 'mineral' | 'crystal',
  x?: number,
  y?: number,
  obstacles: Obstacle[] = [],
  rng: () => number = Math.random
): Resource {
  const types: ('biomass' | 'mineral' | 'crystal')[] = ['biomass', 'biomass', 'mineral', 'crystal'];
  const resType = type || types[Math.floor(rng() * types.length)];
  let energy = 48;
  if (resType === 'mineral') energy = 80;
  if (resType === 'crystal') energy = 128;

  const margin = 32;
  const rawX = x !== undefined ? Math.max(margin, Math.min(worldWidth - margin, x)) : margin + rng() * Math.max(10, worldWidth - margin * 2);
  const rawY = y !== undefined ? Math.max(margin, Math.min(worldHeight - margin, y)) : margin + rng() * Math.max(10, worldHeight - margin * 2);
  const safePos = avoidObstaclesPosition(rawX, rawY, 10, obstacles, rng);

  return {
    id: generateUniqueId('res', rng),
    x: Math.max(margin, Math.min(worldWidth - margin, safePos.x)),
    y: Math.max(margin, Math.min(worldHeight - margin, safePos.y)),
    energy,
    maxEnergy: energy,
    type: resType,
  };
}

export interface GenerationTracker {
  beforeCount: number;
  deceasedCount: number;
  reproducers: Set<string>;
  offspringProduced: number;
}

export interface SimulationRuntimeState {
  organisms: Organism[];
  resources: Resource[];
  obstacles: Obstacle[];
  stats: SimulationStats;
  logs: SimulationLog[];
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  selectionHistory: SelectionEvent[];
  environmentalEvents: EnvironmentalEvent[];
  environmentHistory: EnvironmentHistoryPoint[];
  adaptationHistory: AdaptationHistoryPoint[];
  resilienceHistory: ResilienceHistoryPoint[];
  environmentDriver: EnvironmentDriverState;
  resilienceMonitor: ResilienceMonitorState;
  evolutionTracker: EvolutionTrackerState;
  lineageMap: Map<string, LineageNode>;
  generationTrackers: Map<number, GenerationTracker>;
  currentEnvironment: EnvironmentContextSnapshot;
  baselineGeneticTraits: GeneticProfile;
  rng: () => number;
  resourceSpawnAccumulator: number;
  totalLifespanSum: number;
  deceasedCount: number;
  totalBirths: number;
  totalMutations: number;
  mutationMagnitudeSum: number;
  mutationsByTrait: Record<GeneticTraitKey, number>;
  mutationsPerGeneration: Record<number, number>;
}

function getOrCreateGenTracker(map: Map<number, GenerationTracker>, gen: number): GenerationTracker {
  let tracker = map.get(gen);
  if (!tracker) {
    tracker = {
      beforeCount: 0,
      deceasedCount: 0,
      reproducers: new Set<string>(),
      offspringProduced: 0,
    };
    map.set(gen, tracker);
  }
  return tracker;
}

function buildGenerationSelectionStats(
  trackers: Map<number, GenerationTracker>,
  organisms: Organism[]
): GenerationSelectionStats[] {
  const livingByGen = new Map<number, Organism[]>();
  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    let list = livingByGen.get(o.generation);
    if (!list) {
      list = [];
      livingByGen.set(o.generation, list);
    }
    list.push(o);
  }

  const allGens = new Set<number>([...trackers.keys(), ...livingByGen.keys()]);
  const sortedGens = Array.from(allGens).sort((a, b) => a - b);

  return sortedGens.map((gen) => {
    const t = trackers.get(gen) ?? {
      beforeCount: 0,
      deceasedCount: 0,
      reproducers: new Set<string>(),
      offspringProduced: 0,
    };
    const living = livingByGen.get(gen) ?? [];
    const before = Math.max(t.beforeCount, living.length + t.deceasedCount);
    const after = living.length;
    const survivalRate = before > 0 ? Math.round((after / before) * 100) : 0;
    const reproSuccessRate = before > 0 ? Math.round((t.reproducers.size / before) * 100) : 0;
    const avgTraits = computeAverageGeneticTraits(living);
    const avgFitness =
      living.length > 0
        ? Math.round(living.reduce((s, o) => s + o.fitnessScore, 0) / living.length)
        : 0;
    const avgCompatibility =
      living.length > 0
        ? Math.round(living.reduce((s, o) => s + (o.compatibility?.overall ?? 50), 0) / living.length)
        : 0;
    const avgGeneticAdaptation =
      living.length > 0
        ? Math.round(
            living.reduce((s, o) => s + (o.compatibility?.geneticAdaptationScore ?? 50), 0) /
              living.length
          )
        : 0;
    const diversity = computeGeneticDiversityIndex(living);

    return {
      generation: gen,
      populationBeforeSelection: before,
      populationAfterSelection: after,
      deceasedCount: t.deceasedCount,
      survivalRate,
      reproductiveSuccessCount: t.offspringProduced,
      reproducersCount: t.reproducers.size,
      reproductiveSuccessRate: reproSuccessRate,
      averageFitness: avgFitness,
      averageCompatibility: avgCompatibility,
      averageGeneticAdaptation: avgGeneticAdaptation,
      averageMovementSpeed: avgTraits.movementSpeed,
      averageEnergyEfficiency: avgTraits.energyEfficiency,
      averageEnvironmentalTolerance: avgTraits.environmentalTolerance,
      averageDetectionRadius: avgTraits.resourceDetectionRadius,
      geneticDiversity: diversity,
    };
  });
}

function registerLineageNode(map: Map<string, LineageNode>, org: Organism): void {
  map.set(org.id, {
    id: org.id,
    name: org.name,
    species: org.species,
    generation: org.generation,
    parentIds: org.parentIds,
    offspringIds: [...org.offspringIds],
    birthTick: org.birthTick,
    birthTimestamp: org.birthTimestamp,
    alive: true,
  });

  if (map.size > 600) {
    for (const [key, node] of map) {
      if (!node.alive) {
        map.delete(key);
        if (map.size <= 550) break;
      }
    }
  }
}

export function initializeSimulation(config: SimulationConfig): SimulationRuntimeState {
  uidCounter = 0;
  resetGeneticCounter();
  resetMutationCounter();
  resetSelectionCounter();
  resetEnvironmentCounter();
  resetResilienceCounter();
  resetEvolutionCounter();
  const rng = createSeededRng(config.randomSeed);
  const environmentDriver = createInitialDynamicEnvironment(config);

  const obstacles = createDefaultObstacles(config.width, config.height);
  const organisms: Organism[] = [];
  const lineageMap = new Map<string, LineageNode>();
  const generationTrackers = new Map<number, GenerationTracker>();

  const speciesList: SpeciesType[] = [
    'Photovore Alpha',
    'Photovore Alpha',
    'Omnivore Beta',
    'Apex Carnivore',
    'Drifter Stalker',
  ];

  const initialCount = Math.min(config.initialOrganisms, config.maxPopulation);
  const gen0Tracker = getOrCreateGenTracker(generationTrackers, 0);

  for (let i = 0; i < initialCount; i++) {
    const sp = speciesList[i % speciesList.length];
    const founder = spawnOrganism(
      config.width,
      config.height,
      sp,
      0,
      undefined,
      undefined,
      undefined,
      config.mutationRate,
      obstacles,
      undefined,
      null,
      0,
      rng
    );
    organisms.push(founder);
    registerLineageNode(lineageMap, founder);
    gen0Tracker.beforeCount += 1;
  }

  const resources: Resource[] = [];
  const rawResCount = Math.round(config.initialResources * config.foodAvailability);
  const resCount = Math.max(4, Math.min(config.maxResources, rawResCount));
  const clusterCount = Math.max(2, Math.floor(resCount / 16));
  const clusters = Array.from({ length: clusterCount }, () => ({
    x: 120 + rng() * Math.max(10, config.width - 240),
    y: 120 + rng() * Math.max(10, config.height - 240),
  }));

  for (let i = 0; i < resCount; i++) {
    let res: Resource;
    if (config.resourceDistribution === 'clustered' && i % 4 !== 0 && clusters.length > 0) {
      const cluster = clusters[i % clusters.length];
      const rx = cluster.x + (rng() - 0.5) * 240;
      const ry = cluster.y + (rng() - 0.5) * 210;
      res = spawnResource(config.width, config.height, undefined, rx, ry, obstacles, rng);
    } else {
      res = spawnResource(config.width, config.height, undefined, undefined, undefined, obstacles, rng);
    }
    if (config.resourceDistribution === 'sparse') {
      res.energy = Math.round(res.energy * 0.78);
      res.maxEnergy = res.energy;
    }
    resources.push(res);
  }

  const currentEnvironment = computeEnvironmentContext(
    config,
    organisms.length,
    resources.length,
    0,
    rng,
    environmentDriver.current
  );
  const envStress = computeEnvironmentalStressPercent(currentEnvironment, config);

  for (let i = 0; i < organisms.length; i++) {
    organisms[i].compatibility = evaluateEnvironmentalCompatibility(organisms[i], currentEnvironment);
    const fb = evaluateOrganismFitness(organisms[i], currentEnvironment, config);
    organisms[i].fitnessBreakdown = fb;
    organisms[i].fitnessScore = fb.overall;
  }

  const initialBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': organisms.filter(o => o.species === 'Photovore Alpha').length,
    'Omnivore Beta': organisms.filter(o => o.species === 'Omnivore Beta').length,
    'Apex Carnivore': organisms.filter(o => o.species === 'Apex Carnivore').length,
    'Drifter Stalker': organisms.filter(o => o.species === 'Drifter Stalker').length,
  };

  const baselineGeneticTraits = computeAverageGeneticTraits(organisms);
  const mutationsByTrait = createEmptyTraitMutationMap();
  const diversity = computeGeneticDiversityIndex(organisms);
  const avgEnergy =
    organisms.length > 0
      ? Math.round(organisms.reduce((acc, o) => acc + o.energy, 0) / organisms.length)
      : 0;
  const averageFitness =
    organisms.length > 0
      ? Math.round(organisms.reduce((acc, o) => acc + o.fitnessScore, 0) / organisms.length)
      : 0;

  const generationSelection = buildGenerationSelectionStats(generationTrackers, organisms);

  const environmentHistory: EnvironmentHistoryPoint[] = [
    {
      timeStep: 0,
      temperature: environmentDriver.current.temperature,
      waterAvailability: environmentDriver.current.waterAvailability,
      foodAvailability: environmentDriver.current.foodAvailability,
      humidity: environmentDriver.current.humidity,
      environmentalStability: environmentDriver.current.environmentalStability,
      eventType: null,
    },
  ];

  const adaptationMetrics = computePopulationAdaptationMetrics(organisms);
  const adaptationHistory: AdaptationHistoryPoint[] = [
    createAdaptationHistoryPoint(0, organisms),
  ];

  const resilienceMonitor = createInitialResilienceMonitor(
    organisms,
    resources.length,
    environmentDriver.current,
    diversity,
    adaptationMetrics.averageCompatibility
  );
  const initRes = resilienceMonitor.latestMetrics;
  const resilienceHistory: ResilienceHistoryPoint[] = [
    createResilienceHistoryPoint(0, initRes),
  ];
  const evolutionTracker = createInitialEvolutionTracker(organisms, baselineGeneticTraits);
  const initialEvolution = stepEvolutionAnalytics(evolutionTracker, {
    tick: 0,
    organisms,
    generationSelection,
    speciesBreakdown: initialBreakdown,
    geneticDiversityIndex: diversity,
    newExtinctions: [],
  });
  const initialHealthScore =
    organisms.length === 0
      ? 0
      : Math.round(
          0.35 * initRes.ecosystemStabilityIndex +
            0.25 * initRes.biodiversityIndex +
            0.25 * adaptationMetrics.averageCompatibility +
            0.15 * initRes.ecosystemResilienceIndex
        );

  const stats: SimulationStats = {
    timeStep: 0,
    totalPopulation: organisms.length,
    totalCreated: organisms.length,
    totalBirths: 0,
    totalLost: 0,
    reproductionRate: 0,
    maxGeneration: 0,
    generationBreakdown: { 0: organisms.length },
    totalMutations: 0,
    mutationFrequency: 0,
    averageMutationMagnitude: 0,
    mutationsByTrait: { ...mutationsByTrait },
    mutationsPerGeneration: {},
    geneticDiversityIndex: diversity,
    averageGeneticTraits: { ...baselineGeneticTraits },
    baselineGeneticTraits: { ...baselineGeneticTraits },
    effectiveTemperature: currentEnvironment.effectiveTemperature,
    foodScarcityIndex: Math.round(currentEnvironment.foodScarcity * 100),
    populationDensityRatio: Math.round(currentEnvironment.populationDensity * 100),
    environmentalStress: envStress,
    averageFitness,
    overallSurvivalRate: 100,
    reproductiveSuccessRate: 0,
    generationSelection,
    environment: {
      ...environmentDriver.current,
      activeEvent: null,
      activeRecoveryEvent: null,
    },
    environmentHistory,
    averageCompatibility: adaptationMetrics.averageCompatibility,
    averageGeneticAdaptation: adaptationMetrics.averageGeneticAdaptation,
    averagePlasticAcclimation: adaptationMetrics.averagePlasticAcclimation,
    compatibilityDistribution: adaptationMetrics.compatibilityDistribution,
    adaptationHistory,
    resilience: cloneResilienceMetrics(initRes),
    resilienceHistory,
    extinctionHistory: [],
    evolution: cloneEvolutionData(initialEvolution),
    speciesBreakdown: initialBreakdown,
    averageEnergy: avgEnergy,
    averageAge: 0,
    averageLifespan: 0,
    totalResources: resources.length,
    ecosystemHealth: initialHealthScore,
    history: [
      {
        timeStep: 0,
        population: organisms.length,
        resources: resources.length,
        health: initialHealthScore,
        births: 0,
        mutations: 0,
        diversity,
        averageFitness,
        survivalRate: 100,
        avgMovementSpeed: baselineGeneticTraits.movementSpeed,
        avgEnergyEfficiency: baselineGeneticTraits.energyEfficiency,
        avgEnvironmentalTolerance: baselineGeneticTraits.environmentalTolerance,
        avgDetectionRadius: baselineGeneticTraits.resourceDetectionRadius,
        species: { ...initialBreakdown },
      },
    ],
  };

  const logs: SimulationLog[] = [
    {
      id: generateUniqueId('log', rng),
      timestamp: new Date().toLocaleTimeString(),
      timeStep: 0,
      type: 'milestone',
      message: `GENESIS initialized Gen 0 (${organisms.length} founders) | Selection: ${config.selectionIntensity.toFixed(1)}x | Dist: ${config.resourceDistribution.toUpperCase()}${config.randomSeed ? ` | Seed: ${config.randomSeed}` : ''}.`,
    },
  ];

  return {
    organisms,
    resources,
    obstacles,
    stats,
    logs,
    birthHistory: [],
    mutationHistory: [],
    selectionHistory: [],
    environmentalEvents: [],
    environmentHistory,
    adaptationHistory,
    resilienceHistory,
    environmentDriver,
    resilienceMonitor,
    evolutionTracker,
    lineageMap,
    generationTrackers,
    currentEnvironment,
    baselineGeneticTraits,
    rng,
    resourceSpawnAccumulator: 0,
    totalLifespanSum: 0,
    deceasedCount: 0,
    totalBirths: 0,
    totalMutations: 0,
    mutationMagnitudeSum: 0,
    mutationsByTrait,
    mutationsPerGeneration: {},
  };
}

function addLog(
  logs: SimulationLog[],
  timeStep: number,
  type: SimulationLog['type'],
  message: string,
  rng: () => number = Math.random
) {
  logs.unshift({
    id: generateUniqueId('log', rng),
    timestamp: new Date().toLocaleTimeString(),
    timeStep,
    type,
    message,
  });
  if (logs.length > 100) {
    logs.length = 100;
  }
}

export function reproduceParents(
  parentA: Organism,
  parentB: Organism,
  state: SimulationRuntimeState,
  config: SimulationConfig,
  currentTick: number
): Organism | null {
  if (state.organisms.length >= config.maxPopulation) return null;
  if (!areCompatibleMates(parentA, parentB, 96)) return null;

  const rng = state.rng;
  const inheritedProfile = inheritGeneticProfile(parentA.geneticProfile, parentB.geneticProfile, rng);
  const childGen = Math.max(parentA.generation, parentB.generation) + 1;
  const childId = generateUniqueId('org', rng);
  const childName = randomName(rng);
  const timestamp = new Date().toLocaleTimeString();

  // Apply independent trait mutations per Phase 5 specification
  const mutationOutcome = applyGeneticMutations(
    inheritedProfile,
    {
      organismId: childId,
      organismName: childName,
      species: parentA.species,
      generation: childGen,
      parentIds: [parentA.id, parentB.id],
      parentNames: [parentA.name, parentB.name],
      tick: currentTick,
      timestamp,
    },
    config,
    rng
  );

  const spawnX = (parentA.x + parentB.x) / 2 + (rng() - 0.5) * 24;
  const spawnY = (parentA.y + parentB.y) / 2 + (rng() - 0.5) * 24;

  const costA = Math.min(parentA.energy * 0.34, 48);
  const costB = Math.min(parentB.energy * 0.34, 48);
  parentA.energy = Math.max(10, parentA.energy - costA);
  parentB.energy = Math.max(10, parentB.energy - costB);
  parentA.reproductionCooldown = 160;
  parentB.reproductionCooldown = 160;

  const child = spawnOrganism(
    config.width,
    config.height,
    parentA.species,
    childGen,
    parentA.genome,
    spawnX,
    spawnY,
    config.mutationProbability,
    state.obstacles,
    inheritedProfile,
    [parentA.id, parentB.id],
    currentTick,
    rng,
    mutationOutcome.mutatedProfile,
    mutationOutcome.mutatedTraits,
    childId,
    childName
  );
  child.birthTimestamp = timestamp;

  parentA.offspringIds.push(child.id);
  parentB.offspringIds.push(child.id);
  parentA.offspringCount += 1;
  parentB.offspringCount += 1;

  child.compatibility = evaluateEnvironmentalCompatibility(child, state.currentEnvironment);
  const fb = evaluateOrganismFitness(child, state.currentEnvironment, config);
  child.fitnessBreakdown = fb;
  child.fitnessScore = fb.overall;

  state.organisms.push(child);
  state.totalBirths += 1;
  state.stats.totalCreated += 1;
  registerLineageNode(state.lineageMap, child);

  // Track generational selection & reproductive success
  const childTracker = getOrCreateGenTracker(state.generationTrackers, childGen);
  childTracker.beforeCount += 1;

  const trackerA = getOrCreateGenTracker(state.generationTrackers, parentA.generation);
  trackerA.reproducers.add(parentA.id);
  trackerA.offspringProduced += 1;

  const trackerB = getOrCreateGenTracker(state.generationTrackers, parentB.generation);
  trackerB.reproducers.add(parentB.id);
  trackerB.offspringProduced += 1;

  const nodeA = state.lineageMap.get(parentA.id);
  if (nodeA) nodeA.offspringIds.push(child.id);
  const nodeB = state.lineageMap.get(parentB.id);
  if (nodeB) nodeB.offspringIds.push(child.id);

  // Record selective reproduction event
  state.selectionHistory.unshift(
    createSelectionEvent({
      organism: parentA,
      environmentConditions: state.currentEnvironment,
      survivalOutcome: parentA.survivalStatus === 'Thriving' ? 'Thriving' : 'Survived',
      reproductiveOutcome: 'Reproduced',
      cause: `Reproductive success with ${parentB.name} (fit ${parentA.fitnessScore}/${parentB.fitnessScore})`,
      tick: currentTick,
      timestamp,
      rng,
    })
  );
  if (state.selectionHistory.length > 150) {
    state.selectionHistory.length = 150;
  }

  // Record mutation events & update mutation analytics
  if (mutationOutcome.events.length > 0) {
    for (let i = 0; i < mutationOutcome.events.length; i++) {
      const ev = mutationOutcome.events[i];
      state.mutationHistory.unshift(ev);
      state.totalMutations += 1;
      state.mutationMagnitudeSum += ev.normalizedMagnitude;
      state.mutationsByTrait[ev.trait] += 1;
      state.mutationsPerGeneration[childGen] = (state.mutationsPerGeneration[childGen] || 0) + 1;
    }
    if (state.mutationHistory.length > 150) {
      state.mutationHistory.length = 150;
    }
  }

  recordEvolutionBirth(
    state.evolutionTracker,
    child,
    parentA,
    parentB,
    mutationOutcome.events,
    currentTick
  );

  const record: BirthRecord = {
    id: generateUniqueId('birth', rng),
    offspringId: child.id,
    offspringName: child.name,
    species: child.species,
    generation: child.generation,
    parentIds: [parentA.id, parentB.id],
    parentNames: [parentA.name, parentB.name],
    tick: currentTick,
    timestamp,
    parentATraits: { ...parentA.geneticProfile },
    parentBTraits: { ...parentB.geneticProfile },
    inheritedTraits: { ...inheritedProfile },
    offspringTraits: { ...child.geneticProfile },
    mutatedTraits: [...mutationOutcome.mutatedTraits],
    mutationCount: mutationOutcome.mutatedTraits.length,
    parentAverageTraits: {
      movementSpeed: Number(
        ((parentA.geneticProfile.movementSpeed + parentB.geneticProfile.movementSpeed) / 2).toFixed(3)
      ),
      energyEfficiency: Number(
        ((parentA.geneticProfile.energyEfficiency + parentB.geneticProfile.energyEfficiency) / 2).toFixed(3)
      ),
      resourceDetectionRadius: Number(
        ((parentA.geneticProfile.resourceDetectionRadius + parentB.geneticProfile.resourceDetectionRadius) / 2).toFixed(1)
      ),
      environmentalTolerance: Number(
        ((parentA.geneticProfile.environmentalTolerance + parentB.geneticProfile.environmentalTolerance) / 2).toFixed(3)
      ),
      lifespanPotential: Math.round(
        (parentA.geneticProfile.lifespanPotential + parentB.geneticProfile.lifespanPotential) / 2
      ),
    },
  };

  state.birthHistory.unshift(record);
  if (state.birthHistory.length > 80) {
    state.birthHistory.length = 80;
  }

  addLog(
    state.logs,
    currentTick,
    mutationOutcome.events.length > 0 ? 'evolution' : 'birth',
    mutationOutcome.events.length > 0
      ? `Gen #${child.generation} mutation birth: ${child.name} (${mutationOutcome.events.map(e => `${e.traitLabel} ${e.percentChange >= 0 ? '+' : ''}${e.percentChange}%`).join(', ')}).`
      : `Gen #${child.generation} birth: ${child.name} (${child.species}) from ${parentA.name} & ${parentB.name}.`,
    rng
  );

  return child;
}

export function stepSimulation(state: SimulationRuntimeState, config: SimulationConfig): void {
  const newTimeStep = state.stats.timeStep + 1;
  const { organisms, resources, obstacles, logs, rng } = state;

  const dayFactor = config.dayNightCycle
    ? 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(newTimeStep * 0.015))
    : 1.0;

  // 0. Step independent Dynamic Environment system (gradual cycles, drift, occasional disturbances & recovery)
  const envStep = stepDynamicEnvironment(
    state.environmentDriver,
    config,
    newTimeStep,
    organisms,
    rng
  );
  if (envStep.startedEvent) {
    const startedCopy = cloneEnvironmentalEvent(envStep.startedEvent)!;
    state.environmentalEvents.unshift(startedCopy);
    if (state.environmentalEvents.length > 60) {
      state.environmentalEvents.length = 60;
    }
    addLog(
      logs,
      newTimeStep,
      'environment',
      `Environmental event: ${startedCopy.severity} ${startedCopy.type} (${startedCopy.intensity.toFixed(2)}x, ${startedCopy.durationTicks}t) — ${startedCopy.description}`,
      rng
    );
  }
  if (envStep.endedEvent) {
    const ended = envStep.endedEvent;
    const histIdx = state.environmentalEvents.findIndex(e => e.id === ended.id);
    if (histIdx !== -1) {
      const target = state.environmentalEvents[histIdx];
      target.endTick = ended.endTick;
      target.remainingTicks = 0;
      target.phase = 'Recovering';
      target.populationAtEnd = ended.populationAtEnd;
      target.recoveryOutcome = 'Monitoring';
      const speciesKeys: SpeciesType[] = [
        'Photovore Alpha',
        'Omnivore Beta',
        'Apex Carnivore',
        'Drifter Stalker',
      ];
      for (let s = 0; s < speciesKeys.length; s++) {
        const sp = speciesKeys[s];
        target.speciesImpact[sp].end = organisms.filter(o => o.species === sp).length;
      }
      if (state.environmentDriver.current.activeRecoveryEvent?.id === ended.id) {
        state.environmentDriver.current.activeRecoveryEvent.speciesImpact = cloneEnvironmentalEvent(target)!.speciesImpact;
      }
    }
    addLog(
      logs,
      newTimeStep,
      'environment',
      `${ended.type} has ended (Pop ${ended.populationAtStart} → ${ended.populationAtEnd ?? organisms.length}); post-event recovery monitoring underway.`,
      rng
    );
  }

  const dynEnv = state.environmentDriver.current;
  const env = computeEnvironmentContext(
    config,
    organisms.length,
    resources.length,
    newTimeStep,
    rng,
    dynEnv
  );
  state.currentEnvironment = env;
  const envStressPercent = computeEnvironmentalStressPercent(env, config);

  // 1. Periodic resource spawning respecting dynamic foodAvailability & resourceDistribution
  const distRateFactor =
    config.resourceDistribution === 'sparse'
      ? 0.8
      : config.resourceDistribution === 'uniform'
      ? 1.05
      : 1.0;
  const liveFoodMultiplier = Math.max(0.2, dynEnv.foodAvailability / 100);
  const spawnPerTick =
    (config.resourceSpawnRate / 100) * 0.35 * dayFactor * liveFoodMultiplier * distRateFactor;
  state.resourceSpawnAccumulator += spawnPerTick;

  while (state.resourceSpawnAccumulator >= 1) {
    state.resourceSpawnAccumulator -= 1;
    if (resources.length < config.maxResources) {
      let spawned: Resource;
      if (config.resourceDistribution === 'clustered' && resources.length > 0 && rng() < 0.52) {
        const anchor = resources[Math.floor(rng() * resources.length)];
        spawned = spawnResource(
          config.width,
          config.height,
          undefined,
          anchor.x + (rng() - 0.5) * 180,
          anchor.y + (rng() - 0.5) * 180,
          obstacles,
          rng
        );
      } else {
        spawned = spawnResource(config.width, config.height, undefined, undefined, undefined, obstacles, rng);
      }
      if (config.resourceDistribution === 'sparse') {
        spawned.energy = Math.round(spawned.energy * 0.78);
        spawned.maxEnergy = spawned.energy;
      }
      resources.push(spawned);
    }
  }

  const orgGrid = buildSpatialGrid(organisms, config.width, 160);
  const resGrid = buildSpatialGrid(resources, config.width, 160);
  const scratchOrgs: Organism[] = [];
  const scratchRes: Resource[] = [];

  const tempStress = Math.abs(env.effectiveTemperature - 22) * 0.0042;
  const toxStress = env.toxicity * 0.002;
  const gravStress = Math.abs(config.gravity - 1.0) * 0.0055;
  const waterStress = env.waterAvailability < 45 ? (45 - env.waterAvailability) * 0.0014 : 0;
  const humidityStress = env.humidity < 28 ? (28 - env.humidity) * 0.001 : 0;
  const densityCostFactor = 1 + Math.max(0, env.populationDensity - 0.65) * 0.35;
  const stormVisibilityFactor =
    dynEnv.activeEvent?.type === 'Heavy Rainfall'
      ? 0.88
      : dynEnv.activeEvent?.type === 'Increased Humidity'
      ? 0.94
      : 1.0;

  const deadReasons = new Map<number, string>();

  // 2. Evaluate intelligence, fitness, steering, resource consumption, and selection pressures
  for (let i = 0; i < organisms.length; i++) {
    const org = organisms[i];

    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadReasons.set(
        i,
        org.age >= org.maxAge
          ? 'Natural lifespan limit'
          : org.energy <= 0
          ? 'Energy depletion'
          : 'Environmental stress'
      );
      continue;
    }

    org.age += 1;
    if (org.reproductionCooldown > 0) {
      org.reproductionCooldown -= 1;
    }

    // Update temporary plastic acclimation and evaluate trait-based compatibility
    updatePlasticAcclimation(org, env);
    org.compatibility = evaluateEnvironmentalCompatibility(org, env);

    const perceptionCtx = evaluateEnvironment(
      org,
      orgGrid,
      resGrid,
      config,
      dayFactor * stormVisibilityFactor,
      scratchOrgs,
      scratchRes
    );

    const decision = decideOrganismBehaviour(org, perceptionCtx);
    if (decision.state === org.state) {
      org.stateTicks += 1;
    } else {
      org.state = decision.state;
      org.stateTicks = 1;
    }
    org.currentActivity = decision.activity;
    org.targetResourceId = decision.targetResourceId;

    applyIntelligentSteering(org, perceptionCtx, obstacles, config, rng);

    if (newTimeStep % 2 === 0) {
      org.pathHistory.push({ x: org.x, y: org.y });
      if (org.pathHistory.length > 15) {
        org.pathHistory.shift();
      }
    }

    if (org.state === 'CONSUMING' && perceptionCtx.touchingResource && perceptionCtx.touchingResource.energy > 0) {
      const res = perceptionCtx.touchingResource;
      const bite = Math.min(res.energy, Math.max(14, Math.ceil(res.maxEnergy / 4)));
      const gained = Math.min(org.maxEnergy - org.energy, bite);
      res.energy -= bite;
      org.energy += gained;
      if (res.energy <= 0) {
        org.foodEaten += 1;
      }
    }

    const basalCost = 0.028 * org.genome.metabolism * (org.state === 'RESTING' ? 0.35 : 1.0) * densityCostFactor;
    const movementCost =
      (org.speed * 0.052 * org.genome.metabolism * (org.genome.size / 10)) / org.geneticProfile.energyEfficiency;
    const toleranceMitigation = 1.15 - org.geneticProfile.environmentalTolerance * 0.65;
    const instabilityFactor = 1 + (1 - env.environmentalStability) * 0.4;
    const compatibilityLoad = 1.45 - (org.compatibility.overall / 100) * 0.9;
    const envDrain =
      (tempStress + toxStress + gravStress + waterStress + humidityStress) *
      toleranceMitigation *
      instabilityFactor *
      compatibilityLoad *
      (org.state === 'RESTING' ? 0.65 : 1.0);
    org.energy = Math.max(0, org.energy - (basalCost + movementCost + envDrain));

    if (org.energy < 15) {
      org.health = Math.max(0, org.health - 0.65);
    } else if (env.toxicity > 70 && org.geneticProfile.environmentalTolerance < 0.7) {
      org.health = Math.max(0, org.health - (env.toxicity - 70) * 0.015 * (1 + env.selectionIntensity * 0.3));
    } else if (Math.abs(env.effectiveTemperature - 22) > 16 && org.geneticProfile.environmentalTolerance < 0.6) {
      org.health = Math.max(0, org.health - 0.14 * (1 + env.selectionIntensity * 0.35));
    } else if (env.waterAvailability < 22 && org.geneticProfile.environmentalTolerance < 0.65) {
      org.health = Math.max(0, org.health - (22 - env.waterAvailability) * 0.012);
    } else if (org.compatibility.overall < 30) {
      org.health = Math.max(0, org.health - 0.08 * (1 + env.selectionIntensity * 0.3));
    } else if (org.health < 100) {
      const compatRecovery = org.compatibility.overall >= 70 ? 0.06 : 0;
      org.health = Math.min(100, org.health + (org.state === 'RESTING' ? 0.35 : 0.18) + compatRecovery);
    }

    org.survivalStatus = computeSurvivalStatus(org);

    // Update live context-dependent organism fitness
    const fb = evaluateOrganismFitness(org, env, config);
    org.fitnessBreakdown = fb;
    org.fitnessScore = fb.overall;

    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadReasons.set(
        i,
        org.age >= org.maxAge
          ? 'Natural lifespan limit'
          : org.energy <= 0
          ? 'Energy depletion'
          : 'Environmental stress'
      );
      continue;
    }

    // Probabilistic environmental selection pressure (non-deterministic)
    const hazard = evaluateProbabilisticSelectionHazard(org, env, envStressPercent, rng);
    if (hazard.culled) {
      deadReasons.set(i, hazard.cause);
    }
  }

  // 3. Remove depleted resources
  if (resources.length > 0) {
    let writeRes = 0;
    for (let r = 0; r < resources.length; r++) {
      if (resources[r].energy > 0) {
        resources[writeRes++] = resources[r];
      }
    }
    resources.length = writeRes;
  }

  // 4. Predator-prey encounters
  for (let i = 0; i < organisms.length; i++) {
    if (deadReasons.has(i)) continue;
    const predator = organisms[i];
    if (predator.genome.aggression <= 0.45 || predator.species === 'Photovore Alpha') continue;
    if (predator.state !== 'SEEKING FOOD' || predator.energy >= predator.maxEnergy * 0.85) continue;

    for (let j = 0; j < organisms.length; j++) {
      if (i === j || deadReasons.has(j)) continue;
      const prey = organisms[j];
      if (prey.species === predator.species && predator.genome.aggression < 0.85) continue;

      const dist = Math.hypot(predator.x - prey.x, predator.y - prey.y);
      if (dist < predator.genome.size + prey.genome.size) {
        if (predator.genome.size >= prey.genome.size * 0.82 || predator.energy > prey.energy * 1.15) {
          predator.energy = Math.min(predator.maxEnergy, predator.energy + Math.max(25, prey.energy * 0.65));
          predator.killsCount += 1;
          predator.foodEaten += 1;
          deadReasons.set(j, `Predation by ${predator.name}`);

          if (rng() < 0.15) {
            addLog(
              logs,
              newTimeStep,
              'warning',
              `${predator.name} (${predator.species}) captured ${prey.name} (${prey.species}).`,
              rng
            );
          }
          break;
        }
      }
    }
  }

  // 5. Remove inactive/dead organisms & record selection mortality events
  const recentCausesBySpecies: Partial<Record<SpeciesType, string>> = {};
  if (deadReasons.size > 0) {
    const timestamp = new Date().toLocaleTimeString();
    let writeIdx = 0;
    for (let i = 0; i < organisms.length; i++) {
      const reason = deadReasons.get(i);
      if (reason !== undefined) {
        const dead = organisms[i];
        recentCausesBySpecies[dead.species] = reason;
        state.totalLifespanSum += dead.age;
        state.deceasedCount += 1;

        const genTracker = getOrCreateGenTracker(state.generationTrackers, dead.generation);
        genTracker.deceasedCount += 1;
        recordEvolutionDeath(state.evolutionTracker, dead);

        const node = state.lineageMap.get(dead.id);
        if (node) node.alive = false;

        // Record selection outcome event
        state.selectionHistory.unshift(
          createSelectionEvent({
            organism: dead,
            environmentConditions: env,
            survivalOutcome: 'Selected Out',
            reproductiveOutcome: dead.offspringCount > 0 ? 'Reproduced' : 'No Offspring',
            cause: reason,
            tick: newTimeStep,
            timestamp,
            rng,
          })
        );
        if (state.selectionHistory.length > 150) {
          state.selectionHistory.length = 150;
        }

        if (dead.age >= dead.maxAge && resources.length < config.maxResources && rng() < 0.45) {
          resources.push(spawnResource(config.width, config.height, 'biomass', dead.x, dead.y, obstacles, rng));
        }

        if (rng() < 0.08) {
          addLog(
            logs,
            newTimeStep,
            reason.includes('selection') || reason.includes('scarcity') || reason.includes('exclusion')
              ? 'selection'
              : 'death',
            `${dead.name} (Gen #${dead.generation}, fit ${dead.fitnessScore}) lost at age ${dead.age} (${reason}).`,
            rng
          );
        }
      } else {
        organisms[writeIdx++] = organisms[i];
      }
    }
    organisms.length = writeIdx;
  }

  // Periodically record a surviving/adapted organism evaluation for historical balance
  if (newTimeStep % 60 === 0 && organisms.length > 0) {
    const candidate = organisms[Math.floor(rng() * organisms.length)];
    if (candidate.age >= 80) {
      state.selectionHistory.unshift(
        createSelectionEvent({
          organism: candidate,
          environmentConditions: env,
          survivalOutcome: candidate.survivalStatus === 'Thriving' ? 'Thriving' : 'Survived',
          reproductiveOutcome: candidate.offspringCount > 0 ? 'Reproduced' : 'No Offspring',
          cause: candidate.fitnessBreakdown.contextSummary,
          tick: newTimeStep,
          timestamp: new Date().toLocaleTimeString(),
          rng,
        })
      );
      if (state.selectionHistory.length > 150) {
        state.selectionHistory.length = 150;
      }
    }
  }

  // 6. Compatible two-parent reproduction modulated by selection & energy availability
  const initialAliveCount = organisms.length;
  if (initialAliveCount >= 2 && initialAliveCount < config.maxPopulation) {
    for (let i = 0; i < initialAliveCount; i++) {
      if (organisms.length >= config.maxPopulation) break;
      const parentA = organisms[i];
      if (parentA.age < parentA.maturityAge || parentA.reproductionCooldown > 0 || parentA.energy < parentA.maxEnergy * 0.65) {
        continue;
      }

      for (let j = i + 1; j < initialAliveCount; j++) {
        const parentB = organisms[j];
        if (!areCompatibleMates(parentA, parentB, 92)) continue;

        const avgTendency =
          (parentA.geneticProfile.reproductionTendency + parentB.geneticProfile.reproductionTendency) / 2;
        const selectionMult = computeSelectionReproductionMultiplier(parentA, parentB, env);

        const baseProb =
          config.reproductionProbability >= 0.99 && config.selectionIntensity <= 0.01
            ? 1.0
            : config.reproductionProbability * (0.25 + avgTendency * 0.75) * 0.25 * selectionMult;
        const effectiveProb =
          config.reproductionProbability >= 0.99 && config.selectionIntensity <= 0.01
            ? 1.0
            : Math.min(0.92, Math.max(0.01, baseProb));

        if (rng() <= effectiveProb) {
          reproduceParents(parentA, parentB, state, config, newTimeStep);
        }
        break;
      }
    }
  }

  // 7. Recompute live statistics, generational selection & trait distributions
  const speciesBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };

  const generationBreakdown: Record<number, number> = {};
  let maxGeneration = 0;
  let energySum = 0;
  let ageSum = 0;
  let fitnessSum = 0;

  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    speciesBreakdown[o.species] += 1;
    generationBreakdown[o.generation] = (generationBreakdown[o.generation] || 0) + 1;
    if (o.generation > maxGeneration) maxGeneration = o.generation;
    energySum += o.energy;
    ageSum += o.age;
    fitnessSum += o.fitnessScore;
  }

  const totalPopulation = organisms.length;
  const avgEnergy = totalPopulation > 0 ? Math.round(energySum / totalPopulation) : 0;
  const avgAge = totalPopulation > 0 ? Math.round(ageSum / totalPopulation) : 0;
  const avgLifespan =
    state.deceasedCount > 0 ? Math.round(state.totalLifespanSum / state.deceasedCount) : avgAge;
  const averageFitness = totalPopulation > 0 ? Math.round(fitnessSum / totalPopulation) : 0;
  const averageGeneticTraits = computeAverageGeneticTraits(organisms);
  const reproductionRate = Number(((state.totalBirths / Math.max(1, newTimeStep)) * 100).toFixed(2));
  const geneticDiversityIndex = computeGeneticDiversityIndex(organisms);
  const mutationFrequency =
    state.totalBirths > 0 ? Number((state.totalMutations / state.totalBirths).toFixed(2)) : 0;
  const averageMutationMagnitude =
    state.totalMutations > 0 ? Number((state.mutationMagnitudeSum / state.totalMutations).toFixed(2)) : 0;

  const generationSelection = buildGenerationSelectionStats(state.generationTrackers, organisms);
  const totalEver = Math.max(1, state.stats.totalCreated);
  const overallSurvivalRate = Math.round((totalPopulation / totalEver) * 100);
  const totalReproducers = generationSelection.reduce((acc, g) => acc + g.reproducersCount, 0);
  const reproductiveSuccessRate = Math.round((totalReproducers / totalEver) * 100);

  const history = state.stats.history;
  const environmentHistory = state.environmentHistory;
  const adaptationHistory = state.adaptationHistory;
  const resilienceHistory = state.resilienceHistory;
  const adaptationMetrics = computePopulationAdaptationMetrics(organisms);

  // 8. Update active disturbance & post-event recovery population metrics
  const speciesKeys: SpeciesType[] = [
    'Photovore Alpha',
    'Omnivore Beta',
    'Apex Carnivore',
    'Drifter Stalker',
  ];

  const classifyRecovery = (
    ev: EnvironmentalEvent,
    currentPop: number,
    finalized: boolean
  ): EnvironmentalEvent['recoveryOutcome'] => {
    if (currentPop === 0) return 'Collapsed';
    if (!finalized) {
      if (ev.populationAtEnd !== null && currentPop > ev.populationAtEnd) {
        return 'Recovering';
      }
      return 'Monitoring';
    }
    const recoveryTarget = Math.max(ev.populationAtStart - 1, Math.round(ev.populationAtStart * 0.95));
    if (currentPop >= recoveryTarget) return 'Recovered';
    if (ev.populationAtEnd !== null && currentPop > ev.populationAtEnd) return 'Partial Recovery';
    return 'Depleted';
  };

  if (dynEnv.activeEvent) {
    const active = dynEnv.activeEvent;
    active.populationMinDuring = Math.min(active.populationMinDuring, totalPopulation);
    active.populationMaxDuring = Math.max(active.populationMaxDuring, totalPopulation);

    const compatSums: Record<SpeciesType, { sum: number; count: number }> = {
      'Photovore Alpha': { sum: 0, count: 0 },
      'Omnivore Beta': { sum: 0, count: 0 },
      'Apex Carnivore': { sum: 0, count: 0 },
      'Drifter Stalker': { sum: 0, count: 0 },
    };
    for (let i = 0; i < organisms.length; i++) {
      const o = organisms[i];
      compatSums[o.species].sum += o.compatibility?.overall ?? 50;
      compatSums[o.species].count += 1;
    }

    for (let s = 0; s < speciesKeys.length; s++) {
      const sp = speciesKeys[s];
      const spImpact = active.speciesImpact[sp];
      spImpact.minDuring = Math.min(spImpact.minDuring, speciesBreakdown[sp]);
      if (compatSums[sp].count > 0) {
        spImpact.compatSumDuring += compatSums[sp].sum;
        spImpact.compatSamples += compatSums[sp].count;
        spImpact.avgCompatibilityDuring = Math.round(
          spImpact.compatSumDuring / spImpact.compatSamples
        );
      }
    }

    const histIdx = state.environmentalEvents.findIndex(e => e.id === active.id);
    if (histIdx !== -1) {
      state.environmentalEvents[histIdx] = cloneEnvironmentalEvent(active)!;
    }
  }

  if (dynEnv.activeRecoveryEvent) {
    const rec = dynEnv.activeRecoveryEvent;
    rec.populationAfterRecovery = totalPopulation;
    rec.recoveryOutcome = classifyRecovery(rec, totalPopulation, false);
    for (let s = 0; s < speciesKeys.length; s++) {
      const sp = speciesKeys[s];
      rec.speciesImpact[sp].postRecovery = speciesBreakdown[sp];
    }
    const histIdx = state.environmentalEvents.findIndex(e => e.id === rec.id);
    if (histIdx !== -1) {
      state.environmentalEvents[histIdx] = cloneEnvironmentalEvent(rec)!;
    }
  }

  if (envStep.completedRecoveryEvent) {
    const done = envStep.completedRecoveryEvent;
    const histIdx = state.environmentalEvents.findIndex(e => e.id === done.id);
    const target = histIdx !== -1 ? state.environmentalEvents[histIdx] : done;
    target.phase = 'Completed';
    target.recoveryTicksElapsed = done.recoveryTicksElapsed;
    target.recoveryEnvironmentProgress = done.recoveryEnvironmentProgress;
    target.populationAfterRecovery = totalPopulation;
    target.recoveryOutcome = classifyRecovery(target, totalPopulation, true);
    for (let s = 0; s < speciesKeys.length; s++) {
      const sp = speciesKeys[s];
      target.speciesImpact[sp].postRecovery = speciesBreakdown[sp];
    }
    addLog(
      logs,
      newTimeStep,
      'environment',
      `Post-${target.type} recovery window complete: ${target.recoveryOutcome} (Pop ${target.populationAtStart} → Min ${target.populationMinDuring} → End ${target.populationAtEnd ?? totalPopulation} → Post ${totalPopulation}).`,
      rng
    );
  }

  // 9. Phase 7.4: Ecosystem Stability, Biodiversity, Resilience & Extinction Monitoring
  const { metrics: resMetrics, newExtinctions } = stepResilienceMonitor(state.resilienceMonitor, {
    tick: newTimeStep,
    organisms,
    speciesBreakdown,
    resourcesCount: resources.length,
    dynamicEnv: dynEnv,
    averageCompatibility: adaptationMetrics.averageCompatibility,
    geneticDiversityIndex,
    recentCausesBySpecies,
    startedEvent: envStep.startedEvent,
    endedEvent: envStep.endedEvent,
    completedRecoveryEvent: envStep.completedRecoveryEvent,
    environmentalEvents: state.environmentalEvents,
  });

  for (let i = 0; i < newExtinctions.length; i++) {
    const ext = newExtinctions[i];
    addLog(
      logs,
      newTimeStep,
      'warning',
      ext.isTotalCollapse
        ? `ECOSYSTEM COLLAPSE at tick #${newTimeStep}: living population fell to 0 (${ext.cause}).`
        : `EXTINCTION DETECTED: ${ext.species} fell to 0 living specimens (peak ${ext.peakPopulation}, richness ${ext.richnessAfter}/4, cause: ${ext.cause}).`,
      rng
    );
  }

  // 10. Phase 8.1: Evolutionary Intelligence Analytics (from actual simulation cohorts & milestones)
  const evolutionData = stepEvolutionAnalytics(state.evolutionTracker, {
    tick: newTimeStep,
    organisms,
    generationSelection,
    speciesBreakdown,
    geneticDiversityIndex,
    newExtinctions,
  });

  // Composite ecosystem health derived mathematically from stability, biodiversity, compatibility & resilience
  const healthScore =
    totalPopulation === 0
      ? 0
      : Math.round(
          0.35 * resMetrics.ecosystemStabilityIndex +
            0.25 * resMetrics.biodiversityIndex +
            0.25 * adaptationMetrics.averageCompatibility +
            0.15 * resMetrics.ecosystemResilienceIndex
        );

  if (newTimeStep % 15 === 0) {
    history.push({
      timeStep: newTimeStep,
      population: totalPopulation,
      resources: resources.length,
      health: healthScore,
      births: state.totalBirths,
      mutations: state.totalMutations,
      diversity: geneticDiversityIndex,
      averageFitness,
      survivalRate: overallSurvivalRate,
      avgMovementSpeed: averageGeneticTraits.movementSpeed,
      avgEnergyEfficiency: averageGeneticTraits.energyEfficiency,
      avgEnvironmentalTolerance: averageGeneticTraits.environmentalTolerance,
      avgDetectionRadius: averageGeneticTraits.resourceDetectionRadius,
      species: { ...speciesBreakdown },
    });
    if (history.length > 60) {
      history.shift();
    }

    environmentHistory.push({
      timeStep: newTimeStep,
      temperature: dynEnv.temperature,
      waterAvailability: dynEnv.waterAvailability,
      foodAvailability: dynEnv.foodAvailability,
      humidity: dynEnv.humidity,
      environmentalStability: dynEnv.environmentalStability,
      eventType: dynEnv.activeEvent ? dynEnv.activeEvent.type : null,
    });
    if (environmentHistory.length > 80) {
      environmentHistory.shift();
    }

    adaptationHistory.push(createAdaptationHistoryPoint(newTimeStep, organisms));
    if (adaptationHistory.length > 80) {
      adaptationHistory.shift();
    }

    resilienceHistory.push(createResilienceHistoryPoint(newTimeStep, resMetrics));
    if (resilienceHistory.length > 80) {
      resilienceHistory.shift();
    }
  }

  state.stats = {
    timeStep: newTimeStep,
    totalPopulation,
    totalCreated: state.stats.totalCreated,
    totalBirths: state.totalBirths,
    totalLost: state.deceasedCount,
    reproductionRate,
    maxGeneration,
    generationBreakdown,
    totalMutations: state.totalMutations,
    mutationFrequency,
    averageMutationMagnitude,
    mutationsByTrait: { ...state.mutationsByTrait },
    mutationsPerGeneration: { ...state.mutationsPerGeneration },
    geneticDiversityIndex,
    averageGeneticTraits,
    baselineGeneticTraits: state.baselineGeneticTraits,
    effectiveTemperature: env.effectiveTemperature,
    foodScarcityIndex: Math.round(env.foodScarcity * 100),
    populationDensityRatio: Math.round(env.populationDensity * 100),
    environmentalStress: envStressPercent,
    averageFitness,
    overallSurvivalRate,
    reproductiveSuccessRate,
    generationSelection,
    environment: {
      ...dynEnv,
      activeEvent: cloneEnvironmentalEvent(dynEnv.activeEvent),
      activeRecoveryEvent: cloneEnvironmentalEvent(dynEnv.activeRecoveryEvent),
    },
    environmentHistory,
    averageCompatibility: adaptationMetrics.averageCompatibility,
    averageGeneticAdaptation: adaptationMetrics.averageGeneticAdaptation,
    averagePlasticAcclimation: adaptationMetrics.averagePlasticAcclimation,
    compatibilityDistribution: adaptationMetrics.compatibilityDistribution,
    adaptationHistory,
    resilience: cloneResilienceMetrics(resMetrics),
    resilienceHistory,
    extinctionHistory: state.resilienceMonitor.extinctionHistory.map(e => ({ ...e })),
    evolution: cloneEvolutionData(evolutionData),
    speciesBreakdown,
    averageEnergy: avgEnergy,
    averageAge: avgAge,
    averageLifespan: avgLifespan,
    totalResources: resources.length,
    ecosystemHealth: healthScore,
    history,
  };
}
