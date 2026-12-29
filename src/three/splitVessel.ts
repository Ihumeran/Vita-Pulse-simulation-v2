import * as THREE from 'three';
import type { ClinicalTextureSet } from './textures';

export interface SplitVesselAssembly {
  root: THREE.Group;
  update: (opts: {
    elapsed: number;
    phase: number; // 0..1 normalized progress across lysis + washout
  }) => {
    clotDissolution: number;
    shearStressPa: number;
    washoutPct: number;
  };
  dispose: () => void;
}

const CARRIER_COUNT = 82;
const BURST_COUNT = 120;
const WASHOUT_COUNT = 58;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface CarrierState {
  phase: number;
  yOffset: number;
  zOffset: number;
  speed: number;
  scale: number;
}

interface BurstState {
  phase: number;
  angle: number;
  radius: number;
  xSpread: number;
  speed: number;
}

interface WashoutState {
  phase: number;
  yOffset: number;
  zOffset: number;
  speed: number;
}

/**
 * Mode 3 — Cleanly bisected coronary vessel cross-section.
 * Shows shear-activated nanocarriers staying sealed (cyan/blue) in laminar flow,
 * bursting EXCLUSIVELY at the high-shear thrombus zone (amber/red), dissolving the
 * clot, sweeping lysed debris downstream (Clearance/Washout), and restoring laminar flow.
 */
export function buildSplitVesselAssembly(
  textures: ClinicalTextureSet
): SplitVesselAssembly {
  const root = new THREE.Group();
  root.name = 'SplitVesselCrossSection';

  const vesselLength = 5.6;
  const innerRadius = 0.62;
  const outerRadius = 0.8;

  const outerGeo = new THREE.CylinderGeometry(
    outerRadius,
    outerRadius,
    vesselLength,
    40,
    1,
    true,
    Math.PI * 0.5,
    Math.PI
  );
  outerGeo.rotateZ(Math.PI / 2);
  const outerMat = new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    roughness: 0.62,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const outerShell = new THREE.Mesh(outerGeo, outerMat);
  outerShell.receiveShadow = true;
  outerShell.castShadow = true;
  root.add(outerShell);

  // Inner endothelial lumen with normal + roughness maps
  const innerGeo = new THREE.CylinderGeometry(
    innerRadius,
    innerRadius,
    vesselLength,
    40,
    1,
    true,
    Math.PI * 0.5,
    Math.PI
  );
  innerGeo.rotateZ(Math.PI / 2);
  const innerMat = new THREE.MeshPhysicalMaterial({
    map: textures.endotheliumMap,
    normalMap: textures.endotheliumNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.endotheliumRoughness,
    color: '#f9a8a0',
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
    side: THREE.DoubleSide,
  });
  const innerShell = new THREE.Mesh(innerGeo, innerMat);
  innerShell.receiveShadow = true;
  root.add(innerShell);

  // Cleanly cut longitudinal vessel wall rims
  const wallRimMat = new THREE.MeshStandardMaterial({
    color: '#b94a48',
    roughness: 0.52,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(
      new THREE.PlaneGeometry(vesselLength, outerRadius - innerRadius),
      wallRimMat
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(0, 0, side * ((innerRadius + outerRadius) * 0.5));
    root.add(rim);
  }

  // Fibrous atheromatous plaque base nestled along posterior wall
  const plaqueGeo = new THREE.SphereGeometry(0.46, 28, 20);
  plaqueGeo.scale(2.1, 0.55, 0.9);
  const plaque = new THREE.Mesh(
    plaqueGeo,
    new THREE.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.58, metalness: 0.05 })
  );
  plaque.position.set(-0.08, -0.48, -0.04);
  root.add(plaque);

  // Dynamic multi-lobed thrombus clot
  const clotGroup = new THREE.Group();
  clotGroup.position.set(-0.08, -0.18, 0);
  const clotMat = new THREE.MeshPhysicalMaterial({
    color: '#7f1d1d',
    emissive: '#b45309',
    emissiveIntensity: 0.45,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });

  const lobeOffsets: [number, number, number, number][] = [
    [0, 0.06, 0, 0.28],
    [-0.24, -0.02, 0.08, 0.22],
    [0.25, -0.03, -0.07, 0.24],
    [-0.1, 0.16, -0.12, 0.17],
    [0.14, 0.14, 0.14, 0.18],
    [0.02, -0.08, 0.2, 0.16],
    [-0.36, -0.1, -0.05, 0.15],
    [0.39, -0.09, 0.05, 0.14],
  ];
  lobeOffsets.forEach(([x, y, z, r]) => {
    const lobe = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 2), clotMat);
    lobe.position.set(x, y, z);
    lobe.scale.set(1.2, 0.85, 0.95);
    clotGroup.add(lobe);
  });
  root.add(clotGroup);

  // Laminar / stenotic flow streamlines
  const streamlines: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseOffset: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const zBase = (i - 2.5) * 0.17;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-vesselLength * 0.48, -0.12 + (i % 2) * 0.12, zBase),
      new THREE.Vector3(-1.18, -0.06 + (i % 2) * 0.1, zBase),
      new THREE.Vector3(-0.08, 0.24 + (i % 3) * 0.06, zBase * 0.6),
      new THREE.Vector3(1.12, -0.04 + (i % 2) * 0.1, zBase),
      new THREE.Vector3(vesselLength * 0.48, -0.1 + (i % 2) * 0.1, zBase),
    ]);
    const mat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.014, 8, false), mat);
    root.add(mesh);
    streamlines.push({ mesh, mat, baseOffset: i });
  }

  // Shear hotspot zone halo
  const shearRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.018, 12, 48),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shearRing.rotation.y = Math.PI / 2;
  shearRing.position.set(-0.08, 0.02, 0);
  root.add(shearRing);

  // Instanced shear-activated nanocarriers
  const carrierGeo = new THREE.IcosahedronGeometry(0.046, 2);
  const carrierMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.22,
    metalness: 0.25,
    emissive: '#0ea5e9',
    emissiveIntensity: 0.35,
  });
  const carriers = new THREE.InstancedMesh(carrierGeo, carrierMat, CARRIER_COUNT);
  carriers.frustumCulled = false;
  root.add(carriers);

  const carrierStates: CarrierState[] = [];
  for (let i = 0; i < CARRIER_COUNT; i++) {
    carrierStates.push({
      phase: i / CARRIER_COUNT + Math.random() * 0.05,
      yOffset: (Math.random() - 0.5) * 0.34,
      zOffset: (Math.random() - 0.5) * 0.72,
      speed: 0.16 + Math.random() * 0.08,
      scale: 0.78 + Math.random() * 0.44,
    });
  }

  // Instanced therapeutic burst payload particles (ONLY at high-shear clot zone)
  const burstGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const burstMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const burstParticles = new THREE.InstancedMesh(burstGeo, burstMat, BURST_COUNT);
  burstParticles.frustumCulled = false;
  root.add(burstParticles);

  const burstStates: BurstState[] = [];
  for (let i = 0; i < BURST_COUNT; i++) {
    burstStates.push({
      phase: Math.random(),
      angle: Math.random() * Math.PI * 2,
      radius: 0.08 + Math.random() * 0.42,
      xSpread: (Math.random() - 0.5) * 0.85,
      speed: 0.55 + Math.random() * 0.75,
    });
  }

  // Instanced downstream lysed-debris washout / clearance particles
  const washoutGeo = new THREE.OctahedronGeometry(0.024, 1);
  const washoutMat = new THREE.MeshBasicMaterial({
    color: '#34d399',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const washoutParticles = new THREE.InstancedMesh(washoutGeo, washoutMat, WASHOUT_COUNT);
  washoutParticles.frustumCulled = false;
  root.add(washoutParticles);

  const washoutStates: WashoutState[] = [];
  for (let i = 0; i < WASHOUT_COUNT; i++) {
    washoutStates.push({
      phase: Math.random(),
      yOffset: (Math.random() - 0.5) * 0.42,
      zOffset: (Math.random() - 0.5) * 0.74,
      speed: 0.42 + Math.random() * 0.28,
    });
  }

  const update: SplitVesselAssembly['update'] = ({ elapsed, phase }) => {
    const p = THREE.MathUtils.clamp(phase, 0, 1);
    // 0.00–0.14: Occluded high-shear stenosis
    // 0.14–0.66: Shear-gated burst & clot lysis
    // 0.66–1.00: Downstream clearance / washout & restored laminar flow
    const clotDissolution = THREE.MathUtils.clamp((p - 0.14) / 0.56, 0, 1);
    const washoutPct = THREE.MathUtils.clamp((p - 0.55) / 0.42, 0, 1);
    const shearStressPa = THREE.MathUtils.lerp(18.6, 2.0, clotDissolution);

    const clotScale = Math.max(0.03, 1 - clotDissolution * 0.96);
    clotGroup.scale.set(0.55 + 0.45 * clotScale, clotScale, 0.45 + 0.55 * clotScale);
    clotGroup.visible = clotDissolution < 0.98;
    clotMat.emissiveIntensity = (1 - clotDissolution) * 0.75 + 0.1;

    const srMat = shearRing.material as THREE.MeshBasicMaterial;
    srMat.color.set(
      washoutPct > 0.35 ? '#34d399' : clotDissolution > 0.7 ? '#38bdf8' : '#f59e0b'
    );
    srMat.opacity = Math.max(0.08, (1 - clotDissolution) * 0.65);
    shearRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.04 * (1 - clotDissolution));

    streamlines.forEach((s) => {
      s.mat.color.set(
        washoutPct > 0.45 ? '#34d399' : clotDissolution > 0.58 ? '#38bdf8' : '#f59e0b'
      );
      s.mat.opacity = 0.28 + 0.24 * (1 - Math.abs(Math.sin(elapsed * 2 + s.baseOffset)));
      s.mesh.position.y = Math.sin(elapsed * 1.4 + s.baseOffset) * 0.015 * (1 - clotDissolution);
    });

    const activeStenosisZone = 0.68;
    for (let i = 0; i < CARRIER_COUNT; i++) {
      const c = carrierStates[i];
      const u = (c.phase + elapsed * c.speed) % 1;
      const x = (u - 0.5) * vesselLength * 0.96;

      const distFromClot = Math.abs(x + 0.08);
      const stenosisLift =
        Math.exp(-(distFromClot * distFromClot) / 0.35) * (1 - clotDissolution) * 0.34;
      const y = -0.1 + c.yOffset * (1 - 0.35 * (1 - clotDissolution)) + stenosisLift;
      const z = c.zOffset * 0.75;

      const inHighShear = distFromClot < activeStenosisZone && clotDissolution < 0.85;
      const burstFactor = inHighShear
        ? (1 - distFromClot / activeStenosisZone) * (1 - clotDissolution * 0.65)
        : 0;

      const s = c.scale * (inHighShear ? 1.0 + burstFactor * 0.45 : 1.0);
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(elapsed * 1.2 + i, elapsed * 0.8 + i * 0.3, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      carriers.setMatrixAt(i, _dummy.matrix);

      if (burstFactor > 0.25) {
        _color.set('#f59e0b').lerp(new THREE.Color('#ef4444'), Math.min(1, burstFactor));
      } else {
        _color.set('#0ea5e9').lerp(new THREE.Color('#38bdf8'), 0.45);
      }
      carriers.setColorAt(i, _color);
    }
    carriers.instanceMatrix.needsUpdate = true;
    if (carriers.instanceColor) carriers.instanceColor.needsUpdate = true;

    const burstStrength = Math.max(
      0,
      Math.sin(THREE.MathUtils.clamp((p - 0.06) / 0.68, 0, 1) * Math.PI)
    );
    burstMat.opacity = burstStrength * 0.88;
    for (let i = 0; i < BURST_COUNT; i++) {
      const b = burstStates[i];
      const life = (b.phase + elapsed * b.speed) % 1;
      const r = b.radius * (0.3 + life * 1.15);
      const x = -0.08 + b.xSpread * (0.65 + life * 0.55) + life * 0.35;
      const y = -0.1 + Math.abs(Math.sin(b.angle)) * r * 1.05;
      const z = Math.cos(b.angle) * r * 0.85;

      _dummy.position.set(x, y, z);
      const s = burstStrength > 0.05 ? (1 - life) * 1.15 : 0.001;
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      burstParticles.setMatrixAt(i, _dummy.matrix);
    }
    burstParticles.instanceMatrix.needsUpdate = true;

    // Downstream clearance / washout debris fading out cleanly toward distal end
    washoutMat.opacity = washoutPct > 0.04 ? Math.sin(Math.min(1, washoutPct) * Math.PI) * 0.82 : 0;
    for (let i = 0; i < WASHOUT_COUNT; i++) {
      const w = washoutStates[i];
      const life = (w.phase + elapsed * w.speed) % 1;
      const x = THREE.MathUtils.lerp(-0.1, vesselLength * 0.49, life);
      const y = -0.08 + w.yOffset * (0.65 + life * 0.35);
      const z = w.zOffset * 0.72;
      _dummy.position.set(x, y, z);
      const s = washoutPct > 0.04 ? (1 - life * 0.7) * 0.95 : 0.001;
      _dummy.scale.setScalar(s);
      _dummy.rotation.set(elapsed * 1.8 + i, elapsed * 1.2, 0);
      _dummy.updateMatrix();
      washoutParticles.setMatrixAt(i, _dummy.matrix);
    }
    washoutParticles.instanceMatrix.needsUpdate = true;

    return { clotDissolution, shearStressPa, washoutPct };
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return { root, update, dispose };
}
