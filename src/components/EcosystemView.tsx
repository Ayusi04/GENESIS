import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Organism, SimulationConfig, SimulationStats, SpeciesType } from '../types/simulation';
import { SimulationController } from '../simulation/SimulationController';
import { SimulationRuntimeState } from '../simulation/engine';
import { Play, Pause, ZoomIn, ZoomOut, Plus, Zap, Crosshair, Maximize2 } from 'lucide-react';

interface EcosystemViewProps {
  controller: SimulationController;
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  stats: SimulationStats;
  onSpawnOrganism: (species?: SpeciesType) => void;
  onSpawnResource: () => void;
  selectedOrganism: Organism | null;
  onSelectOrganism: (id: string | null) => void;
  fps: number;
}

export const EcosystemView: React.FC<EcosystemViewProps> = ({
  controller,
  config,
  setConfig,
  stats,
  onSpawnOrganism,
  onSpawnResource,
  selectedOrganism,
  onSelectOrganism,
  fps,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showTrails, setShowTrails] = useState(true);
  const [showPerception, setShowPerception] = useState(false);
  const [spawnSpecies, setSpawnSpecies] = useState<SpeciesType | 'random'>('random');

  // Refs read by the 60fps requestAnimationFrame canvas renderer without re-subscribing
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const showTrailsRef = useRef(showTrails);
  const showPerceptionRef = useRef(showPerception);
  const configRef = useRef(config);

  zoomRef.current = zoom;
  panRef.current = pan;
  showTrailsRef.current = showTrails;
  showPerceptionRef.current = showPerception;
  configRef.current = config;

  // Panning state refs
  const isPanningRef = useRef(false);
  const didDragRef = useRef(false);
  const dragOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Track canvas backing dimensions
  const sizeRef = useRef({ width: 900, height: 600, dpr: 1 });

  const computeTransform = useCallback((viewW: number, viewH: number, worldW: number, worldH: number) => {
    const pad = 20;
    const availW = Math.max(100, viewW - pad * 2);
    const availH = Math.max(100, viewH - pad * 2);
    const fitScale = Math.min(availW / worldW, availH / worldH);
    const scale = fitScale * zoomRef.current;
    const offsetX = (viewW - worldW * scale) / 2 + panRef.current.x;
    const offsetY = (viewH - worldH * scale) / 2 + panRef.current.y;
    return { scale, offsetX, offsetY };
  }, []);

  // ResizeObserver for crisp high-DPI canvas sizing without resetting every frame
  useEffect(() => {
    const container = viewportRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, Math.floor(rect.width));
      const cssH = Math.max(420, Math.floor(rect.height));

      if (
        sizeRef.current.width !== cssW ||
        sizeRef.current.height !== cssH ||
        sizeRef.current.dpr !== dpr
      ) {
        sizeRef.current = { width: cssW, height: cssH, dpr };
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Subscribe to controller's requestAnimationFrame loop for direct 60fps canvas drawing
  useEffect(() => {
    const drawFrame = (runtime: SimulationRuntimeState) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width: viewW, height: viewH, dpr } = sizeRef.current;
      const cfg = configRef.current;
      const worldW = cfg.width;
      const worldH = cfg.height;
      const { scale, offsetX, offsetY } = computeTransform(viewW, viewH, worldW, worldH);

      // Clear screen in device pixels
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#060910';
      ctx.fillRect(0, 0, viewW, viewH);

      // Apply world camera transform
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);

      // Ecosystem world background
      const dayAmbient = cfg.dayNightCycle
        ? 0.5 + 0.5 * Math.sin(runtime.stats.timeStep * 0.015)
        : 1;
      ctx.fillStyle = cfg.dayNightCycle && dayAmbient < 0.4 ? '#070b14' : '#090d16';
      ctx.fillRect(0, 0, worldW, worldH);

      // Subtle grid lines inside world bounds
      ctx.strokeStyle = '#111c33';
      ctx.lineWidth = 1 / scale;
      const gridSize = 100;
      ctx.beginPath();
      for (let gx = gridSize; gx < worldW; gx += gridSize) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, worldH);
      }
      for (let gy = gridSize; gy < worldH; gy += gridSize) {
        ctx.moveTo(0, gy);
        ctx.lineTo(worldW, gy);
      }
      ctx.stroke();

      // Environmental boundary border
      ctx.strokeStyle = cfg.toxicity > 40 ? 'rgba(245, 158, 11, 0.45)' : 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 2 / scale;
      ctx.strokeRect(0, 0, worldW, worldH);

      // Draw resources
      const resources = runtime.resources;
      for (let i = 0; i < resources.length; i++) {
        const res = resources[i];
        const radius = res.type === 'crystal' ? 7 : res.type === 'mineral' ? 5.5 : 4.5;
        const fill = res.type === 'crystal' ? '#3b82f6' : res.type === 'mineral' ? '#06b6d4' : '#10b981';

        ctx.beginPath();
        ctx.arc(res.x, res.y, radius * 1.7, 0, Math.PI * 2);
        ctx.fillStyle = fill + '24';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(res.x, res.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
      }

      // Draw organisms
      const organisms = runtime.organisms;
      const selectedId = controller.getSelectedOrganismId();
      const trailsOn = showTrailsRef.current;
      const perceptionOn = showPerceptionRef.current;

      for (let i = 0; i < organisms.length; i++) {
        const org = organisms[i];
        const isSelected = selectedId === org.id;

        // Perception ring
        if (perceptionOn || isSelected) {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.perception, 0, Math.PI * 2);
          ctx.strokeStyle = org.color + (isSelected ? '55' : '22');
          ctx.lineWidth = 1 / scale;
          ctx.setLineDash([6, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Movement path trail
        if (trailsOn && org.pathHistory.length > 1) {
          ctx.beginPath();
          ctx.moveTo(org.pathHistory[0].x, org.pathHistory[0].y);
          for (let p = 1; p < org.pathHistory.length; p++) {
            ctx.lineTo(org.pathHistory[p].x, org.pathHistory[p].y);
          }
          ctx.strokeStyle = org.color + '44';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Soft outer glow halo
        ctx.beginPath();
        ctx.arc(org.x, org.y, org.genome.size * 1.45, 0, Math.PI * 2);
        ctx.fillStyle = org.color + (isSelected ? '44' : '1e');
        ctx.fill();

        // Organism body
        ctx.beginPath();
        ctx.arc(org.x, org.y, org.genome.size, 0, Math.PI * 2);
        ctx.fillStyle = org.color;
        ctx.fill();

        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2 / scale;
          ctx.stroke();
        }

        // Direction eye indicator using explicit org.direction
        const eyeX = org.x + Math.cos(org.direction) * (org.genome.size * 0.65);
        const eyeY = org.y + Math.sin(org.direction) * (org.genome.size * 0.65);
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, Math.max(2, org.genome.size * 0.25), 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Energy bar above organism
        const barWidth = org.genome.size * 2.2;
        const barHeight = 3;
        const barX = org.x - barWidth / 2;
        const barY = org.y - org.genome.size - 8;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = org.energy > 30 ? '#10b981' : '#ef4444';
        ctx.fillRect(barX, barY, barWidth * Math.min(1, Math.max(0, org.energy / org.maxEnergy)), barHeight);
      }
    };

    return controller.subscribeFrame(drawFrame);
  }, [controller, computeTransform]);

  // Mouse pan & click-to-select handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isPanningRef.current = true;
    didDragRef.current = false;
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPanningRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    if (Math.hypot(dx, dy) > 4) {
      didDragRef.current = true;
    }
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasDrag = didDragRef.current;
    isPanningRef.current = false;
    didDragRef.current = false;
    if (wasDrag) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    const { scale, offsetX, offsetY } = computeTransform(
      rect.width,
      rect.height,
      config.width,
      config.height
    );

    const worldX = (screenX - offsetX) / scale;
    const worldY = (screenY - offsetY) / scale;

    const organisms = controller.getRuntimeState().organisms;
    let clicked: Organism | null = null;
    let minD = 32 / scale;
    for (let i = 0; i < organisms.length; i++) {
      const org = organisms[i];
      const d = Math.hypot(org.x - worldX, org.y - worldY);
      if (d < Math.max(org.genome.size + 8 / scale, minD)) {
        minD = d;
        clicked = org;
      }
    }
    onSelectOrganism(clicked ? clicked.id : null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom(z => Number(Math.max(0.5, Math.min(4, z + delta)).toFixed(2)));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-4 animate-fadeIn">
      {/* Simulation Controls Toolbar */}
      <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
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

          <div className="flex items-center bg-[#090d16] border border-[#1e293b] rounded-xl overflow-hidden">
            <select
              value={spawnSpecies}
              onChange={(e) => setSpawnSpecies(e.target.value as SpeciesType | 'random')}
              className="bg-transparent px-2.5 py-2 text-xs font-mono text-slate-300 focus:outline-none border-r border-[#1e293b]"
              aria-label="Select species to spawn"
            >
              <option value="random" className="bg-[#090d16]">Random Species</option>
              <option value="Photovore Alpha" className="bg-[#090d16]">Photovore Alpha</option>
              <option value="Omnivore Beta" className="bg-[#090d16]">Omnivore Beta</option>
              <option value="Apex Carnivore" className="bg-[#090d16]">Apex Carnivore</option>
              <option value="Drifter Stalker" className="bg-[#090d16]">Drifter Stalker</option>
            </select>
            <button
              onClick={() => onSpawnOrganism(spawnSpecies === 'random' ? undefined : spawnSpecies)}
              disabled={stats.totalPopulation >= config.maxPopulation}
              className="flex items-center gap-1.5 px-3.5 py-2 text-slate-200 hover:text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono transition-all"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              Spawn
            </button>
          </div>

          <button
            onClick={onSpawnResource}
            disabled={stats.totalResources >= config.maxResources}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090d16] border border-[#1e293b] text-slate-200 hover:border-blue-500/50 hover:text-blue-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono transition-all"
          >
            <Zap className="w-4 h-4 text-blue-400" />
            Drop Resource
          </button>
        </div>

        {/* View Toggles & Zoom */}
        <div className="flex flex-wrap items-center gap-3">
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
              onClick={() => setZoom(z => Number(Math.max(0.5, z - 0.25).toFixed(2)))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/5 transition-all"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono px-2 text-slate-400">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(z => Number(Math.min(4, z + 0.25).toFixed(2)))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/5 transition-all"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleResetView}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/5 transition-all"
              title="Fit Ecosystem to View"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Ecosystem Viewport & Inspection Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Canvas Area */}
        <div
          ref={viewportRef}
          className="lg:col-span-3 bg-[#0e1526] border border-[#1e293b] rounded-2xl overflow-hidden relative shadow-2xl h-[640px]"
        >
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-[#090d16]/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-[#1e293b] text-xs font-mono text-slate-300 pointer-events-none">
            <span className={`w-2 h-2 rounded-full ${config.isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            Sector: {config.width} × {config.height} px | FPS: {fps} | Pop: {stats.totalPopulation}/{config.maxPopulation}
          </div>

          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => { isPanningRef.current = false; }}
            onWheel={handleWheel}
            className="block w-full h-full cursor-crosshair select-none"
          />

          <div className="absolute bottom-4 right-4 z-10 bg-[#090d16]/90 backdrop-blur-md px-4 py-2 rounded-xl border border-[#1e293b] text-xs font-mono text-slate-400 flex items-center gap-4 pointer-events-none">
            <div>Click organism to inspect • Drag to pan • Scroll to zoom</div>
          </div>
        </div>

        {/* Inspection Panel */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          {selectedOrganism ? (
            <div className="space-y-5 animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-[#1e293b]">
                <div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    SPECIMEN INSPECTED
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">{selectedOrganism.name}</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedOrganism.species} • {selectedOrganism.state}</p>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5">ID: {selectedOrganism.id}</p>
                </div>
                <button
                  onClick={() => onSelectOrganism(null)}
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

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Position (X, Y)</div>
                    <div className="text-xs font-bold text-white mt-0.5">
                      {Math.round(selectedOrganism.x)}, {Math.round(selectedOrganism.y)}
                    </div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Heading / Speed</div>
                    <div className="text-xs font-bold text-white mt-0.5">
                      {Math.round((selectedOrganism.direction * 180) / Math.PI)}° • {selectedOrganism.speed.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Age / Lifespan</div>
                    <div className="text-xs font-bold text-white mt-0.5">{selectedOrganism.age} / {selectedOrganism.maxAge}</div>
                  </div>
                  <div className="bg-[#090d16] p-2.5 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Food / Offspring</div>
                    <div className="text-xs font-bold text-white mt-0.5">{selectedOrganism.foodEaten} / {selectedOrganism.offspringCount}</div>
                  </div>
                </div>
              </div>

              {/* Genome DNA */}
              <div className="space-y-2.5 pt-2 border-t border-[#1e293b]">
                <h4 className="text-xs font-mono font-bold text-emerald-400">GENOME & TRAITS</h4>
                <div className="space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Generation:</span>
                    <span className="text-white">#{selectedOrganism.generation}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Aggression:</span>
                    <span className="text-white">{(selectedOrganism.genome.aggression * 100).toFixed(0)}%</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Base Speed:</span>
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
                  Click any organism in the live ecosystem canvas to inspect its ID, position, speed, direction, energy, and DNA.
                </p>
              </div>
            </div>
          )}

          {/* Quick Ecosystem summary footer */}
          <div className="pt-4 border-t border-[#1e293b] space-y-2 font-mono text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Living Population:</span>
              <span className="text-white font-bold">{stats.totalPopulation} / {config.maxPopulation}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Available Resources:</span>
              <span className="text-blue-400 font-bold">{stats.totalResources}</span>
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
