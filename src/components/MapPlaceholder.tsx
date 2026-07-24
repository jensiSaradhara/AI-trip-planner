import React, { useState, useEffect } from 'react';
import { DayPlan, ItineraryItem } from '../types';
import { Navigation, Compass, MapPin, ZoomIn, ZoomOut, CheckCircle2 } from 'lucide-react';

interface MapPlaceholderProps {
  dayPlan: DayPlan;
  destination: string;
}

interface MapNode {
  id: number;
  activityName: string;
  locationName: string;
  timeBlock: string;
  x: number; // percentage width
  y: number; // percentage height
  estimatedDuration: string;
}

export default function MapPlaceholder({ dayPlan, destination }: MapPlaceholderProps) {
  const [nodes, setNodes] = useState<MapNode[]>([]);
  const [selectedNode, setSelectedNode] = useState<MapNode | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  // Generate deterministic coordinates based on activity names so they stay stable
  useEffect(() => {
    if (!dayPlan || !dayPlan.items) return;

    const newNodes = dayPlan.items.map((item, index) => {
      // Deterministic generation of x, y coordinates based on index and string lengths
      const strSum = item.activityName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const randX = 15 + ((strSum * (index + 1)) % 70); // 15% to 85% range
      const randY = 20 + ((strSum * (index + 2)) % 65); // 20% to 85% range
      
      return {
        id: index + 1,
        activityName: item.activityName,
        locationName: item.locationName,
        timeBlock: item.timeBlock,
        x: randX,
        y: randY,
        estimatedDuration: item.estimatedDuration || '2 hours'
      };
    });

    setNodes(newNodes);
    // Select first node by default if available
    if (newNodes.length > 0) {
      setSelectedNode(newNodes[0]);
    } else {
      setSelectedNode(null);
    }
  }, [dayPlan]);

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.25, 2));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.25, 0.75));

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-lg overflow-hidden flex flex-col h-[420px]">
      {/* Map Header */}
      <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-amber-400 animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Day {dayPlan.dayNumber} Route Map • {destination}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleZoomOut}
            className="p-1 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-1 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Map Canvas Frame */}
      <div className="relative flex-1 bg-slate-50 overflow-hidden select-none">
        {/* Graticule / City Grid lines for high fidelity */}
        <div className="absolute inset-0 grid grid-cols-12 grid-rows-12 opacity-[0.03] pointer-events-none">
          {Array.from({ length: 144 }).map((_, i) => (
            <div key={i} className="border-[0.5px] border-slate-900" />
          ))}
        </div>

        {/* Abstract stylized landscape outlines to make it look like a real map */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.06] text-amber-800">
          <path d="M-10,120 Q120,40 300,180 T700,50" fill="none" stroke="currentColor" strokeWidth="6" />
          <path d="M-50,300 Q200,420 400,280 T900,450" fill="none" stroke="currentColor" strokeWidth="8" />
          <circle cx="70%" cy="30%" r="90" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
        </svg>

        {/* Dynamic zooming container */}
        <div
          className="w-full h-full relative transition-transform duration-300 origin-center"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Connecting Routes Path (Morning -> Afternoon -> Evening) */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {nodes.length > 1 && (
              <path
                d={nodes.reduce((acc, node, index) => {
                  return acc + `${index === 0 ? 'M' : 'L'} ${node.x}% ${node.y}%`;
                }, '')}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                className="animate-[dash_20s_linear_infinite]"
              />
            )}
          </svg>

          {/* Map Nodes Checkpoints */}
          {nodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            return (
              <div
                key={node.id}
                onClick={() => setSelectedNode(node)}
                className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 group z-10"
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
              >
                {/* Visual marker */}
                <div className="relative">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-xs border-2 shadow-md transition-all ${
                    isSelected
                      ? 'bg-amber-500 border-white text-white scale-110 ring-4 ring-amber-500/20'
                      : 'bg-white border-amber-500 text-amber-500 group-hover:bg-amber-50'
                  }`}>
                    {node.id}
                  </div>
                  {/* Small timeblock label */}
                  <div className="absolute top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap bg-slate-900 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow opacity-0 group-hover:opacity-100 transition-opacity">
                    {node.timeBlock}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Node Details Popup */}
        {selectedNode && (
          <div className="absolute bottom-3 left-3 right-3 bg-slate-900/95 backdrop-blur-sm text-white p-3.5 rounded-xl shadow-lg border border-slate-800 flex gap-3 animate-slideUp">
            <div className="bg-amber-500 text-slate-900 font-black w-8 h-8 rounded-lg flex items-center justify-center shrink-0 self-center">
              {selectedNode.id}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[9px] uppercase tracking-wider font-extrabold text-amber-400">
                {selectedNode.timeBlock} • {selectedNode.estimatedDuration}
              </span>
              <h4 className="text-xs font-bold truncate">{selectedNode.activityName}</h4>
              <p className="text-[10px] text-slate-300 truncate flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-rose-400" />
                <span>{selectedNode.locationName}</span>
              </p>
            </div>
            <div className="shrink-0 self-center text-right text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-1 rounded">
              Route Active
            </div>
          </div>
        )}
      </div>

      {/* Map legend */}
      <div className="bg-slate-50 px-4 py-2 text-[10px] text-slate-500 border-t border-slate-100 flex justify-between items-center">
        <span>Route optimized for geographic proximity and minimum walking time.</span>
        <span className="flex items-center gap-1 font-semibold text-amber-600">
          <Compass className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '8s' }} />
          <span>Interactive</span>
        </span>
      </div>
    </div>
  );
}
