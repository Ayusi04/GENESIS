import {
  DynamicEnvironmentState,
  EnvironmentContextSnapshot,
  FitnessBreakdown,
  Organism,
  SelectionEvent,
  SimulationConfig,
} from '../types/simulation';
import { GENETIC_LIMITS } from './genetics';
import { evaluateEnvironmentalCompatibility } from './adaptation';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

let selectionEventCounter = 0;

export function resetSelectionCounter(): void {
  selectionEventCounter = 0;
}

export function computeEnvironmentContext(
  config: SimulationConfig,
  populationCount: number,
  resourceCount: number,
  tick: number,
  rng: () => number = Math.random,
  dynamicEnv?: DynamicEnvironmentState
): EnvironmentContextSnapshot {
  let effectiveTemperature: number;
  let stability: number;
  let waterAvailability: number;
  let humidity: number;
  let effectiveFoodMultiplier: number;

  if (dynamicEnv) {
    effectiveTemperature = dynamicEnv.temperature;
    stability = clamp(dynamicEnv.environmentalStability / 100, 0.1, 1.0);
    waterAvailability = clamp(dynamicEnv.waterAvailability, 0, 100);
    humidity = clamp(dynamicEnv.humidity, 0, 100);
    effectiveFoodMultiplier = clamp(dynamicEnv.foodAvailability / 100, 0.2, 2.0);
  } else {
    stability = clamp(config.environmentalStability, 0.1, 1.0);
    const instability = 1 - stability;
    const seasonalWave = Math.sin(tick * 0.025) * config.temperatureVariation;
    const instabilityJitter =
      instability > 0.05 ? (rng() - 0.5) * config.temperatureVariation * instability * 1.15 : 0;
    effectiveTemperature = Number(
      clamp(config.temperature + seasonalWave + instabilityJitter, -5, 60).toFixed(1)
    );
    waterAvailability = clamp(config.baseWaterAvailability ?? 75, 10, 100);
    humidity = clamp(config.baseHumidity ?? 58, 10, 95);
    effectiveFoodMultiplier = config.foodAvailability;
  }

  // Food scarcity: depends on resources per organism, dynamic food multiplier, and distribution
  const distFactor =
    config.resourceDistribution === 'sparse'
      ? 0.82
      : config.resourceDistribution === 'clustered'
      ? 0.94
      : 1.05;
  const idealResources = Math.max(12, populationCount * 2.1);
  const supplyRatio = (resourceCount / idealResources) * effectiveFoodMultiplier * distFactor;
  const foodScarcity = Number(clamp01(1 - supplyRatio * 0.72).toFixed(3));

  // Population density ratio adjusted by crowding sensitivity
  const rawDensity = populationCount / Math.max(1, config.maxPopulation);
  const populationDensity = Number(clamp(rawDensity * config.populationDensityLimit, 0, 2.0).toFixed(3));

  return {
    effectiveTemperature,
    toxicity: config.toxicity,
    waterAvailability,
    humidity,
    foodScarcity,
    environmentalStability: stability,
    populationDensity,
    selectionIntensity: config.selectionIntensity,
    resourceDistribution: config.resourceDistribution,
  };
}

export function computeEnvironmentalStressPercent(
  env: EnvironmentContextSnapshot,
  config: SimulationConfig
): number {
  const tempStress = clamp01(Math.abs(env.effectiveTemperature - 22) / 22);
  const toxStress = clamp01(env.toxicity / 100);
  const gravStress = clamp01(Math.abs(config.gravity - 1.0) / 1.0);
  const scarcityStress = env.foodScarcity;
  const densityStress = clamp01(Math.max(0, env.populationDensity - 0.55) / 0.85);
  const instabilityStress = clamp01((1 - env.environmentalStability) * 0.8);
  const waterStress = clamp01(Math.max(0, 48 - env.waterAvailability) / 40);
  const humidityStress = clamp01(
    env.humidity < 25 ? (25 - env.humidity) / 25 : env.humidity > 92 ? (env.humidity - 92) / 15 : 0
  );

  const combined =
    tempStress * 0.21 +
    toxStress * 0.21 +
    scarcityStress * 0.21 +
    densityStress * 0.13 +
    instabilityStress * 0.08 +
    waterStress * 0.1 +
    humidityStress * 0.03 +
    gravStress * 0.03;

  return Math.round(clamp01(combined) * 100);
}

/**
 * Context-dependent organism fitness evaluation.
 * No single numerical trait produces a universally superior fitness score:
 * trait advantages trade off depending on food scarcity, distribution, temperature,
 * toxicity, stability, and population density.
 */
export function evaluateOrganismFitness(
  org: Organism,
  env: EnvironmentContextSnapshot,
  config: SimulationConfig
): FitnessBreakdown {
  const gp = org.geneticProfile;

  const effNorm = clamp01(
    (gp.energyEfficiency - GENETIC_LIMITS.energyEfficiency.min) /
      (GENETIC_LIMITS.energyEfficiency.max - GENETIC_LIMITS.energyEfficiency.min)
  );
  const spdNorm = clamp01(
    (gp.movementSpeed - GENETIC_LIMITS.movementSpeed.min) /
      (GENETIC_LIMITS.movementSpeed.max - GENETIC_LIMITS.movementSpeed.min)
  );
  const detNorm = clamp01(
    (gp.resourceDetectionRadius - GENETIC_LIMITS.resourceDetectionRadius.min) /
      (GENETIC_LIMITS.resourceDetectionRadius.max - GENETIC_LIMITS.resourceDetectionRadius.min)
  );
  const tolNorm = clamp01(
    (gp.environmentalTolerance - GENETIC_LIMITS.environmentalTolerance.min) /
      (GENETIC_LIMITS.environmentalTolerance.max - GENETIC_LIMITS.environmentalTolerance.min)
  );
  const repNorm = clamp01(
    (gp.reproductionTendency - GENETIC_LIMITS.reproductionTendency.min) /
      (GENETIC_LIMITS.reproductionTendency.max - GENETIC_LIMITS.reproductionTendency.min)
  );

  // 1. Energy Efficiency vs Speed trade-off (context: food scarcity & density)
  const scarcity = env.foodScarcity;
  const crowding = clamp01(env.populationDensity);
  let efficiencyRaw: number;
  if (scarcity > 0.45) {
    // Under scarcity, high energy efficiency & restrained speed conserve scarce reserves
    const speedPenalty = Math.max(0, spdNorm - 0.52) * (0.45 + scarcity * 0.35);
    efficiencyRaw = clamp01(0.68 * effNorm + 0.32 * (1 - speedPenalty) - crowding * 0.1 * spdNorm);
  } else {
    // In abundant conditions, high speed & active foraging compete effectively with pure conservation
    const paceMatch = 1 - Math.abs(spdNorm - 0.72) * 0.65;
    efficiencyRaw = clamp01(0.45 * effNorm + 0.55 * paceMatch);
  }

  // 2. Environmental Tolerance & Compatibility fit (temp, water, humidity, toxicity, stability)
  const compat = org.compatibility ?? evaluateEnvironmentalCompatibility(org, env);
  const compatBiomeFit =
    (compat.temperatureScore * 0.36 + compat.waterScore * 0.36 + compat.humidityScore * 0.28) / 100;

  const tempHardship = clamp01(Math.abs(env.effectiveTemperature - 22) / 18);
  const toxHardship = clamp01(env.toxicity / 85);
  const instabilityHardship = clamp01((1 - env.environmentalStability) * 0.9);
  const waterHardship = clamp01(Math.max(0, 42 - env.waterAvailability) / 35);
  const humidityHardship = clamp01(env.humidity < 24 ? (24 - env.humidity) / 24 : 0);
  const envHardship = clamp01(
    tempHardship * 0.38 +
      toxHardship * 0.34 +
      instabilityHardship * 0.2 +
      waterHardship * 0.22 +
      humidityHardship * 0.12
  );

  let toleranceRaw: number;
  if (envHardship > 0.2) {
    // Harsh or unstable conditions reward high environmentalTolerance & trait compatibility
    const neededTol = clamp01(0.28 + envHardship * 0.72);
    const shortfall = Math.max(0, neededTol - tolNorm);
    const baseTol = clamp01(1 - shortfall * 1.25);
    toleranceRaw = clamp01(baseTol * 0.45 + compatBiomeFit * 0.55);
  } else {
    // Benign & stable habitat: excessive stress tolerance carries a subtle maintenance cost
    const overSpecCost = Math.max(0, tolNorm - 0.72) * 0.38;
    const baseTol = clamp01(0.86 + tolNorm * 0.12 - overSpecCost);
    toleranceRaw = clamp01(baseTol * 0.65 + compatBiomeFit * 0.35);
  }

  // 3. Resource Detection & Requirement fit (context: distribution mode & food availability)
  let detectionRaw: number;
  if (env.resourceDistribution === 'sparse' || env.resourceDistribution === 'clustered' || scarcity > 0.4) {
    // Patchy or sparse resources strongly reward broad detection radius & exploration
    const expNorm = clamp01(gp.explorationTendency);
    detectionRaw = clamp01(0.75 * detNorm + 0.25 * expNorm);
  } else {
    // Uniform abundant resources: moderate detection is optimal; huge radius pays sensory upkeep
    const optimalRadiusDiff = Math.abs(detNorm - 0.48);
    detectionRaw = clamp01(0.95 - optimalRadiusDiff * 0.55);
  }
  detectionRaw = clamp01(detectionRaw * 0.72 + (compat.resourceScore / 100) * 0.28);

  // 4. Survival duration & physiological vigor (energy + health + realized age + crowding match)
  const energyRatio = clamp01(org.energy / Math.max(1, org.maxEnergy));
  const healthRatio = clamp01(org.health / 100);
  const ageProgress = clamp01(org.age / Math.max(250, org.maxAge * 0.55));
  const densityPenalty = Math.max(0, env.populationDensity - 0.75) * (0.28 - org.personality.riskTolerance * 0.15);
  const survivalRaw = clamp01(
    0.42 * energyRatio + 0.32 * healthRatio + 0.26 * ageProgress - Math.max(0, densityPenalty)
  );

  // 5. Reproductive contribution
  const realizedRepro = clamp01(org.offspringCount / 3);
  const readiness = org.age >= org.maturityAge ? repNorm * energyRatio : repNorm * 0.5;
  const reproductiveRaw = clamp01(0.62 * realizedRepro + 0.38 * readiness);

  // Dynamic context weights (shift depending on active environmental pressures)
  const wEff = 0.24 + scarcity * 0.16;
  const wTol = 0.14 + envHardship * 0.26;
  const wDet = 0.18 + (env.resourceDistribution !== 'uniform' ? 0.1 : 0);
  const wSurv = 0.24;
  const wRep = 0.2 - scarcity * 0.06;
  const weightSum = wEff + wTol + wDet + wSurv + wRep;

  const overallRatio =
    (efficiencyRaw * wEff +
      toleranceRaw * wTol +
      detectionRaw * wDet +
      survivalRaw * wSurv +
      reproductiveRaw * wRep) /
    weightSum;

  const overall = Math.round(clamp(overallRatio * 100, 1, 99));

  let contextSummary = 'Balanced selective regime';
  if (envHardship >= 0.45 && scarcity >= 0.5) {
    contextSummary = 'Harsh & scarce regime (favors tolerance + efficiency)';
  } else if (waterHardship >= 0.35) {
    contextSummary = 'Arid dehydration regime (favors tolerance + efficiency)';
  } else if (envHardship >= 0.4) {
    contextSummary = 'Thermal/toxic stress regime (favors high tolerance)';
  } else if (scarcity >= 0.5) {
    contextSummary = 'Resource scarcity regime (favors efficiency + detection)';
  } else if (env.populationDensity >= 0.85) {
    contextSummary = 'High-density competition (favors efficiency + vigor)';
  } else if (config.selectionIntensity <= 0.15) {
    contextSummary = 'Near-neutral drift regime (low selection pressure)';
  } else {
    contextSummary = 'Abundant competitive regime (favors speed + foraging)';
  }

  return {
    overall,
    efficiencyScore: Math.round(efficiencyRaw * 100),
    toleranceScore: Math.round(toleranceRaw * 100),
    detectionScore: Math.round(detectionRaw * 100),
    survivalScore: Math.round(survivalRaw * 100),
    reproductiveScore: Math.round(reproductiveRaw * 100),
    contextSummary,
  };
}

/**
 * Probabilistic selection survival check.
 * Higher fitness improves survival odds, lower fitness reduces survival odds,
 * but neither guarantees survival or death.
 */
export function evaluateProbabilisticSelectionHazard(
  org: Organism,
  env: EnvironmentContextSnapshot,
  stressPercent: number,
  rng: () => number
): { culled: boolean; cause: string } {
  if (env.selectionIntensity <= 0.02) {
    return { culled: false, cause: '' };
  }

  const fitnessNorm = clamp01(org.fitnessScore / 100);
  const compatNorm = clamp01((org.compatibility?.overall ?? 60) / 100);
  const stressNorm = clamp01(stressPercent / 100);
  const energyRatio = clamp01(org.energy / Math.max(1, org.maxEnergy));

  // Only meaningfully apply selective mortality hazard when environmental mismatch, stress,
  // crowding, or low energy vulnerability exists — plus slight stochastic baseline hazard.
  const mismatch = clamp01((1 - fitnessNorm) * 0.58 + (1 - compatNorm) * 0.42);
  const vulnerability = clamp01(
    0.42 * stressNorm +
      0.28 * (1 - energyRatio) +
      0.16 * (1 - compatNorm) +
      0.14 * clamp01(env.populationDensity - 0.5)
  );

  // Base per-tick probability kept calibrated so organisms live reasonable lifespans
  // while selection measurably shapes generation survival curves.
  const intensity = clamp(env.selectionIntensity, 0, 2.0);
  const selectiveHazard =
    intensity * (0.00016 + Math.pow(mismatch, 1.5) * vulnerability * 0.0044);

  // Even the fittest organism can suffer a rare stochastic hazard under high stress
  const stochasticFloor = intensity * stressNorm * 0.00012;
  const totalHazard = Math.min(0.032, selectiveHazard + stochasticFloor);

  if (rng() < totalHazard) {
    const c = org.compatibility;
    let cause = 'Stochastic environmental hazard';
    if (c && c.waterScore < 35) {
      cause = `Water-requirement incompatibility (${env.waterAvailability.toFixed(0)}% vs ${c.waterRequirement}% req)`;
    } else if (c && c.temperatureScore < 35) {
      cause = `Thermal incompatibility (${env.effectiveTemperature}°C vs ${c.thermalOptimum}°C opt)`;
    } else if (c && c.humidityScore < 35) {
      cause = `Humidity intolerance (${env.humidity.toFixed(0)}% vs ${c.humidityOptimum}% opt)`;
    } else if (c && c.resourceScore < 35 && energyRatio < 0.45) {
      cause = 'Resource-demand mismatch under scarcity';
    } else if (Math.abs(env.effectiveTemperature - 22) > 9 && org.geneticProfile.environmentalTolerance < 0.6) {
      cause = `Thermal selection stress (${env.effectiveTemperature}°C)`;
    } else if (env.waterAvailability < 32 && org.geneticProfile.environmentalTolerance < 0.65) {
      cause = `Dehydration & arid selection stress (${env.waterAvailability}% water)`;
    } else if (env.toxicity > 25 && org.geneticProfile.environmentalTolerance < 0.65) {
      cause = `Toxicity selection stress (${env.toxicity}%)`;
    } else if (env.foodScarcity > 0.5 && energyRatio < 0.45) {
      cause = 'Resource scarcity & metabolic deficit';
    } else if (env.populationDensity > 0.8) {
      cause = 'High-density competitive exclusion';
    }
    return { culled: true, cause };
  }

  return { culled: false, cause: '' };
}

/**
 * Computes context-dependent reproduction probability multiplier.
 * Higher fitness, compatibility & energy reserves raise probability, crowding suppresses it,
 * never guaranteeing 100% deterministic reproduction.
 */
export function computeSelectionReproductionMultiplier(
  parentA: Organism,
  parentB: Organism,
  env: EnvironmentContextSnapshot
): number {
  const avgFitness = (parentA.fitnessScore + parentB.fitnessScore) / 200; // 0..1
  const avgCompat =
    ((parentA.compatibility?.overall ?? 60) + (parentB.compatibility?.overall ?? 60)) / 200; // 0..1
  const avgEnergyRatio =
    (parentA.energy / Math.max(1, parentA.maxEnergy) +
      parentB.energy / Math.max(1, parentB.maxEnergy)) /
    2;

  const intensity = clamp(env.selectionIntensity, 0, 2.0);
  // Fitness & environmental compatibility modulate reproduction odds
  const fitnessFactor = 1 + intensity * (avgFitness - 0.5) * 0.85;
  const compatFactor = 0.72 + avgCompat * 0.52;
  const energyFactor = 0.55 + avgEnergyRatio * 0.75;
  const densitySuppression =
    env.populationDensity > 0.75
      ? Math.max(0.25, 1 - (env.populationDensity - 0.75) * 0.65)
      : 1.0;

  return clamp(fitnessFactor * compatFactor * energyFactor * densitySuppression, 0.15, 1.85);
}

export function createSelectionEvent(params: {
  organism: Organism;
  environmentConditions: EnvironmentContextSnapshot;
  survivalOutcome: SelectionEvent['survivalOutcome'];
  reproductiveOutcome: SelectionEvent['reproductiveOutcome'];
  cause: string;
  tick: number;
  timestamp: string;
  rng?: () => number;
}): SelectionEvent {
  selectionEventCounter += 1;
  const r = params.rng ? params.rng() : Math.random();
  return {
    id: `sel_${selectionEventCounter.toString(36)}_${Math.floor(r * 10000).toString(36)}`,
    organismId: params.organism.id,
    organismName: params.organism.name,
    species: params.organism.species,
    generation: params.organism.generation,
    environmentConditions: { ...params.environmentConditions },
    fitnessEvaluation: params.organism.fitnessScore,
    survivalOutcome: params.survivalOutcome,
    reproductiveOutcome: params.reproductiveOutcome,
    offspringCount: params.organism.offspringCount,
    cause: params.cause,
    tick: params.tick,
    timestamp: params.timestamp,
  };
}
