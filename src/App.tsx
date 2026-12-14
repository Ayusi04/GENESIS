import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ActiveTab, SimulationConfig, SpeciesType } from './types/simulation';
import { SimulationController, SimulationUISnapshot, loadSavedConfig } from './simulation/SimulationController';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { EcosystemView } from './components/EcosystemView';
import { OrganismsView } from './components/OrganismsView';
import { ResearchLab } from './components/ResearchLab';
import { AnalyticsView } from './components/AnalyticsView';
import { EnvironmentView } from './components/EnvironmentView';
import { EvolutionView } from './components/EvolutionView';
import { ExperimentsView } from './components/ExperimentsView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  // Controller lives outside React render cycle
  const controllerRef = useRef<SimulationController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new SimulationController(loadSavedConfig());
  }
  const controller = controllerRef.current;

  const [config, setConfigState] = useState<SimulationConfig>(() => controller.getConfig());
  const [snapshot, setSnapshot] = useState<SimulationUISnapshot>(() => controller.getSnapshot());

  // Sync config updates to both React state and controller
  const setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>> = useCallback(
    (updater) => {
      controller.updateConfig(updater);
      setConfigState(controller.getConfig());
    },
    [controller]
  );

  // Start requestAnimationFrame simulation loop and subscribe to throttled UI snapshots
  useEffect(() => {
    const unsubscribe = controller.subscribeUI((nextSnapshot) => {
      setSnapshot(nextSnapshot);
    });
    controller.startLoop();

    return () => {
      unsubscribe();
      controller.destroy();
    };
  }, [controller]);

  const handleReset = useCallback(() => {
    controller.reset();
    setConfigState(controller.getConfig());
  }, [controller]);

  const handleRestoreDefaults = useCallback(() => {
    controller.restoreDefaultConditions();
    setConfigState(controller.getConfig());
  }, [controller]);

  const handleLoadPreset = useCallback(
    (presetName: string) => {
      controller.loadPreset(presetName);
      setConfigState(controller.getConfig());
    },
    [controller]
  );

  const handleSpawnOrganism = useCallback(
    (species?: SpeciesType) => {
      controller.spawnManualOrganism(species);
    },
    [controller]
  );

  const handleSpawnResource = useCallback(() => {
    controller.spawnManualResource();
  }, [controller]);

  const handleSelectOrganism = useCallback(
    (id: string | null) => {
      controller.selectOrganism(id);
    },
    [controller]
  );

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-[#090d16]">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        config={config}
        setConfig={setConfig}
        onReset={handleReset}
        population={snapshot.stats.totalPopulation}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-16">
        {activeTab === 'dashboard' && (
          <Dashboard
            stats={snapshot.stats}
            logs={snapshot.logs}
            config={config}
            setConfig={setConfig}
            setActiveTab={setActiveTab}
            onLoadPreset={handleLoadPreset}
          />
        )}

        {activeTab === 'ecosystem' && (
          <EcosystemView
            controller={controller}
            config={config}
            setConfig={setConfig}
            stats={snapshot.stats}
            birthHistory={snapshot.birthHistory}
            mutationHistory={snapshot.mutationHistory}
            lineageMap={snapshot.lineageMap}
            onSpawnOrganism={handleSpawnOrganism}
            onSpawnResource={handleSpawnResource}
            selectedOrganism={snapshot.selectedOrganism}
            onSelectOrganism={handleSelectOrganism}
            fps={snapshot.fps}
          />
        )}

        {activeTab === 'environment' && (
          <EnvironmentView
            stats={snapshot.stats}
            environmentalEvents={snapshot.environmentalEvents}
            config={config}
            setConfig={setConfig}
            onTriggerEvent={(type) => controller.triggerEnvironmentalEvent(type)}
          />
        )}

        {activeTab === 'organisms' && (
          <OrganismsView
            organisms={snapshot.organisms}
            onSelectOrganism={(org) => {
              controller.selectOrganism(org.id);
              setActiveTab('ecosystem');
            }}
          />
        )}

        {activeTab === 'lab' && (
          <ResearchLab
            config={config}
            setConfig={setConfig}
            onReset={handleReset}
            onRestoreDefaults={handleRestoreDefaults}
            onLoadPreset={handleLoadPreset}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            stats={snapshot.stats}
            birthHistory={snapshot.birthHistory}
            mutationHistory={snapshot.mutationHistory}
            selectionHistory={snapshot.selectionHistory}
            organisms={snapshot.organisms}
          />
        )}

        {activeTab === 'evolution' && (
          <EvolutionView
            stats={snapshot.stats}
            birthHistory={snapshot.birthHistory}
            mutationHistory={snapshot.mutationHistory}
            organisms={snapshot.organisms}
          />
        )}

        {activeTab === 'experiments' && (
          <ExperimentsView baseConfig={config} />
        )}
      </main>
    </div>
  );
}
