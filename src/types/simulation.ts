export type SpeciesType = 'Photovore Alpha' | 'Omnivore Beta' | 'Apex Carnivore' | 'Drifter Stalker';

export interface Genome {
  aggression: number;   // 0 to 1 (carnivore/forager tendency)
  speed: number;        // 0.5 to 2.5
  metabolism: number;   // energy consumption rate 0.5 to 2.0
  size: number;         // radius 4 to 18
  perception: number;   // vision/hearing range 50 to 300
  mutationRate: number; // 0.01 to 0.25
}

export interface OrganismTraits {
  turnRate: number;     // individual steering variance (0.15 to 0.65)
  foragingBias: number; // resource attraction strength (0.7 to 1.4)
  curiosity: number;    // exploration tendency (0.5 to 1.5)
  efficiency: number;   // metabolic efficiency multiplier (0.8 to 1.25)
}

export interface Organism {
  id: string;
  name: string;
  species: SpeciesType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  direction: number;    // heading in radians (-PI to PI)
  speed: number;        // current movement speed (units/tick)
  wanderAngle: number;  // persistent wander state for smooth independent movement
  energy: number;
  maxEnergy: number;
  health: number;       // 0 to 100
  age: number;          // ticks
  maxAge: number;       // lifespan limit in ticks
  generation: number;
  parentId?: string;
  color: string;
  genome: Genome;
  traits: OrganismTraits;
  state: 'wandering' | 'foraging' | 'hunting' | 'fleeing' | 'reproducing' | 'resting';
  offspringCount: number;
  killsCount: number;
  foodEaten: number;
  pathHistory: { x: number; y: number }[]; // capped trail history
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
  maxPopulation: number;
  maxResources: number;
  resourceSpawnRate: number; // resources spawned per 100 ticks
  mutationRate: number;
  temperature: number;       // 10 to 45 C
  toxicity: number;          // 0 to 100 %
  gravity: number;           // 0 to 2 (affects drift & metabolic cost)
  dayNightCycle: boolean;
  speed: number;             // 1, 2, 5, 10
  isRunning: boolean;
}

export interface SimulationStats {
  timeStep: number;
  totalPopulation: number;
  totalCreated: number;
  totalLost: number;
  speciesBreakdown: Record<SpeciesType, number>;
  averageEnergy: number;
  averageAge: number;
  averageLifespan: number;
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
