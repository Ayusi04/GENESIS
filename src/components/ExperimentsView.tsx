import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExperimentRecord,
  ExperimentSetupInput,
  GeneticTraitKey,
  MutationMode,
  ResourceDistributionMode,
  SimulationConfig,
} from '../types/simulation';
import {
  computeExperimentParameterDiffs,
  createDefaultExperimentSetup,
  createExperimentRunner,
  deleteExperimentRecord,
  EXPERIMENT_PRESETS,
  ExperimentPresetId,
  ExperimentRunner,
  generateExperimentSeed,
  loadExperimentHistory,
  pauseExperimentRunner,
  resumeExperimentRunner,
  stepExperimentRunner,
  toExperimentRecord,
  upsertExperimentRecord,
} from '../simulation/experiments';
import { ALL_GENETIC_TRAITS, GENETIC_TRAIT_META, getModePresetValues } from '../simulation/mutation';
import { getSpeciesColor } from '../simulation/engine';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  CheckCircle2,
  Copy,
  Dna,
  FastForward,
  FlaskConical,
  History,
  Info,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';

interface ExperimentsViewProps {
  baseConfig: SimulationConfig;
}

type SubView = 'setup' | 'results' | 'history';

export const ExperimentsView: React.FC<ExperimentsViewProps> = ({ baseConfig }) => {
  const [subView, setSubView] = useState<SubView>('setup');
  const [setup, setSetup] = useState<ExperimentSetupInput>(() =>
    createDefaultExperimentSetup(baseConfig, 'thermal-stress')
  );
  const [selectedPreset, setSelectedPreset] = useState<ExperimentPresetId | 'custom'>('thermal-stress');

  const runnerRef = useRef<ExperimentRunner | null>(null);
  const rafRef = useRef<number | null>(null);

  const [activeRecord, setActiveRecord] = useState<ExperimentRecord | null>(null);
  const [history, setHistory] = useState<ExperimentRecord[]>(() => loadExperimentHistory());
  const [selectedTrait, setSelectedTrait] = useState<GeneticTraitKey>('environmentalTolerance');
  const [batchSpeed, setBatchSpeed] = useState<number>(6);

  const parameterDiffs = useMemo(
    () => computeExperimentParameterDiffs(setup.controlConfig, setup.experimentalConfig),
    [setup.controlConfig, setup.experimentalConfig]
  );

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Execution loop for active running experiment
  useEffect(() => {
    if (activeRecord?.status !== 'running' || !runnerRef.current) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const tickFrame = () => {
      if (cancelled || !runnerRef.current) return;
      if (runnerRef.current.status !== 'running') return;

      const updated = stepExperimentRunner(runnerRef.current, batchSpeed);
      setActiveRecord(updated);

      if (updated.status === 'completed') {
        setHistory((prev) => upsertExperimentRecord(prev, updated));
        return;
      }
      rafRef.current = requestAnimationFrame(tickFrame);
    };

    rafRef.current = requestAnimationFrame(tickFrame);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeRecord?.status, activeRecord?.id, batchSpeed]);

  const handleSelectPreset = (presetId: ExperimentPresetId) => {
    const preset = EXPERIMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPreset(presetId);
    setSetup((prev) => {
      const nextCtrl = { ...prev.controlConfig, isRunning: true };
      const nextExp = {
        ...preset.applyExperimental(nextCtrl),
        randomSeed: prev.sharedSeed
          ? prev.randomSeed
          : prev.experimentalSeedOverride || prev.randomSeed,
        isRunning: true,
      };
      return {
        ...prev,
        name: preset.name,
        description: preset.description,
        controlConfig: nextCtrl,
        experimentalConfig: nextExp,
      };
    });
  };

  const handleImportLabConfig = () => {
    const seed = baseConfig.randomSeed?.trim() || generateExperimentSeed();
    const fresh = createDefaultExperimentSetup({ ...baseConfig, randomSeed: seed }, 'thermal-stress');
    setSelectedPreset('thermal-stress');
    setSetup(fresh);
  };

  const updateSharedField = <K extends keyof SimulationConfig>(key: K, val: SimulationConfig[K]) => {
    setSelectedPreset('custom');
    setSetup((prev) => ({
      ...prev,
      controlConfig: { ...prev.controlConfig, [key]: val },
      experimentalConfig: { ...prev.experimentalConfig, [key]: val },
    }));
  };

  const updateGroupField = <K extends keyof SimulationConfig>(
    group: 'control' | 'experimental',
    key: K,
    val: SimulationConfig[K]
  ) => {
    setSelectedPreset('custom');
    setSetup((prev) => {
      const targetKey = group === 'control' ? 'controlConfig' : 'experimentalConfig';
      return {
        ...prev,
        [targetKey]: { ...prev[targetKey], [key]: val },
      };
    });
  };

  const handleMutationModeChange = (group: 'control' | 'experimental', mode: MutationMode) => {
    const preset = getModePresetValues(mode);
    setSelectedPreset('custom');
    setSetup((prev) => {
      const targetKey = group === 'control' ? 'controlConfig' : 'experimentalConfig';
      return {
        ...prev,
        [targetKey]: {
          ...prev[targetKey],
          mutationMode: mode,
          mutationProbability: preset.probability,
          mutationStrength: preset.strength,
        },
      };
    });
  };

  const handleStartExperiment = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const runner = createExperimentRunner(setup);
    runnerRef.current = runner;
    const rec = toExperimentRecord(runner);
    setActiveRecord(rec);
    setSubView('results');
  };

  const handlePauseResume = () => {
    if (!runnerRef.current || !activeRecord) return;
    if (activeRecord.status === 'running') {
      const paused = pauseExperimentRunner(runnerRef.current);
      setActiveRecord(paused);
    } else if (activeRecord.status === 'paused') {
      const resumed = resumeExperimentRunner(runnerRef.current);
      setActiveRecord(resumed);
    }
  };

  const handleStepTicks = (ticks: number) => {
    if (!runnerRef.current || !activeRecord) return;
    const wasPaused = runnerRef.current.status === 'paused';
    if (wasPaused) runnerRef.current.status = 'running';
    const next = stepExperimentRunner(runnerRef.current, ticks);
    if (wasPaused && next.status !== 'completed') {
      runnerRef.current.status = 'paused';
      next.status = 'paused';
    }
    setActiveRecord(next);
    if (next.status === 'completed') {
      setHistory((prev) => upsertExperimentRecord(prev, next));
    }
  };

  const handleCompleteNow = () => {
    if (!runnerRef.current || !activeRecord) return;
    const remaining = Math.max(0, runnerRef.current.durationTicks - runnerRef.current.currentTick);
    if (remaining === 0) return;
    runnerRef.current.status = 'running';
    const done = stepExperimentRunner(runnerRef.current, remaining);
    setActiveRecord(done);
    setHistory((prev) => upsertExperimentRecord(prev, done));
  };

  const handleSaveSnapshot = () => {
    if (!activeRecord) return;
    setHistory((prev) => upsertExperimentRecord(prev, activeRecord));
  };

  const handleReopenRecord = (record: ExperimentRecord) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    runnerRef.current = null;
    setActiveRecord(record);
    setSubView('results');
  };

  const handleCloneRecordToSetup = (record: ExperimentRecord) => {
    setSelectedPreset('custom');
    setSetup({
      name: `${record.name} (Replicate)`,
      description: record.description,
      durationTicks: record.durationTicks,
      randomSeed: record.randomSeed,
      sharedSeed: record.randomSeed === record.experimentalSeed,
      experimentalSeedOverride: record.experimentalSeed,
      controlConfig: { ...record.controlConfig },
      experimentalConfig: { ...record.experimentalConfig },
    });
    setSubView('setup');
  };

  const handleDeleteRecord = (id: string) => {
    setHistory((prev) => deleteExperimentRecord(prev, id));
    if (activeRecord?.id === id && !runnerRef.current) {
      setActiveRecord(null);
    }
  };

  const outcome = activeRecord?.outcome ?? null;
  const isLiveRunner = Boolean(runnerRef.current && activeRecord && runnerRef.current.id === activeRecord.id);

  // SVG comparison chart geometries
  const chartW = 640;
  const chartH = 190;
  const chartSeries = useMemo(() => {
    if (!outcome) {
      return {
        ctrlPop: '',
        expPop: '',
        ctrlBio: '',
        expBio: '',
        ctrlStab: '',
        expStab: '',
        maxPop: 20,
      };
    }
    const cPts = outcome.control.timeSeries;
    const ePts = outcome.experimental.timeSeries;
    const maxPop = Math.max(
      10,
      ...cPts.map((p) => p.population),
      ...ePts.map((p) => p.population)
    );
    const maxTick = Math.max(1, outcome.durationTicks);

    const buildLine = (
      pts: typeof cPts,
      getter: (p: (typeof cPts)[number]) => number,
      maxY: number
    ) =>
      pts
        .map((p) => {
          const x = (p.tick / maxTick) * chartW;
          const y = chartH - (getter(p) / Math.max(1, maxY)) * (chartH - 26) - 13;
          return `${x},${y}`;
        })
        .join(' ');

    return {
      ctrlPop: buildLine(cPts, (p) => p.population, maxPop),
      expPop: buildLine(ePts, (p) => p.population, maxPop),
      ctrlBio: buildLine(cPts, (p) => p.biodiversityIndex, 100),
      expBio: buildLine(ePts, (p) => p.biodiversityIndex, 100),
      ctrlStab: buildLine(cPts, (p) => p.stabilityIndex, 100),
      expStab: buildLine(ePts, (p) => p.stabilityIndex, 100),
      maxPop,
    };
  }, [outcome]);

  const selectedTraitCmp = useMemo(
    () =>
      outcome?.traitComparisons.find((t) => t.trait === selectedTrait) ??
      outcome?.traitComparisons[0] ??
      null,
    [outcome, selectedTrait]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-6">
      {/* Top Header & Sub-Navigation */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <FlaskConical className="w-4 h-4" />
            </div>
            <h1 className="text-lg font-mono font-bold text-slate-100 tracking-wide">
              EVOLUTIONARY EXPERIMENTATION FRAMEWORK
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
              PHASE 8.2 • CONTROL VS EXPERIMENTAL
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1.5">
            Run isolated, seed-reproducible Control vs. Experimental simulations with identical
            engine rules and compare demographic, genetic, and stability outcomes.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#090d16] p-1 rounded-xl border border-[#1e293b] shrink-0">
          <button
            onClick={() => setSubView('setup')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              subView === 'setup'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Experiment Setup
          </button>
          <button
            onClick={() => setSubView('results')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              subView === 'results'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Results & Comparison
          </button>
          <button
            onClick={() => setSubView('history')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              subView === 'history'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            Saved History ({history.length})
          </button>
        </div>
      </div>

      {/* Active Experiment Execution Bar */}
      {activeRecord && (
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  activeRecord.status === 'running'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : activeRecord.status === 'paused'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                }`}
              >
                {activeRecord.status.toUpperCase()}
              </span>
              <span className="text-sm font-mono font-bold text-slate-100 truncate">
                {activeRecord.name}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Seed: {activeRecord.randomSeed}
                {activeRecord.experimentalSeed !== activeRecord.randomSeed
                  ? ` / ${activeRecord.experimentalSeed}`
                  : ' (shared)'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 bg-[#090d16] rounded-full overflow-hidden border border-[#1e293b]">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (activeRecord.outcome.currentTick / Math.max(1, activeRecord.durationTicks)) * 100
                    )}%`,
                  }}
                />
              </div>
              <span className="text-xs font-mono text-slate-300 shrink-0">
                {activeRecord.outcome.currentTick} / {activeRecord.durationTicks} ticks
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isLiveRunner && activeRecord.status !== 'completed' && (
              <>
                <button
                  onClick={handlePauseResume}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border ${
                    activeRecord.status === 'running'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {activeRecord.status === 'running' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Resume
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleStepTicks(25)}
                  disabled={activeRecord.status === 'running'}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-[#090d16] border border-[#1e293b] text-slate-300 hover:text-white disabled:opacity-40"
                >
                  +25t
                </button>
                <button
                  onClick={handleCompleteNow}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25"
                >
                  <FastForward className="w-3.5 h-3.5" /> Complete
                </button>
                <select
                  value={batchSpeed}
                  onChange={(e) => setBatchSpeed(Number(e.target.value))}
                  className="bg-[#090d16] border border-[#1e293b] rounded-lg px-2 py-1.5 text-xs font-mono text-slate-300"
                >
                  <option value={2}>2 t/frame</option>
                  <option value={6}>6 t/frame</option>
                  <option value={15}>15 t/frame</option>
                </select>
              </>
            )}

            <button
              onClick={handleSaveSnapshot}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[#090d16] border border-[#1e293b] text-slate-200 hover:border-purple-500/40"
            >
              <Save className="w-3.5 h-3.5 text-purple-400" /> Save
            </button>
            <button
              onClick={() => handleCloneRecordToSetup(activeRecord)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[#090d16] border border-[#1e293b] text-slate-300 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Configure Copy
            </button>
          </div>
        </div>
      )}

      {/* SUBVIEW 1: EXPERIMENT SETUP */}
      {subView === 'setup' && (
        <div className="space-y-6">
          {/* Presets & Identity */}
          <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                  1. Experiment Design & Reproducibility Controls
                </h2>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Select a comparative hypothesis template or configure custom parameters between
                  Control and Experimental ecosystems.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXPERIMENT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleSelectPreset(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                      selectedPreset === p.id
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : 'bg-[#090d16] text-slate-400 border-[#1e293b] hover:text-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  onClick={handleImportLabConfig}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#090d16] text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/10"
                >
                  Import Lab Config
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    Experiment Name
                  </label>
                  <input
                    type="text"
                    value={setup.name}
                    onChange={(e) => setSetup((s) => ({ ...s, name: e.target.value }))}
                    className="w-full bg-[#090d16] border border-[#1e293b] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    Hypothesis / Description
                  </label>
                  <textarea
                    rows={2}
                    value={setup.description}
                    onChange={(e) => setSetup((s) => ({ ...s, description: e.target.value }))}
                    className="w-full bg-[#090d16] border border-[#1e293b] rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">Simulation Duration</span>
                    <span className="text-cyan-300 font-bold">{setup.durationTicks} ticks</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={1500}
                    step={30}
                    value={setup.durationTicks}
                    onChange={(e) =>
                      setSetup((s) => ({ ...s, durationTicks: Number(e.target.value) }))
                    }
                    className="w-full accent-cyan-400"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>60t (Quick)</span>
                    <span>300t (Standard)</span>
                    <span>1500t (Long)</span>
                  </div>
                </div>

                <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-400">Controlled Random Seed</span>
                    <button
                      onClick={() => {
                        const seed = generateExperimentSeed();
                        setSetup((s) => ({
                          ...s,
                          randomSeed: seed,
                          experimentalSeedOverride: s.sharedSeed
                            ? seed
                            : s.experimentalSeedOverride,
                        }));
                      }}
                      className="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300"
                    >
                      <Shuffle className="w-3 h-3" /> New Seed
                    </button>
                  </div>
                  <input
                    type="text"
                    value={setup.randomSeed}
                    onChange={(e) =>
                      setSetup((s) => ({ ...s, randomSeed: e.target.value }))
                    }
                    className="w-full bg-[#0e1526] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                  />
                  <label className="flex items-center gap-2 text-[10px] font-mono text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setup.sharedSeed}
                      onChange={(e) =>
                        setSetup((s) => ({ ...s, sharedSeed: e.target.checked }))
                      }
                      className="accent-emerald-500"
                    />
                    Match seed across Control & Experimental (identical founders)
                  </label>
                </div>

                {/* Consistent Initial Conditions across both groups */}
                <div className="sm:col-span-2 bg-[#090d16] border border-[#1e293b] rounded-xl p-3">
                  <div className="text-[10px] font-mono text-slate-400 uppercase mb-2">
                    Consistent Baseline Conditions (Applied Identically to Control & Experimental)
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                    <div>
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Initial Pop</span>
                        <span className="text-emerald-400">{setup.controlConfig.initialOrganisms}</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={120}
                        step={5}
                        value={setup.controlConfig.initialOrganisms}
                        onChange={(e) => updateSharedField('initialOrganisms', Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Max Pop Cap</span>
                        <span className="text-emerald-400">{setup.controlConfig.maxPopulation}</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={300}
                        step={10}
                        value={setup.controlConfig.maxPopulation}
                        onChange={(e) => updateSharedField('maxPopulation', Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Init Resources</span>
                        <span className="text-emerald-400">{setup.controlConfig.initialResources}</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={200}
                        step={5}
                        value={setup.controlConfig.initialResources}
                        onChange={(e) => updateSharedField('initialResources', Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Control vs Experimental Side-by-Side Parameter Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(['control', 'experimental'] as const).map((group) => {
              const cfg = group === 'control' ? setup.controlConfig : setup.experimentalConfig;
              const isExp = group === 'experimental';
              return (
                <div
                  key={group}
                  className={`bg-[#0e1526] border rounded-2xl p-5 space-y-4 ${
                    isExp ? 'border-purple-500/35' : 'border-emerald-500/35'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isExp ? 'bg-purple-400' : 'bg-emerald-400'
                        }`}
                      />
                      <h3 className="text-sm font-mono font-bold text-slate-100 uppercase">
                        {isExp ? 'Experimental Group' : 'Control Group'}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {isExp
                        ? `${parameterDiffs.length} differing parameter${parameterDiffs.length === 1 ? '' : 's'}`
                        : 'Baseline Reference'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Temperature</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.temperature}°C
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={45}
                        step={1}
                        value={cfg.temperature}
                        onChange={(e) => updateGroupField(group, 'temperature', Number(e.target.value))}
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Temp Variation</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          ±{cfg.temperatureVariation}°C
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={15}
                        step={1}
                        value={cfg.temperatureVariation}
                        onChange={(e) =>
                          updateGroupField(group, 'temperatureVariation', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Water Avail.</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.baseWaterAvailability}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={cfg.baseWaterAvailability}
                        onChange={(e) =>
                          updateGroupField(group, 'baseWaterAvailability', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Humidity</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.baseHumidity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={95}
                        step={5}
                        value={cfg.baseHumidity}
                        onChange={(e) =>
                          updateGroupField(group, 'baseHumidity', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Food Multiplier</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.foodAvailability.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={2.0}
                        step={0.05}
                        value={cfg.foodAvailability}
                        onChange={(e) =>
                          updateGroupField(group, 'foodAvailability', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Spawn Rate</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.resourceSpawnRate}/100t
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={160}
                        step={5}
                        value={cfg.resourceSpawnRate}
                        onChange={(e) =>
                          updateGroupField(group, 'resourceSpawnRate', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Selection Intensity</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.selectionIntensity.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2.0}
                        step={0.1}
                        value={cfg.selectionIntensity}
                        onChange={(e) =>
                          updateGroupField(group, 'selectionIntensity', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Toxicity</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {cfg.toxicity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={cfg.toxicity}
                        onChange={(e) => updateGroupField(group, 'toxicity', Number(e.target.value))}
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Env. Stability</span>
                        <span className={isExp ? 'text-purple-300' : 'text-emerald-300'}>
                          {Math.round(cfg.environmentalStability * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1.0}
                        step={0.05}
                        value={cfg.environmentalStability}
                        onChange={(e) =>
                          updateGroupField(group, 'environmentalStability', Number(e.target.value))
                        }
                        className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                      />
                    </div>

                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Resource Dist.</span>
                      </div>
                      <select
                        value={cfg.resourceDistribution}
                        onChange={(e) =>
                          updateGroupField(
                            group,
                            'resourceDistribution',
                            e.target.value as ResourceDistributionMode
                          )
                        }
                        className="w-full bg-[#0e1526] border border-[#1e293b] rounded px-2 py-1 text-slate-200"
                      >
                        <option value="uniform">Uniform</option>
                        <option value="clustered">Clustered</option>
                        <option value="sparse">Sparse</option>
                      </select>
                    </div>

                    <div className="col-span-2 bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-300">Mutation Profile</span>
                        <div className="flex gap-1">
                          {(['none', 'minor', 'moderate', 'high'] as MutationMode[]).map((m) => (
                            <button
                              key={m}
                              onClick={() => handleMutationModeChange(group, m)}
                              className={`px-2 py-0.5 rounded text-[10px] uppercase border ${
                                cfg.mutationMode === m
                                  ? isExp
                                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-[#0e1526] text-slate-400 border-[#1e293b]'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Prob</span>
                            <span>{Math.round(cfg.mutationProbability * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={0.8}
                            step={0.02}
                            value={cfg.mutationProbability}
                            onChange={(e) =>
                              updateGroupField(group, 'mutationProbability', Number(e.target.value))
                            }
                            className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Strength</span>
                            <span>{Math.round(cfg.mutationStrength * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={0.5}
                            step={0.02}
                            value={cfg.mutationStrength}
                            onChange={(e) =>
                              updateGroupField(group, 'mutationStrength', Number(e.target.value))
                            }
                            className={`w-full ${isExp ? 'accent-purple-400' : 'accent-emerald-400'}`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Diff Preview & Launch */}
          <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono font-bold text-slate-200 uppercase">
                Isolated Parameter Differences ({parameterDiffs.length})
              </div>
              {parameterDiffs.length === 0 ? (
                <p className="text-[11px] font-mono text-amber-300">
                  Control and Experimental configurations are currently identical (useful as a
                  negative control / determinism check).
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {parameterDiffs.map((d) => (
                    <span
                      key={d.key}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#090d16] border border-[#1e293b] text-slate-300"
                    >
                      {d.label}: <span className="text-emerald-300">{d.controlValue}</span> →{' '}
                      <span className="text-purple-300">{d.experimentalValue}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleStartExperiment}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#090d16] font-mono font-bold text-xs hover:brightness-110 transition-all shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              LAUNCH CONTROLLED EXPERIMENT
            </button>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: RESULTS & COMPARISON */}
      {subView === 'results' && (
        <>
          {!activeRecord || !outcome ? (
            <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-10 text-center space-y-3">
              <FlaskConical className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="text-sm font-mono font-bold text-slate-200">
                No Active or Loaded Experiment
              </div>
              <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                Configure and launch a controlled experiment in Experiment Setup, or reopen a past
                run from Saved History.
              </p>
              <button
                onClick={() => setSubView('setup')}
                className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-mono"
              >
                Go to Experiment Setup
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Scientific Methodology & Parameter Diff Summary */}
              <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-cyan-400" />
                    <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                      Experiment Summary & Controlled Conditions
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRecord.parameterDiffs.map((d) => (
                      <span
                        key={d.key}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#090d16] border border-[#1e293b] text-slate-300"
                      >
                        {d.label}: <span className="text-emerald-300">{d.controlValue}</span> vs{' '}
                        <span className="text-purple-300">{d.experimentalValue}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-300">{activeRecord.description}</p>
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2.5 text-[11px] font-mono text-amber-200/90">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{outcome.methodologyNote}</span>
                </div>
              </div>

              {/* Side-by-Side Group Telemetry Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[outcome.control, outcome.experimental].map((grp) => {
                  const isExp = grp.groupLabel === 'Experimental';
                  return (
                    <div
                      key={grp.groupLabel}
                      className={`bg-[#0e1526] border rounded-2xl p-5 space-y-3 ${
                        isExp ? 'border-purple-500/35' : 'border-emerald-500/35'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isExp ? 'bg-purple-400' : 'bg-emerald-400'
                            }`}
                          />
                          <span className="text-sm font-mono font-bold text-slate-100 uppercase">
                            {grp.groupLabel} Group (t#{grp.tick})
                          </span>
                        </div>
                        <span className="text-xs font-mono text-slate-400">
                          Gen #{grp.maxGeneration} • Health {grp.ecosystemHealth}/100
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">FINAL / PEAK POP</div>
                          <div className="text-sm font-bold text-slate-100">
                            {grp.finalPopulation}{' '}
                            <span className="text-[11px] text-slate-400">/ {grp.peakPopulation}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {grp.netGrowthPct >= 0 ? '+' : ''}
                            {grp.netGrowthPct}% net ({grp.totalBirths}b / {grp.totalLost}d)
                          </div>
                        </div>
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">BIODIVERSITY (H′)</div>
                          <div className="text-sm font-bold text-cyan-300">
                            {grp.biodiversityIndex}/100
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {grp.speciesRichness}/4 sp • GenDiv {grp.geneticDiversityIndex}
                          </div>
                        </div>
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">STABILITY INDEX</div>
                          <div className="text-sm font-bold text-amber-300">
                            {grp.ecosystemStabilityIndex}/100
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Mean {grp.meanStabilityIndex} • CV {grp.populationCV}%
                          </div>
                        </div>
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">MUTATIONS</div>
                          <div className="text-sm font-bold text-purple-300">
                            {grp.mutationFrequency.toFixed(2)}/b
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {grp.totalMutations} tot ({grp.significantMutations} sig)
                          </div>
                        </div>
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">COMPATIBILITY</div>
                          <div className="text-sm font-bold text-emerald-300">
                            {grp.averageCompatibility}%
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Avg Fit {grp.averageFitness}
                          </div>
                        </div>
                        <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                          <div className="text-[10px] text-slate-400">EXTINCTIONS</div>
                          <div className="text-sm font-bold text-rose-300">
                            {grp.extinctionCount}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Resilience {grp.ecosystemResilienceIndex}/100
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Population Comparison & Side-by-Side Biodiversity / Stability Graphs */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-sm font-mono font-bold text-slate-100 uppercase">
                        Population Trajectory Comparison
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-mono">
                      <span className="text-emerald-400">● Control</span>
                      <span className="text-purple-400">● Experimental</span>
                    </div>
                  </div>
                  <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[190px]">
                      <polyline fill="none" stroke="#10b981" strokeWidth="2.4" points={chartSeries.ctrlPop} />
                      <polyline fill="none" stroke="#a855f7" strokeWidth="2.4" points={chartSeries.expPop} />
                    </svg>
                    <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                      <span>Tick 0</span>
                      <span>Peak Scale: {chartSeries.maxPop} orgs</span>
                      <span>Tick {outcome.durationTicks}</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-slate-100">Biodiversity Index (0–100)</span>
                      <span className="text-cyan-300">
                        {outcome.control.biodiversityIndex} vs {outcome.experimental.biodiversityIndex}
                      </span>
                    </div>
                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[145px]">
                        <polyline fill="none" stroke="#10b981" strokeWidth="2.4" points={chartSeries.ctrlBio} />
                        <polyline fill="none" stroke="#a855f7" strokeWidth="2.4" points={chartSeries.expBio} />
                      </svg>
                    </div>
                  </div>

                  <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-slate-100">Stability Index (0–100)</span>
                      <span className="text-amber-300">
                        {outcome.control.ecosystemStabilityIndex} vs {outcome.experimental.ecosystemStabilityIndex}
                      </span>
                    </div>
                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[145px]">
                        <polyline fill="none" stroke="#10b981" strokeWidth="2.4" points={chartSeries.ctrlStab} />
                        <polyline fill="none" stroke="#a855f7" strokeWidth="2.4" points={chartSeries.expStab} />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* Observed Differences Between Groups */}
              <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-mono font-bold text-slate-100 uppercase">
                    Observed Differences Between Groups
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {outcome.observedDifferences.map((diff) => (
                    <div
                      key={diff.id}
                      className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-slate-100">
                          {diff.metric}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                            diff.direction === 'higher'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : diff.direction === 'lower'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {diff.deltaLabel}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-300">
                        Control: <span className="text-emerald-300">{diff.controlValue}</span> | Exp:{' '}
                        <span className="text-purple-300">{diff.experimentalValue}</span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-400 leading-relaxed">
                        {diff.interpretation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Species Survival & Trait Distribution Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Species Survival Comparison */}
                <div className="lg:col-span-5 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-mono font-bold text-slate-100 uppercase">
                      Species Survival Comparison
                    </h3>
                  </div>
                  <div className="space-y-2.5">
                    {outcome.control.speciesOutcomes.map((cSp, idx) => {
                      const eSp = outcome.experimental.speciesOutcomes[idx];
                      return (
                        <div
                          key={cSp.species}
                          className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3 space-y-2 text-xs font-mono"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: getSpeciesColor(cSp.species) }}
                              />
                              <span className="font-bold text-slate-100">{cSp.species}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">
                              Init: {cSp.initialCount}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div className="bg-[#0e1526] rounded p-2 border border-emerald-500/20">
                              <div className="text-[9px] text-emerald-400">CONTROL</div>
                              <div className="text-slate-100">
                                {cSp.finalCount} live ({cSp.survivalRatePct}%)
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Repro {cSp.reproductiveSuccessRate}% • Fit {cSp.averageFitness}
                              </div>
                            </div>
                            <div className="bg-[#0e1526] rounded p-2 border border-purple-500/20">
                              <div className="text-[9px] text-purple-400">EXPERIMENTAL</div>
                              <div className="text-slate-100">
                                {eSp.finalCount} live ({eSp.survivalRatePct}%)
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Repro {eSp.reproductiveSuccessRate}% • Fit {eSp.averageFitness}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Trait Distribution Comparison */}
                <div className="lg:col-span-7 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Dna className="w-4 h-4 text-cyan-400" />
                      <h3 className="text-sm font-mono font-bold text-slate-100 uppercase">
                        Trait Distribution Comparisons
                      </h3>
                    </div>
                    <select
                      value={selectedTrait}
                      onChange={(e) => setSelectedTrait(e.target.value as GeneticTraitKey)}
                      className="bg-[#090d16] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs font-mono text-cyan-300"
                    >
                      {ALL_GENETIC_TRAITS.map((k) => (
                        <option key={k} value={k}>
                          {GENETIC_TRAIT_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedTraitCmp && (
                    <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-3.5 space-y-2.5 text-xs font-mono">
                      <div className="flex justify-between text-slate-300">
                        <span>{selectedTraitCmp.label} Phenotypic Band Shares (Low / Mid / High)</span>
                        <span className="text-cyan-300">
                          Diff: {selectedTraitCmp.differencePercentOfSpan >= 0 ? '+' : ''}
                          {selectedTraitCmp.differencePercentOfSpan}% span
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-[11px]">
                        {[
                          {
                            name: 'Low Band',
                            c: selectedTraitCmp.controlLowShare,
                            e: selectedTraitCmp.experimentalLowShare,
                          },
                          {
                            name: 'Mid Band',
                            c: selectedTraitCmp.controlMidShare,
                            e: selectedTraitCmp.experimentalMidShare,
                          },
                          {
                            name: 'High Band',
                            c: selectedTraitCmp.controlHighShare,
                            e: selectedTraitCmp.experimentalHighShare,
                          },
                        ].map((b) => (
                          <div key={b.name} className="space-y-1">
                            <div className="text-slate-400">{b.name}</div>
                            <div className="text-emerald-300">Ctrl: {b.c.toFixed(1)}%</div>
                            <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                              <div className="h-full bg-emerald-400" style={{ width: `${b.c}%` }} />
                            </div>
                            <div className="text-purple-300">Exp: {b.e.toFixed(1)}%</div>
                            <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                              <div className="h-full bg-purple-400" style={{ width: `${b.e}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs font-mono">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[10px] text-slate-400 uppercase">
                          <th className="py-2 pr-2">Trait</th>
                          <th className="py-2 px-2">Control Mean ± σ</th>
                          <th className="py-2 px-2">Exp. Mean ± σ</th>
                          <th className="py-2 pl-2">Span Δ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1e293b]/60">
                        {outcome.traitComparisons.map((tc) => (
                          <tr
                            key={tc.trait}
                            onClick={() => setSelectedTrait(tc.trait)}
                            className={`cursor-pointer ${
                              selectedTrait === tc.trait ? 'bg-cyan-500/10' : 'hover:bg-white/[0.02]'
                            }`}
                          >
                            <td className="py-1.5 pr-2 text-slate-100">{tc.label}</td>
                            <td className="py-1.5 px-2 text-emerald-300">
                              {tc.controlMean}
                              {tc.unit} ± {tc.controlStd}
                            </td>
                            <td className="py-1.5 px-2 text-purple-300">
                              {tc.experimentalMean}
                              {tc.unit} ± {tc.experimentalStd}
                            </td>
                            <td
                              className={`py-1.5 pl-2 ${
                                tc.differencePercentOfSpan > 0
                                  ? 'text-emerald-400'
                                  : tc.differencePercentOfSpan < 0
                                  ? 'text-rose-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {tc.differencePercentOfSpan >= 0 ? '+' : ''}
                              {tc.differencePercentOfSpan.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* SUBVIEW 3: EXPERIMENT HISTORY */}
      {subView === 'history' && (
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-mono font-bold text-slate-100 uppercase tracking-wider">
                Saved Experiment History
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {history.length} saved record{history.length === 1 ? '' : 's'} (persisted locally)
            </span>
          </div>

          {history.length === 0 ? (
            <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-8 text-center text-xs font-mono text-slate-400">
              No saved experiments yet. Completed experiments are saved automatically, or click
              Save during any run.
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" /> {rec.status.toUpperCase()}
                      </span>
                      <span className="text-sm font-mono font-bold text-slate-100">{rec.name}</span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {rec.outcome.currentTick}/{rec.durationTicks}t • Seed: {rec.randomSeed}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{rec.description}</p>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-300">
                      <span>
                        Pop: <strong className="text-emerald-300">{rec.outcome.control.finalPopulation}</strong> vs{' '}
                        <strong className="text-purple-300">{rec.outcome.experimental.finalPopulation}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Bio: {rec.outcome.control.biodiversityIndex} vs{' '}
                        {rec.outcome.experimental.biodiversityIndex}
                      </span>
                      <span>•</span>
                      <span>
                        Stab: {rec.outcome.control.ecosystemStabilityIndex} vs{' '}
                        {rec.outcome.experimental.ecosystemStabilityIndex}
                      </span>
                      <span>•</span>
                      <span className="text-slate-500">
                        {new Date(rec.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleReopenRecord(rec)}
                      className="px-3 py-1.5 rounded-lg text-xs font-mono bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25"
                    >
                      Reopen Results
                    </button>
                    <button
                      onClick={() => handleCloneRecordToSetup(rec)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono bg-[#0e1526] border border-[#1e293b] text-slate-300 hover:text-white"
                    >
                      <Copy className="w-3.5 h-3.5" /> Clone Setup
                    </button>
                    <button
                      onClick={() => handleDeleteRecord(rec.id)}
                      className="p-1.5 rounded-lg bg-[#0e1526] border border-[#1e293b] text-slate-400 hover:text-rose-400"
                      title="Delete Experiment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
