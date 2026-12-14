import React from 'react';
import { MutationMode, ResourceDistributionMode, SimulationConfig } from '../types/simulation';
import { Settings, Thermometer, Cpu, Sparkles, RefreshCw, Dna, Shuffle, ShieldAlert, RotateCcw } from 'lucide-react';
import { getModePresetValues } from '../simulation/mutation';

interface ResearchLabProps {
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  onReset: () => void;
  onRestoreDefaults: () => void;
  onLoadPreset: (preset: string) => void;
}

export const ResearchLab: React.FC<ResearchLabProps> = ({
  config,
  setConfig,
  onReset,
  onRestoreDefaults,
  onLoadPreset
}) => {
  const handleModeChange = (mode: MutationMode) => {
    const preset = getModePresetValues(mode);
    setConfig(c => ({
      ...c,
      mutationMode: mode,
      mutationProbability: preset.probability,
      mutationStrength: preset.strength,
    }));
  };

  const handleRandomizeSeed = () => {
    const seed = `GEN-${Math.floor(1000 + Math.random() * 9000)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    setConfig(c => ({ ...c, randomSeed: seed }));
  };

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
            Configure environmental pressures, natural selection intensity, population density, and genetic mutations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onRestoreDefaults}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-[#1e293b] text-slate-300 font-semibold text-xs hover:border-cyan-500/50 hover:text-cyan-300 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Default Conditions
          </button>

          <button
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-[#090d16] font-semibold text-xs hover:bg-emerald-400 transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Apply & Restart Simulation
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Environmental Parameters */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-emerald-400" />
            Environmental Conditions
          </h2>

          <div className="space-y-5 font-mono text-xs">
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

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Temperature Variation (±):</span>
                <span className="text-cyan-400 font-bold">±{config.temperatureVariation}°C</span>
              </div>
              <input
                type="range"
                min="0"
                max="15"
                step="1"
                value={config.temperatureVariation}
                onChange={(e) => setConfig(c => ({ ...c, temperatureVariation: Number(e.target.value) }))}
                className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Constant (0°C)</span>
                <span>Seasonal (±7°C)</span>
                <span>Volatile (±15°C)</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Base Water Availability:</span>
                <span className="text-cyan-400 font-bold">{config.baseWaterAvailability}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={config.baseWaterAvailability}
                onChange={(e) => setConfig(c => ({ ...c, baseWaterAvailability: Number(e.target.value) }))}
                className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Arid (10%)</span>
                <span>Temperate (75%)</span>
                <span>Aquatic (100%)</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Base Atmospheric Humidity:</span>
                <span className="text-blue-400 font-bold">{config.baseHumidity}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="95"
                step="5"
                value={config.baseHumidity}
                onChange={(e) => setConfig(c => ({ ...c, baseHumidity: Number(e.target.value) }))}
                className="w-full accent-blue-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Dry (10%)</span>
                <span>Balanced (58%)</span>
                <span>Humid (95%)</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Environmental Stability:</span>
                <span className="text-blue-400 font-bold">{Math.round(config.environmentalStability * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={config.environmentalStability}
                onChange={(e) => setConfig(c => ({ ...c, environmentalStability: Number(e.target.value) }))}
                className="w-full accent-blue-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Unstable (10%)</span>
                <span>Moderate (55%)</span>
                <span>Stable (100%)</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300 text-[11px]">
                  <span>Event Intensity</span>
                  <span className="text-amber-400 font-bold">{config.eventIntensity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={config.eventIntensity}
                  onChange={(e) => setConfig(c => ({ ...c, eventIntensity: Number(e.target.value) }))}
                  className="w-full accent-amber-500 bg-slate-800 rounded-lg h-2"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300 text-[11px]">
                  <span>Event Duration</span>
                  <span className="text-cyan-400 font-bold">{config.eventDuration}t</span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="240"
                  step="15"
                  value={config.eventDuration}
                  onChange={(e) => setConfig(c => ({ ...c, eventDuration: Number(e.target.value) }))}
                  className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300 text-[11px]">
                  <span>Event Freq</span>
                  <span className="text-emerald-400 font-bold">{config.eventFrequency.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2.0"
                  step="0.2"
                  value={config.eventFrequency}
                  onChange={(e) => setConfig(c => ({ ...c, eventFrequency: Number(e.target.value) }))}
                  className="w-full accent-emerald-500 bg-slate-800 rounded-lg h-2"
                />
              </div>
            </div>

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
            Population, Food & Selection Pressure
          </h2>

          <div className="space-y-5 font-mono text-xs">
            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Food Availability Multiplier:</span>
                <span className="text-emerald-400 font-bold">{config.foodAvailability.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="2.0"
                step="0.1"
                value={config.foodAvailability}
                onChange={(e) => setConfig(c => ({ ...c, foodAvailability: Number(e.target.value) }))}
                className="w-full accent-emerald-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Scarce (0.2x)</span>
                <span>Balanced (1.0x)</span>
                <span>Abundant (2.0x)</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Resource Distribution Pattern:</span>
                <span className="text-blue-400 font-bold uppercase">{config.resourceDistribution}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['uniform', 'clustered', 'sparse'] as ResourceDistributionMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setConfig(c => ({ ...c, resourceDistribution: mode }))}
                    className={`py-1.5 rounded-lg border text-[11px] uppercase transition-colors cursor-pointer ${
                      config.resourceDistribution === mode
                        ? 'bg-blue-500/20 border-blue-500/50 text-blue-300 font-bold'
                        : 'bg-[#090d16] border-[#1e293b] text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Selection Pressure Intensity:</span>
                <span className="text-amber-400 font-bold">{config.selectionIntensity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0"
                max="2.0"
                step="0.1"
                value={config.selectionIntensity}
                onChange={(e) => setConfig(c => ({ ...c, selectionIntensity: Number(e.target.value) }))}
                className="w-full accent-amber-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Neutral Drift (0.0x)</span>
                <span>Natural (1.0x)</span>
                <span>Severe (2.0x)</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-300">
                <span>Population Density Sensitivity:</span>
                <span className="text-cyan-400 font-bold">{config.populationDensityLimit.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.3"
                max="2.0"
                step="0.1"
                value={config.populationDensityLimit}
                onChange={(e) => setConfig(c => ({ ...c, populationDensityLimit: Number(e.target.value) }))}
                className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Low Crowding (0.3x)</span>
                <span>Normal (1.0x)</span>
                <span>High Competition (2.0x)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Initial Pop:</span>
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

              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Pop Cap:</span>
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Regen Rate:</span>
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

              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Repro Prob:</span>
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
      </div>

      {/* Phase 5 Mutation Configuration Panel */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-purple-400" />
              Genetic Mutation Engine Configuration
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Control independent trait mutation probabilities, neutral variation strength, and reproducible experiment seeds.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-xs font-mono bg-purple-500/10 border border-purple-500/30 text-purple-300 self-start">
            Mode: {config.mutationMode.toUpperCase()}
          </span>
        </div>

        {/* Mutation Mode Selector */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
          {(
            [
              { id: 'none', label: 'No Mutation', desc: 'Pure parental inheritance (0%)' },
              { id: 'minor', label: 'Minor Mutation', desc: 'Low rate, subtle trait drift' },
              { id: 'moderate', label: 'Moderate Mutation', desc: 'Balanced genetic variation' },
              { id: 'high', label: 'High Mutation', desc: 'Frequent, wide trait shifts' },
            ] as { id: MutationMode; label: string; desc: string }[]
          ).map(mode => (
            <button
              key={mode.id}
              onClick={() => handleModeChange(mode.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                config.mutationMode === mode.id
                  ? 'bg-purple-500/15 border-purple-500/50 text-white'
                  : 'bg-[#090d16] border-[#1e293b] text-slate-400 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold text-xs">{mode.label}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{mode.desc}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs pt-2">
          {/* Mutation Probability */}
          <div className="space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>Per-Trait Probability:</span>
              <span className="text-purple-400 font-bold">
                {config.mutationMode === 'none' ? '0%' : `${Math.round(config.mutationProbability * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              disabled={config.mutationMode === 'none'}
              value={config.mutationMode === 'none' ? 0 : config.mutationProbability}
              onChange={(e) => setConfig(c => ({ ...c, mutationProbability: Number(e.target.value) }))}
              className="w-full accent-purple-500 bg-slate-800 rounded-lg h-2 disabled:opacity-40"
            />
            <div className="text-[10px] text-slate-500">Evaluated independently per genetic trait</div>
          </div>

          {/* Mutation Strength */}
          <div className="space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>Mutation Strength:</span>
              <span className="text-cyan-400 font-bold">
                {config.mutationMode === 'none' ? '0%' : `${Math.round(config.mutationStrength * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min="0.02"
              max="0.50"
              step="0.02"
              disabled={config.mutationMode === 'none'}
              value={config.mutationMode === 'none' ? 0.02 : config.mutationStrength}
              onChange={(e) => setConfig(c => ({ ...c, mutationStrength: Number(e.target.value) }))}
              className="w-full accent-cyan-500 bg-slate-800 rounded-lg h-2 disabled:opacity-40"
            />
            <div className="text-[10px] text-slate-500">Neutral symmetric span variance</div>
          </div>

          {/* Random Seed */}
          <div className="space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>Experiment Seed (Optional):</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={config.randomSeed}
                onChange={(e) => setConfig(c => ({ ...c, randomSeed: e.target.value }))}
                placeholder="Unseeded (random)"
                className="flex-1 bg-[#090d16] border border-[#1e293b] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                onClick={handleRandomizeSeed}
                className="p-2 rounded-xl bg-[#090d16] border border-[#1e293b] text-slate-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-all"
                title="Generate Random Seed"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[10px] text-slate-500">Click Apply & Restart to run with seed</div>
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
