import {
  Organism,
  OrganismTraits,
  Resource,
  SimulationConfig,
  SimulationStats,
  SimulationLog,
  SpeciesType,
  Genome,
} from '../types/simulation';

const NAMES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
  'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon',
  'Phi', 'Chi', 'Psi', 'Omega', 'Nova', 'Pulsar', 'Quasar', 'Nexus', 'Helix', 'Quantum'
];

let uidCounter = 0;

function generateUniqueId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter.toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
}

function randomName(): string {
  const prefix = NAMES[Math.floor(Math.random() * NAMES.length)];
  const suffix = Math.floor(Math.random() * 900) + 100;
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
    mutationRate: 0.08,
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
      return { aggression: 0.06, speed: 1.15, metabolism: 0.78, size: 8, perception: 145, mutationRate: 0.05 };
    case 'Omnivore Beta':
      return { aggression: 0.38, speed: 1.38, metabolism: 1.02, size: 10, perception: 170, mutationRate: 0.08 };
    case 'Apex Carnivore':
      return { aggression: 0.88, speed: 1.65, metabolism: 1.38, size: 14, perception: 220, mutationRate: 0.1 };
    case 'Drifter Stalker':
      return { aggression: 0.52, speed: 0.92, metabolism: 0.68, size: 12.5, perception: 190, mutationRate: 0.06 };
  }
}

export function getSpeciesColor(species: SpeciesType): string {
  switch (species) {
    case 'Photovore Alpha': return '#10b981'; // emerald
    case 'Omnivore Beta': return '#06b6d4'; // cyan
    case 'Apex Carnivore': return '#ef4444'; // red
    case 'Drifter Stalker': return '#8b5cf6'; // purple
  }
}

function createIndividualTraits(): OrganismTraits {
  return {
    turnRate: 0.18 + Math.random() * 0.42,
    foragingBias: 0.75 + Math.random() * 0.65,
    curiosity: 0.55 + Math.random() * 0.9,
    efficiency: 0.85 + Math.random() * 0.35,
  };
}

function classifySpecies(genome: Genome, fallback: SpeciesType): SpeciesType {
  if (genome.aggression > 0.72) return 'Apex Carnivore';
  if (genome.speed < 1.05 && genome.size > 11.2 && genome.aggression > 0.3) return 'Drifter Stalker';
  if (genome.aggression > 0.25) return 'Omnivore Beta';
  if (genome.aggression <= 0.25) return 'Photovore Alpha';
  return fallback;
}

export function spawnOrganism(
  worldWidth: number,
  worldHeight: number,
  species: SpeciesType = 'Photovore Alpha',
  generation = 1,
  parentGenome?: Genome,
  x?: number,
  y?: number,
  mutationScale = 0.08
): Organism {
  const mutStrength = parentGenome ? Math.max(0.02, mutationScale * 2.5) : 0;
  const genome: Genome = parentGenome
    ? {
        aggression: Math.max(0, Math.min(1, parentGenome.aggression + (Math.random() - 0.5) * mutStrength)),
        speed: Math.max(0.55, Math.min(2.5, parentGenome.speed + (Math.random() - 0.5) * mutStrength * 1.4)),
        metabolism: Math.max(0.45, Math.min(2.0, parentGenome.metabolism + (Math.random() - 0.5) * mutStrength)),
        size: Math.max(4.5, Math.min(18, parentGenome.size + (Math.random() - 0.5) * mutStrength * 8)),
        perception: Math.max(60, Math.min(300, parentGenome.perception + (Math.random() - 0.5) * mutStrength * 140)),
        mutationRate: parentGenome.mutationRate,
      }
    : (() => {
        // Give initial organisms subtle individual variance around their species baseline
        const base = createDefaultGenome(species);
        return {
          ...base,
          speed: Math.max(0.55, Math.min(2.5, base.speed + (Math.random() - 0.5) * 0.24)),
          perception: Math.max(60, Math.min(300, base.perception + (Math.random() - 0.5) * 24)),
          size: Math.max(4.5, Math.min(18, base.size + (Math.random() - 0.5) * 1.2)),
        };
      })();

  const actualSpecies = parentGenome ? classifySpecies(genome, species) : species;
  const margin = 45;
  const posX = x !== undefined ? Math.max(margin, Math.min(worldWidth - margin, x)) : margin + Math.random() * Math.max(10, worldWidth - margin * 2);
  const posY = y !== undefined ? Math.max(margin, Math.min(worldHeight - margin, y)) : margin + Math.random() * Math.max(10, worldHeight - margin * 2);

  const direction = Math.random() * Math.PI * 2 - Math.PI;
  const initialSpeed = genome.speed * (0.85 + Math.random() * 0.35);
  const vx = Math.cos(direction) * initialSpeed;
  const vy = Math.sin(direction) * initialSpeed;
  const maxEnergy = 180 + Math.round(genome.size * 3);
  const startingEnergy = parentGenome ? maxEnergy * 0.45 : maxEnergy * (0.55 + Math.random() * 0.2);

  return {
    id: generateUniqueId('org'),
    name: randomName(),
    species: actualSpecies,
    x: posX,
    y: posY,
    vx,
    vy,
    direction,
    speed: initialSpeed,
    wanderAngle: Math.random() * Math.PI * 2,
    energy: startingEnergy,
    maxEnergy,
    health: 100,
    age: 0,
    maxAge: Math.floor(1400 + Math.random() * 1400),
    generation,
    color: getSpeciesColor(actualSpecies),
    genome,
    traits: createIndividualTraits(),
    state: 'wandering',
    offspringCount: 0,
    killsCount: 0,
    foodEaten: 0,
    pathHistory: [{ x: posX, y: posY }],
  };
}

export function spawnResource(
  worldWidth: number,
  worldHeight: number,
  type?: 'biomass' | 'mineral' | 'crystal',
  x?: number,
  y?: number
): Resource {
  const types: ('biomass' | 'mineral' | 'crystal')[] = ['biomass', 'biomass', 'mineral', 'crystal'];
  const resType = type || types[Math.floor(Math.random() * types.length)];
  let energy = 45;
  if (resType === 'mineral') energy = 75;
  if (resType === 'crystal') energy = 125;

  const margin = 32;
  return {
    id: generateUniqueId('res'),
    x: x !== undefined ? Math.max(margin, Math.min(worldWidth - margin, x)) : margin + Math.random() * Math.max(10, worldWidth - margin * 2),
    y: y !== undefined ? Math.max(margin, Math.min(worldHeight - margin, y)) : margin + Math.random() * Math.max(10, worldHeight - margin * 2),
    energy,
    maxEnergy: energy,
    type: resType,
  };
}

export interface SimulationRuntimeState {
  organisms: Organism[];
  resources: Resource[];
  stats: SimulationStats;
  logs: SimulationLog[];
  resourceSpawnAccumulator: number;
  totalLifespanSum: number;
  deceasedCount: number;
}

export function initializeSimulation(config: SimulationConfig): SimulationRuntimeState {
  uidCounter = 0;
  const organisms: Organism[] = [];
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
    organisms.push(spawnOrganism(config.width, config.height, sp));
  }

  const resources: Resource[] = [];
  const resCount = Math.min(config.initialResources, config.maxResources);
  // Create a few natural resource clusters + scattered nodes
  const clusterCount = Math.max(2, Math.floor(resCount / 18));
  const clusters = Array.from({ length: clusterCount }, () => ({
    x: 120 + Math.random() * Math.max(10, config.width - 240),
    y: 120 + Math.random() * Math.max(10, config.height - 240),
  }));

  for (let i = 0; i < resCount; i++) {
    if (i % 3 !== 0 && clusters.length > 0) {
      const cluster = clusters[i % clusters.length];
      const rx = cluster.x + (Math.random() - 0.5) * 260;
      const ry = cluster.y + (Math.random() - 0.5) * 220;
      resources.push(spawnResource(config.width, config.height, undefined, rx, ry));
    } else {
      resources.push(spawnResource(config.width, config.height));
    }
  }

  const initialBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': organisms.filter(o => o.species === 'Photovore Alpha').length,
    'Omnivore Beta': organisms.filter(o => o.species === 'Omnivore Beta').length,
    'Apex Carnivore': organisms.filter(o => o.species === 'Apex Carnivore').length,
    'Drifter Stalker': organisms.filter(o => o.species === 'Drifter Stalker').length,
  };

  const avgEnergy =
    organisms.length > 0
      ? Math.round(organisms.reduce((acc, o) => acc + o.energy, 0) / organisms.length)
      : 0;

  const stats: SimulationStats = {
    timeStep: 0,
    totalPopulation: organisms.length,
    totalCreated: organisms.length,
    totalLost: 0,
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
        species: { ...initialBreakdown },
      },
    ],
  };

  const logs: SimulationLog[] = [
    {
      id: generateUniqueId('log'),
      timestamp: new Date().toLocaleTimeString(),
      timeStep: 0,
      type: 'milestone',
      message: `GENESIS simulation initialized with ${organisms.length} organisms and ${resources.length} resource nodes.`,
    },
  ];

  return {
    organisms,
    resources,
    stats,
    logs,
    resourceSpawnAccumulator: 0,
    totalLifespanSum: 0,
    deceasedCount: 0,
  };
}

function addLog(
  logs: SimulationLog[],
  timeStep: number,
  type: SimulationLog['type'],
  message: string
) {
  logs.unshift({
    id: generateUniqueId('log'),
    timestamp: new Date().toLocaleTimeString(),
    timeStep,
    type,
    message,
  });
  if (logs.length > 100) {
    logs.length = 100;
  }
}

export function stepSimulation(state: SimulationRuntimeState, config: SimulationConfig): void {
  const newTimeStep = state.stats.timeStep + 1;
  const { organisms, resources, logs } = state;

  // Environmental day/night factor (subtle resource growth & visibility modulation)
  const dayFactor = config.dayNightCycle
    ? 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(newTimeStep * 0.015))
    : 1.0;

  // 1. Periodic resource spawning using fractional accumulator
  const spawnPerTick = (config.resourceSpawnRate / 100) * 0.35 * dayFactor;
  state.resourceSpawnAccumulator += spawnPerTick;

  while (state.resourceSpawnAccumulator >= 1) {
    state.resourceSpawnAccumulator -= 1;
    if (resources.length < config.maxResources) {
      // Slight chance to sprout near existing biomass, otherwise uniform
      if (resources.length > 0 && Math.random() < 0.35) {
        const anchor = resources[Math.floor(Math.random() * resources.length)];
        resources.push(
          spawnResource(
            config.width,
            config.height,
            undefined,
            anchor.x + (Math.random() - 0.5) * 180,
            anchor.y + (Math.random() - 0.5) * 180
          )
        );
      } else {
        resources.push(spawnResource(config.width, config.height));
      }
    }
  }

  // 2. Organism movement, steering, sensing, and energy consumption
  const margin = 22;
  const edgeAvoidMargin = 75;
  const tempStress = Math.abs(config.temperature - 22) * 0.0045;
  const toxStress = config.toxicity * 0.0022;
  const gravStress = Math.abs(config.gravity - 1.0) * 0.006;

  const deadIndices = new Set<number>();

  for (let i = 0; i < organisms.length; i++) {
    const org = organisms[i];

    // Check death conditions prior to movement
    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadIndices.add(i);
      continue;
    }

    org.age += 1;

    // Sense predators, prey, and resources within perception radius
    const perceptionRange = org.genome.perception * (config.dayNightCycle ? (0.8 + 0.2 * dayFactor) : 1);
    let nearestPredator: Organism | null = null;
    let nearestPredatorDist = perceptionRange * 0.8;

    let nearestPrey: Organism | null = null;
    let nearestPreyDist = perceptionRange;

    for (let j = 0; j < organisms.length; j++) {
      if (i === j || deadIndices.has(j)) continue;
      const other = organisms[j];
      const dx = other.x - org.x;
      const dy = other.y - org.y;
      const dist = Math.hypot(dx, dy);

      // Flee from larger aggressive predators
      if (
        other.genome.aggression > 0.65 &&
        other.species !== org.species &&
        other.genome.size >= org.genome.size * 0.9 &&
        dist < nearestPredatorDist
      ) {
        nearestPredatorDist = dist;
        nearestPredator = other;
      }

      // Hunt prey if aggressive and hungry enough
      if (
        org.genome.aggression > 0.35 &&
        org.species !== 'Photovore Alpha' &&
        org.energy < org.maxEnergy * 0.92 &&
        !(other.species === org.species && org.genome.aggression < 0.85) &&
        other.genome.size <= org.genome.size * 1.25 &&
        dist < nearestPreyDist
      ) {
        nearestPreyDist = dist;
        nearestPrey = other;
      }
    }

    let nearestRes: Resource | null = null;
    let nearestResDist = perceptionRange * org.traits.foragingBias;
    for (let r = 0; r < resources.length; r++) {
      const res = resources[r];
      const dist = Math.hypot(res.x - org.x, res.y - org.y);
      if (dist < nearestResDist) {
        nearestResDist = dist;
        nearestRes = res;
      }
    }

    // Determine desired steering angle and target speed
    let desiredAngle = org.direction;
    let targetSpeed = org.genome.speed;

    if (nearestPredator && org.genome.aggression < 0.75) {
      org.state = 'fleeing';
      desiredAngle = Math.atan2(org.y - nearestPredator.y, org.x - nearestPredator.x);
      targetSpeed = org.genome.speed * 1.35;
    } else if (nearestPrey && (org.species === 'Apex Carnivore' || !nearestRes || org.energy < org.maxEnergy * 0.45)) {
      org.state = 'hunting';
      desiredAngle = Math.atan2(nearestPrey.y - org.y, nearestPrey.x - org.x);
      targetSpeed = org.genome.speed * 1.22;
    } else if (nearestRes && org.energy < org.maxEnergy * 0.96) {
      org.state = 'foraging';
      desiredAngle = Math.atan2(nearestRes.y - org.y, nearestRes.x - org.x);
      targetSpeed = org.genome.speed * (org.energy < org.maxEnergy * 0.4 ? 1.18 : 1.0);
    } else {
      org.state = 'wandering';
      // Individual smooth wander steering
      org.wanderAngle += (Math.random() - 0.5) * org.traits.turnRate;
      desiredAngle = org.direction + Math.sin(org.wanderAngle) * 0.25 * org.traits.curiosity;
      targetSpeed = org.genome.speed * 0.82;
    }

    // Boundary avoidance steering (keeps organisms moving organically away from walls)
    let steerX = Math.cos(desiredAngle);
    let steerY = Math.sin(desiredAngle);

    if (org.x < edgeAvoidMargin) steerX += (edgeAvoidMargin - org.x) / edgeAvoidMargin * 1.4;
    if (org.x > config.width - edgeAvoidMargin) steerX -= (org.x - (config.width - edgeAvoidMargin)) / edgeAvoidMargin * 1.4;
    if (org.y < edgeAvoidMargin) steerY += (edgeAvoidMargin - org.y) / edgeAvoidMargin * 1.4;
    if (org.y > config.height - edgeAvoidMargin) steerY -= (org.y - (config.height - edgeAvoidMargin)) / edgeAvoidMargin * 1.4;

    // Gravitational drift influence
    if (config.gravity !== 1.0) {
      steerY += (config.gravity - 1.0) * 0.08;
    }

    const smoothedAngle = Math.atan2(steerY, steerX);
    // Smooth angular interpolation
    let angleDiff = smoothedAngle - org.direction;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    org.direction += angleDiff * 0.22;
    // Normalize direction to [-PI, PI]
    while (org.direction > Math.PI) org.direction -= Math.PI * 2;
    while (org.direction < -Math.PI) org.direction += Math.PI * 2;

    // Update velocity & speed
    const desiredVx = Math.cos(org.direction) * targetSpeed;
    const desiredVy = Math.sin(org.direction) * targetSpeed;
    org.vx = org.vx * 0.72 + desiredVx * 0.28;
    org.vy = org.vy * 0.72 + desiredVy * 0.28;
    org.speed = Math.hypot(org.vx, org.vy);

    org.x += org.vx;
    org.y += org.vy;

    // Hard boundary containment
    if (org.x < margin) {
      org.x = margin;
      org.vx = Math.abs(org.vx);
      org.direction = Math.atan2(org.vy, org.vx);
    } else if (org.x > config.width - margin) {
      org.x = config.width - margin;
      org.vx = -Math.abs(org.vx);
      org.direction = Math.atan2(org.vy, org.vx);
    }

    if (org.y < margin) {
      org.y = margin;
      org.vy = Math.abs(org.vy);
      org.direction = Math.atan2(org.vy, org.vx);
    } else if (org.y > config.height - margin) {
      org.y = config.height - margin;
      org.vy = -Math.abs(org.vy);
      org.direction = Math.atan2(org.vy, org.vx);
    }

    // Record capped path history (every 2 ticks for smooth trails with low memory)
    if (newTimeStep % 2 === 0) {
      org.pathHistory.push({ x: org.x, y: org.y });
      if (org.pathHistory.length > 15) {
        org.pathHistory.shift();
      }
    }

    // Energy expenditure: basal metabolism + movement energy cost + environmental stressors
    const basalCost = 0.03 * org.genome.metabolism;
    const movementCost = (org.speed * 0.055 * org.genome.metabolism * (org.genome.size / 10)) / org.traits.efficiency;
    const totalDrain = basalCost + movementCost + tempStress + toxStress + gravStress;
    org.energy = Math.max(0, org.energy - totalDrain);

    // Health changes from starvation or toxicity
    if (org.energy < 15) {
      org.health = Math.max(0, org.health - 0.65);
    } else if (config.toxicity > 75) {
      org.health = Math.max(0, org.health - (config.toxicity - 75) * 0.015);
    } else if (org.health < 100) {
      org.health = Math.min(100, org.health + 0.2);
    }

    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadIndices.add(i);
    }
  }

  // 3. Resource consumption (living organisms eat overlapping resources)
  const consumedResourceIndices = new Set<number>();
  for (let r = 0; r < resources.length; r++) {
    const res = resources[r];
    for (let i = 0; i < organisms.length; i++) {
      if (deadIndices.has(i)) continue;
      const org = organisms[i];
      if (org.energy >= org.maxEnergy * 0.99) continue;

      const dist = Math.hypot(org.x - res.x, org.y - res.y);
      if (dist <= org.genome.size + 11) {
        org.energy = Math.min(org.maxEnergy, org.energy + res.energy);
        org.foodEaten += 1;
        consumedResourceIndices.add(r);
        break;
      }
    }
  }

  if (consumedResourceIndices.size > 0) {
    let writeIdx = 0;
    for (let r = 0; r < resources.length; r++) {
      if (!consumedResourceIndices.has(r)) {
        resources[writeIdx++] = resources[r];
      }
    }
    resources.length = writeIdx;
  }

  // 4. Predator-prey encounters
  for (let i = 0; i < organisms.length; i++) {
    if (deadIndices.has(i)) continue;
    const predator = organisms[i];
    if (predator.genome.aggression <= 0.35 || predator.species === 'Photovore Alpha') continue;
    if (predator.energy >= predator.maxEnergy * 0.95) continue;

    for (let j = 0; j < organisms.length; j++) {
      if (i === j || deadIndices.has(j)) continue;
      const prey = organisms[j];
      if (prey.species === predator.species && predator.genome.aggression < 0.85) continue;

      const dist = Math.hypot(predator.x - prey.x, predator.y - prey.y);
      if (dist < predator.genome.size + prey.genome.size) {
        if (predator.genome.size >= prey.genome.size * 0.78 || predator.energy > prey.energy * 1.1) {
          predator.energy = Math.min(predator.maxEnergy, predator.energy + Math.max(25, prey.energy * 0.65));
          predator.killsCount += 1;
          deadIndices.add(j);

          if (Math.random() < 0.15) {
            addLog(
              logs,
              newTimeStep,
              'warning',
              `${predator.name} (${predator.species}) hunted ${prey.name} (${prey.species}).`
            );
          }
          break;
        }
      }
    }
  }

  // 5. Remove inactive/dead organisms and track lifespans + losses
  if (deadIndices.size > 0) {
    let writeIdx = 0;
    for (let i = 0; i < organisms.length; i++) {
      if (deadIndices.has(i)) {
        const dead = organisms[i];
        state.totalLifespanSum += dead.age;
        state.deceasedCount += 1;

        // Recycle a small biomass node upon natural death if below maxResources
        if (dead.age >= dead.maxAge && resources.length < config.maxResources && Math.random() < 0.45) {
          resources.push(spawnResource(config.width, config.height, 'biomass', dead.x, dead.y));
        }

        if (Math.random() < 0.08) {
          const reason = dead.age >= dead.maxAge ? 'natural lifespan limit' : dead.energy <= 0 ? 'energy depletion' : 'environmental stress';
          addLog(logs, newTimeStep, 'death', `${dead.name} (${dead.species}) lost at age ${dead.age} (${reason}).`);
        }
      } else {
        organisms[writeIdx++] = organisms[i];
      }
    }
    organisms.length = writeIdx;
  }

  // 6. Reproduction (bounded by config.maxPopulation)
  const newlyBorn: Organism[] = [];
  const currentLivingCount = organisms.length;

  for (let i = 0; i < currentLivingCount; i++) {
    if (currentLivingCount + newlyBorn.length >= config.maxPopulation) break;
    const org = organisms[i];

    if (
      org.energy > org.maxEnergy * 0.76 &&
      org.age > 90 &&
      org.age < org.maxAge * 0.85 &&
      Math.random() < 0.014
    ) {
      org.energy *= 0.52;
      org.offspringCount += 1;
      org.state = 'reproducing';

      const child = spawnOrganism(
        config.width,
        config.height,
        org.species,
        org.generation + 1,
        org.genome,
        org.x + (Math.random() - 0.5) * 28,
        org.y + (Math.random() - 0.5) * 28,
        config.mutationRate
      );
      child.parentId = org.id;
      newlyBorn.push(child);

      if (Math.random() < 0.12) {
        addLog(
          logs,
          newTimeStep,
          child.species !== org.species ? 'evolution' : 'birth',
          child.species !== org.species
            ? `Evolutionary divergence: ${org.name} spawned ${child.name} as ${child.species} (Gen #${child.generation}).`
            : `Generation #${child.generation} specimen ${child.name} (${child.species}) born.`
        );
      }
    }
  }

  if (newlyBorn.length > 0) {
    organisms.push(...newlyBorn);
    state.stats.totalCreated += newlyBorn.length;
  }

  // 7. Recompute live statistics
  const speciesBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };

  let energySum = 0;
  let ageSum = 0;
  for (let i = 0; i < organisms.length; i++) {
    const o = organisms[i];
    speciesBreakdown[o.species] += 1;
    energySum += o.energy;
    ageSum += o.age;
  }

  const totalPopulation = organisms.length;
  const avgEnergy = totalPopulation > 0 ? Math.round(energySum / totalPopulation) : 0;
  const avgAge = totalPopulation > 0 ? Math.round(ageSum / totalPopulation) : 0;
  const avgLifespan =
    state.deceasedCount > 0
      ? Math.round(state.totalLifespanSum / state.deceasedCount)
      : avgAge;

  // Ecosystem health score (0-100)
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
    totalLost: state.deceasedCount,
    speciesBreakdown,
    averageEnergy: avgEnergy,
    averageAge: avgAge,
    averageLifespan: avgLifespan,
    totalResources: resources.length,
    ecosystemHealth: healthScore,
    history,
  };
}
