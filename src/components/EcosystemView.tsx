import React, { useRef, useEffect, useState } from 'react';
import { Organism, Resource, SimulationConfig, SimulationStats } from '../types/simulation';
import { Play, Pause, RotateCcw, ZoomIn, ZoomOut, Plus, Eye, Sparkles, Shield, Zap, Activity, Crosshair } from 'lucide-react';
import { spawnOrganism, spawnResource } from '../simulation/engine';

interface EcosystemViewProps {
  organisms: Organism[];
  resources: Resource[];
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  stats: SimulationStats;
  onSpawnOrganism: (species?: any) => void;
  onSpawnResource: () => void;
  selectedOrganism: Organism | null;
  setSelectedOrganism: (org: Organism | null) => void;
}

export const EcosystemView: React.FC<EcosystemViewProps> = ({
  organisms,
  resources,
  config,
  setConfig,
  stats,
  onSpawnOrganism,
  onSpawnResource,
  selectedOrganism,
  setSelectedOrganism
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showTrails, setShowTrails] = useState(true);
  const [showPerception, setShowPerception] = useState(false);

  // Canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI
    const width = config.width;
    const height = config.height;
    canvas.width = width;
    canvas.height = height;

    ctx.clearRect(0, 0, width, height);

    // Background grid / environment styling
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, width, height);

    // Draw subtle grid lines
    ctx.strokeStyle = '#111c33';
    ctx.lineWidth = 1;
    const gridSize = 80;
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw resources
    resources.forEach(res => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(res.x, res.y, res.type === 'crystal' ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = res.type === 'crystal' ? '#3b82f6' : res.type === 'mineral' ? '#06b6d4' : '#10b981';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.restore();
    });

    // Draw organisms
    organisms.forEach(org => {
      ctx.save();
      const isSelected = selectedOrganism?.id === org.id;

      // Draw perception radius if enabled
      if (showPerception || isSelected) {
        ctx.beginPath();
        ctx.arc(org.x, org.y, org.genome.perception, 0, Math.PI * 2);
        ctx.strokeStyle = org.color + '22';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw path trails
      if (showTrails && org.pathHistory && org.pathHistory.length > 1) {
        ctx.beginPath();
        ctx.moveTo(org.pathHistory[0].x, org.pathHistory[0].y);
        for (let i = 1; i < org.pathHistory.length; i++) {
          ctx.lineTo(org.pathHistory[i].x, org.pathHistory[i].y);
        }
        ctx.strokeStyle = org.color + '44';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Draw organism body
      ctx.beginPath();
      ctx.arc(org.x, org.y, org.genome.size, 0, Math.PI * 2);
      ctx.fillStyle = org.color;
      ctx.shadowColor = org.color;
      ctx.shadowBlur = isSelected ? 16 : 8;
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw direction vector eye indicator
      const angle = Math.atan2(org.vy, org.vx);
      const eyeX = org.x + Math.cos(angle) * (org.genome.size * 0.7);
      const eyeY = org.y + Math.sin(angle) * (org.genome.size * 0.7);
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Energy mini bar
      const barWidth = org.genome.size * 2;
      const barHeight = 3;
      const barX = org.x - barWidth / 2;
      const barY = org.y - org.genome.size - 8;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(barX, barY, barWidth, barHeight);
      ctx.fillStyle = org.energy > 30 ? '#10b981' : '#ef4444';
      ctx.fillRect(barX, barY, barWidth * Math.min(1, org.energy / org.maxEnergy), barHeight);

      ctx.restore();
    });

  }, [organisms, resources, config.width, config.height, selectedOrganism, showTrails, showPerception]);

  // Handle canvas click to select organism
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // Find clicked organism
    let clicked: Organism | null = null;
    let minD = 30;
    for (const org of organisms) {
      const d = Math.hypot(org.x - clickX, org.y - clickY);
      if (d < Math.max(org.genome.size + 5, minD)) {
        minD = d;
        clicked = org;
      }
    }
    setSelectedOrganism(clicked);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-4 animate-fadeIn">
      
      {/* Simulation Controls Toolbar */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => setConfig(c => ({ ...c, isRunning: !c.isRunning }))}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono text-xs font-semibold transition-all ${
              config.isRunning
                ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400 hover:bg-amber-500/25'
                : 'bg-emerald-500 text-[#090d16] hover:bg-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
            }`}
          >
            {config.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {config.isRunning ? 'PAUSE SIMULATION' : 'RUN SIMULATION'}
          </button>

          <button
            onClick={() => {
              onSpawnOrganism();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090d16] border border-[#1e293b] text-slate-200 hover:border-emerald-500/50 hover:text-emerald-400 text-xs font-mono transition-all"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            Spawn Organism
          </button>

          <button
            onClick={onSpawnResource}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090d16] border border-[#1e293b] text-slate-200 hover:border-blue-500/50 hover:text-blue-400 text-xs font-mono transition-all"
          >
            <Zap className="w-4 h-4 text-blue-400" />
            Drop Resource
          </button>
        </div>

        {/* View Toggles & Zoom */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTrails(t => !t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showTrails ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Trails: {showTrails ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => setShowPerception(p => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showPerception ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Perception: {showPerception ? 'ON' : 'OFF'}
          </button>

          <div className="flex items-center gap-1 bg-[#090d16] border border-[#1e293b] rounded-xl p-1">
            <button
              onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/5 transition-all"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono px-2 text-slate-400">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(z => Math.min(2.5, z + 0.25))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/5 transition-all"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>

      {/* Main Interactive Ecosystem Viewport & Inspection Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Canvas Area */}
        <div 
          ref={containerRef}
          className="lg:col-span-3 bg-[#0e1526] border border-[#1e293b] rounded-2xl overflow-hidden relative shadow-2xl flex items-center justify-center min-h-[600px]"
        >
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-[#090d16]/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-[#1e293b] text-xs font-mono text-slate-300 pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Sector Coordinates: 3000 x 2000 px | FPS: 60
          </div>

          <div className="overflow-auto w-full h-[650px] flex items-center justify-center cursor-crosshair">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 0.1s ease-out' }}
              className="rounded-xl shadow-inner"
            />
          </div>

          <div className="absolute bottom-4 right-4 z-10 bg-[#090d16]/90 backdrop-blur-md px-4 py-2 rounded-xl border border-[#1e293b] text-xs font-mono text-slate-400 flex items-center gap-4 pointer-events-none">
            <div>Tip: Click any organism to inspect DNA</div>
          </div>
        </div>

        {/* Inspection Panel or Quick Stats Sidebar */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-6 flex flex-col justify-between">
          
          {selectedOrganism ? (
            <div className="space-y-6 animate-fadeIn">
              <div className="flex items-center justify-between pb-4 border-b border-[#1e293b]">
                <div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    SPECIMEN INSPECTED
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">{selectedOrganism.name}</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedOrganism.species}</p>
                </div>
                <button
                  onClick={() => setSelectedOrganism(null)}
                  className="text-xs font-mono text-slate-400 hover:text-white px-2 py-1 rounded bg-[#090d16] border border-[#1e293b]"
                >
                  Close
                </button>
              </div>

              {/* Vitals */}
              <div className="space-y-3 font-mono text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Energy Level:</span>
                    <span className="text-white">{Math.round(selectedOrganism.energy)} / {selectedOrganism.maxEnergy}</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div 
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, (selectedOrganism.energy / selectedOrganism.maxEnergy) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Health Status:</span>
                    <span className="text-white">{Math.round(selectedOrganism.health)}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div 
                      className="h-full rounded-full bg-cyan-500 transition-all"
                      style={{ width: `${selectedOrganism.health}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Generation</div>
                    <div className="text-sm font-bold text-white mt-0.5">#{selectedOrganism.generation}</div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Age (Ticks)</div>
                    <div className="text-sm font-bold text-white mt-0.5">{selectedOrganism.age}</div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Food Eaten</div>
                    <div className="text-sm font-bold text-white mt-0.5">{selectedOrganism.foodEaten}</div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Offspring</div>
                    <div className="text-sm font-bold text-white mt-0.5">{selectedOrganism.offspringCount}</div>
                  </div>
                </div>
              </div>

              {/* Genome DNA */}
              <div className="space-y-3 pt-2 border-t border-[#1e293b]">
                <h4 className="text-xs font-mono font-bold text-emerald-400">GENOME DNA PROFILE</h4>
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Aggression:</span>
                    <span className="text-white">{(selectedOrganism.genome.aggression * 100).toFixed(0)}%</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Speed:</span>
                    <span className="text-white">{selectedOrganism.genome.speed.toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Metabolism:</span>
                    <span className="text-white">{selectedOrganism.genome.metabolism.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Perception:</span>
                    <span className="text-white">{Math.round(selectedOrganism.genome.perception)}px</span>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            <div className="text-center py-16 space-y-4 my-auto">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <Crosshair className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">No Specimen Selected</h3>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Click any organism in the live ecosystem canvas to inspect its telemetry, genome DNA, and behavioral state.
                </p>
              </div>
            </div>
          )}

          {/* Quick Ecosystem summary footer */}
          <div className="pt-4 border-t border-[#1e293b] space-y-2 font-mono text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Total Population:</span>
              <span className="text-white font-bold">{stats.totalPopulation}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Ecosystem Health:</span>
              <span className="text-emerald-400 font-bold">{stats.ecosystemHealth}%</span>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
