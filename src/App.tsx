import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ActiveTab, SimulationConfig, Organism, Resource, SimulationStats, SimulationLog } from './types/simulation';
import { initializeSimulation, updateSimulation, spawnOrganism, spawnResource } from './simulation/engine';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { EcosystemView } from './components/EcosystemView';
import { OrganismsView } from './components/OrganismsView';
import { ResearchLab } from './components/ResearchLab';
import { AnalyticsView } from './components/AnalyticsView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  const [config, setConfig] = useState<SimulationConfig>(() => {
    const saved = localStorage.getItem('genesis_config');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return {
      width: 3000,
      height: 2000,
      initialOrganisms: 55,
      initialResources: 90,
      resourceSpawnRate: 60,
      mutationRate: 0.08,
      temperature: 22,
      toxicity: 0,
      gravity: 1.0,
      dayNightCycle: false,
      speed: 1,
      isRunning: true
    };
  });

  // Simulation state
  const [simulationData, setSimulationData] = useState(() => initializeSimulation({
    width: 3000,
    height: 2000,
    initialOrganisms: 55,
    initialResources: 90,
    resourceSpawnRate: 60,
    mutationRate: 0.08,
    temperature: 22,
    toxicity: 0,
    gravity: 1.0,
    dayNightCycle: false,
    speed: 1,
    isRunning: true
  }));

  const [selectedOrganism, setSelectedOrganism] = useState<Organism | null>(null);

  // Save config to localStorage
  useEffect(() => {
    localStorage.setItem('genesis_config', JSON.stringify(config));
  }, [config]);

  // Reset simulation handler
  const handleReset = useCallback(() => {
    const fresh = initializeSimulation(config);
    setSimulationData(fresh);
    setSelectedOrganism(null);
  }, [config]);

  // Preset scenarios loader
  const handleLoadPreset = (presetName: string) => {
    let newConfig = { ...config };
    if (presetName === 'primordial') {
      newConfig = { ...newConfig, temperature: 22, toxicity: 0, initialOrganisms: 65, initialResources: 120, resourceSpawnRate: 80 };
    } else if (presetName === 'predator') {
      newConfig = { ...newConfig, temperature: 24, toxicity: 5, initialOrganisms: 70, initialResources: 90, resourceSpawnRate: 60 };
    } else if (presetName === 'harsh') {
      newConfig = { ...newConfig, temperature: 38, toxicity: 65, initialOrganisms: 40, initialResources: 40, resourceSpawnRate: 30 };
    }
    setConfig(newConfig);
    const fresh = initializeSimulation(newConfig);
    setSimulationData(fresh);
    setSelectedOrganism(null);
  };

  // Spawn manual organism
  const handleSpawnOrganism = (species?: any) => {
    const newOrg = spawnOrganism(config.width, config.height, species);
    setSimulationData(prev => ({
      ...prev,
      organisms: [...prev.organisms, newOrg]
    }));
  };

  // Spawn manual resource
  const handleSpawnResource = () => {
    const newRes = spawnResource(config.width, config.height);
    setSimulationData(prev => ({
      ...prev,
      resources: [...prev.resources, newRes]
    }));
  };

  // Simulation tick loop
  useEffect(() => {
    if (!config.isRunning) return;

    const intervalTime = Math.max(16, 50 / config.speed);
    const timer = setInterval(() => {
      setSimulationData(prev => {
        const next = updateSimulation(prev.organisms, prev.resources, config, prev.stats, prev.logs);
        // Update selected organism reference if it still exists
        if (selectedOrganism) {
          const found = next.organisms.find(o => o.id === selectedOrganism.id);
          if (found) setSelectedOrganism(found);
        }
        return next;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [config, selectedOrganism]);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-[#090d16]">
      
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        config={config}
        setConfig={setConfig}
        onReset={handleReset}
        population={simulationData.stats.totalPopulation}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-16">
        {activeTab === 'dashboard' && (
          <Dashboard
            stats={simulationData.stats}
            logs={simulationData.logs}
            config={config}
            setConfig={setConfig}
            setActiveTab={setActiveTab}
            onLoadPreset={handleLoadPreset}
          />
        )}

        {activeTab === 'ecosystem' && (
          <EcosystemView
            organisms={simulationData.organisms}
            resources={simulationData.resources}
            config={config}
            setConfig={setConfig}
            stats={simulationData.stats}
            onSpawnOrganism={handleSpawnOrganism}
            onSpawnResource={handleSpawnResource}
            selectedOrganism={selectedOrganism}
            setSelectedOrganism={setSelectedOrganism}
          />
        )}

        {activeTab === 'organisms' && (
          <OrganismsView
            organisms={simulationData.organisms}
            onSelectOrganism={(org) => {
              setSelectedOrganism(org);
              setActiveTab('ecosystem');
            }}
          />
        )}

        {activeTab === 'lab' && (
          <ResearchLab
            config={config}
            setConfig={setConfig}
            onReset={handleReset}
            onLoadPreset={handleLoadPreset}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            stats={simulationData.stats}
          />
        )}
      </main>

    </div>
  );
}
