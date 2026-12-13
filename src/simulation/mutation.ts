import {
  GeneticProfile,
  GeneticTraitKey,
  MutationEvent,
  MutationMode,
  Organism,
  SimulationConfig,
  SpeciesType,
} from '../types/simulation';
import { GENETIC_LIMITS } from './genetics';

export const ALL_GENETIC_TRAITS: GeneticTraitKey[] = [
  'movementSpeed',
  'energyEfficiency',
  'resourceDetectionRadius',
  'explorationTendency',
  'curiosity',
  'environmentalTolerance',
  'lifespanPotential',
  'reproductionTendency',
];

export const GENETIC_TRAIT_META: Record<
  GeneticTraitKey,
  { label: string; min: number; max: number; decimals: number; unit: string }
> = {
  movementSpeed: {
    label: 'Movement Speed',
    min: GENETIC_LIMITS.movementSpeed.min,
    max: GENETIC_LIMITS.movementSpeed.max,
    decimals: 3,
    unit: 'u/t',
  },
  energyEfficiency: {
    label: 'Energy Efficiency',
    min: GENETIC_LIMITS.energyEfficiency.min,
    max: GENETIC_LIMITS.energyEfficiency.max,
    decimals: 3,
    unit: 'x',
  },
  resourceDetectionRadius: {
    label: 'Detection Radius',
    min: GENETIC_LIMITS.resourceDetectionRadius.min,
    max: GENETIC_LIMITS.resourceDetectionRadius.max,
    decimals: 1,
    unit: 'px',
  },
  explorationTendency: {
    label: 'Exploration Tendency',
    min: GENETIC_LIMITS.explorationTendency.min,
    max: GENETIC_LIMITS.explorationTendency.max,
    decimals: 3,
    unit: '',
  },
  curiosity: {
    label: 'Curiosity',
    min: GENETIC_LIMITS.curiosity.min,
    max: GENETIC_LIMITS.curiosity.max,
    decimals: 3,
    unit: '',
  },
  environmentalTolerance: {
    label: 'Environmental Tolerance',
    min: GENETIC_LIMITS.environmentalTolerance.min,
    max: GENETIC_LIMITS.environmentalTolerance.max,
    decimals: 3,
    unit: '',
  },
  lifespanPotential: {
    label: 'Lifespan Potential',
    min: GENETIC_LIMITS.lifespanPotential.min,
    max: GENETIC_LIMITS.lifespanPotential.max,
    decimals: 0,
    unit: 't',
  },
  reproductionTendency: {
    label: 'Reproduction Tendency',
    min: GENETIC_LIMITS.reproductionTendency.min,
    max: GENETIC_LIMITS.reproductionTendency.max,
    decimals: 3,
    unit: '',
  },
};

export function createEmptyTraitMutationMap(): Record<GeneticTraitKey, number> {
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

export function createSeededRng(seed?: string): () => number {
  const trimmed = (seed ?? '').trim();
  if (!trimmed) {
    return () => Math.random();
  }
  // FNV-1a 32-bit hash
  let h = 2166136261 >>> 0;
  for (let i = 0; i < trimmed.length; i++) {
    h ^= trimmed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  if (state === 0) state = 1;

  // Mulberry32 PRNG
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getModePresetValues(mode: MutationMode): { probability: number; strength: number } {
  switch (mode) {
    case 'none':
      return { probability: 0, strength: 0 };
    case 'minor':
      return { probability: 0.14, strength: 0.08 };
    case 'moderate':
      return { probability: 0.28, strength: 0.16 };
    case 'high':
      return { probability: 0.48, strength: 0.30 };
  }
}

export function getEffectiveMutationParams(config: SimulationConfig): {
  probability: number;
  strength: number;
} {
  if (config.mutationMode === 'none') {
    return { probability: 0, strength: 0 };
  }
  const modeFactor =
    config.mutationMode === 'minor' ? 0.75 : config.mutationMode === 'high' ? 1.5 : 1.0;
  const prob = Math.max(0, Math.min(1, config.mutationProbability));
  const strength = Math.max(0.01, Math.min(0.6, config.mutationStrength * modeFactor));
  return { probability: prob, strength };
}

let mutationIdCounter = 0;

export function resetMutationCounter(): void {
  mutationIdCounter = 0;
}

function roundTo(val: number, decimals: number): number {
  if (decimals === 0) return Math.round(val);
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export interface MutationOutcome {
  mutatedProfile: GeneticProfile;
  mutatedTraits: GeneticTraitKey[];
  events: MutationEvent[];
}

export function applyGeneticMutations(
  inherited: GeneticProfile,
  context: {
    organismId: string;
    organismName: string;
    species: SpeciesType;
    generation: number;
    parentIds: [string, string];
    parentNames: [string, string];
    tick: number;
    timestamp: string;
  },
  config: SimulationConfig,
  rng: () => number = Math.random
): MutationOutcome {
  const { probability, strength } = getEffectiveMutationParams(config);
  const mutatedProfile: GeneticProfile = { ...inherited };
  const mutatedTraits: GeneticTraitKey[] = [];
  const events: MutationEvent[] = [];

  if (probability <= 0 || strength <= 0) {
    return { mutatedProfile, mutatedTraits, events };
  }

  for (let i = 0; i < ALL_GENETIC_TRAITS.length; i++) {
    const key = ALL_GENETIC_TRAITS[i];
    if (rng() >= probability) {
      // Unmutated traits retain exact inherited value
      continue;
    }

    const meta = GENETIC_TRAIT_META[key];
    const prev = inherited[key];
    const span = meta.max - meta.min;
    // Neutral symmetric variation: equally likely to increase or decrease
    let delta = (rng() * 2 - 1) * span * strength;
    let next = roundTo(Math.max(meta.min, Math.min(meta.max, prev + delta)), meta.decimals);

    // Ensure non-zero observable mutation if rolled and not stuck against both bounds
    if (next === prev) {
      const step = meta.decimals === 0 ? 1 : Math.pow(10, -meta.decimals);
      const dir = delta >= 0 ? 1 : -1;
      const alt = roundTo(Math.max(meta.min, Math.min(meta.max, prev + dir * step)), meta.decimals);
      if (alt !== prev) {
        next = alt;
      } else {
        const opp = roundTo(Math.max(meta.min, Math.min(meta.max, prev - dir * step)), meta.decimals);
        if (opp === prev) continue;
        next = opp;
      }
    }

    const magnitude = roundTo(Math.abs(next - prev), meta.decimals);
    const percentChange = prev !== 0 ? Number((((next - prev) / prev) * 100).toFixed(2)) : 0;
    const normalizedMagnitude = Number(((magnitude / span) * 100).toFixed(2));

    mutatedProfile[key] = next;
    mutatedTraits.push(key);

    mutationIdCounter += 1;
    events.push({
      id: `mut_${mutationIdCounter.toString(36)}_${Math.floor(rng() * 10000).toString(36)}`,
      organismId: context.organismId,
      organismName: context.organismName,
      species: context.species,
      generation: context.generation,
      parentIds: context.parentIds,
      parentNames: context.parentNames,
      trait: key,
      traitLabel: meta.label,
      previousValue: prev,
      newValue: next,
      magnitude,
      percentChange,
      normalizedMagnitude,
      tick: context.tick,
      timestamp: context.timestamp,
    });
  }

  return { mutatedProfile, mutatedTraits, events };
}

export function computeGeneticDiversityIndex(organisms: Organism[]): number {
  if (organisms.length < 2) return 0;

  let normalizedStdSum = 0;
  for (let t = 0; t < ALL_GENETIC_TRAITS.length; t++) {
    const key = ALL_GENETIC_TRAITS[t];
    const meta = GENETIC_TRAIT_META[key];
    const span = meta.max - meta.min;

    let sum = 0;
    for (let i = 0; i < organisms.length; i++) {
      sum += organisms[i].geneticProfile[key];
    }
    const mean = sum / organisms.length;

    let sqDiff = 0;
    for (let i = 0; i < organisms.length; i++) {
      const d = organisms[i].geneticProfile[key] - mean;
      sqDiff += d * d;
    }
    const stdDev = Math.sqrt(sqDiff / organisms.length);
    // Normalize relative to full trait span (uniform distribution across span has stdDev ~ 0.289 * span)
    normalizedStdSum += Math.min(1, stdDev / (span * 0.25));
  }

  return Math.round((normalizedStdSum / ALL_GENETIC_TRAITS.length) * 100);
}
