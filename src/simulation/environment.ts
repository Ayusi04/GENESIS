import {
  DynamicEnvironmentState,
  EnvironmentalEvent,
  EnvironmentalEventType,
  EventLifecyclePhase,
  Organism,
  SimulationConfig,
  SpeciesEventImpact,
  SpeciesType,
  TrendDirection,
} from '../types/simulation';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

let envEventCounter = 0;

export function resetEnvironmentCounter(): void {
  envEventCounter = 0;
}

export const ALL_EVENT_TYPES: EnvironmentalEventType[] = [
  'Drought',
  'Heatwave',
  'Cold Wave',
  'Resource Scarcity',
  'Increased Humidity',
  'Heavy Rainfall',
];

const SPECIES_LIST: SpeciesType[] = [
  'Photovore Alpha',
  'Omnivore Beta',
  'Apex Carnivore',
  'Drifter Stalker',
];

export interface EnvironmentDriverState {
  current: DynamicEnvironmentState;
  // Smooth continuous internal values for gradual drift
  rawTemp: number;
  rawWater: number;
  rawFood: number;
  rawHumidity: number;
  rawStability: number;
  // Momentum offsets updated gently via bounded mean-reverting walk
  tempDrift: number;
  waterDrift: number;
  foodDrift: number;
  humidityDrift: number;
  stabilityDrift: number;
  // Smoothed trend anchors (to avoid noisy flicker on trend badges)
  anchorTemp: number;
  anchorWater: number;
  anchorFood: number;
  anchorHumidity: number;
  anchorStability: number;
  eventCooldown: number;
  // Optional manually queued event to start cleanly on the next simulation tick
  pendingEvent: {
    type: EnvironmentalEventType;
    intensityOverride?: number;
    durationOverride?: number;
  } | null;
}

function classifyTrend(delta: number, threshold: number): TrendDirection {
  if (delta > threshold) return 'rising';
  if (delta < -threshold) return 'falling';
  return 'stable';
}

export function createEmptySpeciesImpact(
  organisms: Organism[] = []
): Record<SpeciesType, SpeciesEventImpact> {
  const counts: Record<SpeciesType, number> = {
    'Photovore Alpha': 0,
    'Omnivore Beta': 0,
    'Apex Carnivore': 0,
    'Drifter Stalker': 0,
  };
  for (let i = 0; i < organisms.length; i++) {
    counts[organisms[i].species] += 1;
  }
  const result = {} as Record<SpeciesType, SpeciesEventImpact>;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    result[sp] = {
      start: counts[sp],
      minDuring: counts[sp],
      end: null,
      postRecovery: null,
      compatSumDuring: 0,
      compatSamples: 0,
      avgCompatibilityDuring: 0,
    };
  }
  return result;
}

export function cloneEnvironmentalEvent(ev: EnvironmentalEvent | null): EnvironmentalEvent | null {
  if (!ev) return null;
  const speciesImpact = {} as Record<SpeciesType, SpeciesEventImpact>;
  for (let i = 0; i < SPECIES_LIST.length; i++) {
    const sp = SPECIES_LIST[i];
    speciesImpact[sp] = { ...ev.speciesImpact[sp] };
  }
  return {
    ...ev,
    speciesImpact,
  };
}

export const EVENT_TEMPLATES: {
  type: EnvironmentalEventType;
  weight: number;
  description: string;
  tempOffset: number;
  waterOffset: number;
  humidityOffset: number;
  foodMultiplierOffset: number;
  stabilityOffset: number;
  durationFactor: number;
}[] = [
  {
    type: 'Drought',
    weight: 1.05,
    description: 'Prolonged dry spell depleting water reserves, drying humidity, and slowing biomass growth.',
    tempOffset: 4.5,
    waterOffset: -30,
    humidityOffset: -24,
    foodMultiplierOffset: -0.30,
    stabilityOffset: -15,
    durationFactor: 1.15,
  },
  {
    type: 'Heatwave',
    weight: 0.95,
    description: 'Thermal anomaly elevating ambient temperature and accelerating evaporative moisture loss.',
    tempOffset: 9.0,
    waterOffset: -18,
    humidityOffset: -15,
    foodMultiplierOffset: -0.15,
    stabilityOffset: -16,
    durationFactor: 0.95,
  },
  {
    type: 'Cold Wave',
    weight: 0.9,
    description: 'Sustained atmospheric cooling shifting thermal comfort and suppressing nutrient regrowth.',
    tempOffset: -9.5,
    waterOffset: -6,
    humidityOffset: -8,
    foodMultiplierOffset: -0.22,
    stabilityOffset: -16,
    durationFactor: 0.95,
  },
  {
    type: 'Resource Scarcity',
    weight: 0.95,
    description: 'Trophic bottleneck sharply reducing nutrient regeneration and intensifying foraging competition.',
    tempOffset: 0.5,
    waterOffset: -8,
    humidityOffset: -6,
    foodMultiplierOffset: -0.45,
    stabilityOffset: -14,
    durationFactor: 1.05,
  },
  {
    type: 'Increased Humidity',
    weight: 0.95,
    description: 'Persistent moisture saturation elevating atmospheric humidity and altering transpiration comfort.',
    tempOffset: 1.2,
    waterOffset: 10,
    humidityOffset: 28,
    foodMultiplierOffset: 0.08,
    stabilityOffset: -8,
    durationFactor: 1.0,
  },
  {
    type: 'Heavy Rainfall',
    weight: 1.1,
    description: 'Intense storm front surging surface water and humidity while destabilizing foraging terrain.',
    tempOffset: -3.0,
    waterOffset: 28,
    humidityOffset: 24,
    foodMultiplierOffset: -0.12,
    stabilityOffset: -20,
    durationFactor: 0.9,
  },
];

export function createEnvironmentalEvent(
  config: SimulationConfig,
  tick: number,
  rng: () => number,
  organisms: Organism[] = [],
  forcedType?: EnvironmentalEventType,
  intensityOverride?: number,
  durationOverride?: number
): EnvironmentalEvent {
  let tpl = EVENT_TEMPLATES[0];
  if (forcedType) {
    tpl = EVENT_TEMPLATES.find(t => t.type === forcedType) ?? EVENT_TEMPLATES[0];
  } else {
    let totalWeight = 0;
    for (let i = 0; i < EVENT_TEMPLATES.length; i++) {
      totalWeight += EVENT_TEMPLATES[i].weight;
    }
    let pick = rng() * totalWeight;
    for (let i = 0; i < EVENT_TEMPLATES.length; i++) {
      pick -= EVENT_TEMPLATES[i].weight;
      if (pick <= 0) {
        tpl = EVENT_TEMPLATES[i];
        break;
      }
    }
  }

  const instability = 1 - clamp(config.environmentalStability, 0.1, 1.0);
  const sevRoll = rng() + instability * 0.35;
  const configIntensity = clamp(config.eventIntensity ?? 1.0, 0.4, 2.0);
  const baseSevScale =
    intensityOverride !== undefined
      ? clamp(intensityOverride, 0.4, 2.2)
      : (sevRoll > 0.95 ? 1.25 : sevRoll > 0.55 ? 1.0 : 0.75) * configIntensity;

  const effectiveIntensity = Number(clamp(baseSevScale, 0.4, 2.4).toFixed(2));
  const severity: EnvironmentalEvent['severity'] =
    effectiveIntensity >= 1.25 ? 'Severe' : effectiveIntensity >= 0.85 ? 'Moderate' : 'Mild';

  const baseDuration = clamp(config.eventDuration ?? 120, 40, 300);
  const durationJitter = durationOverride !== undefined ? 1.0 : 0.85 + rng() * 0.3;
  const durationTicks = Math.max(
    40,
    Math.round((durationOverride ?? baseDuration) * tpl.durationFactor * durationJitter)
  );
  const recoveryWindowTicks = Math.max(70, Math.round(durationTicks * 0.85));

  const popCount = organisms.length;
  envEventCounter += 1;

  return {
    id: `env_${envEventCounter.toString(36)}_${Math.floor(rng() * 10000).toString(36)}`,
    type: tpl.type,
    severity,
    intensity: effectiveIntensity,
    description: tpl.description,
    startTick: tick,
    endTick: null,
    durationTicks,
    remainingTicks: durationTicks,
    phase: 'Onset',
    tempOffset: Number((tpl.tempOffset * effectiveIntensity).toFixed(1)),
    waterOffset: Math.round(tpl.waterOffset * effectiveIntensity),
    humidityOffset: Math.round(tpl.humidityOffset * effectiveIntensity),
    foodMultiplierOffset: Number((tpl.foodMultiplierOffset * effectiveIntensity).toFixed(2)),
    stabilityOffset: Math.round(tpl.stabilityOffset * effectiveIntensity),
    populationAtStart: popCount,
    populationMinDuring: popCount,
    populationMaxDuring: popCount,
    populationAtEnd: null,
    populationAfterRecovery: null,
    recoveryWindowTicks,
    recoveryTicksElapsed: 0,
    recoveryEnvironmentProgress: 0,
    recoveryOutcome: 'Ongoing',
    speciesImpact: createEmptySpeciesImpact(organisms),
    timestamp: new Date().toLocaleTimeString(),
  };
}

export function queueManualEnvironmentalEvent(
  driver: EnvironmentDriverState,
  type: EnvironmentalEventType,
  intensityOverride?: number,
  durationOverride?: number
): void {
  driver.pendingEvent = {
    type,
    intensityOverride,
    durationOverride,
  };
}

function classifyActivePhase(progress: number): EventLifecyclePhase {
  if (progress < 0.28) return 'Onset';
  if (progress <= 0.72) return 'Peak';
  return 'Easing';
}

function computeEnvironmentRecoveryPercent(
  driver: EnvironmentDriverState,
  config: SimulationConfig,
  endedEvent: EnvironmentalEvent
): number {
  // Measure how far each perturbed axis has returned toward configured equilibrium
  const ratios: number[] = [];

  if (Math.abs(endedEvent.tempOffset) >= 1) {
    const dev = Math.abs(driver.rawTemp - config.temperature);
    const scale = Math.max(2, Math.abs(endedEvent.tempOffset));
    ratios.push(clamp(1 - dev / scale, 0, 1));
  }
  if (Math.abs(endedEvent.waterOffset) >= 4) {
    const dev = Math.abs(driver.rawWater - config.baseWaterAvailability);
    const scale = Math.max(6, Math.abs(endedEvent.waterOffset));
    ratios.push(clamp(1 - dev / scale, 0, 1));
  }
  if (Math.abs(endedEvent.humidityOffset) >= 4) {
    const dev = Math.abs(driver.rawHumidity - config.baseHumidity);
    const scale = Math.max(6, Math.abs(endedEvent.humidityOffset));
    ratios.push(clamp(1 - dev / scale, 0, 1));
  }
  if (Math.abs(endedEvent.foodMultiplierOffset) >= 0.08) {
    const dev = Math.abs(driver.rawFood - config.foodAvailability * 100);
    const scale = Math.max(10, Math.abs(endedEvent.foodMultiplierOffset) * 100);
    ratios.push(clamp(1 - dev / scale, 0, 1));
  }
  if (Math.abs(endedEvent.stabilityOffset) >= 4) {
    const dev = Math.abs(driver.rawStability - config.environmentalStability * 100);
    const scale = Math.max(6, Math.abs(endedEvent.stabilityOffset));
    ratios.push(clamp(1 - dev / scale, 0, 1));
  }

  const timeRatio = clamp(
    endedEvent.recoveryTicksElapsed / Math.max(1, endedEvent.recoveryWindowTicks),
    0,
    1
  );

  if (ratios.length === 0) return Math.round(timeRatio * 100);
  const axisMean = ratios.reduce((acc, r) => acc + r, 0) / ratios.length;
  return Math.round(clamp(axisMean * 0.65 + timeRatio * 0.35, 0, 1) * 100);
}

export function createInitialDynamicEnvironment(config: SimulationConfig): EnvironmentDriverState {
  const temp = clamp(config.temperature, -5, 55);
  const water = clamp(config.baseWaterAvailability, 10, 100);
  const humidity = clamp(config.baseHumidity, 10, 95);
  const food = clamp(config.foodAvailability * 100, 20, 200);
  const stability = clamp(config.environmentalStability * 100, 10, 100);

  const current: DynamicEnvironmentState = {
    temperature: Number(temp.toFixed(1)),
    waterAvailability: Number(water.toFixed(1)),
    foodAvailability: Number(food.toFixed(1)),
    humidity: Number(humidity.toFixed(1)),
    environmentalStability: Number(stability.toFixed(1)),
    temperatureDelta: 0,
    waterDelta: 0,
    foodDelta: 0,
    humidityDelta: 0,
    stabilityDelta: 0,
    temperatureTrend: 'stable',
    waterTrend: 'stable',
    foodTrend: 'stable',
    humidityTrend: 'stable',
    stabilityTrend: 'stable',
    activeEvent: null,
    activeRecoveryEvent: null,
  };

  return {
    current,
    rawTemp: temp,
    rawWater: water,
    rawFood: food,
    rawHumidity: humidity,
    rawStability: stability,
    tempDrift: 0,
    waterDrift: 0,
    foodDrift: 0,
    humidityDrift: 0,
    stabilityDrift: 0,
    anchorTemp: temp,
    anchorWater: water,
    anchorFood: food,
    anchorHumidity: humidity,
    anchorStability: stability,
    eventCooldown: 55,
    pendingEvent: null,
  };
}

export function stepDynamicEnvironment(
  driver: EnvironmentDriverState,
  config: SimulationConfig,
  tick: number,
  organisms: Organism[],
  rng: () => number
): {
  startedEvent: EnvironmentalEvent | null;
  endedEvent: EnvironmentalEvent | null;
  completedRecoveryEvent: EnvironmentalEvent | null;
} {
  const baseStability = clamp(config.environmentalStability, 0.1, 1.0);
  const instability = 1 - baseStability;
  const populationCount = organisms.length;
  const freqMult = clamp(config.eventFrequency ?? 1.0, 0, 2.0);

  let startedEvent: EnvironmentalEvent | null = null;
  let endedEvent: EnvironmentalEvent | null = null;
  let completedRecoveryEvent: EnvironmentalEvent | null = null;

  // 1. Manage active environmental events & optional queued laboratory trigger
  let active = cloneEnvironmentalEvent(driver.current.activeEvent);
  let activeRecovery = cloneEnvironmentalEvent(driver.current.activeRecoveryEvent);

  if (driver.pendingEvent && active) {
    // Gracefully conclude currently active event before initiating new manual event
    active.endTick = tick;
    active.remainingTicks = 0;
    active.phase = 'Recovering';
    active.populationAtEnd = populationCount;
    endedEvent = cloneEnvironmentalEvent(active);
    active = null;
  }

  if (active) {
    active.remainingTicks -= 1;
    const progress = 1 - active.remainingTicks / Math.max(1, active.durationTicks);
    active.phase = classifyActivePhase(progress);

    if (active.remainingTicks <= 0) {
      active.remainingTicks = 0;
      active.endTick = tick;
      active.phase = 'Recovering';
      active.populationAtEnd = populationCount;
      active.recoveryTicksElapsed = 0;
      active.recoveryOutcome = 'Monitoring';
      endedEvent = cloneEnvironmentalEvent(active);
      activeRecovery = cloneEnvironmentalEvent(active);
      active = null;
      driver.eventCooldown = Math.max(
        45,
        Math.round((65 + baseStability * 55) / Math.max(0.5, freqMult))
      );
    }
  } else if (driver.pendingEvent) {
    const pending = driver.pendingEvent;
    driver.pendingEvent = null;
    if (activeRecovery) {
      // Finalize previous recovery monitoring window before launching new disturbance
      activeRecovery.phase = 'Completed';
      completedRecoveryEvent = cloneEnvironmentalEvent(activeRecovery);
      activeRecovery = null;
    }
    active = createEnvironmentalEvent(
      config,
      tick,
      rng,
      organisms,
      pending.type,
      pending.intensityOverride,
      pending.durationOverride
    );
    startedEvent = cloneEnvironmentalEvent(active);
  } else {
    if (driver.eventCooldown > 0) {
      driver.eventCooldown -= 1;
    } else if (freqMult > 0) {
      // Event probability scales with instability and configured frequency
      const triggerProb = (0.0035 + instability * 0.013) * freqMult;
      if (rng() < triggerProb) {
        if (activeRecovery) {
          activeRecovery.phase = 'Completed';
          completedRecoveryEvent = cloneEnvironmentalEvent(activeRecovery);
          activeRecovery = null;
        }
        active = createEnvironmentalEvent(config, tick, rng, organisms);
        startedEvent = cloneEnvironmentalEvent(active);
      }
    }
  }

  // Smooth onset/peak/easing envelope (0 -> 1 -> 0) over the event duration so shifts are gradual
  let eventWeight = 0;
  if (active) {
    const progress = 1 - active.remainingTicks / Math.max(1, active.durationTicks);
    eventWeight = Math.pow(Math.sin(clamp(progress, 0, 1) * Math.PI), 0.85);
  }

  // 2. Gradual mean-reverting stochastic drift (Ornstein-Uhlenbeck style)
  const driftRate = 0.96;
  const driftStepScale = 0.22 + instability * 0.48;
  driver.tempDrift = clamp(
    driver.tempDrift * driftRate + (rng() - 0.5) * driftStepScale * 0.45,
    -5,
    5
  );
  driver.waterDrift = clamp(
    driver.waterDrift * driftRate + (rng() - 0.5) * driftStepScale * 1.4,
    -14,
    14
  );
  driver.humidityDrift = clamp(
    driver.humidityDrift * driftRate + (rng() - 0.5) * driftStepScale * 1.3,
    -14,
    14
  );
  driver.foodDrift = clamp(
    driver.foodDrift * driftRate + (rng() - 0.5) * driftStepScale * 1.6,
    -18,
    18
  );
  driver.stabilityDrift = clamp(
    driver.stabilityDrift * driftRate + (rng() - 0.5) * driftStepScale * 1.1,
    -10,
    10
  );

  // 3. Smooth harmonic diurnal/seasonal cycles + physical ecological coupling
  const tempCycle =
    Math.sin(tick * 0.018) * config.temperatureVariation * 0.72 +
    Math.cos(tick * 0.007) * config.temperatureVariation * 0.28;
  const targetTemp = clamp(
    config.temperature + tempCycle + driver.tempDrift + (active ? active.tempOffset * eventWeight : 0),
    -5,
    55
  );

  // Higher heat slowly evaporates water & lowers humidity; dense populations also draw water
  const heatEvap = Math.max(0, driver.rawTemp - 24) * 0.45;
  const popWaterDraw = (populationCount / Math.max(1, config.maxPopulation)) * 6.5;
  const waterCycle = Math.sin(tick * 0.012 + 0.8) * (7 + instability * 6);
  const targetWater = clamp(
    config.baseWaterAvailability +
      waterCycle +
      driver.waterDrift -
      heatEvap -
      popWaterDraw +
      (active ? active.waterOffset * eventWeight : 0),
    8,
    100
  );

  // Humidity tracks water cycle and inversely tracks excess heat
  const humidityCycle = Math.sin(tick * 0.013 + 0.4) * (8 + instability * 5);
  const waterCoupling = (driver.rawWater - 60) * 0.22;
  const targetHumidity = clamp(
    config.baseHumidity +
      humidityCycle +
      waterCoupling -
      heatEvap * 0.65 +
      driver.humidityDrift +
      (active ? active.humidityOffset * eventWeight : 0),
    10,
    96
  );

  // Food/resource availability responds gradually to water & humidity + cycles
  const hydrationBonus = (driver.rawWater - 55) * 0.3 + (driver.rawHumidity - 50) * 0.15;
  const foodCycle = Math.sin(tick * 0.015 + 1.6) * (10 + instability * 8);
  const targetFood = clamp(
    config.foodAvailability * 100 +
      foodCycle +
      hydrationBonus +
      driver.foodDrift +
      (active ? active.foodMultiplierOffset * 100 * eventWeight : 0),
    20,
    200
  );

  const targetStability = clamp(
    baseStability * 100 +
      Math.cos(tick * 0.011) * (4 + instability * 6) +
      driver.stabilityDrift +
      (active ? active.stabilityOffset * eventWeight : 0),
    10,
    100
  );

  // 4. Smooth exponential relaxation toward targets so values never jump abruptly
  const smooth = 0.055;
  driver.rawTemp += (targetTemp - driver.rawTemp) * smooth;
  driver.rawWater += (targetWater - driver.rawWater) * smooth;
  driver.rawHumidity += (targetHumidity - driver.rawHumidity) * smooth;
  driver.rawFood += (targetFood - driver.rawFood) * smooth;
  driver.rawStability += (targetStability - driver.rawStability) * smooth;

  // Update post-event environmental recovery telemetry if an event recently ended
  if (activeRecovery && !active) {
    activeRecovery.recoveryTicksElapsed += 1;
    activeRecovery.recoveryEnvironmentProgress = computeEnvironmentRecoveryPercent(
      driver,
      config,
      activeRecovery
    );
    if (activeRecovery.recoveryTicksElapsed >= activeRecovery.recoveryWindowTicks) {
      activeRecovery.phase = 'Completed';
      completedRecoveryEvent = cloneEnvironmentalEvent(activeRecovery);
      activeRecovery = null;
    }
  }

  // Update slow trend anchors (~25-tick horizon) for clear directional trend arrows
  const anchorAlpha = 0.04;
  driver.anchorTemp += (driver.rawTemp - driver.anchorTemp) * anchorAlpha;
  driver.anchorWater += (driver.rawWater - driver.anchorWater) * anchorAlpha;
  driver.anchorHumidity += (driver.rawHumidity - driver.anchorHumidity) * anchorAlpha;
  driver.anchorFood += (driver.rawFood - driver.anchorFood) * anchorAlpha;
  driver.anchorStability += (driver.rawStability - driver.anchorStability) * anchorAlpha;

  const tempDelta = Number((driver.rawTemp - driver.anchorTemp).toFixed(2));
  const waterDelta = Number((driver.rawWater - driver.anchorWater).toFixed(2));
  const humidityDelta = Number((driver.rawHumidity - driver.anchorHumidity).toFixed(2));
  const foodDelta = Number((driver.rawFood - driver.anchorFood).toFixed(2));
  const stabilityDelta = Number((driver.rawStability - driver.anchorStability).toFixed(2));

  driver.current = {
    temperature: Number(driver.rawTemp.toFixed(1)),
    waterAvailability: Number(driver.rawWater.toFixed(1)),
    foodAvailability: Number(driver.rawFood.toFixed(1)),
    humidity: Number(driver.rawHumidity.toFixed(1)),
    environmentalStability: Number(driver.rawStability.toFixed(1)),
    temperatureDelta: tempDelta,
    waterDelta,
    foodDelta,
    humidityDelta,
    stabilityDelta,
    temperatureTrend: classifyTrend(tempDelta, 0.15),
    waterTrend: classifyTrend(waterDelta, 0.35),
    foodTrend: classifyTrend(foodDelta, 0.45),
    humidityTrend: classifyTrend(humidityDelta, 0.35),
    stabilityTrend: classifyTrend(stabilityDelta, 0.3),
    activeEvent: active,
    activeRecoveryEvent: activeRecovery,
  };

  return { startedEvent, endedEvent, completedRecoveryEvent };
}
