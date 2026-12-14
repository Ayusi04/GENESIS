import {
  AdaptationHistoryPoint,
  CompatibilityDistribution,
  CompatibilityStatus,
  EnvironmentContextSnapshot,
  EnvironmentalCompatibility,
  Organism,
  PlasticAcclimationState,
  SpeciesType,
} from '../types/simulation';
import { GENETIC_LIMITS } from './genetics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function normalizeTrait(val: number, min: number, max: number): number {
  if (max <= min) return 0.5;
  return clamp01((val - min) / (max - min));
}

function getSpeciesHumidityBaseline(species: SpeciesType): number {
  switch (species) {
    case 'Photovore Alpha':
      return 60;
    case 'Omnivore Beta':
      return 55;
    case 'Drifter Stalker':
      return 52;
    case 'Apex Carnivore':
      return 48;
  }
}

export function createDefaultAcclimation(): PlasticAcclimationState {
  return {
    thermalAcclimation: 0,
    hydrationConservation: 0,
    behavioralResponse: 'Baseline homeostasis',
  };
}

function computePhysiologicalBaselines(org: Organism) {
  const gp = org.geneticProfile;
  const spdNorm = normalizeTrait(
    gp.movementSpeed,
    GENETIC_LIMITS.movementSpeed.min,
    GENETIC_LIMITS.movementSpeed.max
  );
  const effNorm = normalizeTrait(
    gp.energyEfficiency,
    GENETIC_LIMITS.energyEfficiency.min,
    GENETIC_LIMITS.energyEfficiency.max
  );
  const detNorm = normalizeTrait(
    gp.resourceDetectionRadius,
    GENETIC_LIMITS.resourceDetectionRadius.min,
    GENETIC_LIMITS.resourceDetectionRadius.max
  );
  const tolNorm = normalizeTrait(
    gp.environmentalTolerance,
    GENETIC_LIMITS.environmentalTolerance.min,
    GENETIC_LIMITS.environmentalTolerance.max
  );
  const expNorm = normalizeTrait(
    gp.explorationTendency,
    GENETIC_LIMITS.explorationTendency.min,
    GENETIC_LIMITS.explorationTendency.max
  );
  const sizeNorm = normalizeTrait(org.genome.size, 4, 18);
  const metabNorm = normalizeTrait(org.genome.metabolism, 0.5, 2.0);

  // Larger organisms retain thermal mass (prefer slightly cooler ambient temps);
  // higher metabolism dissipates heat faster (prefer slightly warmer dissipation).
  const thermalOptimum = Number(
    (22 - (sizeNorm - 0.5) * 6 + (metabNorm - 0.5) * 4).toFixed(1)
  );
  const thermalBandwidth = 6.5 + tolNorm * 16.5;

  // Higher metabolism, movement speed, and body size increase hydration needs;
  // higher energy efficiency and environmental tolerance conserve moisture.
  const waterRequirement = Number(
    clamp(
      24 +
        metabNorm * 16 +
        spdNorm * 14 +
        sizeNorm * 10 -
        effNorm * 14 -
        tolNorm * 16,
      12,
      72
    ).toFixed(1)
  );

  const resourceRequirement = Math.round(
    clamp(
      (0.32 + metabNorm * 0.28 + spdNorm * 0.24 + sizeNorm * 0.16 - effNorm * 0.32) * 100,
      15,
      95
    )
  );

  const humidityOptimum = Number(
    clamp(getSpeciesHumidityBaseline(org.species) - (effNorm - 0.5) * 8, 25, 80).toFixed(1)
  );
  const humidityBandwidth = 18 + tolNorm * 32;

  return {
    spdNorm,
    effNorm,
    detNorm,
    tolNorm,
    expNorm,
    sizeNorm,
    metabNorm,
    thermalOptimum,
    thermalBandwidth,
    waterRequirement,
    resourceRequirement,
    humidityOptimum,
    humidityBandwidth,
  };
}

/**
 * Updates non-inherited temporary acclimation & behavioral physiological responses.
 * Offspring always initialize with zero acclimation so temporary responses are kept
 * strictly distinct from inherited genetic adaptations.
 */
export function updatePlasticAcclimation(
  org: Organism,
  env: EnvironmentContextSnapshot
): void {
  const phys = computePhysiologicalBaselines(org);
  const maxThermalShift = 1.5 + phys.tolNorm * 2.0; // up to +/- 3.5 C
  const targetThermalShift = clamp(
    env.effectiveTemperature - phys.thermalOptimum,
    -maxThermalShift,
    maxThermalShift
  );
  org.acclimation.thermalAcclimation = Number(
    (
      org.acclimation.thermalAcclimation +
      (targetThermalShift - org.acclimation.thermalAcclimation) * 0.015
    ).toFixed(3)
  );

  const aridPressure = env.waterAvailability < 50 || env.humidity < 38;
  const targetConservation = aridPressure ? 0.06 + phys.tolNorm * 0.1 : 0;
  org.acclimation.hydrationConservation = Number(
    (
      org.acclimation.hydrationConservation +
      (targetConservation - org.acclimation.hydrationConservation) * 0.02
    ).toFixed(3)
  );

  const tempDiff = env.effectiveTemperature - phys.thermalOptimum;
  if (org.acclimation.hydrationConservation > 0.045 && env.waterAvailability < 45) {
    org.acclimation.behavioralResponse = 'Moisture conservation acclimation';
  } else if (Math.abs(org.acclimation.thermalAcclimation) > 1.2 && tempDiff > 4) {
    org.acclimation.behavioralResponse = 'Heat dissipation acclimation';
  } else if (Math.abs(org.acclimation.thermalAcclimation) > 1.2 && tempDiff < -4) {
    org.acclimation.behavioralResponse = 'Cold thermal retention response';
  } else if (org.state === 'RESTING' && env.foodScarcity > 0.5) {
    org.acclimation.behavioralResponse = 'Energy-conserving rest posture';
  } else {
    org.acclimation.behavioralResponse = 'Baseline homeostasis';
  }
}

function scoreAxes(
  phys: ReturnType<typeof computePhysiologicalBaselines>,
  env: EnvironmentContextSnapshot,
  thermalShift: number,
  hydrationConservation: number
) {
  // 1. Temperature compatibility
  const tempDiff = env.effectiveTemperature - (phys.thermalOptimum + thermalShift);
  const temperatureScore = Math.round(
    clamp(
      100 * Math.exp(-0.5 * Math.pow(tempDiff / phys.thermalBandwidth, 2)),
      1,
      100
    )
  );

  // 2. Water compatibility
  const effectiveWaterReq = phys.waterRequirement * (1 - hydrationConservation);
  let waterScore: number;
  if (env.waterAvailability >= effectiveWaterReq) {
    const excessPenalty =
      env.waterAvailability > 94 && phys.effNorm > 0.72 && phys.metabNorm < 0.35
        ? (env.waterAvailability - 94) * 1.1
        : 0;
    waterScore = Math.round(clamp(100 - excessPenalty, 78, 100));
  } else {
    const deficit = (effectiveWaterReq - env.waterAvailability) / Math.max(15, effectiveWaterReq);
    waterScore = Math.round(clamp(100 * Math.pow(clamp01(1 - deficit * 1.15), 1.35), 2, 100));
  }

  // 3. Resource compatibility
  const distWeight =
    env.resourceDistribution === 'sparse' || env.resourceDistribution === 'clustered' ? 0.62 : 0.45;
  const foragingCap =
    distWeight * phys.detNorm + (1 - distWeight) * (0.55 * phys.expNorm + 0.45 * phys.effNorm);
  const supplyFactor = clamp01(1 - env.foodScarcity * 0.85);
  const demandLoad = 0.35 + (phys.resourceRequirement / 100) * 0.85;
  const supplyRatio = (supplyFactor * (0.65 + foragingCap * 0.7)) / demandLoad;
  const resourceScore = Math.round(clamp(supplyRatio * 88, 5, 100));

  // 4. Humidity compatibility
  const humidityDiff = env.humidity - phys.humidityOptimum;
  const effectiveHumidityBandwidth = phys.humidityBandwidth + hydrationConservation * 25;
  const humidityScore = Math.round(
    clamp(
      100 * Math.exp(-0.5 * Math.pow(humidityDiff / effectiveHumidityBandwidth, 2)),
      2,
      100
    )
  );

  const weightedMean =
    temperatureScore * 0.28 +
    waterScore * 0.28 +
    resourceScore * 0.26 +
    humidityScore * 0.18;
  const minAxis = Math.min(temperatureScore, waterScore, resourceScore, humidityScore);
  const overall = Math.round(clamp(weightedMean * 0.72 + minAxis * 0.28, 1, 100));

  return {
    overall,
    temperatureScore,
    waterScore,
    resourceScore,
    humidityScore,
  };
}

export function classifyCompatibilityStatus(score: number): CompatibilityStatus {
  if (score >= 75) return 'Optimal';
  if (score >= 55) return 'Adapted';
  if (score >= 35) return 'Strained';
  return 'Incompatible';
}

export function evaluateEnvironmentalCompatibility(
  org: Organism,
  env: EnvironmentContextSnapshot
): EnvironmentalCompatibility {
  const phys = computePhysiologicalBaselines(org);

  // Pure inherited genetic fit (zero temporary acclimation)
  const geneticOnly = scoreAxes(phys, env, 0, 0);

  // Realized compatibility including organism's temporary acclimation
  const realized = scoreAxes(
    phys,
    env,
    org.acclimation?.thermalAcclimation ?? 0,
    org.acclimation?.hydrationConservation ?? 0
  );

  const overall = Math.max(geneticOnly.overall, realized.overall);
  const plasticityGain = Math.max(0, overall - geneticOnly.overall);

  return {
    overall,
    geneticAdaptationScore: geneticOnly.overall,
    plasticityGain,
    temperatureScore: realized.temperatureScore,
    waterScore: realized.waterScore,
    resourceScore: realized.resourceScore,
    humidityScore: realized.humidityScore,
    thermalOptimum: Number((phys.thermalOptimum + (org.acclimation?.thermalAcclimation ?? 0)).toFixed(1)),
    waterRequirement: phys.waterRequirement,
    resourceRequirement: phys.resourceRequirement,
    humidityOptimum: phys.humidityOptimum,
    status: classifyCompatibilityStatus(overall),
  };
}

export function computeCompatibilityDistribution(organisms: Organism[]): CompatibilityDistribution {
  const dist: CompatibilityDistribution = {
    optimal: 0,
    adapted: 0,
    strained: 0,
    incompatible: 0,
  };
  for (let i = 0; i < organisms.length; i++) {
    const status = organisms[i].compatibility?.status ?? 'Adapted';
    if (status === 'Optimal') dist.optimal += 1;
    else if (status === 'Adapted') dist.adapted += 1;
    else if (status === 'Strained') dist.strained += 1;
    else dist.incompatible += 1;
  }
  return dist;
}

export function computePopulationAdaptationMetrics(organisms: Organism[]): {
  averageCompatibility: number;
  averageGeneticAdaptation: number;
  averagePlasticAcclimation: number;
  compatibilityDistribution: CompatibilityDistribution;
} {
  const compatibilityDistribution = computeCompatibilityDistribution(organisms);
  if (organisms.length === 0) {
    return {
      averageCompatibility: 0,
      averageGeneticAdaptation: 0,
      averagePlasticAcclimation: 0,
      compatibilityDistribution,
    };
  }

  let compSum = 0;
  let genSum = 0;
  let plastSum = 0;
  for (let i = 0; i < organisms.length; i++) {
    const c = organisms[i].compatibility;
    compSum += c?.overall ?? 50;
    genSum += c?.geneticAdaptationScore ?? 50;
    plastSum += c?.plasticityGain ?? 0;
  }

  const n = organisms.length;
  return {
    averageCompatibility: Math.round(compSum / n),
    averageGeneticAdaptation: Math.round(genSum / n),
    averagePlasticAcclimation: Number((plastSum / n).toFixed(1)),
    compatibilityDistribution,
  };
}

export function createAdaptationHistoryPoint(
  timeStep: number,
  organisms: Organism[]
): AdaptationHistoryPoint {
  const metrics = computePopulationAdaptationMetrics(organisms);
  const n = Math.max(1, organisms.length);

  let tempSum = 0;
  let waterSum = 0;
  let resSum = 0;
  let humSum = 0;
  for (let i = 0; i < organisms.length; i++) {
    const c = organisms[i].compatibility;
    tempSum += c?.temperatureScore ?? 50;
    waterSum += c?.waterScore ?? 50;
    resSum += c?.resourceScore ?? 50;
    humSum += c?.humidityScore ?? 50;
  }

  return {
    timeStep,
    averageCompatibility: metrics.averageCompatibility,
    averageGeneticAdaptation: metrics.averageGeneticAdaptation,
    averagePlasticAcclimation: metrics.averagePlasticAcclimation,
    optimalShare:
      organisms.length > 0
        ? Math.round((metrics.compatibilityDistribution.optimal / n) * 100)
        : 0,
    incompatibleShare:
      organisms.length > 0
        ? Math.round((metrics.compatibilityDistribution.incompatible / n) * 100)
        : 0,
    avgTemperatureScore: organisms.length > 0 ? Math.round(tempSum / n) : 0,
    avgWaterScore: organisms.length > 0 ? Math.round(waterSum / n) : 0,
    avgResourceScore: organisms.length > 0 ? Math.round(resSum / n) : 0,
    avgHumidityScore: organisms.length > 0 ? Math.round(humSum / n) : 0,
  };
}
