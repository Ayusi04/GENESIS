import React, { useState } from 'react';
import { Organism, SpeciesType } from '../types/simulation';
import { Cpu, Search, Filter, Shield, Zap, Activity, Award, ArrowUpDown } from 'lucide-react';
import { getSpeciesColor } from '../simulation/engine';

interface OrganismsViewProps {
  organisms: Organism[];
  onSelectOrganism: (org: Organism) => void;
}

export const OrganismsView: React.FC<OrganismsViewProps> = ({
  organisms,
  onSelectOrganism
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'age' | 'energy' | 'generation' | 'food' | 'compatibility'>('age');

  const speciesList: SpeciesType[] = ['Photovore Alpha', 'Omnivore Beta', 'Apex Carnivore', 'Drifter Stalker'];

  const filteredOrganisms = organisms
    .filter(org => {
      const matchesSearch = org.name.toLowerCase().includes(searchQuery.toLowerCase()) || org.id.includes(searchQuery);
      const matchesSpecies = selectedSpecies === 'all' || org.species === selectedSpecies;
      return matchesSearch && matchesSpecies;
    })
    .sort((a, b) => {
      if (sortBy === 'age') return b.age - a.age;
      if (sortBy === 'energy') return b.energy - a.energy;
      if (sortBy === 'generation') return b.generation - a.generation;
      if (sortBy === 'food') return b.foodEaten - a.foodEaten;
      if (sortBy === 'compatibility') return (b.compatibility?.overall ?? 0) - (a.compatibility?.overall ?? 0);
      return 0;
    });

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-6 animate-fadeIn">
      
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#0e1526] border border-[#1e293b] rounded-2xl p-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <Cpu className="w-3.5 h-3.5" />
            SPECIMEN DIRECTORY
          </div>
          <h1 className="text-2xl font-bold text-white">Organism Database</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Browse and monitor all active artificial organisms currently inhabiting the GENESIS ecosystem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search specimen name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#090d16] border border-[#1e293b] rounded-xl pl-9 pr-4 py-2 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Species filter */}
          <select
            value={selectedSpecies}
            onChange={(e) => setSelectedSpecies(e.target.value)}
            className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Species ({organisms.length})</option>
            {speciesList.map(sp => (
              <option key={sp} value={sp}>{sp} ({organisms.filter(o => o.species === sp).length})</option>
            ))}
          </select>

          {/* Sort selector */}
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="bg-[#090d16] border border-[#1e293b] rounded-xl px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="age">Sort by Age</option>
            <option value="energy">Sort by Energy</option>
            <option value="compatibility">Sort by Env Compatibility</option>
            <option value="generation">Sort by Generation</option>
            <option value="food">Sort by Food Consumed</option>
          </select>
        </div>
      </div>

      {/* Organisms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredOrganisms.length === 0 ? (
          <div className="col-span-full py-16 text-center bg-[#0e1526] border border-[#1e293b] rounded-2xl">
            <p className="text-slate-400 text-sm font-mono">No matching organisms found in database.</p>
          </div>
        ) : (
          filteredOrganisms.map(org => {
            const color = getSpeciesColor(org.species);
            return (
              <div
                key={org.id}
                onClick={() => onSelectOrganism(org)}
                className="bg-[#0e1526] border border-[#1e293b] hover:border-emerald-500/50 rounded-2xl p-5 space-y-4 cursor-pointer transition-all hover:shadow-[0_0_20px_rgba(16,185,129,0.1)] group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shadow-md"
                      style={{ backgroundColor: color + '22', color, border: `1px solid ${color}44` }}
                    >
                      {org.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-white group-hover:text-emerald-400 transition-colors">{org.name}</h3>
                      <p className="text-xs text-slate-400 font-mono">{org.species} • {org.state}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{org.id} • {org.geneticId}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#090d16] border border-[#1e293b] text-blue-300">
                      Gen #{org.generation}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                        org.compatibility.status === 'Optimal'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : org.compatibility.status === 'Adapted'
                          ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300'
                          : org.compatibility.status === 'Strained'
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-red-500/15 border-red-500/35 text-red-300'
                      }`}
                    >
                      {org.compatibility.status} {org.compatibility.overall}%
                    </span>
                    {org.mutationCount > 0 && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 border border-purple-500/30 text-purple-300">
                        {org.mutationCount} mut
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2 font-mono text-xs pt-2 border-t border-[#1e293b]">
                  <div className="flex justify-between text-slate-400">
                    <span>Energy:</span>
                    <span className="text-white font-bold">{Math.round(org.energy)} / {org.maxEnergy}</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, (org.energy / org.maxEnergy) * 100)}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                    <span>Genetic Fit: <span className="text-cyan-300">{org.compatibility.geneticAdaptationScore}%</span></span>
                    <span>Plasticity: <span className="text-amber-300">+{org.compatibility.plasticityGain}%</span></span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 pt-1 text-center">
                    <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                      <div className="text-slate-500 text-[10px]">Age</div>
                      <div className="text-white font-bold mt-0.5">{org.age}</div>
                    </div>
                    <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                      <div className="text-slate-500 text-[10px]">Fitness</div>
                      <div className="text-cyan-400 font-bold mt-0.5">{org.fitnessScore}</div>
                    </div>
                    <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                      <div className="text-slate-500 text-[10px]">Compat</div>
                      <div className="text-emerald-400 font-bold mt-0.5">{org.compatibility.overall}%</div>
                    </div>
                    <div className="bg-[#090d16] p-2 rounded-xl border border-[#1e293b]">
                      <div className="text-slate-500 text-[10px]">Food</div>
                      <div className="text-white font-bold mt-0.5">{org.foodEaten}</div>
                    </div>
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>

    </div>
  );
};
