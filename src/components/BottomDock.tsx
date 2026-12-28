import React, { useRef } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Tag,
  Upload,
} from 'lucide-react';
import { CAMERA_PRESETS } from '../data/assets';
import type {
  CameraPreset,
  DeploymentMode,
  HeartModelKey,
  RefillStep,
  SimulationTab,
} from '../types/simulation';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  tab: SimulationTab;
  deploymentMode: DeploymentMode;
  onSelectDeploymentMode: (mode: DeploymentMode) => void;
  refillStep: RefillStep;
  onSelectRefillStep: (step: RefillStep) => void;
  timeline: number;
  onScrubTimeline: (val: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  onResetTimeline: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showSkeleton: boolean;
  onToggleSkeleton: () => void;
  showUpperLimb: boolean;
  onToggleUpperLimb: () => void;
  showImplantCutaway: boolean;
  onToggleCutaway: () => void;
  activeHeartModel: HeartModelKey;
  onSwapModel: (key: HeartModelKey) => void;
  onUploadFile: (file: File) => void;
  onApplyPreset: (preset: CameraPreset) => void;
  clotDissolution: number;
  shearStressPa: number;
  doseCoreLocked: boolean;
}

const REFILL_STEPS: Array<{ step: RefillStep; short: string; label: string }> = [
  { step: 1, short: '1. Target', label: 'Ultrasound reticle on 12 mm septum' },
  { step: 2, short: '2. Handshake', label: 'RFID/NFC cartridge verification' },
  { step: 3, short: '3. Refill', label: '22G Huber needle · 1.5 mL fill' },
  { step: 4, short: '4. Seal', label: 'Withdraw · self-seal · sterile dressing' },
];

export const BottomDock: React.FC<BottomDockProps> = ({
  collapsed,
  onToggleCollapse,
  tab,
  deploymentMode,
  onSelectDeploymentMode,
  refillStep,
  onSelectRefillStep,
  timeline,
  onScrubTimeline,
  playing,
  onTogglePlay,
  onResetTimeline,
  showLabels,
  onToggleLabels,
  showSkeleton,
  onToggleSkeleton,
  showUpperLimb,
  onToggleUpperLimb,
  showImplantCutaway,
  onToggleCutaway,
  activeHeartModel,
  onSwapModel,
  onUploadFile,
  onApplyPreset,
  clotDissolution,
  shearStressPa,
  doseCoreLocked,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const presets: CameraPreset[] =
    tab === 'detection'
      ? [
          CAMERA_PRESETS.detectionOverview,
          CAMERA_PRESETS.detectionPocket,
          CAMERA_PRESETS.detectionPlaque,
        ]
      : tab === 'deployment'
        ? [CAMERA_PRESETS.layer1, CAMERA_PRESETS.layers2to4, CAMERA_PRESETS.layer5]
        : [CAMERA_PRESETS.refilling, CAMERA_PRESETS.detectionPocket];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex flex-col items-center px-3">
      {/* Collapse/Expand Handle */}
      <button
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/75 bg-[#0b1220]/90 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
        title="Toggle controls dock (H)"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {collapsed ? 'Show Controls' : 'Hide Controls'}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[1060px] rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-4 py-3 shadow-2xl">
          {/* Top Row: Context-specific mode / step selector + metrics */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 pb-2.5">
            {tab === 'deployment' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-slate-400">
                  System Layers
                </span>
                <button
                  onClick={() => onSelectDeploymentMode('layer1')}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    deploymentMode === 'layer1'
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Mode 1 · Layer 1 Exterior
                </button>
                <button
                  onClick={() => onSelectDeploymentMode('layers2to4')}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    deploymentMode === 'layers2to4'
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Mode 2 · Cutaway & SVC
                </button>
                <button
                  onClick={() => onSelectDeploymentMode('layer5')}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    deploymentMode === 'layer5'
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Mode 3 · Split-Vessel Micro
                </button>
              </div>
            )}

            {tab === 'refilling' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {REFILL_STEPS.map((st) => (
                  <button
                    key={st.step}
                    onClick={() => onSelectRefillStep(st.step)}
                    title={st.label}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      refillStep === st.step
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {st.short}
                  </button>
                ))}
              </div>
            )}

            {tab === 'detection' && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                <span className="font-medium text-slate-100">Acute Coronary Event Sequence</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-400">
                  Plaque rupture → shear spike → HELIOS-AI consensus → dispatch lock
                </span>
              </div>
            )}

            {/* Right inline readouts */}
            <div className="flex items-center gap-3 font-mono-tabular text-[11px] text-slate-300">
              {tab === 'deployment' && deploymentMode === 'layer5' && (
                <>
                  <span>
                    Clot Cleared{' '}
                    <strong className="text-emerald-300">
                      {Math.round(clotDissolution * 100)}%
                    </strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span>
                    Shear{' '}
                    <strong className={shearStressPa > 8 ? 'text-amber-300' : 'text-sky-300'}>
                      {shearStressPa.toFixed(1)} Pa
                    </strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className={doseCoreLocked ? 'text-emerald-300' : 'text-slate-400'}>
                    {doseCoreLocked ? 'DoseCore Auto-Locked' : 'DoseCore Delivering'}
                  </span>
                </>
              )}
              {tab === 'refilling' && (
                <span className="text-emerald-300">
                  {REFILL_STEPS[refillStep - 1].label}
                </span>
              )}
            </div>
          </div>

          {/* Bottom Row: Playback scrubber + Camera presets + Model Swap & Upload */}
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {/* Play / Pause / Reset */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={onTogglePlay}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-sky-500/60 bg-sky-500/20 text-sky-100 transition-colors hover:bg-sky-500/35 cursor-pointer"
                aria-label={playing ? 'Pause simulation' : 'Play simulation'}
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={onResetTimeline}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/70 bg-slate-900/70 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Reset timeline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Scrubber */}
            <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={timeline}
                onChange={(e) => onScrubTimeline(parseFloat(e.target.value))}
                className="vp-slider w-full"
                aria-label="Simulation timeline scrubber"
              />
              <span className="w-10 text-right font-mono-tabular text-[11px] text-slate-300">
                {Math.round(timeline * 100)}%
              </span>
            </div>

            {/* Camera presets */}
            <div className="hidden items-center gap-1 border-l border-slate-800 pl-3 lg:flex">
              <Camera className="mr-1 h-3.5 w-3.5 text-slate-400" />
              {presets.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onApplyPreset(p)}
                  className="rounded px-2 py-1 text-[11px] text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Layer / View Toggles */}
            <div className="flex items-center gap-1 border-l border-slate-800 pl-3">
              <button
                onClick={onToggleLabels}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  showLabels
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle 3D callout labels"
              >
                <Tag className="h-3 w-3" />
                Labels
              </button>
              <button
                onClick={onToggleCutaway}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  showImplantCutaway
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Inspect internal DoseCore cartridge & piezo pump"
              >
                <Eye className="h-3 w-3" />
                X-Ray
              </button>
              <button
                onClick={onToggleSkeleton}
                className={`hidden items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap sm:flex ${
                  showSkeleton
                    ? 'border-slate-500/70 bg-slate-700/50 text-slate-100'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle clavicle/sternum/ribcage"
              >
                <Layers className="h-3 w-3" />
                Thorax
              </button>
              <button
                onClick={onToggleUpperLimb}
                className={`hidden items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap md:flex ${
                  showUpperLimb
                    ? 'border-slate-500/70 bg-slate-700/50 text-slate-100'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle upper-limb silhouette"
              >
                Limb
              </button>
            </div>

            {/* Swap Model Dropdown + Local GLB Upload */}
            <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3">
              <select
                value={activeHeartModel}
                onChange={(e) => onSwapModel(e.target.value as HeartModelKey)}
                aria-label="Swap 3D model"
                className="rounded border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500 cursor-pointer"
              >
                <option value="anatomical-heart">Primary Heart (.glb)</option>
                <option value="alternate-heart">Alternate Heart (.glb)</option>
                <option value="skeleton-overlay">Thorax Overlay (.glb)</option>
                <option value="upper-limb">Upper Limb (.glb)</option>
                {activeHeartModel === 'custom' && (
                  <option value="custom">Local Custom Model</option>
                )}
              </select>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                title="Upload local .glb or .gltf model"
              >
                <Upload className="h-3 w-3" />
                .GLB
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
