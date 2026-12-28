import type { CameraPreset, CinematicSceneId, HospitalNode } from '../types/simulation';

export const GITHUB_CDN_BRANCH_BASE =
  'https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@vita-pulse-files/';

export const GITHUB_CDN_SHA_BASE =
  'https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@0d5f7dfe497f97850e3af483a9e21880472d4e92/';

export function encodeRepoPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

export function getAssetCandidateUrls(repoPath: string): string[] {
  const encoded = encodeRepoPath(repoPath);
  return [
    `/api/asset?path=${encodeURIComponent(repoPath)}`,
    `${GITHUB_CDN_SHA_BASE}${encoded}`,
    `${GITHUB_CDN_BRANCH_BASE}${encoded}`,
  ];
}

export const MODEL_PATHS = {
  primaryHeart: '3D/anatomical-human-heart.glb',
  alternateHeart: '3D/human_heart_3d_model.glb',
  skeleton: '3D/overview-skeleton.glb',
  upperLimb: '3D/upper-limb.glb',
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
    subtitle: 'Fibrous cap tear triggers acute stenosis, elevated wall shear stress, and ST-segment elevation.',
    durationLabel: '6s loop',
    targetTab: 'detection',
  },
  nanocarrier_clearance: {
    id: 'nanocarrier_clearance',
    title: 'Shear-Activated Clearance',
    subtitle: 'Nanocarriers stay sealed in cyan laminar flow and release exclusively across the amber high-shear clot zone.',
    durationLabel: '6s loop',
    targetTab: 'deployment',
    targetMode: 'layer5',
  },
  hospital_dispatch: {
    id: 'hospital_dispatch',
    title: 'Atomic Dispatch Sync',
    subtitle: 'HELIOS-AI Deterministic Consensus Gate locks one nearest cath-lab and transitions peer hospitals to CLAIMED.',
    durationLabel: '6s loop',
    targetTab: 'detection',
  },
};

export const CAMERA_PRESETS: Record<string, CameraPreset> = {
  detectionOverview: {
    id: 'detectionOverview',
    label: 'Clinical Front',
    position: [0.3, 0.45, 5.2],
    target: [0.15, 0.1, 0.0],
  },
  detectionPocket: {
    id: 'detectionPocket',
    label: 'Pocket Close-Up',
    position: [1.55, 1.3, 2.35],
    target: [0.9, 1.05, 0.55],
  },
  detectionPlaque: {
    id: 'detectionPlaque',
    label: 'Coronary Focus',
    position: [-0.95, 0.15, 2.3],
    target: [-0.15, -0.05, 0.35],
  },
  layer1: {
    id: 'layer1',
    label: 'Layer 1 Exterior',
    position: [0.3, 0.55, 6.2],
    target: [0.0, 0.25, 0.0],
  },
  layers2to4: {
    id: 'layers2to4',
    label: 'Cutaway & SVC Path',
    position: [1.15, 0.72, 4.35],
    target: [0.32, 0.36, 0.15],
  },
  layer5: {
    id: 'layer5',
    label: 'Split-Vessel Micro',
    position: [0.0, 0.55, 3.85],
    target: [0.0, 0.0, 0.0],
  },
  refilling: {
    id: 'refilling',
    label: 'Septum Port Macro',
    position: [1.28, 1.62, 2.18],
    target: [0.98, 1.08, 0.56],
  },
};
