import { Organism, Resource, SimulationConfig, SimulationStats, SimulationLog, SpeciesType, Genome } from '../types/simulation';

const NAMES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
  'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon',
  'Phi', 'Chi', 'Psi', 'Omega', 'Nova', 'Pulsar', 'Quasar', 'Nexus', 'Helix', 'Quantum'
];

function randomName(): string {
  const prefix = NAMES[Math.floor(Math.random() * NAMES.length)];
  const suffix = Math.floor(Math.random() * 900) + 100;
  return `${prefix}-${suffix}`;
}

export function createDefaultGenome(species: SpeciesType): Genome {
  switch (species) {
    case 'Photovore Alpha':
      return { aggression: 0.05, speed: 1.0, metabolism: 0.8, size: 8, perception: 120, mutationRate: 0.05 };
    case 'Omnivore Beta':
      return { aggression: 0.4, speed: 1.3, metabolism: 1.1, size: 10, perception: 150, mutationRate: 0.08 };
    case 'Apex Carnivore':
      return { aggression: 0.9, speed: 1.6, metabolism: 1.5, size: 14, perception: 200, mutationRate: 0.1 };
    case 'Drifter Stalker':
      return { aggression: 0.6, speed: 0.9, metabolism: 0.7, size: 12, perception: 180, mutationRate: 0.06 };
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

export function spawnOrganism(
  worldWidth: number,
  worldHeight: number,
  species: SpeciesType = 'Photovore Alpha',
  generation = 1,
  parentGenome?: Genome,
  x?: number,
  y?: number
): Organism {
  const genome = parentGenome ? {
    aggression: Math.max(0, Math.min(1, parentGenome.aggression + (Math.random() - 0.5) * 0.2)),
    speed: Math.max(0.5, Math.min(2.5, parentGenome.speed + (Math.random() - 0.5) * 0.3)),
    metabolism: Math.max(0.5, Math.min(2.0, parentGenome.metabolism + (Math.random() - 0.5) * 0.2)),
    size: Math.max(4, Math.min(18, parentGenome.size + (Math.random() - 0.5) * 2)),
    perception: Math.max(50, Math.min(300, parentGenome.perception + (Math.random() - 0.5) * 30)),
    mutationRate: parentGenome.mutationRate
  } : createDefaultGenome(species);

  // Determine species based on aggression if mutated
  let actualSpecies = species;
  if (genome.aggression > 0.75) actualSpecies = 'Apex Carnivore';
  else if (genome.aggression > 0.35) actualSpecies = 'Omnivore Beta';
  else if (genome.speed < 1.0 && genome.size > 11) actualSpecies = 'Drifter Stalker';
  else actualSpecies = 'Photovore Alpha';

  const posX = x !== undefined ? x : Math.random() * (worldWidth - 100) + 50;
  const posY = y !== undefined ? y : Math.random() * (worldHeight - 100) + 50;

  return {
    id: 'org_' + Math.random().toString(36).substring(2, 9),
    name: randomName(),
    species: actualSpecies,
    x: posX,
    y: posY,
    vx: (Math.random() - 0.5) * 2,
    vy: (Math.random() - 0.5) * 2,
    energy: 100,
    maxEnergy: 200,
    health: 100,
    age: 0,
    maxAge: Math.floor(Math.random() * 1500) + 1500,
    generation,
    color: getSpeciesColor(actualSpecies),
    genome,
    state: 'wandering',
    offspringCount: 0,
    killsCount: 0,
    foodEaten: 0,
    pathHistory: []
  };
}

export function spawnResource(worldWidth: number, worldHeight: number, type?: 'biomass' | 'mineral' | 'crystal', x?: number, y?: number): Resource {
  const types: ('biomass' | 'mineral' | 'crystal')[] = ['biomass', 'biomass', 'mineral', 'crystal'];
  const resType = type || types[Math.floor(Math.random() * types.length)];
  let energy = 50;
  if (resType === 'mineral') energy = 80;
  if (resType === 'crystal') energy = 150;

  return {
    id: 'res_' + Math.random().toString(36).substring(2, 9),
    x: x !== undefined ? x : Math.random() * (worldWidth - 60) + 30,
    y: y !== undefined ? y : Math.random() * (worldHeight - 60) + 30,
    energy,
    maxEnergy: energy,
    type: resType
  };
}

export function initializeSimulation(config: SimulationConfig): { organisms: Organism[]; resources: Resource[]; stats: SimulationStats; logs: SimulationLog[] } {
  const organisms: Organism[] = [];
  const speciesList: SpeciesType[] = ['Photovore Alpha', 'Photovore Alpha', 'Omnivore Beta', 'Apex Carnivore', 'Drifter Stalker'];
  
  for (let i = 0; i < config.initialOrganisms; i++) {
    const sp = speciesList[Math.floor(Math.random() * speciesList.length)];
    organisms.push(spawnOrganism(config.width, config.height, sp));
  }

  const resources: Resource[] = [];
  for (let i = 0; i < config.initialResources; i++) {
    resources.push(spawnResource(config.width, config.height));
  }

  const initialBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': organisms.filter(o => o.species === 'Photovore Alpha').length,
    'Omnivore Beta': organisms.filter(o => o.species === 'Omnivore Beta').length,
    'Apex Carnivore': organisms.filter(o => o.species === 'Apex Carnivore').length,
    'Drifter Stalker': organisms.filter(o => o.species === 'Drifter Stalker').length,
  };

  const stats: SimulationStats = {
    timeStep: 0,
    totalPopulation: organisms.length,
    speciesBreakdown: initialBreakdown,
    averageEnergy: organisms.reduce((acc, o) => acc + o.energy, 0) / (organisms.length || 1),
    averageAge: organisms.reduce((acc, o) => acc + o.age, 0) / (organisms.length || 1),
    totalResources: resources.length,
    ecosystemHealth: 85,
    history: [{
      timeStep: 0,
      population: organisms.length,
      resources: resources.length,
      health: 85,
      species: { ...initialBreakdown }
    }]
  };

  const logs: SimulationLog[] = [
    {
      id: 'log_0',
      timestamp: new Date().toLocaleTimeString(),
      timeStep: 0,
      type: 'milestone',
      message: `GENESIS simulation initialized with ${organisms.length} organisms and ${resources.length} resources.`
    }
  ];

  return { organisms, resources, stats, logs };
}

export function updateSimulation(
  organisms: Organism[],
  resources: Resource[],
  config: SimulationConfig,
  currentStats: SimulationStats,
  currentLogs: SimulationLog[]
): { organisms: Organism[]; resources: Resource[]; stats: SimulationStats; logs: SimulationLog[] } {
  const newTimeStep = currentStats.timeStep + 1;
  const newLogs = [...currentLogs];
  const deadOrgIds = new Set<string>();
  const newResources = [...resources];
  const newlyBorn: Organism[] = [];

  // 1. Periodic resource spawning
  if (newTimeStep % Math.max(10, Math.floor(50 / (config.resourceSpawnRate / 50 + 0.1))) === 0) {
    if (newResources.length < 250) {
      newResources.push(spawnResource(config.width, config.height));
    }
  }

  // 2. Update each organism
  const updatedOrganisms = organisms.map(org => {
    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadOrgIds.add(org.id);
      return org;
    }

    let { x, y, vx, vy, energy, health, age } = org;
    const speed = org.genome.speed;
    const perception = org.genome.perception;

    // Environmental temperature & toxicity drain
    const tempFactor = Math.abs(config.temperature - 22) * 0.005;
    const toxFactor = config.toxicity * 0.002;
    const energyDrain = (0.08 * org.genome.metabolism * (speed * 0.5)) + tempFactor + toxFactor;
    energy = Math.max(0, energy - energyDrain);
    age += 1;

    if (energy < 15) {
      health = Math.max(0, health - 0.5);
    } else if (health < 100) {
      health = Math.min(100, health + 0.2);
    }

    // AI behavior state calculation
    let state: Organism['state'] = 'wandering';
    let targetX = 0;
    let targetY = 0;
    let foundTarget = false;

    // If carnivore/omnivore, search for weaker or other organisms
    if (org.genome.aggression > 0.3 && org.species !== 'Photovore Alpha') {
      let nearestPrey: Organism | null = null;
      let minDist = perception;
      for (const other of organisms) {
        if (other.id === org.id || deadOrgIds.has(other.id)) continue;
        if (other.species === org.species && org.genome.aggression < 0.8) continue; // don't hunt own species unless hyper aggressive
        const dist = Math.hypot(other.x - x, other.y - y);
        if (dist < minDist) {
          minDist = dist;
          nearestPrey = other;
        }
      }
      if (nearestPrey) {
        state = 'hunting';
        targetX = nearestPrey.x;
        targetY = nearestPrey.y;
        foundTarget = true;
      }
    }

    // If not hunting or if photovore/hungry, look for resources
    if (!foundTarget) {
      let nearestRes: Resource | null = null;
      let minDist = perception;
      for (const res of newResources) {
        const dist = Math.hypot(res.x - x, res.y - y);
        if (dist < minDist) {
          minDist = dist;
          nearestRes = res;
        }
      }
      if (nearestRes) {
        state = 'foraging';
        targetX = nearestRes.x;
        targetY = nearestRes.y;
        foundTarget = true;
      }
    }

    // If found target, steer towards it
    if (foundTarget) {
      const angle = Math.atan2(targetY - y, targetX - x);
      vx = vx * 0.8 + Math.cos(angle) * speed * 0.4;
      vy = vy * 0.8 + Math.sin(angle) * speed * 0.4;
    } else {
      // Random wandering with slight steering
      vx += (Math.random() - 0.5) * 0.5;
      vy += (Math.random() - 0.5) * 0.5;
    }

    // Clamp speed
    const currentSpeed = Math.hypot(vx, vy);
    const maxSpd = speed * 2;
    if (currentSpeed > maxSpd) {
      vx = (vx / currentSpeed) * maxSpd;
      vy = (vy / currentSpeed) * maxSpd;
    }

    x += vx;
    y += vy;

    // Bounce off walls with damping
    if (x < 20) { x = 20; vx *= -1; }
    if (x > config.width - 20) { x = config.width - 20; vx *= -1; }
    if (y < 20) { y = 20; vy *= -1; }
    if (y > config.height - 20) { y = config.height - 20; vy *= -1; }

    // Path history for trail
    const pathHistory = [...(org.pathHistory || []), { x, y }];
    if (pathHistory.length > 15) pathHistory.shift();

    return {
      ...org,
      x,
      y,
      vx,
      vy,
      energy,
      health,
      age,
      state,
      pathHistory
    };
  });

  // 3. Handle resource consumption & predator attacks
  const activeOrganisms = updatedOrganisms.filter(org => {
    if (org.energy <= 0 || org.health <= 0 || org.age >= org.maxAge) {
      deadOrgIds.add(org.id);
      return false;
    }
    return true;
  });

  // Check resource collision
  const remainingResources: Resource[] = [];
  const consumedResIds = new Set<string>();

  for (const res of newResources) {
    let eaten = false;
    for (const org of activeOrganisms) {
      if (consumedResIds.has(res.id)) continue;
      const dist = Math.hypot(org.x - res.x, org.y - res.y);
      if (dist < org.genome.size + 12) {
        org.energy = Math.min(org.maxEnergy, org.energy + res.energy);
        org.foodEaten += 1;
        eaten = true;
        consumedResIds.add(res.id);
        break;
      }
    }
    if (!eaten) {
      remainingResources.push(res);
    }
  }

  // Check predator attacks / carnivore hunting
  const survivors: Organism[] = [];
  const killedOrgIds = new Set<string>();

  for (let i = 0; i < activeOrganisms.length; i++) {
    const org = activeOrganisms[i];
    if (killedOrgIds.has(org.id)) continue;

    let survived = true;
    if (org.genome.aggression > 0.3 && org.species !== 'Photovore Alpha') {
      for (let j = 0; j < activeOrganisms.length; j++) {
        if (i === j) continue;
        const prey = activeOrganisms[j];
        if (killedOrgIds.has(prey.id)) continue;
        if (prey.species === org.species && org.genome.aggression < 0.8) continue;

        const dist = Math.hypot(org.x - prey.x, org.y - prey.y);
        if (dist < org.genome.size + prey.genome.size) {
          // Attack successful if predator is larger or has advantage
          if (org.genome.size >= prey.genome.size * 0.8 || org.energy > prey.energy) {
            org.energy = Math.min(org.maxEnergy, org.energy + prey.energy * 0.7);
            org.killsCount += 1;
            killedOrgIds.add(prey.id);
            deadOrgIds.add(prey.id);

            if (Math.random() < 0.1 && newLogs.length < 100) {
              newLogs.unshift({
                id: 'log_' + Math.random(),
                timestamp: new Date().toLocaleTimeString(),
                timeStep: newTimeStep,
                type: 'warning',
                message: `${org.name} (${org.species}) eliminated ${prey.name} (${prey.species}) in ecosystem sector.`
              });
            }
            break;
          }
        }
      }
    }

    if (survived && !killedOrgIds.has(org.id)) {
      survivors.push(org);
    }
  }

  // 4. Handle reproduction
  const finalOrganisms: Organism[] = [];
  for (const org of survivors) {
    finalOrganisms.push(org);

    // Reproduce if energy is high, age is moderate, and random chance
    if (org.energy > org.maxEnergy * 0.75 && org.age > 100 && org.age < org.maxAge * 0.8 && Math.random() < 0.015 && finalOrganisms.length < 350) {
      org.energy *= 0.5; // split energy
      org.offspringCount += 1;
      const child = spawnOrganism(
        config.width,
        config.height,
        org.species,
        org.generation + 1,
        org.genome,
        org.x + (Math.random() - 0.5) * 30,
        org.y + (Math.random() - 0.5) * 30
      );
      child.parentId = org.id;
      newlyBorn.push(child);

      if (Math.random() < 0.05 && newLogs.length < 100) {
        newLogs.unshift({
          id: 'log_' + Math.random(),
          timestamp: new Date().toLocaleTimeString(),
          timeStep: newTimeStep,
          type: 'birth',
          message: `New generation ${child.generation} organism ${child.name} (${child.species}) successfully spawned.`
        });
      }
    }
  }

  finalOrganisms.push(...newlyBorn);

  // When organisms die of old age or starvation, spawn a biomass resource at their location
  for (const deadId of deadOrgIds) {
    // find approx position if needed
  }

  // Calculate stats
  const speciesBreakdown: Record<SpeciesType, number> = {
    'Photovore Alpha': finalOrganisms.filter(o => o.species === 'Photovore Alpha').length,
    'Omnivore Beta': finalOrganisms.filter(o => o.species === 'Omnivore Beta').length,
    'Apex Carnivore': finalOrganisms.filter(o => o.species === 'Apex Carnivore').length,
    'Drifter Stalker': finalOrganisms.filter(o => o.species === 'Drifter Stalker').length,
  };

  const avgEnergy = finalOrganisms.length > 0 ? finalOrganisms.reduce((acc, o) => acc + o.energy, 0) / finalOrganisms.length : 0;
  const avgAge = finalOrganisms.length > 0 ? finalOrganisms.reduce((acc, o) => acc + o.age, 0) / finalOrganisms.length : 0;
  
  // Ecosystem health calculation
  let healthScore = 90;
  if (finalOrganisms.length === 0) healthScore = 0;
  else if (finalOrganisms.length < 5) healthScore = 30;
  else if (config.toxicity > 50) healthScore = Math.max(10, 90 - config.toxicity);
  else if (avgEnergy < 30) healthScore = 50;

  const history = [...currentStats.history];
  if (newTimeStep % 10 === 0) {
    history.push({
      timeStep: newTimeStep,
      population: finalOrganisms.length,
      resources: remainingResources.length,
      health: healthScore,
      species: { ...speciesBreakdown }
    });
    if (history.length > 50) history.shift();
  }

  const stats: SimulationStats = {
    timeStep: newTimeStep,
    totalPopulation: finalOrganisms.length,
    speciesBreakdown,
    averageEnergy: Math.round(avgEnergy),
    averageAge: Math.round(avgAge),
    totalResources: remainingResources.length,
    ecosystemHealth: Math.round(healthScore),
    history
  };

  return {
    organisms: finalOrganisms,
    resources: remainingResources,
    stats,
    logs: newLogs.slice(0, 100)
  };
}
