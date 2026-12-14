export type SpeciesType = 'Photovore Alpha' | 'Omnivore Beta' | 'Apex Carnivore' | 'Drifter Stalker';

export type BehaviourState = 'EXPLORING' | 'SEEKING FOOD' | 'CONSUMING' | 'RESTING' | 'AVOIDING';

export type SurvivalStatus = 'Thriving' | 'Stable' | 'Hungry' | 'Critical' | 'Aging';

export type ResourcePreference = 'Biomass' | 'Mineral' | 'Crystal' | 'Opportunist';

export type MutationMode = 'none' | 'minor' | 'moderate' | 'high';

export type ResourceDistributionMode = 'uniform' | 'clustered' | 'sparse';

export type GeneticTraitKey =
  | 'movementSpeed'
  | 'energyEfficiency'
  | 'resourceDetectionRadius'
  | 'explorationTendency'
  | 'curiosity'
  | 'environmentalTolerance'
  | 'lifespanPotential'
  | 'reproductionTendency';

export interface GeneticProfile {
  movementSpeed: number;           // 0.55 to 2.40
  energyEfficiency: number;        // 0.65 to 1.45
  resourceDetectionRadius: number; // 75 to 290
  explorationTendency: number;     // 0.05 to 0.98
  curiosity: number;               // 0.05 to 0.98
  environmentalTolerance: number;  // 0.10 to 1.00
  lifespanPotential: number;       // 1200 to 3200 ticks
  reproductionTendency: number;    // 0.15 to 0.95
}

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

export interface PersonalityTraits {
  curiosity: number;           // 0 to 1: influences exploration arc & scanning
  explorationTendency: number; // 0 to 1: tendency to roam vs rest
  resourcePreference: ResourcePreference; // preferred nutrient node type
  movementTendency: number;    // 0 to 1: baseline cruising pace & restlessness
  riskTolerance: number;       // 0 to 1: crowding & hazard tolerance
}

export interface FitnessBreakdown {
  overall: number;          // 0 to 100 context-dependent fitness
  efficiencyScore: number;  // 0 to 100
  toleranceScore: number;   // 0 to 100
  detectionScore: number;   // 0 to 100
  survivalScore: number;    // 0 to 100
  reproductiveScore: number;// 0 to 100
  contextSummary: string;
}

export type CompatibilityStatus = 'Optimal' | 'Adapted' | 'Strained' | 'Incompatible';

export interface PlasticAcclimationState {
  thermalAcclimation: number;     // -3.5 to +3.5 C non-inherited temporary shift
  hydrationConservation: number;  // 0 to 0.16 non-inherited water-saving adjustment
  behavioralResponse: string;     // current temporary environmental response
}

export interface EnvironmentalCompatibility {
  overall: number;                // 0 to 100 realized compatibility (genetic + acclimation)
  geneticAdaptationScore: number; // 0 to 100 pure inherited genetic fit
  plasticityGain: number;         // temporary acclimation contribution (overall - geneticAdaptationScore)
  temperatureScore: number;       // 0 to 100
  waterScore: number;             // 0 to 100
  resourceScore: number;          // 0 to 100
  humidityScore: number;          // 0 to 100
  thermalOptimum: number;         // organism preferred temperature (C)
  waterRequirement: number;       // organism water threshold (%)
  resourceRequirement: number;    // organism metabolic resource demand (0-100%)
  humidityOptimum: number;        // organism preferred humidity (%)
  status: CompatibilityStatus;
}

export interface CompatibilityDistribution {
  optimal: number;
  adapted: number;
  strained: number;
  incompatible: number;
}

export interface AdaptationHistoryPoint {
  timeStep: number;
  averageCompatibility: number;
  averageGeneticAdaptation: number;
  averagePlasticAcclimation: number;
  optimalShare: number;
  incompatibleShare: number;
  avgTemperatureScore: number;
  avgWaterScore: number;
  avgResourceScore: number;
  avgHumidityScore: number;
}

export type TrendDirection = 'rising' | 'falling' | 'stable';

export type EnvironmentalEventType =
  | 'Drought'
  | 'Heatwave'
  | 'Cold Wave'
  | 'Resource Scarcity'
  | 'Increased Humidity'
  | 'Heavy Rainfall';

export type EventLifecyclePhase = 'Onset' | 'Peak' | 'Easing' | 'Recovering' | 'Completed';

export type EventRecoveryOutcome =
  | 'Ongoing'
  | 'Monitoring'
  | 'Recovering'
  | 'Recovered'
  | 'Partial Recovery'
  | 'Depleted'
  | 'Collapsed';

export interface SpeciesEventImpact {
  start: number;
  minDuring: number;
  end: number | null;
  postRecovery: number | null;
  compatSumDuring: number;
  compatSamples: number;
  avgCompatibilityDuring: number;
}

export interface EnvironmentalEvent {
  id: string;
  type: EnvironmentalEventType;
  severity: 'Mild' | 'Moderate' | 'Severe';
  intensity: number; // effective intensity multiplier (e.g. 0.4 - 2.2)
  description: string;
  startTick: number;
  endTick: number | null;
  durationTicks: number;
  remainingTicks: number;
  phase: EventLifecyclePhase;
  tempOffset: number;
  waterOffset: number;
  humidityOffset: number;
  foodMultiplierOffset: number;
  stabilityOffset: number;
  // Ecosystem impact & recovery tracking
  populationAtStart: number;
  populationMinDuring: number;
  populationMaxDuring: number;
  populationAtEnd: number | null;
  populationAfterRecovery: number | null;
  recoveryWindowTicks: number;
  recoveryTicksElapsed: number;
  recoveryEnvironmentProgress: number; // 0 to 100% environmental return toward baseline
  recoveryOutcome: EventRecoveryOutcome;
  speciesImpact: Record<SpeciesType, SpeciesEventImpact>;
  timestamp: string;
}

export interface DynamicEnvironmentState {
  temperature: number;             // °C
  waterAvailability: number;       // 0 to 100%
  foodAvailability: number;        // 0 to 200% (100% = 1.0x baseline)
  humidity: number;                // 0 to 100%
  environmentalStability: number;  // 0 to 100%
  temperatureDelta: number;
  waterDelta: number;
  foodDelta: number;
  humidityDelta: number;
  stabilityDelta: number;
  temperatureTrend: TrendDirection;
  waterTrend: TrendDirection;
  foodTrend: TrendDirection;
  humidityTrend: TrendDirection;
  stabilityTrend: TrendDirection;
  activeEvent: EnvironmentalEvent | null;
  activeRecoveryEvent: EnvironmentalEvent | null;
}

export interface EnvironmentHistoryPoint {
  timeStep: number;
  temperature: number;
  waterAvailability: number;
  foodAvailability: number;
  humidity: number;
  environmentalStability: number;
  eventType: EnvironmentalEventType | null;
}

export interface EnvironmentContextSnapshot {
  effectiveTemperature: number;
  toxicity: number;
  waterAvailability: number;      // 0 to 100
  humidity: number;               // 0 to 100
  foodScarcity: number;           // 0 to 1
  environmentalStability: number; // 0.1 to 1.0
  populationDensity: number;      // 0 to 1+
  selectionIntensity: number;     // 0 to 2.0
  resourceDistribution: ResourceDistributionMode;
}

export interface SelectionEvent {
  id: string;
  organismId: string;
  organismName: string;
  species: SpeciesType;
  generation: number;
  environmentConditions: EnvironmentContextSnapshot;
  fitnessEvaluation: number;
  survivalOutcome: 'Survived' | 'Selected Out' | 'Thriving';
  reproductiveOutcome: 'Reproduced' | 'No Offspring';
  offspringCount: number;
  cause: string;
  tick: number;
  timestamp: string;
}

export interface GenerationSelectionStats {
  generation: number;
  populationBeforeSelection: number;
  populationAfterSelection: number;
  deceasedCount: number;
  survivalRate: number;          // 0 to 100%
  reproductiveSuccessCount: number; // total offspring produced by this gen
  reproducersCount: number;      // unique organisms in this gen that reproduced
  reproductiveSuccessRate: number; // % of this gen that reproduced
  averageFitness: number;        // 0 to 100
  averageCompatibility: number;  // 0 to 100
  averageGeneticAdaptation: number; // 0 to 100 pure inherited adaptation
  averageMovementSpeed: number;
  averageEnergyEfficiency: number;
  averageEnvironmentalTolerance: number;
  averageDetectionRadius: number;
  geneticDiversity: number;      // 0 to 100
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
}

export interface LineageNode {
  id: string;
  name: string;
  species: SpeciesType;
  generation: number;
  parentIds: [string, string] | null;
  offspringIds: string[];
  birthTick: number;
  birthTimestamp: string;
  alive: boolean;
}

export interface MutationEvent {
  id: string;
  organismId: string;
  organismName: string;
  species: SpeciesType;
  generation: number;
  parentIds: [string, string];
  parentNames: [string, string];
  trait: GeneticTraitKey;
  traitLabel: string;
  previousValue: number;
  newValue: number;
  magnitude: number;      // absolute numerical difference |new - prev|
  percentChange: number;  // signed percentage change relative to previousValue
  normalizedMagnitude: number; // magnitude as % of trait range (0-100)
  tick: number;
  timestamp: string;
}

export interface BirthRecord {
  id: string;
  offspringId: string;
  offspringName: string;
  species: SpeciesType;
  generation: number;
  parentIds: [string, string];
  parentNames: [string, string];
  tick: number;
  timestamp: string;
  parentATraits: GeneticProfile;
  parentBTraits: GeneticProfile;
  inheritedTraits: GeneticProfile;
  offspringTraits: GeneticProfile;
  mutatedTraits: GeneticTraitKey[];
  mutationCount: number;
  parentAverageTraits: {
    movementSpeed: number;
    energyEfficiency: number;
    resourceDetectionRadius: number;
    environmentalTolerance: number;
    lifespanPotential: number;
  };
}

export interface Organism {
  id: string;
  geneticId: string;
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
  maturityAge: number;  // minimum age before reproduction
  reproductionCooldown: number; // ticks remaining before next reproduction
  generation: number;   // 0 for initial population
  parentId?: string;
  parentIds: [string, string] | null;
  offspringIds: string[];
  birthTick: number;
  birthTimestamp: string;
  color: string;
  genome: Genome;
  geneticProfile: GeneticProfile;
  inheritedProfile: GeneticProfile; // pre-mutation inherited values for comparison
  mutatedTraits: GeneticTraitKey[];
  mutationCount: number;
  traits: OrganismTraits;
  personality: PersonalityTraits;
  fitnessScore: number;            // 0 to 100 live context-dependent fitness
  fitnessBreakdown: FitnessBreakdown;
  acclimation: PlasticAcclimationState;
  compatibility: EnvironmentalCompatibility;
  state: BehaviourState;
  stateTicks: number;         // ticks spent in current state
  currentActivity: string;    // live description of current autonomous action
  survivalStatus: SurvivalStatus;
  targetResourceId?: string;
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
  resourceSpawnRate: number;       // resources spawned per 100 ticks
  foodAvailability: number;        // 0.2 to 2.0 multiplier on food abundance
  resourceDistribution: ResourceDistributionMode; // 'uniform' | 'clustered' | 'sparse'
  reproductionProbability: number; // 0.05 to 1.0
  mutationRate: number;            // legacy/per-trait mutation probability (0 to 1)
  mutationProbability: number;     // 0 to 1 per-trait mutation probability
  mutationStrength: number;        // 0.02 to 0.50 fraction of trait span
  mutationMode: MutationMode;      // 'none' | 'minor' | 'moderate' | 'high'
  randomSeed: string;              // optional seed for reproducible experiments
  temperature: number;             // 10 to 45 C
  temperatureVariation: number;    // 0 to 15 C oscillation amplitude
  baseWaterAvailability: number;   // 10 to 100 %
  baseHumidity: number;            // 10 to 95 %
  environmentalStability: number;  // 0.1 to 1.0 (1.0 = highly stable)
  eventIntensity: number;          // 0.4 to 2.0 disturbance intensity multiplier
  eventDuration: number;           // 60 to 240 ticks baseline disturbance duration
  eventFrequency: number;          // 0.0 to 2.0 event occurrence frequency multiplier
  populationDensityLimit: number;  // 0.3 to 2.0 crowding sensitivity multiplier
  selectionIntensity: number;      // 0.0 to 2.0 natural selection pressure intensity
  toxicity: number;                // 0 to 100 %
  gravity: number;                 // 0 to 2
  dayNightCycle: boolean;
  speed: number;                   // 1, 2, 5, 10
  isRunning: boolean;
}

export interface SimulationStats {
  timeStep: number;
  totalPopulation: number;
  totalCreated: number;
  totalBirths: number;
  totalLost: number;
  reproductionRate: number; // births per 100 ticks
  maxGeneration: number;
  generationBreakdown: Record<number, number>;
  totalMutations: number;
  mutationFrequency: number; // avg mutations per birth
  averageMutationMagnitude: number; // avg % of trait span
  mutationsByTrait: Record<GeneticTraitKey, number>;
  mutationsPerGeneration: Record<number, number>;
  geneticDiversityIndex: number; // 0 to 100 independent of survival
  averageGeneticTraits: GeneticProfile;
  baselineGeneticTraits: GeneticProfile;
  // Phase 6 Natural Selection Telemetry
  effectiveTemperature: number;
  foodScarcityIndex: number;       // 0 to 100%
  populationDensityRatio: number;  // 0 to 100%
  environmentalStress: number;     // 0 to 100%
  averageFitness: number;          // 0 to 100
  overallSurvivalRate: number;     // 0 to 100%
  reproductiveSuccessRate: number; // % of created/mature organisms that reproduced
  generationSelection: GenerationSelectionStats[];
  // Phase 7.1 Dynamic Environment Telemetry
  environment: DynamicEnvironmentState;
  environmentHistory: EnvironmentHistoryPoint[];
  // Phase 7.2 Environmental Adaptation Telemetry
  averageCompatibility: number;
  averageGeneticAdaptation: number;
  averagePlasticAcclimation: number;
  compatibilityDistribution: CompatibilityDistribution;
  adaptationHistory: AdaptationHistoryPoint[];
  // Phase 7.4 Ecosystem Resilience, Biodiversity & Stability Monitoring
  resilience: ResilienceMonitoringMetrics;
  resilienceHistory: ResilienceHistoryPoint[];
  extinctionHistory: ExtinctionRecord[];
  // Phase 8.1 Evolutionary Intelligence Analytics
  evolution: EvolutionaryIntelligenceData;
  speciesBreakdown: Record<SpeciesType, number>;
  averageEnergy: number;
  averageAge: number;
  averageLifespan: number;
  totalResources: number;
  ecosystemHealth: number; // 0-100 composite derived from stability, biodiversity, compatibility & resilience
  history: {
    timeStep: number;
    population: number;
    resources: number;
    health: number;
    births: number;
    mutations: number;
    diversity: number;
    averageFitness: number;
    survivalRate: number;
    avgMovementSpeed: number;
    avgEnergyEfficiency: number;
    avgEnvironmentalTolerance: number;
    avgDetectionRadius: number;
    species: Record<SpeciesType, number>;
  }[];
}

export type StabilityStatus = 'Stable' | 'Fluctuating' | 'Unstable' | 'Collapsed';

export type SpeciesVulnerabilityStatus =
  | 'Resilient'
  | 'Moderate'
  | 'Vulnerable'
  | 'Critical'
  | 'Extinct';

export interface SpeciesResilienceProfile {
  species: SpeciesType;
  currentCount: number;
  peakCount: number;
  fluctuationCV: number;       // % coefficient of variation across recent window
  avgCompatibility: number;    // 0 to 100
  disturbanceDropPct: number;  // mean % drop during disturbances
  vulnerabilityScore: number;  // 0 to 100 (higher = more vulnerable)
  status: SpeciesVulnerabilityStatus;
  bottlenecked: boolean;       // true when in temporary severe decline but count > 0
  extinct: boolean;
}

export interface ExtinctionRecord {
  id: string;
  species: SpeciesType | 'Total Ecosystem';
  isTotalCollapse: boolean;
  tick: number;
  timestamp: string;
  generationAtExtinction: number;
  peakPopulation: number;
  previousCount: number;
  activeEventType: EnvironmentalEventType | null;
  biodiversityBefore: number;
  biodiversityAfter: number;
  richnessAfter: number;
  biodiversityLoss: number;
  passedThroughDecline: boolean;
  reintroduced: boolean;
  cause: string;
}

export interface ResilienceDisturbanceSummary {
  eventId: string;
  eventType: EnvironmentalEventType;
  severity: 'Mild' | 'Moderate' | 'Severe';
  intensity: number;
  startTick: number;
  endTick: number | null;
  popBefore: number;
  popMinDuring: number;
  popEnd: number | null;
  popPostRecovery: number | null;
  biodiversityBefore: number;
  biodiversityMinDuring: number;
  biodiversityPostRecovery: number | null;
  stabilityBefore: number;
  stabilityMinDuring: number;
  stabilityPostRecovery: number | null;
  resourcesBefore: number;
  resourcesMinDuring: number;
  recoveryTimeTicks: number | null; // ticks from endTick until pop >= 90% of popBefore
  resistanceScore: number;          // 0 to 100
  recoveryScore: number;            // 0 to 100
  resilienceScore: number;          // 0 to 100
}

export interface GenerationBiodiversityPoint {
  generation: number;
  population: number;
  speciesRichness: number;
  shannonIndex: number;
  evenness: number;
  biodiversityIndex: number;
}

export interface ResilienceMonitoringMetrics {
  ecosystemStabilityIndex: number; // 0 to 100
  populationStabilityScore: number; // 0 to 100
  speciesStabilityScore: number;    // 0 to 100
  resourceStabilityScore: number;   // 0 to 100
  populationCV: number;             // %
  stabilityStatus: StabilityStatus;
  instabilityReasons: string[];
  speciesRichness: number;          // 0 to 4 living species
  initialSpeciesRichness: number;
  speciesDiversityLoss: number;     // initialRichness - currentRichness (>=0)
  shannonIndex: number;             // H' = -sum(p_i ln p_i)
  simpsonDiversity: number;         // 1 - sum(p_i^2)
  evenness: number;                 // J' = H' / ln(S)
  biodiversityIndex: number;        // 0 to 100 normalized H'/ln(S_max)
  ecosystemResilienceIndex: number; // 0 to 100
  meanRecoveryTimeTicks: number | null;
  completedDisturbanceCount: number;
  temporaryDeclinesActive: number;
  extinctionCount: number;
  speciesProfiles: SpeciesResilienceProfile[];
  generationBiodiversity: GenerationBiodiversityPoint[];
  disturbanceResilience: ResilienceDisturbanceSummary[];
}

export interface ResilienceHistoryPoint {
  timeStep: number;
  stabilityIndex: number;
  biodiversityIndex: number;
  resilienceIndex: number;
  speciesRichness: number;
  populationCV: number;
}

export type EvolutionaryMilestoneCategory =
  | 'generation'
  | 'mutation'
  | 'trait-shift'
  | 'diversity'
  | 'extinction';

export interface EvolutionaryMilestone {
  id: string;
  tick: number;
  generation: number;
  category: EvolutionaryMilestoneCategory;
  species: SpeciesType | 'Biosphere';
  title: string;
  description: string;
  metricBadge: string;
  evidenceType: 'Observed Event' | 'Observed Correlation';
}

export interface GenerationEvolutionSnapshot {
  generation: number;
  firstObservedTick: number;
  totalEntered: number;
  livingCount: number;
  birthsInGen: number;
  mutationEventsCount: number;
  significantMutationCount: number;
  mutationRatePerBirth: number;
  meanTraits: GeneticProfile;
  stdTraits: GeneticProfile;
  geneticDiversity: number;
  averageFitness: number;
  averageCompatibility: number;
}

export type TraitSelectionPattern =
  | 'Directional (+)'
  | 'Directional (-)'
  | 'Stabilizing'
  | 'Diversifying'
  | 'Drift / Stable';

export interface TraitEvolutionStats {
  trait: GeneticTraitKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  baselineMean: number;
  currentMean: number;
  baselineStd: number;
  currentStd: number;
  variabilityChangePct: number;
  meanShiftPercentOfSpan: number;
  lowBandShare: number;
  midBandShare: number;
  highBandShare: number;
  baselineHighBandShare: number;
  highBandShiftPct: number;
  selectionPattern: TraitSelectionPattern;
  timeCorrelationR: number | null;
}

export interface SpeciesEvolutionComparison {
  species: SpeciesType;
  livingCount: number;
  totalCreated: number;
  birthsCount: number;
  deathsCount: number;
  reproducersCount: number;
  reproductiveSuccessRate: number;
  maxGeneration: number;
  avgGeneration: number;
  averageFitness: number;
  averageCompatibility: number;
  averageGeneticAdaptation: number;
  mutationCount: number;
  significantMutationCount: number;
  baselineTraits: GeneticProfile;
  currentTraits: GeneticProfile;
  traitDeltasPercentOfSpan: Record<GeneticTraitKey, number>;
}

export interface EvolutionaryTrendInsight {
  id: string;
  type:
    | 'directional-shift'
    | 'variability-change'
    | 'diversity-shift'
    | 'outlier-mutation'
    | 'species-divergence';
  title: string;
  summary: string;
  correlationR: number | null;
  evidenceCaveat: string;
}

export interface EvolutionaryIntelligenceData {
  timeline: EvolutionaryMilestone[];
  generations: GenerationEvolutionSnapshot[];
  traitAnalytics: TraitEvolutionStats[];
  speciesComparison: SpeciesEvolutionComparison[];
  trends: EvolutionaryTrendInsight[];
  significantMutationCount: number;
  totalObservedGenerations: number;
  meanMutationRatePerBirth: number;
}

export type ExperimentStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface ExperimentParameterDiff {
  key: keyof SimulationConfig;
  label: string;
  controlValue: string;
  experimentalValue: string;
}

export interface ExperimentTimePoint {
  tick: number;
  population: number;
  resources: number;
  biodiversityIndex: number;
  shannonIndex: number;
  speciesRichness: number;
  stabilityIndex: number;
  geneticDiversity: number;
  averageFitness: number;
  averageCompatibility: number;
  totalBirths: number;
  totalMutations: number;
  mutationFrequency: number;
  maxGeneration: number;
  species: Record<SpeciesType, number>;
}

export interface ExperimentSpeciesOutcome {
  species: SpeciesType;
  initialCount: number;
  finalCount: number;
  survivalRatePct: number;
  totalCreated: number;
  birthsCount: number;
  reproductiveSuccessRate: number;
  averageFitness: number;
  averageCompatibility: number;
  extinct: boolean;
}

export interface ExperimentTraitComparison {
  trait: GeneticTraitKey;
  label: string;
  unit: string;
  controlMean: number;
  controlStd: number;
  experimentalMean: number;
  experimentalStd: number;
  meanDifference: number;
  differencePercentOfSpan: number;
  controlLowShare: number;
  controlMidShare: number;
  controlHighShare: number;
  experimentalLowShare: number;
  experimentalMidShare: number;
  experimentalHighShare: number;
}

export interface ExperimentGroupSummary {
  groupLabel: 'Control' | 'Experimental';
  tick: number;
  initialPopulation: number;
  finalPopulation: number;
  peakPopulation: number;
  meanPopulation: number;
  netGrowthPct: number;
  totalBirths: number;
  totalLost: number;
  maxGeneration: number;
  totalMutations: number;
  significantMutations: number;
  mutationFrequency: number;
  averageMutationMagnitude: number;
  mutationsByTrait: Record<GeneticTraitKey, number>;
  speciesRichness: number;
  biodiversityIndex: number;
  shannonIndex: number;
  geneticDiversityIndex: number;
  ecosystemStabilityIndex: number;
  meanStabilityIndex: number;
  populationCV: number;
  ecosystemResilienceIndex: number;
  ecosystemHealth: number;
  averageFitness: number;
  averageCompatibility: number;
  extinctionCount: number;
  speciesOutcomes: ExperimentSpeciesOutcome[];
  timeSeries: ExperimentTimePoint[];
}

export interface ExperimentDifferenceFinding {
  id: string;
  metric: string;
  controlValue: string;
  experimentalValue: string;
  deltaLabel: string;
  direction: 'higher' | 'lower' | 'equal';
  interpretation: string;
}

export interface ExperimentComparisonOutcome {
  currentTick: number;
  durationTicks: number;
  control: ExperimentGroupSummary;
  experimental: ExperimentGroupSummary;
  traitComparisons: ExperimentTraitComparison[];
  observedDifferences: ExperimentDifferenceFinding[];
  methodologyNote: string;
}

export interface ExperimentSetupInput {
  name: string;
  description: string;
  durationTicks: number;
  randomSeed: string;
  sharedSeed: boolean;
  experimentalSeedOverride?: string;
  controlConfig: SimulationConfig;
  experimentalConfig: SimulationConfig;
}

export interface ExperimentRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  completedAt: string | null;
  status: ExperimentStatus;
  durationTicks: number;
  randomSeed: string;
  experimentalSeed: string;
  controlConfig: SimulationConfig;
  experimentalConfig: SimulationConfig;
  parameterDiffs: ExperimentParameterDiff[];
  outcome: ExperimentComparisonOutcome;
}

export interface SimulationLog {
  id: string;
  timestamp: string;
  timeStep: number;
  type: 'birth' | 'death' | 'evolution' | 'selection' | 'environment' | 'milestone' | 'warning';
  message: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'ecosystem'
  | 'environment'
  | 'organisms'
  | 'lab'
  | 'analytics'
  | 'evolution'
  | 'experiments';
