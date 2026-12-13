import {
  GeneticProfile,
  Genome,
  Organism,
  PersonalityTraits,
  SpeciesType,
} from '../types/simulation';

export const GENETIC_LIMITS = {
  movementSpeed: { min: 0.55, max: 2.4 },
  energyEfficiency: { min: 0.65, max: 1.45 },
  resourceDetectionRadius: { min: 75, max: 290 },
  explorationTendency: { min: 0.05, max: 0.98 },
  curiosity: { min: 0.05, max: 0.98 },
  environmentalTolerance: { min: 0.1, max: 1.0 },
  lifespanPotential: { min: 1200, max: 3200 },
  reproductionTendency: { min: 0.15, max: 0.95 },
} as const;

let geneticIdCounter = 0;

export function resetGeneticCounter(): void {
  geneticIdCounter = 0;
}

export function createGeneticId(rng: () => number = Math.random): string {
  geneticIdCounter += 1;
  const partA = geneticIdCounter.toString(36).toUpperCase().padStart(3, '0');
  const partB = Math.floor(rng() * 1679616).toString(36).padStart(4, '0').toUpperCase();
  return `DNA-${partA}-${partB}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createFounderGeneticProfile(
  species: SpeciesType,
  genome: Genome,
  personality: PersonalityTraits,
  rng: () => number = Math.random
): GeneticProfile {
  let baseEfficiency = 1.0;
  let baseTolerance = 0.55;
  let baseLifespan = 2000;
  let baseRepro = 0.52;

  switch (species) {
    case 'Photovore Alpha':
      baseEfficiency = 1.12;
      baseTolerance = 0.6;
      baseLifespan = 2150;
      baseRepro = 0.62;
      break;
    case 'Omnivore Beta':
      baseEfficiency = 1.0;
      baseTolerance = 0.68;
      baseLifespan = 2050;
      baseRepro = 0.54;
      break;
    case 'Apex Carnivore':
      baseEfficiency = 0.85;
      baseTolerance = 0.52;
      baseLifespan = 1850;
      baseRepro = 0.42;
      break;
    case 'Drifter Stalker':
      baseEfficiency = 1.18;
      baseTolerance = 0.72;
      baseLifespan = 2400;
      baseRepro = 0.48;
      break;
  }

  return {
    movementSpeed: Number(
      clamp(genome.speed, GENETIC_LIMITS.movementSpeed.min, GENETIC_LIMITS.movementSpeed.max).toFixed(3)
    ),
    energyEfficiency: Number(
      clamp(
        baseEfficiency + (rng() - 0.5) * 0.24,
        GENETIC_LIMITS.energyEfficiency.min,
        GENETIC_LIMITS.energyEfficiency.max
      ).toFixed(3)
    ),
    resourceDetectionRadius: Number(
      clamp(
        genome.perception,
        GENETIC_LIMITS.resourceDetectionRadius.min,
        GENETIC_LIMITS.resourceDetectionRadius.max
      ).toFixed(1)
    ),
    explorationTendency: Number(
      clamp(
        personality.explorationTendency,
        GENETIC_LIMITS.explorationTendency.min,
        GENETIC_LIMITS.explorationTendency.max
      ).toFixed(3)
    ),
    curiosity: Number(
      clamp(
        personality.curiosity,
        GENETIC_LIMITS.curiosity.min,
        GENETIC_LIMITS.curiosity.max
      ).toFixed(3)
    ),
    environmentalTolerance: Number(
      clamp(
        baseTolerance + (rng() - 0.5) * 0.34,
        GENETIC_LIMITS.environmentalTolerance.min,
        GENETIC_LIMITS.environmentalTolerance.max
      ).toFixed(3)
    ),
    lifespanPotential: Math.round(
      clamp(
        baseLifespan + (rng() - 0.5) * 700,
        GENETIC_LIMITS.lifespanPotential.min,
        GENETIC_LIMITS.lifespanPotential.max
      )
    ),
    reproductionTendency: Number(
      clamp(
        baseRepro + (rng() - 0.5) * 0.32,
        GENETIC_LIMITS.reproductionTendency.min,
        GENETIC_LIMITS.reproductionTendency.max
      ).toFixed(3)
    ),
  };
}

function blendTrait(
  valA: number,
  valB: number,
  min: number,
  max: number,
  decimals = 3,
  rng: () => number = Math.random
): number {
  const weight = 0.25 + rng() * 0.5; // genuine combination of both parents
  const combined = valA * weight + valB * (1 - weight);
  const clamped = clamp(combined, min, max);
  return decimals === 0 ? Math.round(clamped) : Number(clamped.toFixed(decimals));
}

export function inheritGeneticProfile(
  parentA: GeneticProfile,
  parentB: GeneticProfile,
  rng: () => number = Math.random
): GeneticProfile {
  return {
    movementSpeed: blendTrait(
      parentA.movementSpeed,
      parentB.movementSpeed,
      GENETIC_LIMITS.movementSpeed.min,
      GENETIC_LIMITS.movementSpeed.max,
      3,
      rng
    ),
    energyEfficiency: blendTrait(
      parentA.energyEfficiency,
      parentB.energyEfficiency,
      GENETIC_LIMITS.energyEfficiency.min,
      GENETIC_LIMITS.energyEfficiency.max,
      3,
      rng
    ),
    resourceDetectionRadius: blendTrait(
      parentA.resourceDetectionRadius,
      parentB.resourceDetectionRadius,
      GENETIC_LIMITS.resourceDetectionRadius.min,
      GENETIC_LIMITS.resourceDetectionRadius.max,
      1,
      rng
    ),
    explorationTendency: blendTrait(
      parentA.explorationTendency,
      parentB.explorationTendency,
      GENETIC_LIMITS.explorationTendency.min,
      GENETIC_LIMITS.explorationTendency.max,
      3,
      rng
    ),
    curiosity: blendTrait(
      parentA.curiosity,
      parentB.curiosity,
      GENETIC_LIMITS.curiosity.min,
      GENETIC_LIMITS.curiosity.max,
      3,
      rng
    ),
    environmentalTolerance: blendTrait(
      parentA.environmentalTolerance,
      parentB.environmentalTolerance,
      GENETIC_LIMITS.environmentalTolerance.min,
      GENETIC_LIMITS.environmentalTolerance.max,
      3,
      rng
    ),
    lifespanPotential: blendTrait(
      parentA.lifespanPotential,
      parentB.lifespanPotential,
      GENETIC_LIMITS.lifespanPotential.min,
      GENETIC_LIMITS.lifespanPotential.max,
      0,
      rng
    ),
    reproductionTendency: blendTrait(
      parentA.reproductionTendency,
      parentB.reproductionTendency,
      GENETIC_LIMITS.reproductionTendency.min,
      GENETIC_LIMITS.reproductionTendency.max,
      3,
      rng
    ),
  };
}

export function isEligibleForReproduction(org: Organism): boolean {
  if (org.energy <= 0 || org.health < 50) return false;
  if (org.age < org.maturityAge) return false;
  if (org.reproductionCooldown > 0) return false;
  if (org.energy < org.maxEnergy * 0.65) return false;
  if (org.state === 'AVOIDING') return false;
  return true;
}

export function areCompatibleMates(orgA: Organism, orgB: Organism, maxDist = 92): boolean {
  if (orgA.id === orgB.id) return false;
  if (orgA.species !== orgB.species) return false;
  if (!isEligibleForReproduction(orgA) || !isEligibleForReproduction(orgB)) return false;
  const dist = Math.hypot(orgA.x - orgB.x, orgA.y - orgB.y);
  return dist <= maxDist;
}

export function computeAverageGeneticTraits(organisms: Organism[]): GeneticProfile {
  if (organisms.length === 0) {
    return {
      movementSpeed: 0,
      energyEfficiency: 0,
      resourceDetectionRadius: 0,
      explorationTendency: 0,
      curiosity: 0,
      environmentalTolerance: 0,
      lifespanPotential: 0,
      reproductionTendency: 0,
    };
  }

  let movementSpeed = 0;
  let energyEfficiency = 0;
  let resourceDetectionRadius = 0;
  let explorationTendency = 0;
  let curiosity = 0;
  let environmentalTolerance = 0;
  let lifespanPotential = 0;
  let reproductionTendency = 0;

  for (let i = 0; i < organisms.length; i++) {
    const g = organisms[i].geneticProfile;
    movementSpeed += g.movementSpeed;
    energyEfficiency += g.energyEfficiency;
    resourceDetectionRadius += g.resourceDetectionRadius;
    explorationTendency += g.explorationTendency;
    curiosity += g.curiosity;
    environmentalTolerance += g.environmentalTolerance;
    lifespanPotential += g.lifespanPotential;
    reproductionTendency += g.reproductionTendency;
  }

  const n = organisms.length;
  return {
    movementSpeed: Number((movementSpeed / n).toFixed(3)),
    energyEfficiency: Number((energyEfficiency / n).toFixed(3)),
    resourceDetectionRadius: Number((resourceDetectionRadius / n).toFixed(1)),
    explorationTendency: Number((explorationTendency / n).toFixed(3)),
    curiosity: Number((curiosity / n).toFixed(3)),
    environmentalTolerance: Number((environmentalTolerance / n).toFixed(3)),
    lifespanPotential: Math.round(lifespanPotential / n),
    reproductionTendency: Number((reproductionTendency / n).toFixed(3)),
  };
}
