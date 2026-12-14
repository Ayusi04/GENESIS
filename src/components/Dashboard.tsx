import React from 'react';
import { SimulationStats, SimulationLog, SimulationConfig, ActiveTab, SpeciesType } from '../types/simulation';
import { Activity, Users, Zap, Shield, Cpu, Play, FastForward, AlertTriangle, Sparkles, ArrowRight, Layers, Settings, BarChart3 } from 'lucide-react';
import { getSpeciesColor } from '../simulation/engine';

interface DashboardProps {
  stats: SimulationStats;
  logs: SimulationLog[];
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  setActiveTab: (tab: ActiveTab) => void;
  onLoadPreset: (presetName: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  stats,
  logs,
  config,
  setConfig,
  setActiveTab,
  onLoadPreset
}) => {
  const speciesList: SpeciesType[] = ['Photovore Alpha', 'Omnivore Beta', 'Apex Carnivore', 'Drifter Stalker'];

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0e1526] via-[#111c33] to-[#0e1526] border border-[#1e293b] p-8 lg:p-10 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 -mb-12 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            ARTIFICIAL LIFE RESEARCH FACILITY
          </div>
          
          <h1 className="text-3xl lg:text-5xl font-bold tracking-tight text-white">
            Where artificial life <span className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">begins.</span>
          </h1>
          
          <p className="text-slate-300 text-sm lg:text-base leading-relaxed">
            GENESIS simulates autonomous artificial organisms with programmable genomes, evolutionary pressure, foraging behaviors, and dynamic ecosystems in real-time.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setActiveTab('ecosystem')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-[#090d16] font-semibold text-sm hover:bg-emerald-400 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)]"
            >
              Enter Live Ecosystem
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTab('lab')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e293b]/80 border border-slate-700 text-slate-200 font-medium text-sm hover:bg-[#1e293b] transition-all"
            >
              Configure Research Lab
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Ecosystem Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* Living Population Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">LIVING POPULATION</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{stats.totalPopulation}</span>
            <span className="text-xs text-emerald-400 font-mono">/ {config.maxPopulation} max</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>Species active: {Object.values(stats.speciesBreakdown).filter(v => v > 0).length}</span>
            <span>Tick #{stats.timeStep}</span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-cyan-500" />
        </div>

        {/* Created vs Lost Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">ORGANISM LIFECYCLE</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <div className="text-2xl font-bold font-mono text-emerald-400">{stats.totalCreated}</div>
              <div className="text-[11px] font-mono text-slate-400">Total created</div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono text-amber-400">{stats.totalLost}</div>
              <div className="text-[11px] font-mono text-slate-400">Total lost</div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 font-mono">
            <span>Speed: {config.speed}x | Status: {config.isRunning ? 'RUNNING' : 'PAUSED'}</span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-500" />
        </div>

        {/* Available Resources Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">AVAILABLE RESOURCES</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{stats.totalResources}</span>
            <span className="text-xs text-blue-400 font-mono">/ {config.maxResources} nodes</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 font-mono">
            <span>Regen rate: {config.resourceSpawnRate}/100t</span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
        </div>

        {/* Average Energy Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">AVERAGE ORGANISM ENERGY</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{stats.averageEnergy}</span>
            <span className="text-xs text-emerald-400 font-mono">energy units</span>
          </div>
          <div className="mt-3 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(100, Math.round((stats.averageEnergy / 200) * 100))}%` }}
            />
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
        </div>

        {/* Average Lifespan Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">AVERAGE LIFESPAN</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{stats.averageLifespan}</span>
            <span className="text-xs text-purple-400 font-mono">ticks</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 font-mono">
            <span>Current living avg age: {stats.averageAge} ticks</span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 to-pink-500" />
        </div>

        {/* Ecosystem Health Card */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">ECOSYSTEM HEALTH</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Shield className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white">{stats.ecosystemHealth}%</span>
            <span className={`text-xs font-mono ${stats.ecosystemHealth > 70 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {stats.resilience?.stabilityStatus ?? (stats.ecosystemHealth > 70 ? 'Stable' : stats.ecosystemHealth > 35 ? 'Stressed' : 'Critical')}
            </span>
          </div>
          <div className="mt-2 text-[10px] font-mono text-slate-400 flex justify-between">
            <span>Stability: {stats.resilience?.ecosystemStabilityIndex ?? 0}%</span>
            <span>Biodiversity: {stats.resilience?.biodiversityIndex ?? 0}%</span>
            <span>Resilience: {stats.resilience?.ecosystemResilienceIndex ?? 0}%</span>
          </div>
          <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div 
              className={`h-full rounded-full ${stats.ecosystemHealth > 70 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
              style={{ width: `${stats.ecosystemHealth}%` }}
            />
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-500" />
        </div>

      </div>

      {/* Species Distribution & Quick Scenarios */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Species Breakdown */}
        <div className="lg:col-span-2 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              Active Species Breakdown
            </h2>
            <button
              onClick={() => setActiveTab('organisms')}
              className="text-xs font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              View Directory <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-4">
            {speciesList.map(species => {
              const count = stats.speciesBreakdown[species] || 0;
              const percentage = stats.totalPopulation > 0 ? Math.round((count / stats.totalPopulation) * 100) : 0;
              const color = getSpeciesColor(species);

              return (
                <div key={species} className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3 h-3 rounded-full shadow-[0_0_8px_currentColor]" style={{ backgroundColor: color, color }} />
                      <span className="font-semibold text-slate-200">{species}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs">
                      <span className="text-slate-400">{count} specimens</span>
                      <span className="text-white font-bold">{percentage}%</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div 
                      className="h-full rounded-full transition-all duration-500" 
                      style={{ width: `${percentage}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Preset Scenarios Loader */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Research Scenarios
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Load pre-configured environmental presets to test artificial selection pressures and evolutionary adaptation.
            </p>

            <div className="space-y-2.5">
              <button
                onClick={() => onLoadPreset('primordial')}
                className="w-full text-left p-3 rounded-xl bg-[#090d16] border border-[#1e293b] hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all group"
              >
                <div className="font-semibold text-xs text-slate-200 group-hover:text-emerald-400">Primordial Soup</div>
                <div className="text-[11px] text-slate-400 mt-0.5">High resource density, peaceful herbivores & balanced flora.</div>
              </button>

              <button
                onClick={() => onLoadPreset('predator')}
                className="w-full text-left p-3 rounded-xl bg-[#0e1526] border border-[#1e293b] hover:border-red-500/50 hover:bg-red-500/5 transition-all group"
              >
                <div className="font-semibold text-xs text-slate-200 group-hover:text-red-400">Apex Equilibrium</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Aggressive carnivores introduced. Test predator-prey cycles.</div>
              </button>

              <button
                onClick={() => onLoadPreset('harsh')}
                className="w-full text-left p-3 rounded-xl bg-[#0e1526] border border-[#1e293b] hover:border-amber-500/50 hover:bg-amber-500/5 transition-all group"
              >
                <div className="font-semibold text-xs text-slate-200 group-hover:text-amber-400">Harsh Wasteland</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Scarce resources, high toxicity, extreme metabolic stress.</div>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#1e293b] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Live Temp / Water:</span>
              <span className="text-white">
                {stats.environment.temperature.toFixed(1)}°C / {stats.environment.waterAvailability.toFixed(0)}%
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Humidity / Stability:</span>
              <span className="text-cyan-300">
                {stats.environment.humidity.toFixed(0)}% / {stats.environment.environmentalStability.toFixed(0)}%
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Toxicity Level:</span>
              <span className="text-white">{config.toxicity}%</span>
            </div>
          </div>
        </div>

      </div>

      {/* Recent Simulation Activity Logs */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-400" />
          Recent Simulation Telemetry & Logs
        </h2>

        <div className="space-y-2 max-h-60 overflow-y-auto font-mono text-xs pr-2">
          {logs.length === 0 ? (
            <div className="text-slate-500 text-center py-4">No simulation events recorded yet.</div>
          ) : (
            logs.slice(0, 10).map(log => (
              <div key={log.id} className="flex items-start gap-3 p-2.5 rounded-xl bg-[#090d16] border border-[#1e293b]">
                <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase shrink-0 ${
                  log.type === 'birth' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                  log.type === 'selection' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                  log.type === 'evolution' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' :
                  log.type === 'environment' ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30' :
                  log.type === 'warning' ? 'bg-red-500/10 text-red-400 border border-red-500/30' :
                  'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                }`}>
                  {log.type}
                </span>
                <span className="text-slate-300">{log.message}</span>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
};
