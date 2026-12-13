export type SpeciesType = 'Photovore Alpha' | 'Omnivore Beta' | 'Apex Carnivore' | 'Drifter Stalker';

export interface Genome {
  aggression: number; // 0 to 1 (carnivore/forager tendency)
  speed: number;      // 0.5 to 2.5
  metabolism: number; // energy consumption rate 0.5 to 2.0
  size: number;       // radius 4 to 16
  perception: number; // vision/hearing range 50 to 250
  mutationRate: number; // 0.01 to 0.2
}

export interface Organism {
  id: string;
  name: string;
  species: SpeciesType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
  maxEnergy: number;
  health: number; // 0 to 100
  age: number;    // ticks
  maxAge: number; // ticks
  generation: number;
  parentId?: string;
  color: string;
  genome: Genome;
  state: 'wandering' | 'foraging' | 'hunting' | 'fleeing' | 'reproducing' | 'resting';
  offspringCount: number;
  killsCount: number;
  foodEaten: number;
  pathHistory: { x: number; y: number }[]; // for trail rendering
}

export interface Resource {
  id: string;
  x: number;
  y: number;
  energy: number;
  maxEnergy: number;
  type: 'biomass' | 'mineral' | 'crystal';
}

export interface SimulationConfig {
  width: number;
  height: number;
  initialOrganisms: number;
  initialResources: number;
  resourceSpawnRate: number; // resources spawned per 100 ticks
  mutationRate: number;
  temperature: number; // 10 to 40 C
  toxicity: number;    // 0 to 100 %
  gravity: number;     // 0 to 2 (affects drift)
  dayNightCycle: boolean;
  speed: number;       // 1, 2, 5, 10
  isRunning: boolean;
}

export interface SimulationStats {
  timeStep: number;
  totalPopulation: number;
  speciesBreakdown: Record<SpeciesType, number>;
  averageEnergy: number;
  averageAge: number;
  totalResources: number;
  ecosystemHealth: number; // 0-100
  history: {
    timeStep: number;
    population: number;
    resources: number;
    health: number;
    species: Record<SpeciesType, number>;
  }[];
}

export interface SimulationLog {
  id: string;
  timestamp: string;
  timeStep: number;
  type: 'birth' | 'death' | 'evolution' | 'milestone' | 'warning';
  message: string;
}

export type ActiveTab = 'dashboard' | 'ecosystem' | 'organisms' | 'lab' | 'analytics';
