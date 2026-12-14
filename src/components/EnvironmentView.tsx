import React from 'react';
import {
  AdaptationHistoryPoint,
  EnvironmentalEvent,
  EnvironmentalEventType,
  EventRecoveryOutcome,
  EnvironmentHistoryPoint,
  SimulationConfig,
  SimulationStats,
  SpeciesType,
  TrendDirection,
} from '../types/simulation';
import {
  Thermometer,
  Droplets,
  Sprout,
  Wind,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  CloudLightning,
  Clock,
  Activity,
  Dna,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { ALL_EVENT_TYPES } from '../simulation/environment';

interface EnvironmentViewProps {
  stats: SimulationStats;
  environmentalEvents: EnvironmentalEvent[];
  config: SimulationConfig;
  setConfig?: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  onTriggerEvent?: (type: EnvironmentalEventType) => void;
}

const SPECIES_LABELS: { key: SpeciesType; short: string; color: string }[] = [
  { key: 'Photovore Alpha', short: 'Photovore', color: 'text-emerald-300' },
  { key: 'Omnivore Beta', short: 'Omnivore', color: 'text-cyan-300' },
  { key: 'Apex Carnivore', short: 'Apex', color: 'text-red-300' },
  { key: 'Drifter Stalker', short: 'Drifter', color: 'text-purple-300' },
];

function getTrendBadge(trend: TrendDirection, delta: number, unit: string) {
  const formattedDelta = `${delta > 0 ? '+' : ''}${delta.toFixed(1)}${unit}`;
  if (trend === 'rising') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
        <TrendingUp className="w-3 h-3" />
        Rising ({formattedDelta})
      </span>
    );
  }
  if (trend === 'falling') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-amber-500/15 border border-amber-500/30 text-amber-300">
        <TrendingDown className="w-3 h-3" />
        Falling ({formattedDelta})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-800/80 border border-slate-700 text-slate-300">
      <Minus className="w-3 h-3" />
      Steady ({formattedDelta})
    </span>
  );
}

function getEventAccent(type: EnvironmentalEventType): {
  border: string;
  bg: string;
  text: string;
  badge: string;
} {
  switch (type) {
    case 'Heavy Rainfall':
      return {
        border: 'border-cyan-500/40',
        bg: 'bg-cyan-500/10',
        text: 'text-cyan-300',
        badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      };
    case 'Increased Humidity':
      return {
        border: 'border-emerald-500/40',
        bg: 'bg-emerald-500/10',
        text: 'text-emerald-300',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      };
    case 'Cold Wave':
      return {
        border: 'border-blue-500/40',
        bg: 'bg-blue-500/10',
        text: 'text-blue-300',
        badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      };
    case 'Heatwave':
    case 'Drought':
      return {
        border: 'border-amber-500/45',
        bg: 'bg-amber-500/10',
        text: 'text-amber-300',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      };
    case 'Resource Scarcity':
      return {
        border: 'border-purple-500/40',
        bg: 'bg-purple-500/10',
        text: 'text-purple-300',
        badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      };
  }
}

function getRecoveryBadgeStyle(outcome: EventRecoveryOutcome): string {
  switch (outcome) {
    case 'Recovered':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'Partial Recovery':
    case 'Recovering':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35';
    case 'Monitoring':
    case 'Ongoing':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case 'Depleted':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/35';
    case 'Collapsed':
      return 'bg-red-500/15 text-red-300 border-red-500/35';
  }
}

function buildPolylineGeneric<T>(
  points: T[],
  getValue: (p: T) => number,
  minVal: number,
  maxVal: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): string {
  if (points.length === 0) return '';
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const span = Math.max(1, maxVal - minVal);
  return points
    .map((pt, idx) => {
      const x =
        points.length === 1
          ? padX + innerW / 2
          : padX + (idx / (points.length - 1)) * innerW;
      const clamped = Math.max(minVal, Math.min(maxVal, getValue(pt)));
      const y = padY + innerH - ((clamped - minVal) / span) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildPolyline(
  points: EnvironmentHistoryPoint[],
  getValue: (p: EnvironmentHistoryPoint) => number,
  minVal: number,
  maxVal: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): string {
  return buildPolylineGeneric(points, getValue, minVal, maxVal, width, height, padX, padY);
}

export const EnvironmentView: React.FC<EnvironmentViewProps> = ({
  stats,
  environmentalEvents,
  config,
  setConfig,
  onTriggerEvent,
}) => {
  const env = stats.environment;
  const history = stats.environmentHistory;
  const activeEvent = env.activeEvent;
  const activeRecoveryEvent = env.activeRecoveryEvent;

  const tempPercent = Math.max(0, Math.min(100, ((env.temperature + 5) / 60) * 100));
  const foodBarPercent = Math.max(0, Math.min(100, (env.foodAvailability / 200) * 100));

  const chartW = 540;
  const chartH = 190;
  const padX = 36;
  const padY = 18;

  const waterLine = buildPolyline(history, p => p.waterAvailability, 0, 100, chartW, chartH, padX, padY);
  const humidityLine = buildPolyline(history, p => p.humidity, 0, 100, chartW, chartH, padX, padY);
  const stabilityLine = buildPolyline(history, p => p.environmentalStability, 0, 100, chartW, chartH, padX, padY);

  const tempLine = buildPolyline(history, p => p.temperature, -5, 55, chartW, chartH, padX, padY);
  const foodLine = buildPolyline(history, p => p.foodAvailability, 20, 200, chartW, chartH, padX, padY);

  const adaptHistory: AdaptationHistoryPoint[] = stats.adaptationHistory || [];
  const compatLine = buildPolylineGeneric(adaptHistory, p => p.averageCompatibility, 0, 100, chartW, chartH, padX, padY);
  const geneticAdaptLine = buildPolylineGeneric(adaptHistory, p => p.averageGeneticAdaptation, 0, 100, chartW, chartH, padX, padY);
  const optimalShareLine = buildPolylineGeneric(adaptHistory, p => p.optimalShare, 0, 100, chartW, chartH, padX, padY);
  const latestAdapt = adaptHistory[adaptHistory.length - 1];
  const dist = stats.compatibilityDistribution;
  const distTotal = Math.max(1, dist.optimal + dist.adapted + dist.strained + dist.incompatible);

  const eventProgressPct = activeEvent
    ? Math.round(
        ((activeEvent.durationTicks - activeEvent.remainingTicks) /
          Math.max(1, activeEvent.durationTicks)) *
          100
      )
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Header Panel */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono">
            <CloudLightning className="w-3.5 h-3.5" />
            DYNAMIC BIOSPHERE TELEMETRY
          </div>
          <h1 className="text-2xl font-bold text-white">Environmental Dynamics Monitor</h1>
          <p className="text-xs text-slate-400">
            Continuous atmospheric cycles, ecological coupling, and occasional climate events shaping organism survival and selection.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto font-mono text-xs">
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] text-slate-500 uppercase">Sim Tick</div>
            <div className="text-base font-bold text-white mt-0.5">#{stats.timeStep}</div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] text-slate-500 uppercase">Env Stress</div>
            <div
              className={`text-base font-bold mt-0.5 ${
                stats.environmentalStress > 55
                  ? 'text-red-400'
                  : stats.environmentalStress > 30
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {stats.environmentalStress}%
            </div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] text-slate-500 uppercase">Scarcity</div>
            <div className="text-base font-bold text-cyan-300 mt-0.5">{stats.foodScarcityIndex}%</div>
          </div>
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] text-slate-500 uppercase">Biome Health</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{stats.ecosystemHealth}%</div>
          </div>
        </div>
      </div>

      {/* Active Environmental Event / Post-Event Recovery Banner */}
      {activeEvent ? (
        (() => {
          const accent = getEventAccent(activeEvent.type);
          const popDelta = stats.totalPopulation - activeEvent.populationAtStart;
          return (
            <div className={`rounded-2xl border p-5 ${accent.border} ${accent.bg} space-y-3`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`p-2.5 rounded-xl border ${accent.badge}`}>
                    <CloudLightning className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-sm font-bold ${accent.text}`}>
                        ACTIVE EVENT: {activeEvent.type}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border uppercase ${accent.badge}`}>
                        {activeEvent.severity} ({activeEvent.intensity.toFixed(2)}x)
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono border bg-[#090d16]/70 border-slate-700 text-slate-200 uppercase">
                        Phase: {activeEvent.phase}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Started Tick #{activeEvent.startTick}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{activeEvent.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 font-mono text-xs shrink-0">
                  <div className="text-right">
                    <div className="text-slate-400 text-[10px] uppercase">Pop Impact</div>
                    <div className={`font-bold ${popDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {activeEvent.populationAtStart} → {stats.totalPopulation} ({popDelta >= 0 ? '+' : ''}{popDelta})
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 text-[10px] uppercase">Remaining</div>
                    <div className="text-white font-bold">
                      {activeEvent.remainingTicks} / {activeEvent.durationTicks} ticks
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
                <div className="bg-[#090d16]/75 border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span className="text-slate-400">Temp Peak</span>
                  <span className="text-white">
                    {activeEvent.tempOffset >= 0 ? '+' : ''}
                    {activeEvent.tempOffset}°C
                  </span>
                </div>
                <div className="bg-[#090d16]/75 border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span className="text-slate-400">Water Peak</span>
                  <span className="text-white">
                    {activeEvent.waterOffset >= 0 ? '+' : ''}
                    {activeEvent.waterOffset}%
                  </span>
                </div>
                <div className="bg-[#090d16]/75 border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span className="text-slate-400">Humidity Peak</span>
                  <span className="text-white">
                    {activeEvent.humidityOffset >= 0 ? '+' : ''}
                    {activeEvent.humidityOffset}%
                  </span>
                </div>
                <div className="bg-[#090d16]/75 border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span className="text-slate-400">Food Peak</span>
                  <span className="text-white">
                    {activeEvent.foodMultiplierOffset >= 0 ? '+' : ''}
                    {Math.round(activeEvent.foodMultiplierOffset * 100)}%
                  </span>
                </div>
                <div className="bg-[#090d16]/75 border border-[#1e293b] rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span className="text-slate-400">Stability Peak</span>
                  <span className="text-white">
                    {activeEvent.stabilityOffset >= 0 ? '+' : ''}
                    {activeEvent.stabilityOffset}%
                  </span>
                </div>
              </div>

              <div className="w-full bg-[#090d16]/80 rounded-full h-1.5 overflow-hidden border border-[#1e293b]">
                <div
                  className="h-full bg-current transition-all duration-300"
                  style={{ width: `${eventProgressPct}%`, color: 'inherit' }}
                />
              </div>
            </div>
          );
        })()
      ) : activeRecoveryEvent ? (
        <div className="bg-[#0e1526] border border-cyan-500/35 rounded-2xl p-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-cyan-300">
                    POST-EVENT RECOVERY: {activeRecoveryEvent.type}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border uppercase ${getRecoveryBadgeStyle(
                      activeRecoveryEvent.recoveryOutcome
                    )}`}
                  >
                    {activeRecoveryEvent.recoveryOutcome}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Window {activeRecoveryEvent.recoveryTicksElapsed} / {activeRecoveryEvent.recoveryWindowTicks} ticks
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Environmental parameters are gradually relaxing toward equilibrium while population recovery is monitored.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs shrink-0">
              <div className="text-right">
                <div className="text-slate-400 text-[10px] uppercase">Env Restored</div>
                <div className="text-cyan-300 font-bold">
                  {activeRecoveryEvent.recoveryEnvironmentProgress}%
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-400 text-[10px] uppercase">Pop Trajectory</div>
                <div className="text-white font-bold">
                  {activeRecoveryEvent.populationAtStart} → {activeRecoveryEvent.populationAtEnd ?? stats.totalPopulation} → {stats.totalPopulation}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full bg-[#090d16] rounded-full h-1.5 overflow-hidden border border-[#1e293b]">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${activeRecoveryEvent.recoveryEnvironmentProgress}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-mono font-semibold text-emerald-300 uppercase">
                Atmospheric Equilibrium — Gradual Harmonic Drift Active
              </div>
              <div className="text-xs text-slate-400">
                No extreme disturbance currently active. Conditions oscillate smoothly around configured baselines ({config.temperature}°C, {config.baseWaterAvailability}% water, {config.baseHumidity}% humidity).
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#090d16] border border-[#1e293b] text-[11px] font-mono text-slate-300 shrink-0">
            Events Logged: {environmentalEvents.length}
          </span>
        </div>
      )}

      {/* Disturbance Simulation Controls */}
      {(onTriggerEvent || setConfig) && (
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">Disturbance Configuration & Trigger Lab</h2>
              <span className="text-[11px] font-mono text-slate-400">
                • Gradual onset, peak, and post-event recovery
              </span>
            </div>

            {setConfig && (
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
                <label className="flex items-center gap-2 text-slate-300">
                  <span>Intensity:</span>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={config.eventIntensity}
                    onChange={(e) =>
                      setConfig(c => ({ ...c, eventIntensity: Number(e.target.value) }))
                    }
                    className="w-24 accent-amber-400 bg-slate-800 rounded h-1.5"
                  />
                  <span className="text-amber-300 font-bold w-10">
                    {config.eventIntensity.toFixed(1)}x
                  </span>
                </label>

                <label className="flex items-center gap-2 text-slate-300">
                  <span>Duration:</span>
                  <input
                    type="range"
                    min="60"
                    max="240"
                    step="15"
                    value={config.eventDuration}
                    onChange={(e) =>
                      setConfig(c => ({ ...c, eventDuration: Number(e.target.value) }))
                    }
                    className="w-24 accent-cyan-400 bg-slate-800 rounded h-1.5"
                  />
                  <span className="text-cyan-300 font-bold w-10">{config.eventDuration}t</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300">
                  <span>Freq:</span>
                  <input
                    type="range"
                    min="0"
                    max="2.0"
                    step="0.2"
                    value={config.eventFrequency}
                    onChange={(e) =>
                      setConfig(c => ({ ...c, eventFrequency: Number(e.target.value) }))
                    }
                    className="w-20 accent-emerald-400 bg-slate-800 rounded h-1.5"
                  />
                  <span className="text-emerald-300 font-bold w-10">
                    {config.eventFrequency.toFixed(1)}x
                  </span>
                </label>
              </div>
            )}
          </div>

          {onTriggerEvent && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-xs">
              {ALL_EVENT_TYPES.map((type) => {
                const accent = getEventAccent(type);
                const isRunningThis = activeEvent?.type === type;
                return (
                  <button
                    key={type}
                    onClick={() => onTriggerEvent(type)}
                    className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      isRunningThis
                        ? `${accent.bg} ${accent.border} ${accent.text} font-bold`
                        : 'bg-[#090d16] border-[#1e293b] text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    <div className="text-[11px] font-semibold truncate">{type}</div>
                    <div className="text-[10px] text-slate-500">
                      {isRunningThis ? 'Active now' : 'Initiate smoothly'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5 Core Environmental Parameters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Temperature */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Temperature</span>
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Thermometer className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {env.temperature.toFixed(1)}°C
            </span>
            <span className="text-[11px] font-mono text-slate-500">Base {config.temperature}°C</span>
          </div>
          <div>{getTrendBadge(env.temperatureTrend, env.temperatureDelta, '°C')}</div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                env.temperature > 32
                  ? 'bg-red-500'
                  : env.temperature < 14
                  ? 'bg-blue-400'
                  : 'bg-amber-400'
              }`}
              style={{ width: `${tempPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Drives thermal metabolic cost, evaporation rate, and tolerance selection pressure.
          </p>
        </div>

        {/* Water Availability */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Water Availability</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Droplets className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {env.waterAvailability.toFixed(1)}%
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              Base {config.baseWaterAvailability}%
            </span>
          </div>
          <div>{getTrendBadge(env.waterTrend, env.waterDelta, '%')}</div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                env.waterAvailability < 35 ? 'bg-amber-500' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, env.waterAvailability))}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Sustains hydration and primary resource growth; depletion triggers dehydration stress.
          </p>
        </div>

        {/* Food/Resource Availability */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Food Availability</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sprout className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {env.foodAvailability.toFixed(1)}%
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              Base {Math.round(config.foodAvailability * 100)}%
            </span>
          </div>
          <div>{getTrendBadge(env.foodTrend, env.foodDelta, '%')}</div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${foodBarPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Modulates periodic biomass, mineral, and crystal node spawn rates across sectors.
          </p>
        </div>

        {/* Humidity */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Humidity</span>
            <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <Wind className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {env.humidity.toFixed(1)}%
            </span>
            <span className="text-[11px] font-mono text-slate-500">Base {config.baseHumidity}%</span>
          </div>
          <div>{getTrendBadge(env.humidityTrend, env.humidityDelta, '%')}</div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className="h-full rounded-full bg-blue-400 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, env.humidity))}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Coupled with surface water and heat; arid drops increase metabolic energy expenditure.
          </p>
        </div>

        {/* Environmental Stability */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase">Env Stability</span>
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {env.environmentalStability.toFixed(1)}%
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              Base {Math.round(config.environmentalStability * 100)}%
            </span>
          </div>
          <div>{getTrendBadge(env.stabilityTrend, env.stabilityDelta, '%')}</div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className="h-full rounded-full bg-purple-400 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, env.environmentalStability))}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Lower stability widens atmospheric drift amplitudes and triggers events more often.
          </p>
        </div>
      </div>

      {/* Environmental Trends Over Time */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Water, Humidity, Stability */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Hydrology & Atmospheric Stability Trends
              </h2>
              <p className="text-[11px] text-slate-400">
                Sampled every 15 ticks ({history.length} checkpoints)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Water
              </span>
              <span className="flex items-center gap-1.5 text-blue-300">
                <span className="w-2.5 h-0.5 bg-blue-400 inline-block" /> Humidity
              </span>
              <span className="flex items-center gap-1.5 text-purple-300">
                <span className="w-2.5 h-0.5 bg-purple-400 inline-block" /> Stability
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48 overflow-visible">
              {[0, 25, 50, 75, 100].map(val => {
                const y = padY + (chartH - padY * 2) * (1 - val / 100);
                return (
                  <g key={val}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-500 text-[9px] font-mono"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {history.length >= 2 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    points={waterLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    points={humidityLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#a78bfa"
                    strokeWidth="2"
                    strokeDasharray="4 2"
                    strokeLinejoin="round"
                    points={stabilityLine}
                  />
                </>
              )}

              {/* Event marker ticks */}
              {history.length >= 2 &&
                history.map((pt, idx) => {
                  if (!pt.eventType) return null;
                  const x = padX + (idx / (history.length - 1)) * (chartW - padX * 2);
                  return (
                    <line
                      key={`${pt.timeStep}-${idx}`}
                      x1={x}
                      y1={padY}
                      x2={x}
                      y2={chartH - padY}
                      stroke="rgba(245, 158, 11, 0.25)"
                      strokeWidth="1.5"
                    />
                  );
                })}
            </svg>
            <div className="flex justify-between text-[10px] font-mono text-slate-500 px-2 mt-1">
              <span>Tick #{history[0]?.timeStep ?? 0}</span>
              <span>
                {history.length < 2
                  ? 'Collecting initial time-series points...'
                  : 'Amber vertical bands denote active event ticks'}
              </span>
              <span>Tick #{history[history.length - 1]?.timeStep ?? stats.timeStep}</span>
            </div>
          </div>
        </div>

        {/* Chart 2: Temperature & Food Availability */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Thermal Oscillation & Food Availability Trends
              </h2>
              <p className="text-[11px] text-slate-400">
                Temperature (°C, left axis) vs Resource Output (%, right scale)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-amber-300">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Temp ({env.temperature.toFixed(1)}°C)
              </span>
              <span className="flex items-center gap-1.5 text-emerald-300">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Food ({env.foodAvailability.toFixed(0)}%)
              </span>
            </div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48 overflow-visible">
              {[0, 0.25, 0.5, 0.75, 1].map(frac => {
                const y = padY + (chartH - padY * 2) * (1 - frac);
                const tempLabel = Math.round(-5 + frac * 60);
                const foodLabel = Math.round(20 + frac * 180);
                return (
                  <g key={frac}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-amber-400/75 text-[9px] font-mono"
                    >
                      {tempLabel}°C
                    </text>
                    <text
                      x={chartW - padX + 6}
                      y={y + 3}
                      textAnchor="start"
                      className="fill-emerald-400/75 text-[9px] font-mono"
                    >
                      {foodLabel}%
                    </text>
                  </g>
                );
              })}

              {history.length >= 2 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    points={tempLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    points={foodLine}
                  />
                </>
              )}
            </svg>
            <div className="flex justify-between text-[10px] font-mono text-slate-500 px-2 mt-1">
              <span>Tick #{history[0]?.timeStep ?? 0}</span>
              <span>Coupled thermal-hydration response</span>
              <span>Tick #{history[history.length - 1]?.timeStep ?? stats.timeStep}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Population Environmental Adaptation & Compatibility Telemetry */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-emerald-400" />
              Population Environmental Adaptation & Compatibility
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tracks trait-based organism compatibility across temperature, water, resources, and humidity — separating inherited genetic fit from temporary plastic acclimation.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-300">
            {stats.totalPopulation} active organisms
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="text-[10px] text-slate-400 uppercase">Realized Compatibility</div>
            <div className="text-2xl font-bold text-emerald-400">{stats.averageCompatibility}%</div>
            <div className="text-[11px] text-slate-400">Genetic + plastic acclimation</div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="text-[10px] text-slate-400 uppercase">Inherited Genetic Fit</div>
            <div className="text-2xl font-bold text-cyan-300">{stats.averageGeneticAdaptation}%</div>
            <div className="text-[11px] text-slate-400">Heritable trait alignment only</div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="text-[10px] text-slate-400 uppercase">Plastic Acclimation Gain</div>
            <div className="text-2xl font-bold text-amber-300">+{stats.averagePlasticAcclimation}%</div>
            <div className="text-[11px] text-slate-400">Temporary non-heritable shift</div>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-1.5">
            <div className="text-[10px] text-slate-400 uppercase">Mean Axis Scores</div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] pt-0.5">
              <span className="text-slate-400">Temp: <span className="text-white">{latestAdapt?.avgTemperatureScore ?? stats.averageCompatibility}%</span></span>
              <span className="text-slate-400">Water: <span className="text-white">{latestAdapt?.avgWaterScore ?? stats.averageCompatibility}%</span></span>
              <span className="text-slate-400">Food: <span className="text-white">{latestAdapt?.avgResourceScore ?? stats.averageCompatibility}%</span></span>
              <span className="text-slate-400">Humid: <span className="text-white">{latestAdapt?.avgHumidityScore ?? stats.averageCompatibility}%</span></span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Historical Adaptation Trend SVG */}
          <div className="lg:col-span-2 bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-mono text-slate-200 font-semibold">
                Historical Adaptation Trajectory (Realized vs Inherited Genetic)
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono">
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Realized Compat
                </span>
                <span className="flex items-center gap-1.5 text-cyan-300">
                  <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Genetic Fit
                </span>
                <span className="flex items-center gap-1.5 text-purple-300">
                  <span className="w-2.5 h-0.5 bg-purple-400 inline-block" /> Optimal Share %
                </span>
              </div>
            </div>

            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44 overflow-visible">
              {[0, 25, 50, 75, 100].map(val => {
                const y = padY + (chartH - padY * 2) * (1 - val / 100);
                return (
                  <g key={val}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-500 text-[9px] font-mono"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {adaptHistory.length >= 2 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#a78bfa"
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                    strokeLinejoin="round"
                    points={optimalShareLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    points={geneticAdaptLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    points={compatLine}
                  />
                </>
              )}
            </svg>
            <div className="flex justify-between text-[10px] font-mono text-slate-500 px-2">
              <span>Tick #{adaptHistory[0]?.timeStep ?? 0}</span>
              <span>
                {adaptHistory.length < 2
                  ? 'Collecting adaptation checkpoints...'
                  : 'Gap between emerald and cyan reflects temporary acclimation'}
              </span>
              <span>Tick #{adaptHistory[adaptHistory.length - 1]?.timeStep ?? stats.timeStep}</span>
            </div>
          </div>

          {/* Population Compatibility Distribution */}
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-3 font-mono text-xs">
            <div className="text-slate-200 font-semibold">Compatibility Tiers</div>
            {[
              { label: 'Optimal (75–100%)', count: dist.optimal, color: 'bg-emerald-500', text: 'text-emerald-300' },
              { label: 'Adapted (55–74%)', count: dist.adapted, color: 'bg-cyan-500', text: 'text-cyan-300' },
              { label: 'Strained (35–54%)', count: dist.strained, color: 'bg-amber-500', text: 'text-amber-300' },
              { label: 'Incompatible (<35%)', count: dist.incompatible, color: 'bg-red-500', text: 'text-red-300' },
            ].map(tier => {
              const pct = stats.totalPopulation > 0 ? Math.round((tier.count / distTotal) * 100) : 0;
              return (
                <div key={tier.label} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={tier.text}>{tier.label}</span>
                    <span className="text-slate-300">
                      {tier.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${tier.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Environmental Events History */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            Environmental Events History
          </h2>
          <span className="text-xs font-mono text-slate-400">
            {environmentalEvents.length} recorded event{environmentalEvents.length === 1 ? '' : 's'}
          </span>
        </div>

        {environmentalEvents.length === 0 ? (
          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-6 text-center text-xs font-mono text-slate-400">
            No discrete environmental events have occurred yet. Gradual fluctuations are underway; occasional disturbances (Drought, Heatwave, Cold Wave, Resource Scarcity, Increased Humidity, Heavy Rainfall) emerge over time or can be initiated from the Disturbance Lab above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
            {environmentalEvents.map(ev => {
              const accent = getEventAccent(ev.type);
              const isCurrent = activeEvent?.id === ev.id;
              const isRecovering = activeRecoveryEvent?.id === ev.id;
              const endOrCurrentPop = ev.populationAtEnd ?? stats.totalPopulation;
              const postOrCurrentPop = ev.populationAfterRecovery ?? endOrCurrentPop;
              const netPopDelta = postOrCurrentPop - ev.populationAtStart;

              return (
                <div
                  key={ev.id}
                  className={`bg-[#090d16] border rounded-xl p-4 space-y-3 ${
                    isCurrent
                      ? accent.border
                      : isRecovering
                      ? 'border-cyan-500/40'
                      : 'border-[#1e293b]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-bold ${accent.text}`}>{ev.type}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${accent.badge}`}>
                        {ev.severity} • {ev.intensity.toFixed(2)}x
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${getRecoveryBadgeStyle(
                          ev.recoveryOutcome
                        )}`}
                      >
                        {isCurrent ? `ACTIVE (${ev.phase})` : ev.recoveryOutcome}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      Tick #{ev.startTick}
                      {ev.endTick !== null ? `–#${ev.endTick}` : ''} ({ev.durationTicks}t)
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{ev.description}</p>

                  <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-400">
                    <span>Temp {ev.tempOffset >= 0 ? '+' : ''}{ev.tempOffset}°C</span>
                    <span>• Water {ev.waterOffset >= 0 ? '+' : ''}{ev.waterOffset}%</span>
                    <span>• Humidity {ev.humidityOffset >= 0 ? '+' : ''}{ev.humidityOffset}%</span>
                    <span>• Food {ev.foodMultiplierOffset >= 0 ? '+' : ''}{Math.round(ev.foodMultiplierOffset * 100)}%</span>
                    <span>• Stability {ev.stabilityOffset >= 0 ? '+' : ''}{ev.stabilityOffset}%</span>
                  </div>

                  {/* Population Trajectory During & After Event */}
                  <div className="bg-[#0e1526] border border-[#1e293b] rounded-lg px-3 py-2 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-slate-300">
                      <span className="text-slate-500">Pop:</span>
                      <span>Start {ev.populationAtStart}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-amber-300">Min {ev.populationMinDuring}</span>
                      <span className="text-slate-600">→</span>
                      <span>End {ev.populationAtEnd ?? '—'}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-cyan-300">
                        Post {ev.populationAfterRecovery ?? '—'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-bold ${
                          netPopDelta >= 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        Net {netPopDelta >= 0 ? '+' : ''}{netPopDelta}
                      </span>
                      {ev.endTick !== null && (
                        <span className="text-[10px] text-slate-500">
                          • Env {ev.recoveryEnvironmentProgress}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Per-Species Response Matrix */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                    {SPECIES_LABELS.map(sp => {
                      const imp = ev.speciesImpact?.[sp.key];
                      if (!imp) return null;
                      const finalCount = imp.postRecovery ?? imp.end ?? imp.minDuring;
                      const delta = finalCount - imp.start;
                      return (
                        <div
                          key={sp.key}
                          className="bg-[#0e1526]/80 border border-[#1e293b] rounded px-2 py-1"
                        >
                          <div className={`${sp.color} font-semibold truncate`}>{sp.short}</div>
                          <div className="text-slate-300">
                            {imp.start} → {finalCount}{' '}
                            <span className={delta >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                              ({delta >= 0 ? '+' : ''}{delta})
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-500">
                            Fit {imp.avgCompatibilityDuring || '—'}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
