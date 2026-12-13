import React from 'react';
import { SimulationConfig } from '../types/simulation';
import { Settings, Thermometer, ShieldAlert, Zap, Cpu, Sparkles, RefreshCw, Layers } from 'lucide-react';

interface ResearchLabProps {
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  onReset: () => void;
  onLoadPreset: (preset: string) => void;
}

export const ResearchLab: React.FC<ResearchLabProps> = ({
  config,
  setConfig,
  onReset,
  onLoadPreset
}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <Settings className="w-3.5 h-3.5" />
            LABORATORY CONTROLS
          </div>
          <h1 className="text-2xl font-bold text-white">Simulation Research Lab</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Fine-tune environmental parameters, evolutionary mutation rates, and resource regeneration laws.
          </p>
        </div>

        <button
          onClick={onReset}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-[#090d16] font-semibold text-xs hover:bg-emerald-400 transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)]"
        >
          <RefreshCw className="w-4 h-4" />
          Apply & Restart Simulation
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Environmental Parameters */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-emerald-400" />
            Environmental Conditions
          </h2>

          <div className="space-y-5 font-mono text-xs">
            {/* Temperature */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Ambient Temperature:</span>
                <span className="text-emerald-400 font-bold">{config.temperature}°C</span>
              </div>
              <input
                type="range"
                min="10"
                max="45"
                step="1"
                value={config.temperature}
                onChange={(e) => setConfig(c => ({ ...c, temperature: Number(e.target.value) }))}
                className="w-full accent-emerald-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Cold (10°C)</span>
                <span>Optimal (22°C)</span>
                <span>Extreme Heat (45°C)</span>
              </div>
            </div>

            {/* Toxicity */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Environmental Toxicity:</span>
                <span className="text-amber-400 font-bold">{config.toxicity}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={config.toxicity}
                onChange={(e) => setConfig(c => ({ ...c, toxicity: Number(e.target.value) }))}
                className="w-full accent-amber-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Pristine (0%)</span>
                <span>Hazardous (50%)</span>
                <span>Toxic Wasteland (100%)</span>
              </div>
            </div>

            {/* Gravity */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Gravitational Drift:</span>
                <span className="text-cyan-400 font-bold">{config.gravity.toFixed(1)}g</span>
              </div>
              <input
                type="range"
                min="0"
                max="2.0"
                step="0.1"
                value={config.gravity}
                onChange={(e) => setConfig(c => ({ ...c, gravity: Number(e.target.value) }))}
                className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Zero-G (0g)</span>
                <span>Standard (1.0g)</span>
                <span>Heavy (2.0g)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Population & Resource Parameters */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            Population & Resources
          </h2>

          <div className="space-y-5 font-mono text-xs">
            {/* Initial Organisms */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Initial Organism Count:</span>
                <span className="text-cyan-400 font-bold">{config.initialOrganisms}</span>
              </div>
              <input
                type="range"
                min="10"
                max="150"
                step="5"
                value={config.initialOrganisms}
                onChange={(e) => setConfig(c => ({ ...c, initialOrganisms: Number(e.target.value) }))}
                className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
              />
            </div>

            {/* Population Limit */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Population Limit (Cap):</span>
                <span className="text-emerald-400 font-bold">{config.maxPopulation}</span>
              </div>
              <input
                type="range"
                min="40"
                max="400"
                step="10"
                value={config.maxPopulation}
                onChange={(e) => setConfig(c => ({ ...c, maxPopulation: Number(e.target.value) }))}
                className="w-full accent-emerald-500 bg-slate-800 rounded-lg h-2"
              />
            </div>

            {/* Initial Resources */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Initial Resource Nodes:</span>
                <span className="text-blue-400 font-bold">{config.initialResources}</span>
              </div>
              <input
                type="range"
                min="20"
                max="200"
                step="10"
                value={config.initialResources}
                onChange={(e) => setConfig(c => ({ ...c, initialResources: Number(e.target.value) }))}
                className="w-full accent-blue-500 bg-slate-800 rounded-lg h-2"
              />
            </div>

            {/* Resource Spawn Rate */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Resource Regeneration Rate:</span>
                <span className="text-purple-400 font-bold">{config.resourceSpawnRate}</span>
              </div>
              <input
                type="range"
                min="10"
                max="200"
                step="10"
                value={config.resourceSpawnRate}
                onChange={(e) => setConfig(c => ({ ...c, resourceSpawnRate: Number(e.target.value) }))}
                className="w-full accent-purple-500 bg-slate-800 rounded-lg h-2"
              />
            </div>

            {/* Mutation Rate */}
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Reproduction Probability:</span>
                <span className="text-emerald-400 font-bold">{Math.round(config.reproductionProbability * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="1.0"
                step="0.05"
                value={config.reproductionProbability}
                onChange={(e) => setConfig(c => ({ ...c, reproductionProbability: Number(e.target.value) }))}
                className="w-full accent-emerald-500 bg-slate-800 rounded-lg h-2"
              />
            </div>
          </div>
        </div>

      </div>

      {/* Preset Scenarios Quick Access */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          Instant Preset Scenarios
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => onLoadPreset('primordial')}
            className="p-4 rounded-xl bg-[#090d16] border border-[#1e293b] hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all text-left space-y-2 group"
          >
            <div className="font-semibold text-xs text-white group-hover:text-emerald-400">Primordial Soup</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">High resource abundance, optimal 22°C temperature, 0% toxicity.</p>
          </button>

          <button
            onClick={() => onLoadPreset('predator')}
            className="p-4 rounded-xl bg-[#090d16] border border-[#1e293b] hover:border-red-500/50 hover:bg-red-500/5 transition-all text-left space-y-2 group"
          >
            <div className="font-semibold text-xs text-white group-hover:text-red-400">Apex Equilibrium</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">Balanced predator-prey dynamics with diverse species distribution.</p>
          </button>

          <button
            onClick={() => onLoadPreset('harsh')}
            className="p-4 rounded-xl bg-[#090d16] border border-[#1e293b] hover:border-amber-500/50 hover:bg-amber-500/5 transition-all text-left space-y-2 group"
          >
            <div className="font-semibold text-xs text-white group-hover:text-amber-400">Harsh Wasteland</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">Scarce resources, 65% high toxicity, extreme survival pressure.</p>
          </button>
        </div>
      </div>

    </div>
  );
};
