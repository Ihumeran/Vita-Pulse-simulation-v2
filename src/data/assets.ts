import type { CameraPreset, CinematicSceneId, HospitalNode } from '../types/simulation';

export const GITHUB_CDN_MAIN_BASE =
  'https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@13f10198a4ecda860d57772782f8ce680045d24c/';

export const GITHUB_CDN_FILES_BASE =
  'https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@b4722f1599d35c7187294c60daf2f6eaff78d9f8/';

export function encodeRepoPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

const MAIN_MIRRORS: Record<string, string> = {
  '3D/Beating heart.glb': 'Beating heart.glb',
  '3D/CirculatorySystem.glb': 'CirculatorySystem.glb',
  '3D/Module A- Actual Product.glb': 'Module A- Actual Product.glb',
  '3D/Module B- Actual Product.glb': 'Module B- Actual Product.glb',
};

export function getAssetCandidateUrls(repoPath: string): string[] {
  const urls: string[] = [`/api/asset?path=${encodeURIComponent(repoPath)}`];
  if (MAIN_MIRRORS[repoPath]) {
    urls.push(`${GITHUB_CDN_MAIN_BASE}${encodeRepoPath(MAIN_MIRRORS[repoPath])}`);
  }
  urls.push(`${GITHUB_CDN_FILES_BASE}${encodeRepoPath(repoPath)}`);
  return urls;
}

export const MODEL_PATHS = {
  beatingHeart: '3D/Beating heart.glb',
  circulatorySystem: '3D/CirculatorySystem.glb',
  moduleAProduct: '3D/Module A- Actual Product.glb',
  moduleBProduct: '3D/Module B- Actual Product.glb',
  primaryHeart: '3D/anatomical-human-heart.glb',
  alternateHeart: '3D/human_heart_3d_model.glb',
  skeleton: '3D/overview-skeleton.glb',
  upperLimb: '3D/upper-limb.glb',
} as const;

/**
 * Exact 12-stage A-to-Z circulatory drug transit sequence matching physiological hemodynamics.
 */
export interface TransitStageDef {
  index: number;
  label: string;
  short: string;
  phase: 'entry' | 'pulmonary' | 'systemic' | 'lysis' | 'washout';
}

export const TRANSIT_STAGES: TransitStageDef[] = [
  { index: 0, label: 'Subclavian / SVC Entry', short: 'SVC Entry', phase: 'entry' },
  { index: 1, label: 'Right Atrium', short: 'RA', phase: 'entry' },
  { index: 2, label: 'Right Ventricle', short: 'RV', phase: 'entry' },
  { index: 3, label: 'Pulmonary Arteries', short: 'Pulm Art', phase: 'pulmonary' },
  { index: 4, label: 'Lungs (Capillary Bed)', short: 'Lungs', phase: 'pulmonary' },
  { index: 5, label: 'Pulmonary Veins', short: 'Pulm Vein', phase: 'pulmonary' },
  { index: 6, label: 'Left Atrium', short: 'LA', phase: 'systemic' },
  { index: 7, label: 'Left Ventricle', short: 'LV', phase: 'systemic' },
  { index: 8, label: 'Ascending Aorta', short: 'Aorta', phase: 'systemic' },
  { index: 9, label: 'Coronary Arteries (LAD)', short: 'Coronary', phase: 'systemic' },
  { index: 10, label: 'Shear-Gated Clot Lysis', short: 'Clot Lysis', phase: 'lysis' },
  { index: 11, label: 'Clearance / Washout', short: 'Washout', phase: 'washout' },
];

// Unified A-to-Z Timeline chapter ranges (single source of truth across tabs)
export const TIMELINE_CHAPTERS = {
  detection: { start: 0.0, end: 0.24, defaultPos: 0.14 },
  deployment: { start: 0.24, end: 0.8, defaultPos: 0.34 },
  deploymentMicro: { start: 0.56, end: 0.8, defaultPos: 0.6 },
  refilling: { start: 0.8, end: 1.0, defaultPos: 0.82 },
} as const;

export interface ReferenceDocItem {
  id: string;
  title: string;
  category: 'Module A' | 'Module B' | 'System' | 'Clinical Doc';
  repoPath: string;
  type: 'image' | 'pdf';
  description: string;
}

export const REFERENCE_ITEMS: ReferenceDocItem[] = [
  {
    id: 'sys-overview',
    title: 'VitaPulse System Architecture',
    category: 'System',
    repoPath: 'images/VitaPulse system',
    type: 'image',
    description:
      'End-to-end closed-loop cardiac architecture uniting PulseNode, DoseCore, and HELIOS-AI digital twin dispatch.',
  },
  {
    id: 'sys-steps',
    title: 'Operational Workflow Steps',
    category: 'System',
    repoPath: 'images/Steps',
    type: 'image',
    description:
      'Chronological sequence from plaque rupture detection through shear-triggered deployment and post-event refill.',
  },
  {
    id: 'mod-a-breakdown',
    title: 'Module A — Breakdown',
    category: 'Module A',
    repoPath: 'images/Module A- Breakdown',
    type: 'image',
    description:
      'PulseNode (45 × 18 × 4.5 mm) internal sensor stack: ECG, bio-impedance, 3D IMU, thermistor, and sapphire PPG/NIRS optics.',
  },
  {
    id: 'mod-a-placement',
    title: 'Module A — Placement',
    category: 'Module A',
    repoPath: 'images/Module A- Placement',
    type: 'image',
    description:
      'Subcutaneous placement in the left subclavicular pocket lateral to the sternum and outside major vessels.',
  },
  {
    id: 'mod-a-sketch',
    title: 'Module A — Engineering Sketch',
    category: 'Module A',
    repoPath: 'images/Module A- Sketch',
    type: 'image',
    description:
      'Early mechanical geometry and titanium casing envelope studies for Module A.',
  },
  {
    id: 'mod-b-breakdown',
    title: 'Module B — Breakdown',
    category: 'Module B',
    repoPath: 'images/Module B- Breakdown',
    type: 'image',
    description:
      'DoseCore (55 × 38 × 10 mm): 12 mm self-sealing septum port, 1.5 mL locked cartridge, piezo micro-pump, check valve, and capacitor.',
  },
  {
    id: 'mod-b-placement',
    title: 'Module B — Placement',
    category: 'Module B',
    repoPath: 'images/Module B- Placement',
    type: 'image',
    description:
      'Subclavicular responder seating with micro-catheter routing via left subclavian vein to SVC above the right atrium.',
  },
  {
    id: 'mod-b-sketch',
    title: 'Module B — Engineering Sketch',
    category: 'Module B',
    repoPath: 'images/Module B- Sketch',
    type: 'image',
    description:
      'Form-factor, septum port chamfering, and dual-domain hardware interlock schematic.',
  },
  {
    id: 'doc-synopsis',
    title: 'Technical Synopsis (PDF)',
    category: 'Clinical Doc',
    repoPath: 'doc/Synopsis',
    type: 'pdf',
    description:
      'Complete clinical and engineering synopsis for VITA-PULSE closed-loop cardioprotective intervention.',
  },
];

export const INITIAL_HOSPITALS: HospitalNode[] = [
  {
    id: 'hosp-st-jude',
    name: 'St. Jude Cardiac Center',
    distanceKm: 2.8,
    etaMin: 6,
    cathLabReady: true,
    status: 'standby',
    lockCode: null,
  },
  {
    id: 'hosp-mercy-metro',
    name: 'Metro Heart & Vascular',
    distanceKm: 5.1,
    etaMin: 11,
    cathLabReady: true,
    status: 'standby',
    lockCode: null,
  },
  {
    id: 'hosp-civic-gen',
    name: 'Civic General Trauma',
    distanceKm: 6.9,
    etaMin: 14,
    cathLabReady: true,
    status: 'standby',
    lockCode: null,
  },
];

export const CINEMATIC_SCENES: Record<
  CinematicSceneId,
  {
    id: CinematicSceneId;
    title: string;
    subtitle: string;
    durationLabel: string;
    targetTab: 'detection' | 'deployment';
    targetMode?: 'layer1' | 'layers2to4' | 'layer5';
  }
> = {
  plaque_rupture: {
    id: 'plaque_rupture',
    title: 'Plaque Rupture & Thrombus',
    subtitle:
      'Fibrous cap tear triggers acute stenosis, elevated wall shear stress, and ST-segment elevation.',
    durationLabel: '6s loop',
    targetTab: 'detection',
  },
  nanocarrier_clearance: {
    id: 'nanocarrier_clearance',
    title: 'Shear-Activated Clearance',
    subtitle:
      'Nanocarriers stay sealed in cyan laminar flow, burst at the amber high-shear clot zone, and wash out downstream.',
    durationLabel: '6s loop',
    targetTab: 'deployment',
    targetMode: 'layer5',
  },
  hospital_dispatch: {
    id: 'hospital_dispatch',
    title: 'Atomic Dispatch Sync',
    subtitle:
      'HELIOS-AI Deterministic Consensus Gate locks one nearest cath-lab and transitions peer hospitals to CLAIMED.',
    durationLabel: '6s loop',
    targetTab: 'detection',
  },
};

export const CAMERA_PRESETS: Record<string, CameraPreset> = {
  detectionOverview: {
    id: 'detectionOverview',
    label: 'Clinical Front',
    position: [0.28, 0.48, 5.2],
    target: [0.15, 0.14, 0.0],
  },
  detectionPocket: {
    id: 'detectionPocket',
    label: 'Pocket Close-Up',
    position: [1.58, 1.32, 2.38],
    target: [0.92, 1.08, 0.56],
  },
  detectionPlaque: {
    id: 'detectionPlaque',
    label: 'Coronary Focus',
    position: [-0.92, 0.14, 2.28],
    target: [-0.08, -0.04, 0.36],
  },
  layer1: {
    id: 'layer1',
    label: 'Layer 1 Exterior',
    position: [0.25, 0.55, 6.1],
    target: [0.05, 0.28, 0.0],
  },
  layers2to4: {
    id: 'layers2to4',
    label: 'A-to-Z Transit',
    position: [0.92, 0.65, 4.95],
    target: [0.18, 0.32, 0.12],
  },
  layer5: {
    id: 'layer5',
    label: 'Split-Vessel Micro',
    position: [0.0, 0.58, 3.92],
    target: [0.0, 0.0, 0.0],
  },
  refilling: {
    id: 'refilling',
    label: 'Septum Port Macro',
    position: [1.3, 1.56, 2.15],
    target: [1.0, 1.05, 0.56],
  },
};
