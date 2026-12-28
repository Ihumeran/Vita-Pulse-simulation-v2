export type SimulationTab = 'detection' | 'deployment' | 'refilling';

export type DeploymentMode = 'layer1' | 'layers2to4' | 'layer5';

export type HeartModelKey =
  | 'anatomical-heart'
  | 'alternate-heart'
  | 'skeleton-overlay'
  | 'upper-limb'
  | 'custom';

export type RefillStep = 1 | 2 | 3 | 4;

export type CinematicSceneId =
  | 'plaque_rupture'
  | 'nanocarrier_clearance'
  | 'hospital_dispatch';

export type DispatchStatus = 'standby' | 'evaluating' | 'claimed' | 'locked';

export interface HospitalNode {
  id: string;
  name: string;
  distanceKm: number;
  etaMin: number;
  cathLabReady: boolean;
  status: DispatchStatus;
  lockCode: string | null;
}

export interface AssetLoadState {
  heartSource: 'cdn' | 'proxy' | 'procedural' | 'custom';
  heartName: string;
  skeletonStatus: 'loaded' | 'procedural' | 'hidden';
  limbStatus: 'loaded' | 'procedural' | 'hidden';
  loading: boolean;
  message: string;
  error: string | null;
}

export interface CalloutItem {
  id: string;
  title: string;
  subtitle: string;
  position: [number, number, number];
  tabs: SimulationTab[];
  modes?: DeploymentMode[];
  accent: 'cyan' | 'amber' | 'rose' | 'emerald' | 'slate';
}

export interface SimulationState {
  tab: SimulationTab;
  deploymentMode: DeploymentMode;
  timeline: number; // 0..1 normalized
  playing: boolean;
  speed: number;
  refillStep: RefillStep;
  showLabels: boolean;
  showSkeleton: boolean;
  showUpperLimb: boolean;
  showImplantCutaway: boolean;
  cinematicActive: boolean;
  cinematicScene: CinematicSceneId;
  activeHeartModel: HeartModelKey;
  hospitals: HospitalNode[];
  consensusScore: number; // 0..1
  alertState: 'normal' | 'monitoring' | 'consensus' | 'dispatched';
  bystanderAlertSent: boolean;
  doseCoreLocked: boolean;
  clotDissolution: number; // 0..1
  shearStressPa: number; // Pa
  pressureMmHg: number;
  telemetryRssiDbm: number;
  septumSealPct: number;
}

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}
