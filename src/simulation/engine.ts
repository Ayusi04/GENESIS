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
    reproductionProbability: 0.4,
    mutationRate: 0.14,
    mutationProbability: 0.14,
    mutationStrength: 0.10,
    mutationMode: 'minor',
    randomSeed: '',
    temperature: 22,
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

export interface SimulationRuntimeState {
  organisms: Organism[];
  resources: Resource[];
  obstacles: Obstacle[];
  stats: SimulationStats;
  logs: SimulationLog[];
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  lineageMap: Map<string, LineageNode>;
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
  const rng = createSeededRng(config.randomSeed);

  const obstacles = createDefaultObstacles(config.width, config.height);
  const organisms: Organism[] = [];
  const lineageMap = new Map<string, LineageNode>();

  const speciesList: SpeciesType[] = [
    'Photovore Alpha',
    'Photovore Alpha',
    'Omnivore Beta',
    'Apex Carnivore',
    'Drifter Stalker',
  ];

  const initialCount = Math.min(config.initialOrganisms, config.maxPopulation);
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
  }

  const resources: Resource[] = [];
  const resCount = Math.min(config.initialResources, config.maxResources);
  const clusterCount = Math.max(2, Math.floor(resCount / 18));
  const clusters = Array.from({ length: clusterCount }, () => ({
    x: 120 + rng() * Math.max(10, config.width - 240),
    y: 120 + rng() * Math.max(10, config.height - 240),
  }));

  for (let i = 0; i < resCount; i++) {
    if (i % 3 !== 0 && clusters.length > 0) {
      const cluster = clusters[i % clusters.length];
      const rx = cluster.x + (rng() - 0.5) * 260;
      const ry = cluster.y + (rng() - 0.5) * 220;
      resources.push(spawnResource(config.width, config.height, undefined, rx, ry, obstacles, rng));
    } else {
      resources.push(spawnResource(config.width, config.height, undefined, undefined, undefined, obstacles, rng));
    }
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
    speciesBreakdown: initialBreakdown,
    averageEnergy: avgEnergy,
    averageAge: 0,
    averageLifespan: 0,
    totalResources: resources.length,
    ecosystemHealth: organisms.length > 0 ? 90 : 0,
    history: [
      {
        timeStep: 0,
        population: organisms.length,
        resources: resources.length,
        health: organisms.length > 0 ? 90 : 0,
        births: 0,
        mutations: 0,
        diversity,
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
      message: `GENESIS initialized Gen 0 (${organisms.length} founders) | Mutation Mode: ${config.mutationMode.toUpperCase()}${config.randomSeed ? ` | Seed: ${config.randomSeed}` : ''}.`,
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
    lineageMap,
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

  state.organisms.push(child);
  state.totalBirths += 1;
  state.stats.totalCreated += 1;
  registerLineageNode(state.lineageMap, child);

  const nodeA = state.lineageMap.get(parentA.id);
  if (nodeA) nodeA.offspringIds.push(child.id);
  const nodeB = state.lineageMap.get(parentB.id);
  if (nodeB) nodeB.offspringIds.push(child.id);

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

  // 1. Periodic resource spawning
  const spawnPerTick = (config.resourceSpawnRate / 100) * 0.35 * dayFactor;
  state.resourceSpawnAccumulator += spawnPerTick;

  while (state.resourceSpawnAccumulator >= 1) {
    state.resourceSpawnAccumulator -= 1;
    if (resources.length < config.maxResources) {
      if (resources.length > 0 && rng() < 0.35) {
        const anchor = resources[Math.floor(rng() * resources.length)];
        resources.push(
          spawnResource(
            config.width,
            config.height,
            undefined,
            anchor.x + (rng() - 0.5) * 180,
            anchor.y + (rng() - 0.5) * 180,
            obstacles,
            rng
          )
        );
      } else {
        resources.push(spawnResource(config.width, config.height, undefined, undefined, undefined, obstacles, rng));
      }
    }
  }

  const orgGrid = buildSpatialGrid(organisms, config.width, 160);
  const resGrid = buildSpatialGrid(resources, config.width, 160);
  const scratchOrgs: Organism[] = [];
  const scratchRes: Resource[] = [];

  const tempStress = Math.abs(config.temperature - 22) * 0.0042;
  const toxStress = config.toxicity * 0.002;
  const gravStress = Math.abs(config.gravity - 1.0) * 0.0055;

  const deadIndices = new Set<number>();

  // 2. Evaluate intelligence, steer, consume, and expend energy
  for (let i = 0; i < organisms.length; i++) {
    const org = organisms[i];

    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadIndices.add(i);
      continue;
    }

    org.age += 1;
    if (org.reproductionCooldown > 0) {
      org.reproductionCooldown -= 1;
    }

    const perceptionCtx = evaluateEnvironment(
      org,
      orgGrid,
      resGrid,
      config,
      dayFactor,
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

    const basalCost = 0.028 * org.genome.metabolism * (org.state === 'RESTING' ? 0.35 : 1.0);
    const movementCost =
      (org.speed * 0.052 * org.genome.metabolism * (org.genome.size / 10)) / org.geneticProfile.energyEfficiency;
    const toleranceMitigation = 1.15 - org.geneticProfile.environmentalTolerance * 0.65;
    const envDrain = (tempStress + toxStress + gravStress) * toleranceMitigation * (org.state === 'RESTING' ? 0.65 : 1.0);
    org.energy = Math.max(0, org.energy - (basalCost + movementCost + envDrain));

    if (org.energy < 15) {
      org.health = Math.max(0, org.health - 0.65);
    } else if (config.toxicity > 75 && org.geneticProfile.environmentalTolerance < 0.7) {
      org.health = Math.max(0, org.health - (config.toxicity - 75) * 0.015);
    } else if (org.health < 100) {
      org.health = Math.min(100, org.health + (org.state === 'RESTING' ? 0.35 : 0.18));
    }

    org.survivalStatus = computeSurvivalStatus(org);

    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadIndices.add(i);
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
    if (deadIndices.has(i)) continue;
    const predator = organisms[i];
    if (predator.genome.aggression <= 0.45 || predator.species === 'Photovore Alpha') continue;
    if (predator.state !== 'SEEKING FOOD' || predator.energy >= predator.maxEnergy * 0.85) continue;

    for (let j = 0; j < organisms.length; j++) {
      if (i === j || deadIndices.has(j)) continue;
      const prey = organisms[j];
      if (prey.species === predator.species && predator.genome.aggression < 0.85) continue;

      const dist = Math.hypot(predator.x - prey.x, predator.y - prey.y);
      if (dist < predator.genome.size + prey.genome.size) {
        if (predator.genome.size >= prey.genome.size * 0.82 || predator.energy > prey.energy * 1.15) {
          predator.energy = Math.min(predator.maxEnergy, predator.energy + Math.max(25, prey.energy * 0.65));
          predator.killsCount += 1;
          predator.foodEaten += 1;
          deadIndices.add(j);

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

  // 5. Remove inactive/dead organisms
  if (deadIndices.size > 0) {
    let writeIdx = 0;
    for (let i = 0; i < organisms.length; i++) {
      if (deadIndices.has(i)) {
        const dead = organisms[i];
        state.totalLifespanSum += dead.age;
        state.deceasedCount += 1;

        const node = state.lineageMap.get(dead.id);
        if (node) node.alive = false;

        if (dead.age >= dead.maxAge && resources.length < config.maxResources && rng() < 0.45) {
          resources.push(spawnResource(config.width, config.height, 'biomass', dead.x, dead.y, obstacles, rng));
        }

        if (rng() < 0.08) {
          const reason =
            dead.age >= dead.maxAge
              ? 'natural lifespan limit'
              : dead.energy <= 0
              ? 'energy depletion'
              : 'environmental stress';
          addLog(logs, newTimeStep, 'death', `${dead.name} (Gen #${dead.generation}) lost at age ${dead.age} (${reason}).`, rng);
        }
      } else {
        organisms[writeIdx++] = organisms[i];
      }
    }
    organisms.length = writeIdx;
  }

  // 6. Compatible two-parent reproduction & genetic mutation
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
        const effectiveProb =
          config.reproductionProbability >= 0.99
            ? 1.0
            : config.reproductionProbability * (0.25 + avgTendency * 0.75) * 0.25;

        if (rng() <= effectiveProb) {
          reproduceParents(parentA, parentB, state, config, newTimeStep);
        }
        break;
      }
    }
  }

  // 7. Recompute live statistics, generational & mutation analytics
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

  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    speciesBreakdown[o.species] += 1;
    generationBreakdown[o.generation] = (generationBreakdown[o.generation] || 0) + 1;
    if (o.generation > maxGeneration) maxGeneration = o.generation;
    energySum += o.energy;
    ageSum += o.age;
  }

  const totalPopulation = organisms.length;
  const avgEnergy = totalPopulation > 0 ? Math.round(energySum / totalPopulation) : 0;
  const avgAge = totalPopulation > 0 ? Math.round(ageSum / totalPopulation) : 0;
  const avgLifespan =
    state.deceasedCount > 0 ? Math.round(state.totalLifespanSum / state.deceasedCount) : avgAge;
  const averageGeneticTraits = computeAverageGeneticTraits(organisms);
  const reproductionRate = Number(((state.totalBirths / Math.max(1, newTimeStep)) * 100).toFixed(2));
  const geneticDiversityIndex = computeGeneticDiversityIndex(organisms);
  const mutationFrequency =
    state.totalBirths > 0 ? Number((state.totalMutations / state.totalBirths).toFixed(2)) : 0;
  const averageMutationMagnitude =
    state.totalMutations > 0 ? Number((state.mutationMagnitudeSum / state.totalMutations).toFixed(2)) : 0;

  let healthScore = 92;
  if (totalPopulation === 0) {
    healthScore = 0;
  } else {
    if (totalPopulation < 6) healthScore -= 45;
    if (config.toxicity > 30) healthScore -= (config.toxicity - 30) * 0.7;
    if (Math.abs(config.temperature - 22) > 10) healthScore -= (Math.abs(config.temperature - 22) - 10) * 1.5;
    if (avgEnergy < 45) healthScore -= (45 - avgEnergy) * 0.6;
    if (resources.length < 15) healthScore -= 15;
    healthScore = Math.max(5, Math.min(100, Math.round(healthScore)));
  }

  const history = state.stats.history;
  if (newTimeStep % 15 === 0) {
    history.push({
      timeStep: newTimeStep,
      population: totalPopulation,
      resources: resources.length,
      health: healthScore,
      births: state.totalBirths,
      mutations: state.totalMutations,
      diversity: geneticDiversityIndex,
      species: { ...speciesBreakdown },
    });
    if (history.length > 60) {
      history.shift();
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
    speciesBreakdown,
    averageEnergy: avgEnergy,
    averageAge: avgAge,
    averageLifespan: avgLifespan,
    totalResources: resources.length,
    ecosystemHealth: healthScore,
    history,
  };
}
