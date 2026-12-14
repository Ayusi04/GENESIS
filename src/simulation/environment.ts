import {
  DynamicEnvironmentState,
  EnvironmentalEvent,
  EnvironmentalEventType,
  SimulationConfig,
  TrendDirection,
} from '../types/simulation';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

let envEventCounter = 0;

export function resetEnvironmentCounter(): void {
  envEventCounter = 0;
}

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
}

function classifyTrend(delta: number, threshold: number): TrendDirection {
  if (delta > threshold) return 'rising';
  if (delta < -threshold) return 'falling';
  return 'stable';
}

const EVENT_TEMPLATES: {
  type: EnvironmentalEventType;
  weight: number;
  description: string;
  tempOffset: number;
  waterOffset: number;
  humidityOffset: number;
  foodMultiplierOffset: number;
  stabilityOffset: number;
  minDuration: number;
  maxDuration: number;
}[] = [
  {
    type: 'Rainfall Surge',
    weight: 1.2,
    description: 'Sustained precipitation replenishing surface water and atmospheric moisture.',
    tempOffset: -2.5,
    waterOffset: 24,
    humidityOffset: 22,
    foodMultiplierOffset: 0.28,
    stabilityOffset: -8,
    minDuration: 90,
    maxDuration: 150,
  },
  {
    type: 'Drought',
    weight: 1.0,
    description: 'Prolonged dry spell depleting water reserves and slowing primary biomass growth.',
    tempOffset: 4.5,
    waterOffset: -28,
    humidityOffset: -24,
    foodMultiplierOffset: -0.32,
    stabilityOffset: -14,
    minDuration: 100,
    maxDuration: 170,
  },
  {
    type: 'Heatwave',
    weight: 0.9,
    description: 'Thermal anomaly elevating ambient temperature and accelerating evaporation.',
    tempOffset: 8.5,
    waterOffset: -16,
    humidityOffset: -14,
    foodMultiplierOffset: -0.15,
    stabilityOffset: -16,
    minDuration: 80,
    maxDuration: 140,
  },
  {
    type: 'Cold Snap',
    weight: 0.85,
    description: 'Sudden atmospheric cooling suppressing metabolic comfort and resource regeneration.',
    tempOffset: -8.0,
    waterOffset: -5,
    humidityOffset: -8,
    foodMultiplierOffset: -0.22,
    stabilityOffset: -15,
    minDuration: 80,
    maxDuration: 135,
  },
  {
    type: 'Nutrient Bloom',
    weight: 0.95,
    description: 'Mineral upwelling and humid warmth triggering accelerated resource production.',
    tempOffset: 1.0,
    waterOffset: 8,
    humidityOffset: 10,
    foodMultiplierOffset: 0.45,
    stabilityOffset: -5,
    minDuration: 95,
    maxDuration: 155,
  },
  {
    type: 'Dust Storm',
    weight: 0.75,
    description: 'High-altitude particulate front degrading environmental stability and drying air.',
    tempOffset: 2.0,
    waterOffset: -12,
    humidityOffset: -18,
    foodMultiplierOffset: -0.18,
    stabilityOffset: -26,
    minDuration: 70,
    maxDuration: 120,
  },
];

function maybeCreateEnvironmentalEvent(
  config: SimulationConfig,
  tick: number,
  rng: () => number
): EnvironmentalEvent {
  let totalWeight = 0;
  for (let i = 0; i < EVENT_TEMPLATES.length; i++) {
    totalWeight += EVENT_TEMPLATES[i].weight;
  }
  let pick = rng() * totalWeight;
  let tpl = EVENT_TEMPLATES[0];
  for (let i = 0; i < EVENT_TEMPLATES.length; i++) {
    pick -= EVENT_TEMPLATES[i].weight;
    if (pick <= 0) {
      tpl = EVENT_TEMPLATES[i];
      break;
    }
  }

  const instability = 1 - clamp(config.environmentalStability, 0.1, 1.0);
  const sevRoll = rng() + instability * 0.35;
  const severity: EnvironmentalEvent['severity'] =
    sevRoll > 0.95 ? 'Severe' : sevRoll > 0.55 ? 'Moderate' : 'Mild';
  const sevScale = severity === 'Severe' ? 1.25 : severity === 'Moderate' ? 1.0 : 0.72;
  const durationTicks = Math.round(
    tpl.minDuration + rng() * (tpl.maxDuration - tpl.minDuration)
  );

  envEventCounter += 1;
  return {
    id: `env_${envEventCounter.toString(36)}_${Math.floor(rng() * 10000).toString(36)}`,
    type: tpl.type,
    severity,
    description: tpl.description,
    startTick: tick,
    durationTicks,
    remainingTicks: durationTicks,
    tempOffset: Number((tpl.tempOffset * sevScale).toFixed(1)),
    waterOffset: Math.round(tpl.waterOffset * sevScale),
    humidityOffset: Math.round(tpl.humidityOffset * sevScale),
    foodMultiplierOffset: Number((tpl.foodMultiplierOffset * sevScale).toFixed(2)),
    stabilityOffset: Math.round(tpl.stabilityOffset * sevScale),
    timestamp: new Date().toLocaleTimeString(),
  };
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
  };
}

export function stepDynamicEnvironment(
  driver: EnvironmentDriverState,
  config: SimulationConfig,
  tick: number,
  populationCount: number,
  rng: () => number
): { startedEvent: EnvironmentalEvent | null; endedEventType: EnvironmentalEventType | null } {
  const baseStability = clamp(config.environmentalStability, 0.1, 1.0);
  const instability = 1 - baseStability;

  let startedEvent: EnvironmentalEvent | null = null;
  let endedEventType: EnvironmentalEventType | null = null;

  // 1. Manage occasional environmental events
  let active = driver.current.activeEvent;
  if (active) {
    active = { ...active, remainingTicks: active.remainingTicks - 1 };
    if (active.remainingTicks <= 0) {
      endedEventType = active.type;
      active = null;
      driver.eventCooldown = 65 + Math.round(baseStability * 55);
    }
  } else {
    if (driver.eventCooldown > 0) {
      driver.eventCooldown -= 1;
    } else {
      // Event probability increases when stability is lower, stays occasional (~0.4% to 1.6% per tick)
      const triggerProb = 0.0035 + instability * 0.013;
      if (rng() < triggerProb) {
        active = maybeCreateEnvironmentalEvent(config, tick, rng);
        startedEvent = active;
      }
    }
  }

  // Smooth bell envelope (0 -> 1 -> 0) over the event duration so shifts are gradual
  let eventWeight = 0;
  if (active) {
    const progress = 1 - active.remainingTicks / Math.max(1, active.durationTicks);
    eventWeight = Math.sin(clamp(progress, 0, 1) * Math.PI);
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
  const hydrationBonus = ((driver.rawWater - 55) * 0.3 + (driver.rawHumidity - 50) * 0.15);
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
  };

  return { startedEvent, endedEventType };
}
