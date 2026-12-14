import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  BehaviourState,
  BirthRecord,
  LineageNode,
  MutationEvent,
  Organism,
  SimulationConfig,
  SimulationStats,
  SpeciesType,
  SurvivalStatus,
} from '../types/simulation';
import { SimulationController } from '../simulation/SimulationController';
import { SimulationRuntimeState } from '../simulation/engine';
import { Play, Pause, ZoomIn, ZoomOut, Plus, Zap, Crosshair, Maximize2, Sparkles, GitBranch, Dna } from 'lucide-react';

interface EcosystemViewProps {
  controller: SimulationController;
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  stats: SimulationStats;
  birthHistory: BirthRecord[];
  mutationHistory: MutationEvent[];
  lineageMap: Record<string, LineageNode>;
  onSpawnOrganism: (species?: SpeciesType) => void;
  onSpawnResource: () => void;
  selectedOrganism: Organism | null;
  onSelectOrganism: (id: string | null) => void;
  fps: number;
}

function getStateBadgeStyle(state: BehaviourState): string {
  switch (state) {
    case 'EXPLORING':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    case 'SEEKING FOOD':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'CONSUMING':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'RESTING':
      return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    case 'AVOIDING':
      return 'bg-red-500/15 text-red-300 border-red-500/30';
  }
}

function getSurvivalBadgeStyle(status: SurvivalStatus): string {
  switch (status) {
    case 'Thriving':
      return 'text-emerald-400';
    case 'Stable':
      return 'text-cyan-400';
    case 'Hungry':
      return 'text-amber-400';
    case 'Critical':
      return 'text-red-400';
    case 'Aging':
      return 'text-purple-400';
  }
}

function getStateAccentColor(state: BehaviourState): string {
  switch (state) {
    case 'EXPLORING': return '#06b6d4';
    case 'SEEKING FOOD': return '#f59e0b';
    case 'CONSUMING': return '#10b981';
    case 'RESTING': return '#94a3b8';
    case 'AVOIDING': return '#ef4444';
  }
}

function formatTraitDelta(val: number, base: number): string {
  if (!base) return '0%';
  const pct = Math.round(((val - base) / base) * 100);
  if (pct > 0) return `+${pct}%`;
  return `${pct}%`;
}

export const EcosystemView: React.FC<EcosystemViewProps> = ({
  controller,
  config,
  setConfig,
  stats,
  birthHistory,
  mutationHistory,
  lineageMap,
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
  const [showStateLabels, setShowStateLabels] = useState(true);
  const [showLineage, setShowLineage] = useState(true);
  const [spawnSpecies, setSpawnSpecies] = useState<SpeciesType | 'random'>('random');

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const showTrailsRef = useRef(showTrails);
  const showPerceptionRef = useRef(showPerception);
  const showStateLabelsRef = useRef(showStateLabels);
  const showLineageRef = useRef(showLineage);
  const configRef = useRef(config);

  zoomRef.current = zoom;
  panRef.current = pan;
  showTrailsRef.current = showTrails;
  showPerceptionRef.current = showPerception;
  showStateLabelsRef.current = showStateLabels;
  showLineageRef.current = showLineage;
  configRef.current = config;

  const isPanningRef = useRef(false);
  const didDragRef = useRef(false);
  const dragOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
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

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#060910';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);

      const dayAmbient = cfg.dayNightCycle
        ? 0.5 + 0.5 * Math.sin(runtime.stats.timeStep * 0.015)
        : 1;
      ctx.fillStyle = cfg.dayNightCycle && dayAmbient < 0.4 ? '#070b14' : '#090d16';
      ctx.fillRect(0, 0, worldW, worldH);

      // Grid lines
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

      // Environmental boundaries
      ctx.strokeStyle = cfg.toxicity > 40 ? 'rgba(245, 158, 11, 0.45)' : 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 2 / scale;
      ctx.strokeRect(0, 0, worldW, worldH);

      // Obstacles
      const obstacles = runtime.obstacles;
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#111827';
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.8 / scale;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.radius * 0.55, 0, Math.PI * 2);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1 / scale;
        ctx.stroke();
      }

      // Resources
      const resources = runtime.resources;
      const resourceLookup = new Map<string, { x: number; y: number }>();
      for (let i = 0; i < resources.length; i++) {
        const res = resources[i];
        resourceLookup.set(res.id, res);
        const ratio = Math.max(0.4, res.energy / res.maxEnergy);
        const baseRadius = res.type === 'crystal' ? 7 : res.type === 'mineral' ? 5.5 : 4.5;
        const radius = baseRadius * (0.55 + 0.45 * ratio);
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

      const organisms = runtime.organisms;
      const selectedId = controller.getSelectedOrganismId();
      const orgMap = new Map<string, Organism>();
      for (let i = 0; i < organisms.length; i++) {
        orgMap.set(organisms[i].id, organisms[i]);
      }

      // Family Lineage Lines when an organism is selected
      if (selectedId && showLineageRef.current) {
        const sel = orgMap.get(selectedId);
        if (sel) {
          // Lines to living parents (cyan dashed)
          if (sel.parentIds) {
            for (const pid of sel.parentIds) {
              const parent = orgMap.get(pid);
              if (parent) {
                ctx.beginPath();
                ctx.moveTo(parent.x, parent.y);
                ctx.lineTo(sel.x, sel.y);
                ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
                ctx.lineWidth = 2 / scale;
                ctx.setLineDash([6, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          }
          // Lines to living offspring (emerald solid)
          for (const cid of sel.offspringIds) {
            const child = orgMap.get(cid);
            if (child) {
              ctx.beginPath();
              ctx.moveTo(sel.x, sel.y);
              ctx.lineTo(child.x, child.y);
              ctx.strokeStyle = 'rgba(16, 185, 129, 0.75)';
              ctx.lineWidth = 2 / scale;
              ctx.stroke();
            }
          }
        }
      }

      const trailsOn = showTrailsRef.current;
      const perceptionOn = showPerceptionRef.current;
      const statesOn = showStateLabelsRef.current;
      const pulse = 0.5 + 0.5 * Math.sin(runtime.stats.timeStep * 0.28);

      for (let i = 0; i < organisms.length; i++) {
        const org = organisms[i];
        const isSelected = selectedId === org.id;
        const isNewborn = org.generation > 0 && org.age < 90;
        const stateColor = getStateAccentColor(org.state);

        if (perceptionOn || isSelected) {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.perception, 0, Math.PI * 2);
          ctx.strokeStyle = org.color + (isSelected ? '55' : '22');
          ctx.lineWidth = 1 / scale;
          ctx.setLineDash([6, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if ((isSelected || perceptionOn) && org.targetResourceId && (org.state === 'SEEKING FOOD' || org.state === 'CONSUMING')) {
          const target = resourceLookup.get(org.targetResourceId);
          if (target) {
            ctx.beginPath();
            ctx.moveTo(org.x, org.y);
            ctx.lineTo(target.x, target.y);
            ctx.strokeStyle = stateColor + '66';
            ctx.lineWidth = 1.2 / scale;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        if (trailsOn && org.pathHistory.length > 1) {
          ctx.beginPath();
          ctx.moveTo(org.pathHistory[0].x, org.pathHistory[0].y);
          for (let p = 1; p < org.pathHistory.length; p++) {
            ctx.lineTo(org.pathHistory[p].x, org.pathHistory[p].y);
          }
          ctx.strokeStyle = org.state === 'RESTING' ? org.color + '22' : org.color + '44';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Distinct newborn pulse indicator
        if (isNewborn) {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * (1.8 + pulse * 0.8), 0, Math.PI * 2);
          ctx.strokeStyle = org.mutationCount > 0 ? 'rgba(168, 85, 247, 0.85)' : 'rgba(52, 211, 153, 0.75)';
          ctx.lineWidth = 1.8 / scale;
          ctx.stroke();
        } else if (org.mutationCount > 0) {
          // Subtle genetic variation indicator for mutated specimens
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * 1.65, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.42)';
          ctx.lineWidth = 1.1 / scale;
          ctx.setLineDash([2, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Behavioural state ring indicator
        if (org.state === 'CONSUMING') {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * (1.4 + pulse * 0.5), 0, Math.PI * 2);
          ctx.strokeStyle = '#10b98188';
          ctx.lineWidth = 1.6 / scale;
          ctx.stroke();
        } else if (org.state === 'AVOIDING') {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * 1.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#ef444488';
          ctx.lineWidth = 1.5 / scale;
          ctx.stroke();
        } else if (org.state === 'RESTING') {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * 1.38, 0, Math.PI * 2);
          ctx.strokeStyle = '#94a3b855';
          ctx.lineWidth = 1.2 / scale;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (org.state === 'SEEKING FOOD') {
          ctx.beginPath();
          ctx.arc(org.x, org.y, org.genome.size * 1.35, org.direction - 0.65, org.direction + 0.65);
          ctx.strokeStyle = '#f59e0b99';
          ctx.lineWidth = 1.6 / scale;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(org.x, org.y, org.genome.size * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = org.color + (isSelected ? '44' : org.state === 'RESTING' ? '12' : '1e');
        ctx.fill();

        // Species silhouette
        ctx.save();
        ctx.translate(org.x, org.y);
        ctx.rotate(org.direction);
        ctx.fillStyle = org.color;

        const r = org.genome.size;
        if (org.species === 'Apex Carnivore') {
          ctx.beginPath();
          ctx.moveTo(r * 1.25, 0);
          ctx.lineTo(-r * 0.9, -r * 0.85);
          ctx.lineTo(-r * 0.45, 0);
          ctx.lineTo(-r * 0.9, r * 0.85);
          ctx.closePath();
          ctx.fill();
        } else if (org.species === 'Drifter Stalker') {
          ctx.beginPath();
          ctx.moveTo(r * 1.2, 0);
          ctx.lineTo(0, -r * 0.8);
          ctx.lineTo(-r * 1.15, 0);
          ctx.lineTo(0, r * 0.8);
          ctx.closePath();
          ctx.fill();
        } else if (org.species === 'Omnivore Beta') {
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-r * 0.2, -r * 1.15);
          ctx.lineTo(-r * 0.75, -r * 0.5);
          ctx.lineTo(-r * 0.75, r * 0.5);
          ctx.lineTo(-r * 0.2, r * 1.15);
          ctx.strokeStyle = org.color;
          ctx.lineWidth = Math.max(1.5, r * 0.22);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2 / scale;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(r * 0.58, 0, Math.max(1.8, r * 0.23), 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();

        // Energy bar
        const barWidth = org.genome.size * 2.2;
        const barHeight = 3;
        const barX = org.x - barWidth / 2;
        const barY = org.y - org.genome.size - 8;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = org.energy > 35 ? '#10b981' : '#ef4444';
        ctx.fillRect(barX, barY, barWidth * Math.min(1, Math.max(0, org.energy / org.maxEnergy)), barHeight);

        // Generation & state tags
        if (isSelected || isNewborn || (statesOn && zoomRef.current >= 1.3)) {
          ctx.font = `${Math.max(9, 10 / scale)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.fillStyle = isNewborn ? '#34d399' : stateColor;
          const label = isNewborn
            ? `G${org.generation} NEW`
            : `G${org.generation} • ${org.state}`;
          ctx.fillText(label, org.x, org.y - org.genome.size - 14);
        }
      }
    };

    return controller.subscribeFrame(drawFrame);
  }, [controller, computeTransform]);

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

  // Recent birth notifications (last 140 ticks)
  const recentBirths = birthHistory.filter(b => stats.timeStep - b.tick <= 140).slice(0, 3);
  const baseline = stats.baselineGeneticTraits;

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
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowTrails(t => !t)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showTrails ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Trails: {showTrails ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => setShowPerception(p => !p)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showPerception ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Perception: {showPerception ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => setShowStateLabels(s => !s)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showStateLabels ? 'bg-blue-500/15 border-blue-500/30 text-blue-400' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Tags: {showStateLabels ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => setShowLineage(l => !l)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              showLineage ? 'bg-purple-500/15 border-purple-500/30 text-purple-300' : 'bg-[#090d16] border-[#1e293b] text-slate-400'
            }`}
          >
            Lineage: {showLineage ? 'ON' : 'OFF'}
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
          className="lg:col-span-3 bg-[#0e1526] border border-[#1e293b] rounded-2xl overflow-hidden relative shadow-2xl h-[680px]"
        >
          <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5 pointer-events-none">
            <div className="flex items-center gap-2 bg-[#090d16]/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-[#1e293b] text-xs font-mono text-slate-300">
              <span className={`w-2 h-2 rounded-full ${config.isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              Sector: {config.width}×{config.height} | FPS: {fps} | Pop: {stats.totalPopulation}/{config.maxPopulation} | Max Gen: #{stats.maxGeneration}
            </div>
            <div className="flex flex-wrap items-center gap-2 bg-[#090d16]/85 backdrop-blur-md px-3 py-1 rounded-xl border border-[#1e293b] text-[11px] font-mono text-slate-300">
              <span className="text-amber-300">{stats.environment.temperature.toFixed(1)}°C</span>
              <span className="text-slate-600">•</span>
              <span className="text-cyan-300">Water {stats.environment.waterAvailability.toFixed(0)}%</span>
              <span className="text-slate-600">•</span>
              <span className="text-blue-300">Humidity {stats.environment.humidity.toFixed(0)}%</span>
              <span className="text-slate-600">•</span>
              <span className="text-emerald-300">Food {stats.environment.foodAvailability.toFixed(0)}%</span>
              <span className="text-slate-600">•</span>
              <span className="text-purple-300">Stab {stats.environment.environmentalStability.toFixed(0)}%</span>
              {stats.environment.activeEvent && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300">
                    {stats.environment.activeEvent.type}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Live Birth & Mutation Notifications Overlay */}
          {(recentBirths.length > 0 || mutationHistory.some(m => stats.timeStep - m.tick <= 140)) && (
            <div className="absolute top-4 right-4 z-10 space-y-1.5 max-w-xs pointer-events-none">
              {recentBirths.map(b => (
                <div
                  key={b.id}
                  className={`bg-[#090d16]/90 backdrop-blur-md border rounded-xl px-3 py-2 text-[11px] font-mono shadow-lg flex items-center gap-2 ${
                    b.mutationCount > 0 ? 'border-purple-500/45' : 'border-emerald-500/35'
                  }`}
                >
                  {b.mutationCount > 0 ? (
                    <Dna className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${b.mutationCount > 0 ? 'text-purple-300' : 'text-emerald-300'}`}>
                      Gen #{b.generation} {b.mutationCount > 0 ? `Mutant (${b.mutationCount})` : 'Birth'}: {b.offspringName}
                    </div>
                    <div className="text-slate-400 text-[10px] truncate">
                      {b.parentNames[0]} × {b.parentNames[1]}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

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
            <div>Click organism to inspect genetics & lineage • Drag to pan • Scroll to zoom</div>
          </div>
        </div>

        {/* Detailed Organism Inspector Panel */}
        <div className="bg-[#0e1526] border border-[#1e293b] rounded-2xl p-5 space-y-4 flex flex-col justify-between max-h-[680px] overflow-y-auto">
          {selectedOrganism ? (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-start justify-between pb-3 border-b border-[#1e293b]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                      GEN #{selectedOrganism.generation}
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getStateBadgeStyle(selectedOrganism.state)}`}>
                      {selectedOrganism.state}
                    </span>
                    <span className={`text-[10px] font-mono font-semibold ${getSurvivalBadgeStyle(selectedOrganism.survivalStatus)}`}>
                      ● {selectedOrganism.survivalStatus}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white mt-1.5 truncate">{selectedOrganism.name}</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedOrganism.species}</p>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5 break-all">
                    ID: {selectedOrganism.id} | {selectedOrganism.geneticId}
                  </p>
                </div>
                <button
                  onClick={() => onSelectOrganism(null)}
                  className="text-xs font-mono text-slate-400 hover:text-white px-2 py-1 rounded bg-[#090d16] border border-[#1e293b] shrink-0"
                >
                  Close
                </button>
              </div>

              {/* Current Activity */}
              <div className="bg-[#090d16] border border-[#1e293b] rounded-xl p-2.5">
                <div className="text-[10px] font-mono text-slate-500 uppercase">Current Activity</div>
                <div className="text-xs font-mono text-emerald-300 mt-0.5 leading-snug">
                  {selectedOrganism.currentActivity}
                </div>
              </div>

              {/* Vitals */}
              <div className="space-y-2 font-mono text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Current Energy:</span>
                    <span className="text-white">{Math.round(selectedOrganism.energy)} / {selectedOrganism.maxEnergy}</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, (selectedOrganism.energy / selectedOrganism.maxEnergy) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Age / Maturity</div>
                    <div className="text-xs font-bold text-white mt-0.5">
                      {selectedOrganism.age} / {selectedOrganism.maturityAge}t
                    </div>
                  </div>
                  <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Movement Speed</div>
                    <div className="text-xs font-bold text-white mt-0.5">{selectedOrganism.speed.toFixed(2)} u/t</div>
                  </div>
                  <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Context Fitness</div>
                    <div className="text-xs font-bold text-cyan-400 mt-0.5">
                      {selectedOrganism.fitnessScore} / 100
                    </div>
                  </div>
                  <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                    <div className="text-slate-500 text-[10px]">Offspring</div>
                    <div className="text-xs font-bold text-emerald-400 mt-0.5">{selectedOrganism.offspringCount}</div>
                  </div>
                </div>

                {/* Context-Dependent Fitness Breakdown */}
                <div className="bg-[#090d16] border border-cyan-500/25 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-cyan-300 font-bold">FITNESS EVALUATION</span>
                    <span className="text-slate-400">Tick #{selectedOrganism.birthTick}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 leading-snug">
                    {selectedOrganism.fitnessBreakdown.contextSummary}
                  </div>
                  <div className="grid grid-cols-5 gap-1 pt-1 text-center text-[9px] font-mono">
                    <div className="bg-[#0e1526] rounded p-1">
                      <div className="text-slate-500">Eff</div>
                      <div className="text-emerald-300 font-bold">{selectedOrganism.fitnessBreakdown.efficiencyScore}</div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1">
                      <div className="text-slate-500">Tol</div>
                      <div className="text-cyan-300 font-bold">{selectedOrganism.fitnessBreakdown.toleranceScore}</div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1">
                      <div className="text-slate-500">Det</div>
                      <div className="text-blue-300 font-bold">{selectedOrganism.fitnessBreakdown.detectionScore}</div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1">
                      <div className="text-slate-500">Surv</div>
                      <div className="text-white font-bold">{selectedOrganism.fitnessBreakdown.survivalScore}</div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1">
                      <div className="text-slate-500">Rep</div>
                      <div className="text-purple-300 font-bold">{selectedOrganism.fitnessBreakdown.reproductiveScore}</div>
                    </div>
                  </div>
                </div>

                {/* Environmental Compatibility & Adaptation Breakdown */}
                <div className="bg-[#090d16] border border-emerald-500/25 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-emerald-300 font-bold">ENV COMPATIBILITY</span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                        selectedOrganism.compatibility.status === 'Optimal'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : selectedOrganism.compatibility.status === 'Adapted'
                          ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                          : selectedOrganism.compatibility.status === 'Strained'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-red-500/15 border-red-500/40 text-red-300'
                      }`}
                    >
                      {selectedOrganism.compatibility.status} ({selectedOrganism.compatibility.overall}%)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                    <div className="bg-[#0e1526] rounded p-1.5 flex items-center justify-between">
                      <span className="text-slate-400">Genetic Fit:</span>
                      <span className="text-cyan-300 font-bold">
                        {selectedOrganism.compatibility.geneticAdaptationScore}%
                      </span>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1.5 flex items-center justify-between">
                      <span className="text-slate-400">Acclimation:</span>
                      <span className="text-amber-300 font-bold">
                        +{selectedOrganism.compatibility.plasticityGain}%
                      </span>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 font-mono truncate">
                    Response: <span className="text-slate-200">{selectedOrganism.acclimation.behavioralResponse}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono">
                    <div className="bg-[#0e1526] rounded p-1.5">
                      <div className="flex justify-between text-slate-400">
                        <span>Temp ({selectedOrganism.compatibility.thermalOptimum}°C opt)</span>
                        <span className="text-white font-bold">{selectedOrganism.compatibility.temperatureScore}%</span>
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1.5">
                      <div className="flex justify-between text-slate-400">
                        <span>Water ({selectedOrganism.compatibility.waterRequirement}% req)</span>
                        <span className="text-white font-bold">{selectedOrganism.compatibility.waterScore}%</span>
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1.5">
                      <div className="flex justify-between text-slate-400">
                        <span>Resource ({selectedOrganism.compatibility.resourceRequirement}% dem)</span>
                        <span className="text-white font-bold">{selectedOrganism.compatibility.resourceScore}%</span>
                      </div>
                    </div>
                    <div className="bg-[#0e1526] rounded p-1.5">
                      <div className="flex justify-between text-slate-400">
                        <span>Humidity ({selectedOrganism.compatibility.humidityOptimum}% opt)</span>
                        <span className="text-white font-bold">{selectedOrganism.compatibility.humidityScore}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Genetic Profile vs Gen 0 Baseline */}
              <div className="space-y-2 pt-2 border-t border-[#1e293b]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono font-bold text-emerald-400">GENETIC PROFILE</h4>
                  {selectedOrganism.mutationCount > 0 ? (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-300">
                      {selectedOrganism.mutationCount} MUTATED
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-slate-500">vs Gen 0</span>
                  )}
                </div>
                <div className="space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('movementSpeed') ? 'text-purple-300 font-semibold' : ''}>
                      Movement Speed{selectedOrganism.mutatedTraits.includes('movementSpeed') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{selectedOrganism.geneticProfile.movementSpeed.toFixed(2)}</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.movementSpeed, baseline.movementSpeed)})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('energyEfficiency') ? 'text-purple-300 font-semibold' : ''}>
                      Energy Efficiency{selectedOrganism.mutatedTraits.includes('energyEfficiency') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{selectedOrganism.geneticProfile.energyEfficiency.toFixed(2)}</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.energyEfficiency, baseline.energyEfficiency)})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('resourceDetectionRadius') ? 'text-purple-300 font-semibold' : ''}>
                      Detection Radius{selectedOrganism.mutatedTraits.includes('resourceDetectionRadius') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{Math.round(selectedOrganism.geneticProfile.resourceDetectionRadius)}px</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.resourceDetectionRadius, baseline.resourceDetectionRadius)})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('environmentalTolerance') ? 'text-purple-300 font-semibold' : ''}>
                      Env Tolerance{selectedOrganism.mutatedTraits.includes('environmentalTolerance') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{Math.round(selectedOrganism.geneticProfile.environmentalTolerance * 100)}%</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.environmentalTolerance, baseline.environmentalTolerance)})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('lifespanPotential') ? 'text-purple-300 font-semibold' : ''}>
                      Lifespan Potential{selectedOrganism.mutatedTraits.includes('lifespanPotential') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{selectedOrganism.geneticProfile.lifespanPotential}t</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.lifespanPotential, baseline.lifespanPotential)})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span className={selectedOrganism.mutatedTraits.includes('reproductionTendency') ? 'text-purple-300 font-semibold' : ''}>
                      Repro Tendency{selectedOrganism.mutatedTraits.includes('reproductionTendency') ? ' *' : ''}:
                    </span>
                    <span>
                      <span className="text-white">{Math.round(selectedOrganism.geneticProfile.reproductionTendency * 100)}%</span>{' '}
                      <span className="text-cyan-400">({formatTraitDelta(selectedOrganism.geneticProfile.reproductionTendency, baseline.reproductionTendency)})</span>
                    </span>
                  </div>
                </div>

                {/* Specimen Mutation Events */}
                {selectedOrganism.mutationCount > 0 && (
                  <div className="bg-[#090d16] border border-purple-500/25 rounded-xl p-2 space-y-1 mt-1">
                    <div className="text-[10px] font-mono text-purple-300 uppercase">Recorded Mutations</div>
                    {mutationHistory
                      .filter(m => m.organismId === selectedOrganism.id)
                      .map(m => (
                        <div key={m.id} className="flex justify-between text-[10px] font-mono text-slate-300">
                          <span>{m.traitLabel}:</span>
                          <span className={m.percentChange >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                            {m.previousValue} → {m.newValue} ({m.percentChange >= 0 ? '+' : ''}{m.percentChange}%)
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Personality Characteristics */}
              <div className="space-y-1.5 pt-2 border-t border-[#1e293b]">
                <h4 className="text-xs font-mono font-bold text-cyan-400">PERSONALITY</h4>
                <div className="space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between text-slate-400">
                    <span>Curiosity / Exploration:</span>
                    <span className="text-white">
                      {Math.round(selectedOrganism.personality.curiosity * 100)}% / {Math.round(selectedOrganism.personality.explorationTendency * 100)}%
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Resource Preference:</span>
                    <span className="text-emerald-400">{selectedOrganism.personality.resourcePreference}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Movement / Risk Tol.:</span>
                    <span className="text-white">
                      {Math.round(selectedOrganism.personality.movementTendency * 100)}% / {Math.round(selectedOrganism.personality.riskTolerance * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Family Lineage */}
              <div className="space-y-2 pt-2 border-t border-[#1e293b]">
                <h4 className="text-xs font-mono font-bold text-purple-400 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5" />
                  FAMILY LINEAGE
                </h4>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-500">Parents: </span>
                    {selectedOrganism.parentIds ? (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedOrganism.parentIds.map(pid => {
                          const pNode = lineageMap[pid];
                          const isAlive = pNode?.alive;
                          return (
                            <button
                              key={pid}
                              onClick={() => isAlive && onSelectOrganism(pid)}
                              disabled={!isAlive}
                              className={`px-2 py-0.5 rounded border text-[10px] ${
                                isAlive
                                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20 cursor-pointer'
                                  : 'bg-[#090d16] border-[#1e293b] text-slate-500 cursor-default'
                              }`}
                              title={pid}
                            >
                              {pNode ? `${pNode.name} (G${pNode.generation})` : pid} {!isAlive ? '†' : ''}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-slate-300">Gen 0 Founder (Origin)</span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-500">Offspring ({selectedOrganism.offspringCount}): </span>
                    {selectedOrganism.offspringIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedOrganism.offspringIds.slice(0, 6).map(cid => {
                          const cNode = lineageMap[cid];
                          const isAlive = cNode?.alive;
                          return (
                            <button
                              key={cid}
                              onClick={() => isAlive && onSelectOrganism(cid)}
                              disabled={!isAlive}
                              className={`px-2 py-0.5 rounded border text-[10px] ${
                                isAlive
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer'
                                  : 'bg-[#090d16] border-[#1e293b] text-slate-500 cursor-default'
                              }`}
                              title={cid}
                            >
                              {cNode ? `${cNode.name} (G${cNode.generation})` : cid} {!isAlive ? '†' : ''}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-slate-400">None yet</span>
                    )}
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
                  Click any organism in the live ecosystem canvas to inspect its generation, genetic profile, parents, offspring, and family lineage.
                </p>
              </div>
            </div>
          )}

          {/* Quick Ecosystem summary footer */}
          <div className="pt-3 border-t border-[#1e293b] space-y-1.5 font-mono text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Living Population:</span>
              <span className="text-white font-bold">{stats.totalPopulation} / {config.maxPopulation}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Total Births (Gen 1+):</span>
              <span className="text-emerald-400 font-bold">{stats.totalBirths}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Ecosystem Health:</span>
              <span className="text-cyan-400 font-bold">{stats.ecosystemHealth}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
