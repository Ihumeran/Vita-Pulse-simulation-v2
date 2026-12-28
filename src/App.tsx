import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Film, Loader2, Upload } from 'lucide-react';
import {
  VitaPulseSceneController,
  type ProjectedCallout,
} from './three/SceneController';
import { WaveformPanel } from './components/WaveformPanel';
import { DispatchPanel } from './components/DispatchPanel';
import { ReferenceDrawer } from './components/ReferenceDrawer';
import { CinematicOverlay } from './components/CinematicOverlay';
import { BottomDock } from './components/BottomDock';
import { CINEMATIC_SCENES, INITIAL_HOSPITALS } from './data/assets';
import type {
  AssetLoadState,
  CinematicSceneId,
  DeploymentMode,
  HeartModelKey,
  RefillStep,
  SimulationState,
  SimulationTab,
} from './types/simulation';

const INITIAL_STATE: SimulationState = {
  tab: 'detection',
  deploymentMode: 'layers2to4',
  timeline: 0.36,
  playing: true,
  speed: 1,
  refillStep: 1,
  showLabels: true,
  showSkeleton: true,
  showUpperLimb: false,
  showImplantCutaway: false,
  cinematicActive: false,
  cinematicScene: 'plaque_rupture',
  activeHeartModel: 'anatomical-heart',
  hospitals: INITIAL_HOSPITALS,
  consensusScore: 0.42,
  alertState: 'monitoring',
  bystanderAlertSent: false,
  doseCoreLocked: false,
  clotDissolution: 0,
  shearStressPa: 7.2,
  pressureMmHg: 118,
  telemetryRssiDbm: -64,
  septumSealPct: 100,
};

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VitaPulseSceneController | null>(null);

  const [sim, setSim] = useState<SimulationState>(INITIAL_STATE);
  const [assetState, setAssetState] = useState<AssetLoadState>({
    heartSource: 'procedural',
    heartName: 'Loading...',
    skeletonStatus: 'procedural',
    limbStatus: 'hidden',
    loading: true,
    message: 'Initializing 3D clinical engine...',
    error: null,
  });
  const [callouts, setCallouts] = useState<ProjectedCallout[]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // Mount Three.js controller once inside dedicated isolated div
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new VitaPulseSceneController(mount, INITIAL_STATE, {
      onAssetState: (st) => setAssetState(st),
      onCallouts: (items) => setCallouts(items),
      onMetrics: ({ clotDissolution, shearStressPa }) => {
        setSim((prev) => ({
          ...prev,
          clotDissolution,
          shearStressPa,
          doseCoreLocked: clotDissolution > 0.88 ? true : prev.doseCoreLocked,
        }));
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push latest React state into Three.js controller without tearing down canvas
  useEffect(() => {
    controllerRef.current?.updateState(sim);
  }, [sim]);

  // Keyboard shortcut: H to collapse/expand bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setSim((prev) => ({ ...prev, playing: !prev.playing }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Smooth timeline progression loop (independent of 3D frame rate)
  useEffect(() => {
    if (!sim.playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.2);
      last = now;

      setSim((prev) => {
        const rate = prev.tab === 'refilling' ? 0.14 : prev.tab === 'detection' ? 0.085 : 0.095;
        let nextT = prev.timeline + dt * rate * prev.speed;
        let nextRefillStep = prev.refillStep;

        if (nextT >= 1) {
          if (prev.tab === 'refilling') {
            nextT = 0;
            nextRefillStep = (prev.refillStep === 4 ? 1 : prev.refillStep + 1) as RefillStep;
          } else {
            nextT = 0;
          }
        }

        // Derive physiologic consensus & atomic dispatch state during Detection
        let consensusScore = prev.consensusScore;
        let alertState = prev.alertState;
        let hospitals = prev.hospitals;
        let shearStressPa = prev.shearStressPa;

        if (prev.tab === 'detection') {
          consensusScore = Math.min(1, Math.max(0.08, (nextT - 0.05) / 0.65));
          shearStressPa = 2.4 + consensusScore * 16.2;

          const hasClaimed = prev.hospitals.some((h) => h.status === 'claimed');
          if (consensusScore >= 0.88 && !hasClaimed) {
            // Automatic atomic lock to nearest ready hospital
            const winnerId = prev.hospitals[0].id;
            hospitals = prev.hospitals.map((h) =>
              h.id === winnerId
                ? { ...h, status: 'claimed', lockCode: 'LOCK-A74F' }
                : { ...h, status: 'locked', lockCode: null }
            );
            alertState = 'dispatched';
          } else if (hasClaimed) {
            alertState = 'dispatched';
          } else if (consensusScore >= 0.72) {
            alertState = 'consensus';
          } else if (consensusScore >= 0.22) {
            alertState = 'monitoring';
          } else {
            alertState = 'normal';
          }
        }

        return {
          ...prev,
          timeline: nextT,
          refillStep: nextRefillStep,
          consensusScore,
          alertState,
          hospitals,
          shearStressPa,
        };
      });
    }, 60);

    return () => window.clearInterval(timer);
  }, [sim.playing, sim.tab]);

  const handleSelectTab = (tab: SimulationTab) => {
    setSim((prev) => ({
      ...prev,
      tab,
      timeline: tab === 'refilling' ? 0.15 : tab === 'detection' ? 0.2 : 0.05,
      cinematicActive: false,
      doseCoreLocked: false,
    }));
  };

  const handleSelectDeploymentMode = (mode: DeploymentMode) => {
    setSim((prev) => ({
      ...prev,
      deploymentMode: mode,
      timeline: mode === 'layer5' ? 0.06 : prev.timeline,
      doseCoreLocked: false,
    }));
  };

  const handleClaimHospital = useCallback((id: string) => {
    setSim((prev) => ({
      ...prev,
      alertState: 'dispatched',
      consensusScore: Math.max(prev.consensusScore, 0.92),
      hospitals: prev.hospitals.map((h) =>
        h.id === id
          ? { ...h, status: 'claimed', lockCode: 'LOCK-M19C' }
          : { ...h, status: 'locked', lockCode: null }
      ),
    }));
  }, []);

  const handleResetDispatch = useCallback(() => {
    setSim((prev) => ({
      ...prev,
      alertState: 'monitoring',
      hospitals: INITIAL_HOSPITALS,
      bystanderAlertSent: false,
      timeline: 0.12,
    }));
  }, []);

  const handleSwapModel = async (key: HeartModelKey) => {
    setSim((prev) => ({
      ...prev,
      activeHeartModel: key,
      showSkeleton: key === 'skeleton-overlay' ? true : prev.showSkeleton,
      showUpperLimb: key === 'upper-limb' ? true : prev.showUpperLimb,
    }));
    await controllerRef.current?.setHeartModel(key);
  };

  const handleUploadFile = async (file: File) => {
    setUploadNotice(null);
    try {
      await controllerRef.current?.loadLocalGltfFile(file);
      setSim((prev) => ({ ...prev, activeHeartModel: 'custom' }));
      setUploadNotice(`Loaded ${file.name}`);
      window.setTimeout(() => setUploadNotice(null), 3500);
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : 'Unable to load model file.');
      window.setTimeout(() => setUploadNotice(null), 4500);
    }
  };

  const handleSelectCinematicScene = (id: CinematicSceneId) => {
    const sc = CINEMATIC_SCENES[id];
    setSim((prev) => ({
      ...prev,
      cinematicActive: true,
      cinematicScene: id,
      tab: sc.targetTab,
      deploymentMode: sc.targetMode ?? prev.deploymentMode,
      timeline: id === 'nanocarrier_clearance' ? 0.12 : 0.45,
      playing: true,
    }));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleUploadFile(file);
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0b111b] text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* 3D Projected Callout Labels */}
      {sim.showLabels && !sim.cinematicActive && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {callouts
            .filter((c) => c.visible)
            .map((c) => {
              const borderClass =
                c.accent === 'amber'
                  ? 'border-amber-400/70'
                  : c.accent === 'emerald'
                    ? 'border-emerald-400/70'
                    : c.accent === 'rose'
                      ? 'border-rose-400/70'
                      : c.accent === 'cyan'
                        ? 'border-sky-400/70'
                        : 'border-slate-500/70';

              return (
                <div
                  key={c.id}
                  style={{ transform: `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px) translate(-50%, -100%)` }}
                  className={`absolute top-0 left-0 rounded-md border ${borderClass} bg-[#09101c]/88 px-2.5 py-1 shadow-lg`}
                >
                  <div className="whitespace-nowrap text-[11px] font-semibold text-slate-100">
                    {c.title}
                  </div>
                  <div className="whitespace-nowrap font-mono-tabular text-[10px] text-slate-300">
                    {c.subtitle}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* Clean Single-Row Top Header Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-5 py-3">
        {/* Brand */}
        <div className="pointer-events-auto flex items-baseline gap-3">
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            VITA-PULSE
          </span>
          <span className="hidden text-xs text-slate-400 whitespace-nowrap sm:inline">
            PulseNode · DoseCore · HELIOS-AI
          </span>
        </div>

        {/* Center Primary 3-Tab Navigation */}
        <nav
          aria-label="Simulation modules"
          className="pointer-events-auto flex items-center gap-1 rounded-lg border border-slate-700/75 bg-[#0b1220]/90 p-1 shadow-lg"
        >
          {(
            [
              { id: 'detection', label: 'Detection' },
              { id: 'deployment', label: 'Deployment' },
              { id: 'refilling', label: 'Refilling' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => handleSelectTab(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sim.tab === t.id
                  ? 'bg-sky-500/25 text-sky-100 border border-sky-400/50'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Right Actions: Cinematic View & Reference Blueprints Drawer */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              if (sim.cinematicActive) {
                setSim((prev) => ({ ...prev, cinematicActive: false }));
              } else {
                handleSelectCinematicScene(sim.cinematicScene);
              }
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              sim.cinematicActive
                ? 'border-sky-400/80 bg-sky-500/25 text-sky-100'
                : 'border-slate-700/80 bg-[#0b1220]/90 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Cinematic View</span>
          </button>

          <button
            onClick={() => setDocsOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b1220]/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Blueprints & Docs</span>
          </button>
        </div>
      </header>

      {/* Asset Loading / Fallback Status Ribbon */}
      {(assetState.loading || uploadNotice) && (
        <div className="pointer-events-none fixed top-16 left-5 z-20 flex items-center gap-2 rounded-md border border-slate-700/75 bg-[#0b1220]/90 px-3 py-1.5 text-[11px] text-slate-200 shadow-lg">
          {assetState.loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />}
          <span>{uploadNotice || assetState.message}</span>
        </div>
      )}

      {/* Tab 1 Detection Clinical Panels (compact corners, collapsible toggle) */}
      {sim.tab === 'detection' && !sim.cinematicActive && !hudHidden && (
        <>
          <div className="pointer-events-auto fixed top-20 left-5 z-20 hidden lg:block">
            <WaveformPanel
              timeline={sim.timeline}
              consensusScore={sim.consensusScore}
              alertState={sim.alertState}
              shearStressPa={sim.shearStressPa}
            />
          </div>

          <div className="pointer-events-auto fixed top-20 right-5 z-20 hidden lg:block">
            <DispatchPanel
              hospitals={sim.hospitals}
              consensusReached={sim.consensusScore >= 0.72}
              bystanderAlertSent={sim.bystanderAlertSent}
              onClaimHospital={handleClaimHospital}
              onResetDispatch={handleResetDispatch}
              onTriggerBystanderAlert={() =>
                setSim((prev) => ({ ...prev, bystanderAlertSent: true }))
              }
            />
          </div>

          <button
            onClick={() => setHudHidden((prev) => !prev)}
            className="fixed right-5 bottom-24 z-20 hidden rounded border border-slate-700/70 bg-[#0b1220]/85 px-2.5 py-1 text-[10px] font-medium text-slate-400 hover:text-slate-100 lg:block cursor-pointer"
          >
            Hide Telemetry
          </button>
        </>
      )}

      {sim.tab === 'detection' && !sim.cinematicActive && hudHidden && (
        <button
          onClick={() => setHudHidden(false)}
          className="fixed top-20 right-5 z-20 hidden rounded-md border border-slate-700/80 bg-[#0b1220]/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 lg:block cursor-pointer"
        >
          Show Telemetry
        </button>
      )}

      {/* Layer 4 Quick Legend for Mode 2 */}
      {sim.tab === 'deployment' && sim.deploymentMode === 'layers2to4' && !sim.cinematicActive && (
        <div className="pointer-events-none fixed top-20 left-5 z-20 hidden rounded-lg border border-slate-700/75 bg-[#0b1220]/88 px-3.5 py-2.5 text-[11px] text-slate-300 md:block">
          <div className="font-semibold text-slate-100">Left Subclavicular Pocket</div>
          <div className="mt-1.5 space-y-1">
            <div>PulseNode · 45 × 18 × 4.5 mm · Titanium</div>
            <div>DoseCore · 55 × 38 × 10 mm · 1.5 mL Cartridge</div>
            <div className="text-sky-300">Catheter · Left subclavian vein → SVC</div>
            <div className="text-rose-300">Aortic Arch · Pulmonary Trunk</div>
          </div>
        </div>
      )}

      {/* Cinematic View Overlay (Live 3D Camera + Veo MP4 Generation) */}
      <CinematicOverlay
        active={sim.cinematicActive}
        sceneId={sim.cinematicScene}
        onSelectScene={handleSelectCinematicScene}
        onClose={() => setSim((prev) => ({ ...prev, cinematicActive: false }))}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        tab={sim.tab}
        deploymentMode={sim.deploymentMode}
        onSelectDeploymentMode={handleSelectDeploymentMode}
        refillStep={sim.refillStep}
        onSelectRefillStep={(step) =>
          setSim((prev) => ({ ...prev, refillStep: step, timeline: 0.08, playing: true }))
        }
        timeline={sim.timeline}
        onScrubTimeline={(val) => setSim((prev) => ({ ...prev, timeline: val, playing: false }))}
        playing={sim.playing}
        onTogglePlay={() => setSim((prev) => ({ ...prev, playing: !prev.playing }))}
        onResetTimeline={() =>
          setSim((prev) => ({
            ...prev,
            timeline: 0,
            doseCoreLocked: false,
            hospitals: prev.tab === 'detection' ? INITIAL_HOSPITALS : prev.hospitals,
            alertState: prev.tab === 'detection' ? 'normal' : prev.alertState,
          }))
        }
        showLabels={sim.showLabels}
        onToggleLabels={() => setSim((prev) => ({ ...prev, showLabels: !prev.showLabels }))}
        showSkeleton={sim.showSkeleton}
        onToggleSkeleton={() => setSim((prev) => ({ ...prev, showSkeleton: !prev.showSkeleton }))}
        showUpperLimb={sim.showUpperLimb}
        onToggleUpperLimb={() => setSim((prev) => ({ ...prev, showUpperLimb: !prev.showUpperLimb }))}
        showImplantCutaway={sim.showImplantCutaway}
        onToggleCutaway={() =>
          setSim((prev) => ({ ...prev, showImplantCutaway: !prev.showImplantCutaway }))
        }
        activeHeartModel={sim.activeHeartModel}
        onSwapModel={handleSwapModel}
        onUploadFile={handleUploadFile}
        onApplyPreset={(preset) => controllerRef.current?.applyCameraPreset(preset)}
        clotDissolution={sim.clotDissolution}
        shearStressPa={sim.shearStressPa}
        doseCoreLocked={sim.doseCoreLocked}
      />

      {/* Collapsible Reference Blueprints & Docs Drawer */}
      <ReferenceDrawer open={docsOpen} onClose={() => setDocsOpen(false)} />

      {/* Drag-and-Drop .GLB/.GLTF Overlay */}
      {dragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-8">
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-sky-400 bg-[#0b1220] px-10 py-8 text-center shadow-2xl">
            <Upload className="h-8 w-8 text-sky-400" />
            <div className="text-base font-semibold text-white">Drop .GLB or .GLTF Model</div>
            <div className="text-xs text-slate-400">
              Auto-centered, scale-normalized, and rendered with clinical studio lighting
            </div>
          </div>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b111b] p-6 text-center">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">3D Renderer Context Interrupted</h2>
            <p className="mt-2 text-xs text-slate-400">
              Graphics hardware temporarily reset the WebGL context. Reload the page to resume the
              interactive simulation.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
