import React from 'react';
import { SimulationStats, SpeciesType } from '../types/simulation';
import { BarChart3, Activity, Users, Zap, Shield } from 'lucide-react';
import { getSpeciesColor } from '../simulation/engine';

interface AnalyticsViewProps {
  stats: SimulationStats;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ stats }) => {
  const history = stats.history || [];
  const speciesList: SpeciesType[] = ['Photovore Alpha', 'Omnivore Beta', 'Apex Carnivore', 'Drifter Stalker'];

  // SVG chart dimensions
  const chartWidth = 700;
  const chartHeight = 220;

  const maxPop = Math.max(10, ...history.map(h => h.population));
  const maxRes = Math.max(20, ...history.map(h => h.resources));

  // Generate SVG path for population
  const popPoints = history.map((h, i) => {
    const x = (i / Math.max(1, history.length - 1)) * chartWidth;
    const y = chartHeight - (h.population / maxPop) * (chartHeight - 30) - 15;
    return `${x},${y}`;
  }).join(' ');

  // Generate SVG path for resources
  const resPoints = history.map((h, i) => {
    const x = (i / Math.max(1, history.length - 1)) * chartWidth;
    const y = chartHeight - (h.resources / maxRes) * (chartHeight - 30) - 15;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            TELEMETRY & ANALYTICS
          </div>
          <h1 className="text-2xl font-bold text-white">Ecosystem Analytics</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time telemetry tracking population dynamics, resource regeneration, and ecosystem health.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#090d16] border border-[#1e293b] px-4 py-2.5 rounded-xl font-mono text-xs">
          <span className="text-slate-400">Total Recorded Ticks:</span>
          <span className="text-emerald-400 font-bold">#{stats.timeStep}</span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Living Population</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.totalPopulation}</div>
          <div className="text-[11px] text-emerald-400 font-mono">Active specimens</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Total Created</div>
          <div className="text-2xl font-bold font-mono text-emerald-400">{stats.totalCreated}</div>
          <div className="text-[11px] text-slate-400 font-mono">Born / spawned</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Total Lost</div>
          <div className="text-2xl font-bold font-mono text-amber-400">{stats.totalLost}</div>
          <div className="text-[11px] text-slate-400 font-mono">Deceased specimens</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Average Energy</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.averageEnergy}</div>
          <div className="text-[11px] text-cyan-400 font-mono">Energy units / org</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Average Lifespan</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.averageLifespan}</div>
          <div className="text-[11px] text-purple-400 font-mono">Ticks mean lifespan</div>
        </div>

        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-mono text-slate-400">Biomass Resources</div>
          <div className="text-2xl font-bold font-mono text-white">{stats.totalResources}</div>
          <div className="text-[11px] text-blue-400 font-mono">Health: {stats.ecosystemHealth}%</div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Population History Chart */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Population History
            </h2>
            <span className="text-xs font-mono text-emerald-400">{stats.totalPopulation} peak</span>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-56 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting telemetry data...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-56 overflow-visible">
                {/* Horizontal grid lines */}
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />

                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  points={popPoints}
                />
              </svg>
            )}
          </div>
          <div className="flex justify-between text-xs font-mono text-slate-500">
            <span>Start</span>
            <span>Live Telemetry</span>
          </div>
        </div>

        {/* Resource Availability Chart */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-400" />
              Resource Availability History
            </h2>
            <span className="text-xs font-mono text-blue-400">{stats.totalResources} nodes</span>
          </div>

          <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-4 overflow-x-auto">
            {history.length < 2 ? (
              <div className="h-56 flex items-center justify-center text-xs font-mono text-slate-500">
                Collecting telemetry data...
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-56 overflow-visible">
                {/* Horizontal grid lines */}
                <line x1="0" y1="30" x2={chartWidth} y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="#1e293b" strokeDasharray="4 4" />
                <line x1="0" y1={chartHeight - 30} x2={chartWidth} y2={chartHeight - 30} stroke="#1e293b" strokeDasharray="4 4" />

                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2.5"
                  points={resPoints}
                />
              </svg>
            )}
          </div>
          <div className="flex justify-between text-xs font-mono text-slate-500">
            <span>Start</span>
            <span>Live Telemetry</span>
          </div>
        </div>

      </div>

    </div>
  );
};
