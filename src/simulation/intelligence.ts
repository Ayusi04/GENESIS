import {
  BehaviourState,
  Obstacle,
  Organism,
  PersonalityTraits,
  Resource,
  ResourcePreference,
  SimulationConfig,
  SpeciesType,
  SurvivalStatus,
} from '../types/simulation';

const RESOURCE_PREFERENCES: ResourcePreference[] = [
  'Biomass',
  'Mineral',
  'Crystal',
  'Opportunist',
];

export function createPersonalityTraits(
  species: SpeciesType,
  rng: () => number = Math.random
): PersonalityTraits {
  // Independent individual variation around subtle species tendencies
  const clamp01 = (v: number) => Math.max(0.05, Math.min(0.98, Number(v.toFixed(2))));
  const pref = RESOURCE_PREFERENCES[Math.floor(rng() * RESOURCE_PREFERENCES.length)];

  switch (species) {
    case 'Photovore Alpha':
      return {
        curiosity: clamp01(0.35 + rng() * 0.55),
        explorationTendency: clamp01(0.4 + rng() * 0.55),
        resourcePreference: rng() < 0.45 ? 'Biomass' : pref,
        movementTendency: clamp01(0.35 + rng() * 0.5),
        riskTolerance: clamp01(0.1 + rng() * 0.5),
      };
    case 'Omnivore Beta':
      return {
        curiosity: clamp01(0.45 + rng() * 0.5),
        explorationTendency: clamp01(0.45 + rng() * 0.5),
        resourcePreference: rng() < 0.45 ? 'Mineral' : pref,
        movementTendency: clamp01(0.45 + rng() * 0.5),
        riskTolerance: clamp01(0.3 + rng() * 0.55),
      };
    case 'Apex Carnivore':
      return {
        curiosity: clamp01(0.3 + rng() * 0.55),
        explorationTendency: clamp01(0.5 + rng() * 0.45),
        resourcePreference: rng() < 0.45 ? 'Crystal' : pref,
        movementTendency: clamp01(0.55 + rng() * 0.4),
        riskTolerance: clamp01(0.6 + rng() * 0.35),
      };
    case 'Drifter Stalker':
      return {
        curiosity: clamp01(0.5 + rng() * 0.45),
        explorationTendency: clamp01(0.25 + rng() * 0.55),
        resourcePreference: pref,
        movementTendency: clamp01(0.2 + rng() * 0.5),
        riskTolerance: clamp01(0.4 + rng() * 0.5),
      };
  }
}

export function computeSurvivalStatus(org: Organism): SurvivalStatus {
  const energyRatio = org.energy / org.maxEnergy;
  const ageRatio = org.age / org.maxAge;

  if (energyRatio < 0.2 || org.health < 35) return 'Critical';
  if (energyRatio < 0.45) return 'Hungry';
  if (ageRatio > 0.78) return 'Aging';
  if (energyRatio >= 0.72 && org.health >= 80) return 'Thriving';
  return 'Stable';
}

export interface SpatialCellMap<T> {
  cellSize: number;
  cols: number;
  buckets: Map<number, T[]>;
}

export function buildSpatialGrid<T extends { x: number; y: number }>(
  items: T[],
  worldWidth: number,
  cellSize = 160
): SpatialCellMap<T> {
  const cols = Math.max(1, Math.ceil(worldWidth / cellSize));
  const buckets = new Map<number, T[]>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const cx = Math.floor(item.x / cellSize);
    const cy = Math.floor(item.y / cellSize);
    const key = cy * cols + cx;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = [];
      buckets.set(key, bucket);
    }
    bucket.push(item);
  }

  return { cellSize, cols, buckets };
}

function queryGrid<T extends { x: number; y: number }>(
  grid: SpatialCellMap<T>,
  x: number,
  y: number,
  radius: number,
  out: T[]
): T[] {
  out.length = 0;
  const minCx = Math.floor((x - radius) / grid.cellSize);
  const maxCx = Math.floor((x + radius) / grid.cellSize);
  const minCy = Math.floor((y - radius) / grid.cellSize);
  const maxCy = Math.floor((y + radius) / grid.cellSize);

  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = grid.buckets.get(cy * grid.cols + cx);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        out.push(bucket[i]);
      }
    }
  }
  return out;
}

export interface PerceptionContext {
  sensingRadius: number;
  bestResource: Resource | null;
  bestResourceDist: number;
  nearbyResourceCount: number;
  touchingResource: Resource | null;
  nearbyOrganismCount: number;
  crowdingVectorX: number;
  crowdingVectorY: number;
  nearestPredator: Organism | null;
  nearestPredatorDist: number;
  nearestPrey: Organism | null;
  nearestPreyDist: number;
  resourceScarcity: boolean;
  envStressLevel: number; // 0 to 1
}

export function evaluateEnvironment(
  org: Organism,
  orgGrid: SpatialCellMap<Organism>,
  resGrid: SpatialCellMap<Resource>,
  config: SimulationConfig,
  dayFactor: number,
  scratchOrgs: Organism[],
  scratchRes: Resource[]
): PerceptionContext {
  const envVisibility = config.dayNightCycle ? 0.78 + 0.22 * dayFactor : 1.0;
  const sensingRadius = org.genome.perception * (0.9 + org.personality.curiosity * 0.25) * envVisibility;
  const sensingSq = sensingRadius * sensingRadius;

  // 1. Evaluate nearby resources with personality resourcePreference weighting
  queryGrid(resGrid, org.x, org.y, sensingRadius, scratchRes);

  let bestResource: Resource | null = null;
  let bestScore = -Infinity;
  let bestResourceDist = Infinity;
  let nearbyResourceCount = 0;
  let touchingResource: Resource | null = null;
  let touchingDist = Infinity;

  const consumeRange = org.genome.size + 11;
  const consumeRangeSq = consumeRange * consumeRange;

  for (let i = 0; i < scratchRes.length; i++) {
    const res = scratchRes[i];
    if (res.energy <= 0) continue;

    const dx = res.x - org.x;
    const dy = res.y - org.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > sensingSq) continue;

    nearbyResourceCount += 1;
    const dist = Math.sqrt(distSq);

    if (distSq <= consumeRangeSq && dist < touchingDist) {
      touchingDist = dist;
      touchingResource = res;
    }

    // Score resource by proximity + type preference
    let prefWeight = 1.0;
    if (
      (org.personality.resourcePreference === 'Biomass' && res.type === 'biomass') ||
      (org.personality.resourcePreference === 'Mineral' && res.type === 'mineral') ||
      (org.personality.resourcePreference === 'Crystal' && res.type === 'crystal')
    ) {
      prefWeight = 1.45;
    } else if (org.personality.resourcePreference === 'Opportunist') {
      prefWeight = 1.15;
    }

    const energyBonus = 1 + res.energy / 160;
    const score = (prefWeight * energyBonus * 120) / (dist + 18);

    if (score > bestScore) {
      bestScore = score;
      bestResource = res;
      bestResourceDist = dist;
    }
  }

  // 2. Evaluate surrounding organisms (crowding, predators, prey)
  const crowdRadius = 72 + (1 - org.personality.riskTolerance) * 35;
  const queryRadius = Math.max(sensingRadius, crowdRadius);
  queryGrid(orgGrid, org.x, org.y, queryRadius, scratchOrgs);

  let nearbyOrganismCount = 0;
  let crowdX = 0;
  let crowdY = 0;
  let nearestPredator: Organism | null = null;
  let nearestPredatorDist = sensingRadius * 0.85;
  let nearestPrey: Organism | null = null;
  let nearestPreyDist = sensingRadius;

  for (let i = 0; i < scratchOrgs.length; i++) {
    const other = scratchOrgs[i];
    if (other.id === org.id || other.energy <= 0 || other.health <= 0) continue;

    const dx = other.x - org.x;
    const dy = other.y - org.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > queryRadius * queryRadius || distSq === 0) continue;

    const dist = Math.sqrt(distSq);

    // Crowding check
    if (dist <= crowdRadius) {
      nearbyOrganismCount += 1;
      const weight = (crowdRadius - dist) / crowdRadius;
      crowdX -= (dx / dist) * weight;
      crowdY -= (dy / dist) * weight;
    }

    // Predator awareness
    if (
      other.genome.aggression > 0.65 &&
      other.species !== org.species &&
      other.genome.size >= org.genome.size * 0.88 &&
      dist < nearestPredatorDist
    ) {
      nearestPredatorDist = dist;
      nearestPredator = other;
    }

    // Prey awareness for aggressive organisms
    if (
      org.genome.aggression > 0.4 &&
      org.species !== 'Photovore Alpha' &&
      !(other.species === org.species && org.genome.aggression < 0.85) &&
      other.genome.size <= org.genome.size * 1.25 &&
      dist < nearestPreyDist
    ) {
      nearestPreyDist = dist;
      nearestPrey = other;
    }
  }

  // 3. Environmental stress evaluation (habitat conditions + organism compatibility)
  const tempDiff = Math.abs(config.temperature - 22);
  const baseEnvStress =
    tempDiff / 25 + config.toxicity / 120 + Math.abs(config.gravity - 1.0) / 3;
  const compatStress = org.compatibility ? (100 - org.compatibility.overall) / 100 : 0;
  const envStressLevel = Math.min(1, baseEnvStress * 0.65 + compatStress * 0.45);

  return {
    sensingRadius,
    bestResource,
    bestResourceDist,
    nearbyResourceCount,
    touchingResource,
    nearbyOrganismCount,
    crowdingVectorX: crowdX,
    crowdingVectorY: crowdY,
    nearestPredator,
    nearestPredatorDist,
    nearestPrey,
    nearestPreyDist,
    resourceScarcity: nearbyResourceCount === 0,
    envStressLevel,
  };
}

export interface BehaviourDecision {
  state: BehaviourState;
  activity: string;
  targetResourceId?: string;
}

export function decideOrganismBehaviour(
  org: Organism,
  ctx: PerceptionContext
): BehaviourDecision {
  const energyRatio = org.energy / org.maxEnergy;
  const ageRatio = org.age / org.maxAge;
  const { curiosity, explorationTendency, movementTendency, riskTolerance } = org.personality;

  // Deterministic thresholds shaped by personality, age, and environment
  const crowdingLimit = 2 + Math.round(riskTolerance * 4); // 2 (cautious) to 6 (bold)
  const seekEnergyThreshold = Math.min(
    0.92,
    0.52 + (1 - riskTolerance) * 0.22 + ageRatio * 0.1 + ctx.envStressLevel * 0.12
  );
  const restEnergyFloor = 0.45 + movementTendency * 0.18;
  const satiatedThreshold = 0.84 - (1 - movementTendency) * 0.18 - ageRatio * 0.08;

  // Minimum commitment ticks to avoid state flickering every single frame
  const minCommitTicks = 14;
  const canSwitchFreely = org.stateTicks >= minCommitTicks;

  // 1. CONSUMING: immediate priority when physically touching a food node and needing energy
  if (ctx.touchingResource && energyRatio < 0.99) {
    return {
      state: 'CONSUMING',
      activity: `Absorbing ${ctx.touchingResource.type} node (+${Math.round(ctx.touchingResource.energy)} energy)`,
      targetResourceId: ctx.touchingResource.id,
    };
  }

  // 2. AVOIDING: urgent predator threat or severe overcrowding
  const predatorThreat = ctx.nearestPredator !== null && org.genome.aggression < 0.78;
  const overcrowded = ctx.nearbyOrganismCount >= crowdingLimit && energyRatio > 0.22;

  if (predatorThreat) {
    return {
      state: 'AVOIDING',
      activity: `Evading nearby ${ctx.nearestPredator!.species} (${Math.round(ctx.nearestPredatorDist)}px)`,
    };
  }

  if (overcrowded && (canSwitchFreely || org.state === 'AVOIDING')) {
    return {
      state: 'AVOIDING',
      activity: `Dispersing from overcrowded zone (${ctx.nearbyOrganismCount} nearby)`,
    };
  }

  // 3. Low-energy urgency: prioritize SEEKING FOOD when hungry & resource visible
  const isHungry = energyRatio < seekEnergyThreshold;
  const criticalHunger = energyRatio < 0.35;

  if ((isHungry || criticalHunger) && ctx.bestResource) {
    return {
      state: 'SEEKING FOOD',
      activity: `Seeking ${ctx.bestResource.type} resource (${Math.round(ctx.bestResourceDist)}px away)`,
      targetResourceId: ctx.bestResource.id,
    };
  }

  // Also seek nearby preferred resource if moderately hungry or curious
  if (
    ctx.bestResource &&
    energyRatio < 0.85 &&
    (canSwitchFreely || org.state === 'SEEKING FOOD') &&
    (ctx.bestResourceDist < ctx.sensingRadius * (0.45 + curiosity * 0.35))
  ) {
    return {
      state: 'SEEKING FOOD',
      activity: `Approaching detected ${ctx.bestResource.type} (${Math.round(ctx.bestResourceDist)}px)`,
      targetResourceId: ctx.bestResource.id,
    };
  }

  // Aggressive hunting fallback as SEEKING FOOD (for carnivores when prey is spotted)
  if (
    ctx.nearestPrey &&
    energyRatio < 0.82 &&
    (org.species === 'Apex Carnivore' || (ctx.resourceScarcity && org.genome.aggression > 0.55))
  ) {
    return {
      state: 'SEEKING FOOD',
      activity: `Tracking ${ctx.nearestPrey.species} target (${Math.round(ctx.nearestPreyDist)}px)`,
    };
  }

  // 4. RESTING: conserve energy when satiated, aging, under environmental stress, or during scarce low-movement phase
  if (org.state === 'RESTING' && !canSwitchFreely && energyRatio > 0.38) {
    return {
      state: 'RESTING',
      activity: `Conserving energy (${Math.round(energyRatio * 100)}% reserves)`,
    };
  }

  const shouldRest =
    energyRatio >= restEnergyFloor &&
    (energyRatio >= satiatedThreshold ||
      (ctx.resourceScarcity && movementTendency < 0.45 && explorationTendency < 0.5) ||
      (ctx.envStressLevel > 0.45 && energyRatio < 0.65 && ageRatio > 0.45));

  if (shouldRest && (canSwitchFreely || org.state === 'RESTING')) {
    return {
      state: 'RESTING',
      activity:
        ctx.envStressLevel > 0.45
          ? 'Resting to offset environmental stress'
          : 'Conserving energy after foraging',
    };
  }

  // 5. EXPLORING: roam environment (especially when resources are unavailable nearby)
  if (org.state === 'EXPLORING' && !canSwitchFreely && !criticalHunger) {
    return {
      state: 'EXPLORING',
      activity: ctx.resourceScarcity
        ? 'Scanning scarce sector for resources'
        : 'Exploring ecosystem perimeter',
    };
  }

  return {
    state: 'EXPLORING',
    activity: ctx.resourceScarcity
      ? 'No resources in range — exploring new sector'
      : `Exploring sector (curiosity ${Math.round(curiosity * 100)}%)`,
  };
}

export function applyIntelligentSteering(
  org: Organism,
  ctx: PerceptionContext,
  obstacles: Obstacle[],
  config: SimulationConfig,
  rng: () => number = Math.random
): void {
  const { curiosity, explorationTendency, movementTendency } = org.personality;
  const speedScale = 0.72 + movementTendency * 0.55; // 0.72x to 1.27x individual cruising pace
  const baseSpeed = org.genome.speed * speedScale;

  let desiredAngle = org.direction;
  let targetSpeed = baseSpeed;

  if (org.state === 'CONSUMING') {
    if (ctx.touchingResource) {
      desiredAngle = Math.atan2(ctx.touchingResource.y - org.y, ctx.touchingResource.x - org.x);
    }
    targetSpeed = baseSpeed * 0.18; // Slow down smoothly while consuming
  } else if (org.state === 'RESTING') {
    targetSpeed = baseSpeed * 0.12; // Gentle idle drift
    org.wanderAngle += (rng() - 0.5) * 0.08;
    desiredAngle = org.direction + Math.sin(org.wanderAngle) * 0.05;
  } else if (org.state === 'AVOIDING') {
    if (ctx.nearestPredator) {
      desiredAngle = Math.atan2(org.y - ctx.nearestPredator.y, org.x - ctx.nearestPredator.x);
      targetSpeed = baseSpeed * 1.32;
    } else if (ctx.crowdingVectorX !== 0 || ctx.crowdingVectorY !== 0) {
      desiredAngle = Math.atan2(ctx.crowdingVectorY, ctx.crowdingVectorX);
      targetSpeed = baseSpeed * 1.15;
    } else {
      desiredAngle = org.direction + Math.PI * 0.5;
      targetSpeed = baseSpeed;
    }
  } else if (org.state === 'SEEKING FOOD') {
    if (ctx.bestResource) {
      desiredAngle = Math.atan2(ctx.bestResource.y - org.y, ctx.bestResource.x - org.x);
      const urgencyBoost = org.energy < org.maxEnergy * 0.35 ? 1.24 : 1.05;
      targetSpeed = baseSpeed * urgencyBoost;
    } else if (ctx.nearestPrey) {
      desiredAngle = Math.atan2(ctx.nearestPrey.y - org.y, ctx.nearestPrey.x - org.x);
      targetSpeed = baseSpeed * 1.2;
    }
  } else {
    // EXPLORING: smooth personalized arcs driven by curiosity & explorationTendency
    const arcStep = (0.14 + curiosity * 0.32) * (rng() - 0.5);
    org.wanderAngle += arcStep;
    const sweepAmplitude = 0.18 + curiosity * 0.28;
    desiredAngle = org.direction + Math.sin(org.wanderAngle) * sweepAmplitude;
    targetSpeed = baseSpeed * (0.78 + explorationTendency * 0.32);
  }

  let steerX = Math.cos(desiredAngle);
  let steerY = Math.sin(desiredAngle);

  // Environmental Boundary Awareness (smooth turn-away before hitting walls)
  const edgeMargin = 85;
  if (org.x < edgeMargin) steerX += ((edgeMargin - org.x) / edgeMargin) * 1.65;
  if (org.x > config.width - edgeMargin) {
    steerX -= ((org.x - (config.width - edgeMargin)) / edgeMargin) * 1.65;
  }
  if (org.y < edgeMargin) steerY += ((edgeMargin - org.y) / edgeMargin) * 1.65;
  if (org.y > config.height - edgeMargin) {
    steerY -= ((org.y - (config.height - edgeMargin)) / edgeMargin) * 1.65;
  }

  // Obstacle Navigation (tangential + radial avoidance around obstacles)
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const avoidDist = obs.radius + org.genome.size + 48;
    const dx = org.x - obs.x;
    const dy = org.y - obs.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < avoidDist * avoidDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const strength = ((avoidDist - dist) / avoidDist) * 2.2;
      const nx = dx / dist;
      const ny = dy / dist;
      // Add slight tangential slide so organisms navigate smoothly around instead of bouncing head-on
      const cross = steerX * ny - steerY * nx;
      const tangentSign = cross >= 0 ? 1 : -1;
      steerX += (nx + -ny * 0.45 * tangentSign) * strength;
      steerY += (ny + nx * 0.45 * tangentSign) * strength;
    }
  }

  // Gravity drift influence
  if (config.gravity !== 1.0) {
    steerY += (config.gravity - 1.0) * 0.06;
  }

  const targetAngle = Math.atan2(steerY, steerX);
  let angleDiff = targetAngle - org.direction;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  // Smooth turning rate
  const turnResponsiveness = org.state === 'RESTING' ? 0.08 : 0.24;
  org.direction += angleDiff * turnResponsiveness;
  while (org.direction > Math.PI) org.direction -= Math.PI * 2;
  while (org.direction < -Math.PI) org.direction += Math.PI * 2;

  const desiredVx = Math.cos(org.direction) * targetSpeed;
  const desiredVy = Math.sin(org.direction) * targetSpeed;
  const blend = org.state === 'RESTING' || org.state === 'CONSUMING' ? 0.18 : 0.28;
  org.vx = org.vx * (1 - blend) + desiredVx * blend;
  org.vy = org.vy * (1 - blend) + desiredVy * blend;
  org.speed = Math.hypot(org.vx, org.vy);

  org.x += org.vx;
  org.y += org.vy;

  // Hard collision resolution against obstacles
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const minDist = obs.radius + org.genome.size + 2;
    const dx = org.x - obs.x;
    const dy = org.y - obs.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      org.x = obs.x + nx * minDist;
      org.y = obs.y + ny * minDist;
      // Slide velocity along obstacle tangent
      const dot = org.vx * nx + org.vy * ny;
      if (dot < 0) {
        org.vx -= dot * nx;
        org.vy -= dot * ny;
        org.direction = Math.atan2(org.vy, org.vx);
      }
    }
  }

  // Hard boundary containment
  const wallMargin = 22;
  if (org.x < wallMargin) {
    org.x = wallMargin;
    org.vx = Math.abs(org.vx);
    org.direction = Math.atan2(org.vy, org.vx);
  } else if (org.x > config.width - wallMargin) {
    org.x = config.width - wallMargin;
    org.vx = -Math.abs(org.vx);
    org.direction = Math.atan2(org.vy, org.vx);
  }

  if (org.y < wallMargin) {
    org.y = wallMargin;
    org.vy = Math.abs(org.vy);
    org.direction = Math.atan2(org.vy, org.vx);
  } else if (org.y > config.height - wallMargin) {
    org.y = config.height - wallMargin;
    org.vy = -Math.abs(org.vy);
    org.direction = Math.atan2(org.vy, org.vx);
  }
}
