import {
  BirthRecord,
  LineageNode,
  MutationEvent,
  Organism,
  SimulationConfig,
  SimulationLog,
  SimulationStats,
  SpeciesType,
} from '../types/simulation';
import {
  createDefaultConfig,
  initializeSimulation,
  SimulationRuntimeState,
  spawnOrganism,
  spawnResource,
  stepSimulation,
} from './engine';

export interface SimulationUISnapshot {
  stats: SimulationStats;
  logs: SimulationLog[];
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  lineageMap: Record<string, LineageNode>;
  organisms: Organism[];
  selectedOrganism: Organism | null;
  fps: number;
}

type UIListener = (snapshot: SimulationUISnapshot) => void;
type FrameListener = (state: SimulationRuntimeState, fps: number) => void;

const STORAGE_KEY = 'genesis_config';

export function loadSavedConfig(): SimulationConfig {
  const defaults = createDefaultConfig();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...defaults,
        ...parsed,
        maxPopulation: typeof parsed.maxPopulation === 'number' ? parsed.maxPopulation : defaults.maxPopulation,
        maxResources: typeof parsed.maxResources === 'number' ? parsed.maxResources : defaults.maxResources,
        reproductionProbability:
          typeof parsed.reproductionProbability === 'number'
            ? parsed.reproductionProbability
            : defaults.reproductionProbability,
        mutationProbability:
          typeof parsed.mutationProbability === 'number'
            ? parsed.mutationProbability
            : defaults.mutationProbability,
        mutationStrength:
          typeof parsed.mutationStrength === 'number'
            ? parsed.mutationStrength
            : defaults.mutationStrength,
        mutationMode: parsed.mutationMode ?? defaults.mutationMode,
        randomSeed: typeof parsed.randomSeed === 'string' ? parsed.randomSeed : defaults.randomSeed,
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return defaults;
}

export class SimulationController {
  private config: SimulationConfig;
  private runtime: SimulationRuntimeState;
  private selectedOrganismId: string | null = null;

  private uiListeners = new Set<UIListener>();
  private frameListeners = new Set<FrameListener>();

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private tickAccumulator = 0;
  private lastUiSyncTime = 0;
  private fpsFrames = 0;
  private fpsLastTime = 0;
  private currentFps = 60;

  private readonly BASE_TICK_MS = 1000 / 30;
  private readonly UI_SYNC_INTERVAL_MS = 150;

  constructor(initialConfig?: SimulationConfig) {
    this.config = initialConfig ?? loadSavedConfig();
    this.runtime = initializeSimulation(this.config);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.fpsLastTime = this.lastTimestamp;
    this.lastUiSyncTime = this.lastTimestamp;

    const loop = (now: number) => {
      const elapsed = Math.min(100, Math.max(0, now - this.lastTimestamp));
      this.lastTimestamp = now;

      this.fpsFrames += 1;
      if (now - this.fpsLastTime >= 1000) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTime));
        this.fpsFrames = 0;
        this.fpsLastTime = now;
      }

      if (this.config.isRunning) {
        const tickDuration = this.BASE_TICK_MS / Math.max(1, this.config.speed);
        this.tickAccumulator += elapsed;

        let steps = 0;
        const maxStepsPerFrame = Math.min(12, Math.max(2, this.config.speed * 2));
        while (this.tickAccumulator >= tickDuration && steps < maxStepsPerFrame) {
          stepSimulation(this.runtime, this.config);
          this.tickAccumulator -= tickDuration;
          steps += 1;
        }
        if (steps >= maxStepsPerFrame) {
          this.tickAccumulator = 0;
        }
      }

      this.frameListeners.forEach(listener => listener(this.runtime, this.currentFps));

      if (this.config.isRunning && now - this.lastUiSyncTime >= this.UI_SYNC_INTERVAL_MS) {
        this.lastUiSyncTime = now;
        this.emitUISnapshot();
      }

      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.uiListeners.clear();
    this.frameListeners.clear();
  }

  public getConfig(): SimulationConfig {
    return this.config;
  }

  public updateConfig(updater: Partial<SimulationConfig> | ((prev: SimulationConfig) => SimulationConfig)): void {
    const nextConfig =
      typeof updater === 'function' ? updater(this.config) : { ...this.config, ...updater };
    this.config = nextConfig;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
    } catch {
      // ignore storage errors
    }
    if (!this.config.isRunning) {
      this.tickAccumulator = 0;
    }
    this.emitUISnapshot();
  }

  public reset(overrideConfig?: SimulationConfig): void {
    if (overrideConfig) {
      this.config = overrideConfig;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
      } catch {
        // ignore storage errors
      }
    }
    this.tickAccumulator = 0;
    this.selectedOrganismId = null;
    this.runtime = initializeSimulation(this.config);
    this.frameListeners.forEach(listener => listener(this.runtime, this.currentFps));
    this.emitUISnapshot();
  }

  public loadPreset(presetName: string): void {
    let nextConfig = { ...this.config };
    if (presetName === 'primordial') {
      nextConfig = {
        ...nextConfig,
        temperature: 22,
        toxicity: 0,
        gravity: 1.0,
        initialOrganisms: 65,
        initialResources: 120,
        resourceSpawnRate: 85,
        reproductionProbability: 0.5,
        maxPopulation: 240,
      };
    } else if (presetName === 'predator') {
      nextConfig = {
        ...nextConfig,
        temperature: 24,
        toxicity: 5,
        gravity: 1.0,
        initialOrganisms: 70,
        initialResources: 95,
        resourceSpawnRate: 65,
        reproductionProbability: 0.4,
        maxPopulation: 220,
      };
    } else if (presetName === 'harsh') {
      nextConfig = {
        ...nextConfig,
        temperature: 38,
        toxicity: 65,
        gravity: 1.3,
        initialOrganisms: 45,
        initialResources: 45,
        resourceSpawnRate: 35,
        reproductionProbability: 0.25,
        maxPopulation: 180,
      };
    }
    this.reset(nextConfig);
  }

  public spawnManualOrganism(species?: SpeciesType, x?: number, y?: number): boolean {
    if (this.runtime.organisms.length >= this.config.maxPopulation) {
      return false;
    }
    const chosenSpecies =
      species ??
      (['Photovore Alpha', 'Omnivore Beta', 'Apex Carnivore', 'Drifter Stalker'][
        Math.floor(Math.random() * 4)
      ] as SpeciesType);

    const newOrg = spawnOrganism(
      this.config.width,
      this.config.height,
      chosenSpecies,
      0,
      undefined,
      x,
      y,
      this.config.mutationRate,
      this.runtime.obstacles,
      undefined,
      null,
      this.runtime.stats.timeStep
    );
    this.runtime.organisms.push(newOrg);
    this.runtime.lineageMap.set(newOrg.id, {
      id: newOrg.id,
      name: newOrg.name,
      species: newOrg.species,
      generation: 0,
      parentIds: null,
      offspringIds: [],
      birthTick: newOrg.birthTick,
      birthTimestamp: newOrg.birthTimestamp,
      alive: true,
    });
    this.runtime.stats.totalCreated += 1;
    this.recomputeStatsSnapshot();
    this.runtime.logs.unshift({
      id: `log_spawn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toLocaleTimeString(),
      timeStep: this.runtime.stats.timeStep,
      type: 'birth',
      message: `Manually introduced ${newOrg.name} (${newOrg.species}, Gen #0) into ecosystem.`,
    });
    if (this.runtime.logs.length > 100) this.runtime.logs.length = 100;

    this.frameListeners.forEach(listener => listener(this.runtime, this.currentFps));
    this.emitUISnapshot();
    return true;
  }

  public spawnManualResource(x?: number, y?: number): boolean {
    if (this.runtime.resources.length >= this.config.maxResources) {
      return false;
    }
    const newRes = spawnResource(
      this.config.width,
      this.config.height,
      undefined,
      x,
      y,
      this.runtime.obstacles
    );
    this.runtime.resources.push(newRes);
    this.runtime.stats.totalResources = this.runtime.resources.length;
    this.frameListeners.forEach(listener => listener(this.runtime, this.currentFps));
    this.emitUISnapshot();
    return true;
  }

  public selectOrganism(id: string | null): void {
    this.selectedOrganismId = id;
    this.frameListeners.forEach(listener => listener(this.runtime, this.currentFps));
    this.emitUISnapshot();
  }

  public getSelectedOrganismId(): string | null {
    return this.selectedOrganismId;
  }

  public getRuntimeState(): SimulationRuntimeState {
    return this.runtime;
  }

  public getSnapshot(): SimulationUISnapshot {
    const selectedRaw = this.selectedOrganismId
      ? this.runtime.organisms.find(o => o.id === this.selectedOrganismId) ?? null
      : null;

    const lineageObj: Record<string, LineageNode> = {};
    this.runtime.lineageMap.forEach((val, key) => {
      lineageObj[key] = { ...val, offspringIds: [...val.offspringIds] };
    });

    return {
      stats: {
        ...this.runtime.stats,
        speciesBreakdown: { ...this.runtime.stats.speciesBreakdown },
        generationBreakdown: { ...this.runtime.stats.generationBreakdown },
        mutationsByTrait: { ...this.runtime.stats.mutationsByTrait },
        mutationsPerGeneration: { ...this.runtime.stats.mutationsPerGeneration },
        averageGeneticTraits: { ...this.runtime.stats.averageGeneticTraits },
        baselineGeneticTraits: { ...this.runtime.stats.baselineGeneticTraits },
        history: [...this.runtime.stats.history],
      },
      logs: [...this.runtime.logs],
      birthHistory: [...this.runtime.birthHistory],
      mutationHistory: [...this.runtime.mutationHistory],
      lineageMap: lineageObj,
      organisms: this.runtime.organisms.map(o => ({
        ...o,
        personality: { ...o.personality },
        geneticProfile: { ...o.geneticProfile },
        inheritedProfile: { ...o.inheritedProfile },
        mutatedTraits: [...o.mutatedTraits],
        offspringIds: [...o.offspringIds],
      })),
      selectedOrganism: selectedRaw
        ? {
            ...selectedRaw,
            genome: { ...selectedRaw.genome },
            traits: { ...selectedRaw.traits },
            personality: { ...selectedRaw.personality },
            geneticProfile: { ...selectedRaw.geneticProfile },
            inheritedProfile: { ...selectedRaw.inheritedProfile },
            mutatedTraits: [...selectedRaw.mutatedTraits],
            offspringIds: [...selectedRaw.offspringIds],
          }
        : null,
      fps: this.currentFps,
    };
  }

  public subscribeUI(listener: UIListener): () => void {
    this.uiListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.uiListeners.delete(listener);
    };
  }

  public subscribeFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener);
    listener(this.runtime, this.currentFps);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  private emitUISnapshot(): void {
    if (this.uiListeners.size === 0) return;
    const snapshot = this.getSnapshot();
    this.uiListeners.forEach(listener => listener(snapshot));
  }

  private recomputeStatsSnapshot(): void {
    const organisms = this.runtime.organisms;
    const breakdown: Record<SpeciesType, number> = {
      'Photovore Alpha': 0,
      'Omnivore Beta': 0,
      'Apex Carnivore': 0,
      'Drifter Stalker': 0,
    };
    const genBreakdown: Record<number, number> = {};
    let eSum = 0;
    let aSum = 0;
    let maxGen = 0;
    for (let i = 0; i < organisms.length; i++) {
      const o = organisms[i];
      breakdown[o.species] += 1;
      genBreakdown[o.generation] = (genBreakdown[o.generation] || 0) + 1;
      if (o.generation > maxGen) maxGen = o.generation;
      eSum += o.energy;
      aSum += o.age;
    }
    this.runtime.stats.totalPopulation = organisms.length;
    this.runtime.stats.speciesBreakdown = breakdown;
    this.runtime.stats.generationBreakdown = genBreakdown;
    this.runtime.stats.maxGeneration = maxGen;
    this.runtime.stats.averageEnergy = organisms.length > 0 ? Math.round(eSum / organisms.length) : 0;
    this.runtime.stats.averageAge = organisms.length > 0 ? Math.round(aSum / organisms.length) : 0;
    this.runtime.stats.totalResources = this.runtime.resources.length;
  }
}
