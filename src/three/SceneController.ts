import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createClinicalTextures, type ClinicalTextureSet } from './textures';
import { buildImplantAssembly, type ImplantAssembly } from './devices';
import {
  buildAnatomyAssembly,
  buildProceduralHeartFallback,
  type AnatomyAssembly,
} from './anatomy';
import { buildSplitVesselAssembly, type SplitVesselAssembly } from './splitVessel';
import { buildRefillingAssembly, type RefillingAssembly } from './refilling';
import {
  CAMERA_PRESETS,
  getAssetCandidateUrls,
  MODEL_PATHS,
  TIMELINE_CHAPTERS,
} from '../data/assets';
import type {
  AssetLoadState,
  CalloutItem,
  CameraPreset,
  HeartModelKey,
  SimulationState,
} from '../types/simulation';

export interface ProjectedCallout {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  title: string;
  subtitle: string;
  accent: CalloutItem['accent'];
}

export const CALLOUT_ITEMS: CalloutItem[] = [
  {
    id: 'pulsenode',
    title: 'PulseNode (Module A)',
    subtitle: '45×18×4.5 mm · ECG / PPG / NIRS',
    position: [0.66, 1.54, 0.65],
    tabs: ['detection', 'deployment'],
    modes: ['layers2to4'],
    accent: 'cyan',
  },
  {
    id: 'dosecore',
    title: 'DoseCore (Module B)',
    subtitle: '55×38×10 mm · 12 mm Septum',
    position: [1.38, 1.15, 0.72],
    tabs: ['detection', 'deployment', 'refilling'],
    modes: ['layers2to4'],
    accent: 'emerald',
  },
  {
    id: 'catheter',
    title: 'Subclavian → SVC Entry',
    subtitle: 'Bolus route above right atrium',
    position: [0.16, 1.06, 0.14],
    tabs: ['deployment'],
    modes: ['layers2to4'],
    accent: 'cyan',
  },
  {
    id: 'lungs-exchange',
    title: 'Pulmonary Exchange',
    subtitle: 'Pulm. Art → Lungs → Pulm. Vein',
    position: [0.96, 0.34, -0.1],
    tabs: ['deployment'],
    modes: ['layers2to4'],
    accent: 'cyan',
  },
  {
    id: 'pacing-lead',
    title: 'Pacing Lead',
    subtitle: 'Curves medially toward sternum',
    position: [0.24, 0.44, 0.64],
    tabs: ['deployment'],
    modes: ['layers2to4'],
    accent: 'slate',
  },
  {
    id: 'plaque',
    title: 'Coronary Plaque Zone',
    subtitle: 'LAD rupture & shear hotspot',
    position: [0.16, -0.02, 0.7],
    tabs: ['detection'],
    accent: 'amber',
  },
  {
    id: 'vessel-sealed',
    title: 'Laminar Flow Zone',
    subtitle: 'Nanocarriers sealed (cyan)',
    position: [-1.75, 0.25, 0.1],
    tabs: ['deployment'],
    modes: ['layer5'],
    accent: 'cyan',
  },
  {
    id: 'vessel-burst',
    title: 'High-Shear Thrombus',
    subtitle: 'Shear-gated burst release (amber/red)',
    position: [-0.08, 0.62, 0.0],
    tabs: ['deployment'],
    modes: ['layer5'],
    accent: 'amber',
  },
  {
    id: 'vessel-washout',
    title: 'Clearance / Washout',
    subtitle: 'Lysed debris swept downstream',
    position: [1.85, 0.22, 0.08],
    tabs: ['deployment'],
    modes: ['layer5'],
    accent: 'emerald',
  },
  {
    id: 'vessel-endothelium',
    title: 'Bisected Arterial Lumen',
    subtitle: 'Endothelial intimal wall',
    position: [1.55, -0.58, 0.35],
    tabs: ['deployment'],
    modes: ['layer5'],
    accent: 'rose',
  },
  {
    id: 'refill-port',
    title: '12 mm Silicone Septum',
    subtitle: 'Self-sealing 22G Huber port',
    position: [1.34, 1.24, 0.72],
    tabs: ['refilling'],
    accent: 'emerald',
  },
];

const _projVec = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

export interface ControllerCallbacks {
  onAssetState: (state: AssetLoadState) => void;
  onCallouts: (callouts: ProjectedCallout[]) => void;
  onMetrics: (metrics: {
    clotDissolution: number;
    shearStressPa: number;
    washoutPct: number;
    transitStageIndex: number;
  }) => void;
  onContextLost: (lost: boolean) => void;
}

interface CachedGltf {
  object: THREE.Group;
  animations: THREE.AnimationClip[];
  source: 'proxy' | 'cdn';
}

export class VitaPulseSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ClinicalTextureSet;
  private implants: ImplantAssembly;
  private anatomy: AnatomyAssembly;
  private splitVessel: SplitVesselAssembly;
  private refilling: RefillingAssembly;
  private heartPivot: THREE.Group;
  private circulatoryOverlayGroup: THREE.Group;
  private productOverlayGroup: THREE.Group;
  private activeHeartObject: THREE.Object3D | null = null;
  private heartMixer: THREE.AnimationMixer | null = null;
  private circulatoryGlbLoaded = false;
  private circulatoryGlbLoading = false;
  private productGlbLoaded = false;
  private productGlbLoading = false;
  private gltfLoader: GLTFLoader;
  private isSoftwareGl: boolean;
  private state: SimulationState;
  private callbacks: ControllerCallbacks;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private cameraTransitionActive = false;
  private calloutAccum = 0;
  private assetState: AssetLoadState = {
    heartSource: 'procedural',
    heartName: 'Initializing...',
    productGlbLoaded: false,
    circulatoryGlbStatus: 'idle',
    skeletonStatus: 'procedural',
    limbStatus: 'hidden',
    loading: true,
    message: 'Loading anatomical heart model...',
    error: null,
  };
  private resizeObserver: ResizeObserver;
  private modelCache = new Map<string, CachedGltf>();
  private onCanvasContextLost: (e: Event) => void;
  private onCanvasContextRestored: () => void;
  private onControlsStart: () => void;

  constructor(
    container: HTMLElement,
    initialState: SimulationState,
    callbacks: ControllerCallbacks
  ) {
    this.container = container;
    this.state = initialState;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.onCanvasContextLost = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onCanvasContextRestored = () => {
      this.callbacks.onContextLost(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onCanvasContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onCanvasContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1320');
    this.scene.fog = new THREE.FogExp2('#0c1320', 0.055);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createClinicalTextures(maxAniso);
    this.scene.background = this.textures.studioBackdrop;

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 60);
    const initialPreset = CAMERA_PRESETS.detectionOverview;
    this.camera.position.set(...initialPreset.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 12;
    this.controls.target.set(...initialPreset.target);
    this.onControlsStart = () => {
      this.cameraTransitionActive = false;
    };
    this.controls.addEventListener('start', this.onControlsStart);
    this.controls.update();

    const hemi = new THREE.HemisphereLight('#d8e8ff', '#1e293b', 0.95);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8ee', 2.1);
    key.position.set(3.8, 5.4, 5.2);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    const d = 3.2;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#a5d8ff', 0.95);
    fill.position.set(-4.5, 2.2, 3.4);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight('#e0f2fe', 1.25);
    rim.position.set(0.5, 3.0, -5.2);
    this.scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 64),
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.88,
        metalness: 0.1,
        transparent: true,
        opacity: 0.45,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.62;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const floorGrid = new THREE.GridHelper(10, 20, '#334155', '#1e293b');
    floorGrid.position.y = -1.61;
    (floorGrid.material as THREE.Material).transparent = true;
    (floorGrid.material as THREE.Material).opacity = 0.35;
    this.scene.add(floorGrid);

    this.heartPivot = new THREE.Group();
    this.heartPivot.name = 'HeartPivot';
    this.heartPivot.position.set(0.08, -0.04, 0.06);
    this.scene.add(this.heartPivot);

    this.circulatoryOverlayGroup = new THREE.Group();
    this.circulatoryOverlayGroup.name = 'CirculatorySystemGlbOverlay';
    this.circulatoryOverlayGroup.visible = false;
    this.scene.add(this.circulatoryOverlayGroup);

    this.implants = buildImplantAssembly(this.textures, this.isSoftwareGl);
    this.scene.add(this.implants.root);

    this.productOverlayGroup = new THREE.Group();
    this.productOverlayGroup.name = 'ActualProductGlbOverlay';
    this.productOverlayGroup.visible = false;
    this.implants.root.add(this.productOverlayGroup);

    this.anatomy = buildAnatomyAssembly(this.textures);
    this.scene.add(this.anatomy.torsoGroup);
    this.scene.add(this.anatomy.skeletonGroup);
    this.scene.add(this.anatomy.lungsGroup);
    this.scene.add(this.anatomy.vasculatureGroup);
    this.scene.add(this.anatomy.upperLimbGroup);
    this.scene.add(this.anatomy.plaqueIndicator);

    this.splitVessel = buildSplitVesselAssembly(this.textures);
    this.splitVessel.root.visible = false;
    this.scene.add(this.splitVessel.root);

    this.refilling = buildRefillingAssembly();
    this.refilling.root.visible = false;
    this.scene.add(this.refilling.root);

    this.gltfLoader = new GLTFLoader();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Boot fast with primary anatomical-human-heart.glb (1.78 MB)
    void this.setHeartModel('anatomical-heart');

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.tick();
  }

  public updateState(next: SimulationState) {
    const prevTab = this.state.tab;
    const prevMode = this.state.deploymentMode;
    const prevShowCirc = this.state.showCirculatoryGlb;
    const prevShowProd = this.state.showProductGlbs;
    this.state = next;

    if (prevTab !== next.tab || prevMode !== next.deploymentMode) {
      if (next.tab === 'detection') {
        this.applyCameraPreset(CAMERA_PRESETS.detectionOverview);
      } else if (next.tab === 'deployment') {
        if (next.deploymentMode === 'layer1') this.applyCameraPreset(CAMERA_PRESETS.layer1);
        else if (next.deploymentMode === 'layer5') this.applyCameraPreset(CAMERA_PRESETS.layer5);
        else this.applyCameraPreset(CAMERA_PRESETS.layers2to4);
      } else if (next.tab === 'refilling') {
        this.applyCameraPreset(CAMERA_PRESETS.refilling);
      }
    }

    if (next.showCirculatoryGlb && !prevShowCirc && !this.circulatoryGlbLoaded) {
      void this.loadCirculatoryGlbOverlay();
    }

    if (next.showProductGlbs && !prevShowProd && !this.productGlbLoaded) {
      void this.loadProductGlbOverlays();
    }
  }

  public applyCameraPreset(preset: CameraPreset) {
    _camGoalPos.set(...preset.position);
    _camGoalTarget.set(...preset.target);
    this.cameraTransitionActive = true;
  }

  public async loadCirculatoryGlbOverlay(): Promise<void> {
    if (this.circulatoryGlbLoaded || this.circulatoryGlbLoading) return;
    this.circulatoryGlbLoading = true;
    this.assetState = {
      ...this.assetState,
      circulatoryGlbStatus: 'loading',
      loading: true,
      message: 'Loading CirculatorySystem.glb (7.3 MB)...',
      error: null,
    };
    this.callbacks.onAssetState({ ...this.assetState });

    try {
      const result = await this.fetchAndNormalizeGltf(MODEL_PATHS.circulatorySystem, 3.0, true);
      result.object.position.set(0.06, 0.25, -0.02);
      result.object.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          child.material.transparent = true;
          child.material.opacity = 0.68;
          child.material.depthWrite = false;
          child.material.roughness = 0.34;
          child.material.envMapIntensity = 0.9;
        }
      });
      this.circulatoryOverlayGroup.clear();
      this.circulatoryOverlayGroup.add(result.object);
      this.circulatoryGlbLoaded = true;
      this.assetState = {
        ...this.assetState,
        circulatoryGlbStatus: 'loaded',
        loading: false,
        message: 'CirculatorySystem.glb loaded.',
        error: null,
      };
    } catch {
      this.assetState = {
        ...this.assetState,
        circulatoryGlbStatus: 'procedural',
        loading: false,
        message: 'Using procedural A-to-Z circulatory pathway.',
        error: null,
      };
    } finally {
      this.circulatoryGlbLoading = false;
      this.callbacks.onAssetState({ ...this.assetState });
    }
  }

  public async loadProductGlbOverlays(): Promise<void> {
    if (this.productGlbLoaded || this.productGlbLoading) return;
    this.productGlbLoading = true;
    this.assetState = {
      ...this.assetState,
      loading: true,
      message: 'Loading Module A & Module B Product GLBs...',
      error: null,
    };
    this.callbacks.onAssetState({ ...this.assetState });

    try {
      const [modA, modB] = await Promise.all([
        this.fetchAndNormalizeGltf(MODEL_PATHS.moduleAProduct, 0.62, false),
        this.fetchAndNormalizeGltf(MODEL_PATHS.moduleBProduct, 0.78, false),
      ]);

      this.productOverlayGroup.clear();

      modA.object.position.copy(this.implants.pulseNode.position);
      modA.object.rotation.copy(this.implants.pulseNode.rotation);
      this.productOverlayGroup.add(modA.object);

      modB.object.position.copy(this.implants.doseCore.position);
      modB.object.rotation.copy(this.implants.doseCore.rotation);
      this.productOverlayGroup.add(modB.object);

      this.productGlbLoaded = true;
      this.assetState = {
        ...this.assetState,
        productGlbLoaded: true,
        loading: false,
        message: 'Loaded Module A & B Product GLBs.',
        error: null,
      };
    } catch {
      this.assetState = {
        ...this.assetState,
        productGlbLoaded: false,
        loading: false,
        message: 'Using high-detail procedural titanium implants.',
        error: null,
      };
    } finally {
      this.productGlbLoading = false;
      this.callbacks.onAssetState({ ...this.assetState });
    }
  }

  public async setHeartModel(key: HeartModelKey) {
    if (key === 'custom') return;

    if (key === 'circulatory-overlay') {
      await this.loadCirculatoryGlbOverlay();
      return;
    }

    const labelMap: Record<Exclude<HeartModelKey, 'custom' | 'circulatory-overlay'>, string> = {
      'anatomical-heart': 'anatomical-human-heart.glb',
      'beating-heart': 'Beating heart.glb (17.4 MB)',
      'alternate-heart': 'human_heart_3d_model.glb',
      'skeleton-overlay': 'overview-skeleton.glb',
      'upper-limb': 'upper-limb.glb',
    };

    this.assetState = {
      ...this.assetState,
      loading: true,
      error: null,
      message: `Loading ${labelMap[key]}...`,
    };
    this.callbacks.onAssetState({ ...this.assetState });

    const repoPath =
      key === 'anatomical-heart'
        ? MODEL_PATHS.primaryHeart
        : key === 'beating-heart'
          ? MODEL_PATHS.beatingHeart
          : key === 'alternate-heart'
            ? MODEL_PATHS.alternateHeart
            : key === 'skeleton-overlay'
              ? MODEL_PATHS.skeleton
              : MODEL_PATHS.upperLimb;

    const isHeartSwap =
      key === 'anatomical-heart' || key === 'beating-heart' || key === 'alternate-heart';

    try {
      let cached = this.modelCache.get(key);
      if (!cached) {
        const result = await this.fetchAndNormalizeGltf(repoPath, 1.55, false);
        cached = result;
        this.modelCache.set(key, cached);
      }

      if (isHeartSwap) {
        this.mountHeartObject(cached.object, cached.animations);
        this.assetState = {
          ...this.assetState,
          heartSource: cached.source,
          heartName: labelMap[key],
          loading: false,
          message:
            cached.animations.length > 0
              ? `Loaded animated ${labelMap[key]}.`
              : `${labelMap[key]} loaded.`,
          error: null,
        };
      } else {
        this.assetState = {
          ...this.assetState,
          skeletonStatus: key === 'skeleton-overlay' ? 'loaded' : this.assetState.skeletonStatus,
          limbStatus: key === 'upper-limb' ? 'loaded' : this.assetState.limbStatus,
          loading: false,
          message: 'Overlay model loaded.',
          error: null,
        };
      }
      this.callbacks.onAssetState({ ...this.assetState });
    } catch {
      if (isHeartSwap) {
        const fallback = buildProceduralHeartFallback(
          this.textures,
          key === 'alternate-heart' ? 'alternate' : 'primary'
        );
        this.mountHeartObject(fallback, []);
        this.assetState = {
          ...this.assetState,
          heartSource: 'procedural',
          heartName:
            key === 'alternate-heart'
              ? 'Alternate Heart (Procedural)'
              : key === 'beating-heart'
                ? 'Beating Heart (Procedural)'
                : 'Anatomical Heart (Procedural)',
          loading: false,
          message: 'Using procedural heart fallback (remote asset unavailable).',
          error: null,
        };
      } else if (key === 'skeleton-overlay') {
        this.assetState = {
          ...this.assetState,
          skeletonStatus: 'procedural',
          loading: false,
          message: 'Using procedural clavicle, sternum, and ribcage overlay.',
          error: null,
        };
      } else {
        this.assetState = {
          ...this.assetState,
          limbStatus: 'procedural',
          loading: false,
          message: 'Using procedural upper-limb anatomical silhouette.',
          error: null,
        };
      }
      this.callbacks.onAssetState({ ...this.assetState });
    }
  }

  public async loadLocalGltfFile(file: File): Promise<void> {
    const ext = file.name.toLowerCase().split('.').pop();
    if (ext !== 'glb' && ext !== 'gltf') {
      throw new Error('Unsupported file type. Please provide a .glb or .gltf 3D model.');
    }

    this.assetState = {
      ...this.assetState,
      loading: true,
      message: `Parsing ${file.name}...`,
      error: null,
    };
    this.callbacks.onAssetState({ ...this.assetState });

    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.parse(buffer, '', resolve, reject);
    });

    const normalized = this.normalizeObject(gltf.scene, 1.55);
    this.mountHeartObject(normalized, gltf.animations ?? []);
    this.assetState = {
      ...this.assetState,
      heartSource: 'custom',
      heartName: file.name,
      loading: false,
      message: `Loaded local model: ${file.name}`,
      error: null,
    };
    this.callbacks.onAssetState({ ...this.assetState });
  }

  private async fetchAndNormalizeGltf(
    repoPath: string,
    targetSize: number,
    isLarge: boolean
  ): Promise<CachedGltf> {
    const urls = getAssetCandidateUrls(repoPath);
    const timeoutMs = isLarge ? 26_000 : 18_000;

    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!resp.ok) continue;

        const buf = await resp.arrayBuffer();
        if (buf.byteLength < 128) {
          throw new Error('Asset is an empty placeholder file.');
        }

        const gltf = await new Promise<GLTF>((resolve, reject) => {
          this.gltfLoader.parse(buf, '', resolve, reject);
        });
        const normalized = this.normalizeObject(gltf.scene, targetSize);
        return {
          object: normalized,
          animations: gltf.animations ?? [],
          source: i === 0 ? 'proxy' : 'cdn',
        };
      } catch {
        // Try next candidate URL
      }
    }

    throw new Error(`Unable to fetch valid GLB for ${repoPath}`);
  }

  private normalizeObject(obj: THREE.Group, targetSize: number): THREE.Group {
    const wrapper = new THREE.Group();
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = targetSize / maxDim;

    obj.position.sub(center);
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = !this.isSoftwareGl;
        child.receiveShadow = true;
        if (child.material instanceof THREE.MeshStandardMaterial) {
          child.material.envMapIntensity = 0.85;
        }
      }
    });

    wrapper.add(obj);
    wrapper.scale.setScalar(scale);
    return wrapper;
  }

  private mountHeartObject(obj: THREE.Object3D, animations: THREE.AnimationClip[]) {
    if (this.heartMixer) {
      this.heartMixer.stopAllAction();
      this.heartMixer = null;
    }
    if (this.activeHeartObject) {
      this.heartPivot.remove(this.activeHeartObject);
    }
    this.activeHeartObject = obj;
    this.heartPivot.add(obj);

    if (animations.length > 0) {
      this.heartMixer = new THREE.AnimationMixer(obj);
      const clip = animations[0];
      const action = this.heartMixer.clipAction(clip);
      action.play();
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    const s = this.state;
    const simDt = dt * (s.playing ? s.speed : 0.35);
    this.elapsed += simDt;

    if (this.heartMixer) {
      this.heartMixer.update(dt * (s.playing ? s.speed : 0));
    }

    const isMicroMode = s.tab === 'deployment' && s.deploymentMode === 'layer5';
    const isLayer1 = s.tab === 'deployment' && s.deploymentMode === 'layer1';
    const isRefill = s.tab === 'refilling';
    const isLayers2to4 = s.tab === 'deployment' && s.deploymentMode === 'layers2to4';

    // Unified timeline normalized sub-phases
    const detectSpan = TIMELINE_CHAPTERS.detection.end - TIMELINE_CHAPTERS.detection.start;
    const detectPhase = THREE.MathUtils.clamp(
      (s.timeline - TIMELINE_CHAPTERS.detection.start) / detectSpan,
      0,
      1
    );

    const transitSpan = TIMELINE_CHAPTERS.deploymentMicro.start - TIMELINE_CHAPTERS.deployment.start;
    const transitProgress = THREE.MathUtils.clamp(
      (s.timeline - TIMELINE_CHAPTERS.deployment.start) / transitSpan,
      0,
      1
    );

    const microSpan = TIMELINE_CHAPTERS.deploymentMicro.end - TIMELINE_CHAPTERS.deploymentMicro.start;
    const microPhase = THREE.MathUtils.clamp(
      (s.timeline - TIMELINE_CHAPTERS.deploymentMicro.start) / microSpan,
      0,
      1
    );

    const refillSpan = TIMELINE_CHAPTERS.refilling.end - TIMELINE_CHAPTERS.refilling.start;
    const refillGlobal = THREE.MathUtils.clamp(
      (s.timeline - TIMELINE_CHAPTERS.refilling.start) / refillSpan,
      0,
      1
    );
    const refillStepProgress = (refillGlobal * 4) % 1;

    // Subtle physiologic cardiac systole/diastole pulse (~72 bpm, elevated during acute detection)
    const bpm = s.tab === 'detection' && detectPhase > 0.25 ? 112 : 72;
    const beatPhase = (this.elapsed * (bpm / 60)) % 1;
    const beatBump =
      Math.exp(-Math.pow((beatPhase - 0.12) / 0.05, 2)) * 0.032 +
      Math.exp(-Math.pow((beatPhase - 0.28) / 0.07, 2)) * 0.016;
    this.heartPivot.scale.setScalar(this.heartMixer ? 1 + beatBump * 0.25 : 1 + beatBump);

    // Strictly opaque exterior in Mode 1 — ZERO X-ray bleed
    const hideInterior = isMicroMode || isLayer1;
    this.heartPivot.visible = !hideInterior;
    this.implants.root.visible = !hideInterior;
    this.splitVessel.root.visible = isMicroMode;

    // Swap procedural implant shells vs real Module A/B Product GLBs cleanly
    const useProductGlb = s.showProductGlbs && this.productGlbLoaded && !s.showImplantCutaway && !isRefill;
    this.implants.pulseNode.visible = !useProductGlb;
    this.implants.doseCore.visible = !useProductGlb;
    this.productOverlayGroup.visible = useProductGlb;

    // CirculatorySystem.glb overlay visibility
    const showRealCirc = s.showCirculatoryGlb && this.circulatoryGlbLoaded && !hideInterior;
    this.circulatoryOverlayGroup.visible = showRealCirc;

    // Layer 5 split-vessel micro cross-section update
    let clotDissolution = s.clotDissolution;
    let shearStressPa = s.shearStressPa;
    let washoutPct = s.washoutPct;
    if (isMicroMode) {
      const m = this.splitVessel.update({
        elapsed: this.elapsed,
        phase: microPhase,
      });
      clotDissolution = m.clotDissolution;
      shearStressPa = m.shearStressPa;
      washoutPct = m.washoutPct;
    }

    // Refilling 4-step walkthrough update
    const refillResult = this.refilling.update({
      elapsed: this.elapsed,
      visible: isRefill,
      step: s.refillStep,
      stepProgress: refillStepProgress,
    });

    // Implants update
    const fillLevel =
      refillResult.fillLevelOverride !== null
        ? refillResult.fillLevelOverride
        : isMicroMode || isLayers2to4
          ? THREE.MathUtils.lerp(1.0, 0.22, Math.min(1, transitProgress * 0.65 + microPhase * 0.35))
          : 1.0;

    this.implants.update({
      elapsed: this.elapsed,
      cutaway: s.showImplantCutaway || isRefill,
      fillLevel,
      rfStrength:
        s.tab === 'detection'
          ? Math.max(0.25, detectPhase)
          : isRefill && s.refillStep === 4
            ? 0.85
            : 0,
      locked: s.doseCoreLocked || (isMicroMode && clotDissolution > 0.86),
      alertLevel: s.tab === 'detection' ? detectPhase : 0,
      septumSealGlow: refillResult.septumSealGlow,
    });

    // Anatomy overlays + 12-stage A-to-Z drug transit ribbon update
    const anatResult = this.anatomy.update({
      elapsed: this.elapsed,
      layer1Opaque: isLayer1,
      showCutaway: !hideInterior,
      showSkeleton: s.showSkeleton && !hideInterior,
      showUpperLimb: s.showUpperLimb && !hideInterior,
      showProceduralVessels: !showRealCirc,
      plaqueSeverity: s.tab === 'detection' ? Math.max(0.18, detectPhase) : 0,
      medicineFlow: isLayers2to4 ? 1.0 : 0.0,
      transitProgress,
    });

    // Automated live cinematic camera choreography when Cutscene View is active
    if (s.cinematicActive) {
      this.cameraTransitionActive = false;
      const t = this.elapsed * 0.42;
      if (s.cinematicScene === 'plaque_rupture') {
        _camGoalPos.set(Math.sin(t) * 1.35 + 0.15, 0.25 + Math.cos(t * 0.7) * 0.28, 2.35);
        _camGoalTarget.set(0.12, -0.02, 0.4);
      } else if (s.cinematicScene === 'nanocarrier_clearance') {
        _camGoalPos.set(Math.sin(t * 0.85) * 1.65, 0.48 + Math.cos(t * 0.6) * 0.18, 3.1);
        _camGoalTarget.set(0.05, -0.05, 0.0);
      } else {
        _camGoalPos.set(Math.sin(t * 0.7) * 2.2 + 0.4, 0.85 + Math.cos(t * 0.5) * 0.22, 4.4);
        _camGoalTarget.set(0.4, 0.65, 0.2);
      }
      this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 2.4));
      this.controls.target.lerp(_camGoalTarget, Math.min(1, dt * 2.8));
    } else if (this.cameraTransitionActive) {
      const k = 1 - Math.exp(-5.2 * dt);
      this.camera.position.lerp(_camGoalPos, k);
      this.controls.target.lerp(_camGoalTarget, k);
      if (
        this.camera.position.distanceTo(_camGoalPos) < 0.015 &&
        this.controls.target.distanceTo(_camGoalTarget) < 0.015
      ) {
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Throttled DOM overlay projection (~20 Hz)
    this.calloutAccum += dt;
    if (this.calloutAccum >= 0.05) {
      this.calloutAccum = 0;
      this.emitCallouts();
      if (isMicroMode || isLayers2to4) {
        this.callbacks.onMetrics({
          clotDissolution,
          shearStressPa,
          washoutPct,
          transitStageIndex: anatResult.transitStageIndex,
        });
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitCallouts() {
    const s = this.state;
    if (!s.showLabels) {
      this.callbacks.onCallouts([]);
      return;
    }

    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;

    const projected: ProjectedCallout[] = CALLOUT_ITEMS.filter((c) => {
      if (!c.tabs.includes(s.tab)) return false;
      if (s.tab === 'deployment' && c.modes && !c.modes.includes(s.deploymentMode)) return false;
      if (s.tab === 'deployment' && s.deploymentMode === 'layer1') return false;
      return true;
    }).map((c) => {
      _projVec.set(...c.position).project(this.camera);
      const visible = _projVec.z >= -1 && _projVec.z <= 1;
      return {
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        accent: c.accent,
        x: (_projVec.x * 0.5 + 0.5) * w,
        y: (-_projVec.y * 0.5 + 0.5) * h,
        visible,
      };
    });

    this.callbacks.onCallouts(projected);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onCanvasContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onCanvasContextRestored);
    if (this.heartMixer) {
      this.heartMixer.stopAllAction();
      this.heartMixer = null;
    }
    this.implants.dispose();
    this.anatomy.dispose();
    this.splitVessel.dispose();
    this.refilling.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
