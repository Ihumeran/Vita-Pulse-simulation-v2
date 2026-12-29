import React, { useRef } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  HeartPulse,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Tag,
  Upload,
} from 'lucide-react';
import { CAMERA_PRESETS, TIMELINE_CHAPTERS, TRANSIT_STAGES } from '../data/assets';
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
  speed: number;
  onSelectSpeed: (speed: number) => void;
  onResetTimeline: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showSkeleton: boolean;
  onToggleSkeleton: () => void;
  showUpperLimb: boolean;
  onToggleUpperLimb: () => void;
  showCirculatoryGlb: boolean;
  onToggleCirculatoryGlb: () => void;
  showProductGlbs: boolean;
  onToggleProductGlbs: () => void;
  showImplantCutaway: boolean;
  onToggleCutaway: () => void;
  activeHeartModel: HeartModelKey;
  onSwapModel: (key: HeartModelKey) => void;
  onUploadFile: (file: File) => void;
  onApplyPreset: (preset: CameraPreset) => void;
  clotDissolution: number;
  washoutPct: number;
  transitStageIndex: number;
  shearStressPa: number;
  doseCoreLocked: boolean;
  recalibrated: boolean;
}

const REFILL_STEPS: Array<{ step: RefillStep; short: string; label: string }> = [
  { step: 1, short: '1. Target', label: 'Ultrasound reticle on 12 mm septum' },
  { step: 2, short: '2. Handshake', label: 'RFID/NFC cartridge verification' },
  { step: 3, short: '3. Refill', label: '22G Huber needle · 1.5 mL fill' },
  { step: 4, short: '4. Seal', label: 'Withdraw · self-seal · dressing & recalibrate' },
];

const SPEEDS = [0.5, 1, 2];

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
  speed,
  onSelectSpeed,
  onResetTimeline,
  showLabels,
  onToggleLabels,
  showSkeleton,
  onToggleSkeleton,
  showUpperLimb,
  onToggleUpperLimb,
  showCirculatoryGlb,
  onToggleCirculatoryGlb,
  showProductGlbs,
  onToggleProductGlbs,
  showImplantCutaway,
  onToggleCutaway,
  activeHeartModel,
  onSwapModel,
  onUploadFile,
  onApplyPreset,
  clotDissolution,
  washoutPct,
  transitStageIndex,
  shearStressPa,
  doseCoreLocked,
  recalibrated,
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

  const activeChapter =
    timeline < TIMELINE_CHAPTERS.detection.end
      ? 'Detection'
      : timeline < TIMELINE_CHAPTERS.deploymentMicro.start
        ? 'Transit'
        : timeline < TIMELINE_CHAPTERS.refilling.start
          ? 'Lysis & Washout'
          : 'Refill';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center px-3">
      <button
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/75 bg-[#0b1220]/90 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
        title="Toggle controls dock (H)"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {collapsed ? 'Show Controls' : 'Hide Controls'}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[1140px] rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-4 py-2.5 shadow-2xl">
          {/* Top Row: Context-specific mode / step selector + readouts */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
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
                  Mode 1 · Opaque Exterior
                </button>
                <button
                  onClick={() => onSelectDeploymentMode('layers2to4')}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    deploymentMode === 'layers2to4'
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Mode 2 · Cutaway & Transit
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
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-300">
                <span className="font-medium text-slate-100">Acute Coronary Event Sequence</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">
                  Plaque rupture → shear spike → HELIOS-AI consensus → dispatch lock
                </span>
              </div>
            )}

            {/* Right inline readouts */}
            <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] text-slate-300">
              {tab === 'deployment' && deploymentMode === 'layers2to4' && (
                <span className="text-sky-300">
                  Stage {transitStageIndex + 1}/12 · {TRANSIT_STAGES[transitStageIndex]?.label}
                </span>
              )}
              {tab === 'deployment' && deploymentMode === 'layer5' && (
                <>
                  <span>
                    Clot{' '}
                    <strong className="text-emerald-300">
                      {Math.round(clotDissolution * 100)}%
                    </strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span>
                    Washout{' '}
                    <strong className="text-emerald-300">
                      {Math.round(washoutPct * 100)}%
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
                    {doseCoreLocked ? 'Auto-Locked' : 'Delivering'}
                  </span>
                </>
              )}
              {tab === 'refilling' && (
                <span className="text-emerald-300">
                  {recalibrated ? 'HELIOS-AI Recalibrated · Ready' : REFILL_STEPS[refillStep - 1].label}
                </span>
              )}
            </div>
          </div>

          {/* 12-stage A-to-Z Transit Strip (Mode 2 only) */}
          {tab === 'deployment' && deploymentMode === 'layers2to4' && (
            <div className="mt-2 flex items-center gap-1 overflow-x-auto border-b border-slate-800/80 pb-2">
              {TRANSIT_STAGES.map((stage) => {
                const isActive = stage.index === transitStageIndex;
                const isPassed = stage.index < transitStageIndex;
                return (
                  <button
                    key={stage.index}
                    onClick={() => {
                      const span =
                        TIMELINE_CHAPTERS.deploymentMicro.start -
                        TIMELINE_CHAPTERS.deployment.start;
                      const pos =
                        TIMELINE_CHAPTERS.deployment.start +
                        ((stage.index + 0.35) / TRANSIT_STAGES.length) * span;
                      onScrubTimeline(pos);
                    }}
                    title={stage.label}
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tabular text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? stage.phase === 'lysis'
                          ? 'border border-amber-400/70 bg-amber-500/20 text-amber-100'
                          : stage.phase === 'washout'
                            ? 'border border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                            : 'border border-sky-400/70 bg-sky-500/20 text-sky-100'
                        : isPassed
                          ? 'border border-slate-700/60 bg-slate-800/60 text-slate-300'
                          : 'border border-transparent bg-slate-900/50 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {stage.short}
                  </button>
                );
              })}
            </div>
          )}

          {/* Middle Row: Playback + Speed + Shared A-to-Z Timeline Scrubber + Chapter Marks */}
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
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

              {/* Speed Selector */}
              <div className="flex items-center rounded-md border border-slate-700/70 bg-slate-900/70 p-0.5">
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    onClick={() => onSelectSpeed(sp)}
                    className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium transition-colors cursor-pointer ${
                      speed === sp
                        ? 'bg-sky-500/25 text-sky-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            {/* Shared Master Timeline Scrubber with Chapter Tick Markers */}
            <div className="relative flex min-w-[200px] flex-1 flex-col gap-0.5">
              <div className="relative flex items-center gap-2">
                <div className="relative w-full">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.002}
                    value={timeline}
                    onChange={(e) => onScrubTimeline(parseFloat(e.target.value))}
                    className="vp-slider w-full"
                    aria-label="Unified A-to-Z simulation timeline"
                  />
                  {/* Chapter tick markers */}
                  <span
                    className="pointer-events-none absolute top-1/2 left-[24%] h-2.5 w-px -translate-y-1/2 bg-slate-400/60"
                    aria-hidden="true"
                  />
                  <span
                    className="pointer-events-none absolute top-1/2 left-[56%] h-2.5 w-px -translate-y-1/2 bg-amber-400/70"
                    aria-hidden="true"
                  />
                  <span
                    className="pointer-events-none absolute top-1/2 left-[80%] h-2.5 w-px -translate-y-1/2 bg-emerald-400/70"
                    aria-hidden="true"
                  />
                </div>
                <span className="w-10 text-right font-mono-tabular text-[11px] text-slate-300">
                  {Math.round(timeline * 100)}%
                </span>
              </div>
              <div className="flex justify-between pr-12 font-mono-tabular text-[9px] text-slate-500">
                <span>Detection</span>
                <span>Transit</span>
                <span>Lysis / Washout</span>
                <span>Refill</span>
                <span className="text-sky-400/90">{activeChapter}</span>
              </div>
            </div>
          </div>

          {/* Bottom Row: Camera Presets + Layer/Asset Toggles + Swap Model & Upload */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
            {/* Camera presets */}
            <div className="hidden items-center gap-1 lg:flex">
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

            {/* Layer / Overlay Toggles */}
            <div className="flex flex-wrap items-center gap-1">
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
                onClick={onToggleProductGlbs}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  showProductGlbs
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Load and show Module A & B Actual Product GLBs"
              >
                <Cpu className="h-3 w-3" />
                Product GLBs
              </button>
              <button
                onClick={onToggleCirculatoryGlb}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  showCirculatoryGlb
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
                title="Overlay CirculatorySystem.glb (7.3 MB)"
              >
                <HeartPulse className="h-3 w-3" />
                Circulatory GLB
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
            <div className="flex items-center gap-1.5">
              <select
                value={activeHeartModel}
                onChange={(e) => onSwapModel(e.target.value as HeartModelKey)}
                aria-label="Swap 3D model"
                className="rounded border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500 cursor-pointer"
              >
                <option value="anatomical-heart">anatomical-human-heart.glb</option>
                <option value="beating-heart">Beating heart.glb (17 MB)</option>
                <option value="alternate-heart">human_heart_3d_model.glb</option>
                <option value="circulatory-overlay">CirculatorySystem.glb (7 MB)</option>
                <option value="skeleton-overlay">overview-skeleton.glb</option>
                <option value="upper-limb">upper-limb.glb</option>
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
