import * as THREE from 'three';
import type { RefillStep } from '../types/simulation';

export interface RefillingAssembly {
  root: THREE.Group;
  update: (opts: {
    elapsed: number;
    visible: boolean;
    step: RefillStep;
    stepProgress: number; // 0..1 within current step
  }) => {
    fillLevelOverride: number | null;
    septumSealGlow: number;
  };
  dispose: () => void;
}

/**
 * Tab 3 — 4-Step Clinical Refilling Walkthrough anchored directly over the
 * DoseCore 12 mm self-sealing silicone septum port in the left subclavicular pocket:
 * (1) Ultrasound targeting reticle & linear probe
 * (2) RFID/NFC cryptographic cartridge handshake
 * (3) 22G non-coring Huber needle refill into 1.5 mL bladder
 * (4) Needle withdrawal + automatic septum self-seal + sterile adhesive bandage/tape
 */
export function buildRefillingAssembly(): RefillingAssembly {
  const root = new THREE.Group();
  root.name = 'RefillingWalkthroughTools';

  // Anchor coordinates directly above DoseCore septum port
  const portAnchor = new THREE.Vector3(1.33, 1.07, 0.64);
  root.position.copy(portAnchor);
  root.rotation.set(-0.08, -0.32, -0.06);

  // ── STEP 1: Ultrasound Targeting Reticle & Linear Probe ────────────────
  const step1Group = new THREE.Group();
  const reticleMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const outerReticle = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.195, 48), reticleMat);
  outerReticle.position.z = 0.04;
  step1Group.add(outerReticle);

  const innerReticle = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.098, 40), reticleMat);
  innerReticle.position.z = 0.042;
  step1Group.add(innerReticle);

  // Crosshair ticks
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.008), reticleMat);
    const angle = (i * Math.PI) / 2;
    tick.position.set(Math.cos(angle) * 0.145, Math.sin(angle) * 0.145, 0.044);
    tick.rotation.z = angle;
    step1Group.add(tick);
  }

  // Soft translucent ultrasound acoustic beam cone
  const coneGeo = new THREE.CylinderGeometry(0.06, 0.22, 0.42, 32, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  const coneMesh = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  coneMesh.position.z = 0.25;
  step1Group.add(coneMesh);

  // Sleek linear ultrasound probe head hovering at top
  const probeGroup = new THREE.Group();
  const probeBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.085, 0.22),
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.3,
      metalness: 0.25,
    })
  );
  probeGroup.add(probeBody);
  const probeFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.065, 0.024),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.3 })
  );
  probeFace.position.z = -0.11;
  probeGroup.add(probeFace);
  probeGroup.position.set(0.0, 0.0, 0.56);
  step1Group.add(probeGroup);
  root.add(step1Group);

  // ── STEP 2: RFID / NFC Cryptographic Cartridge Handshake ───────────────
  const step2Group = new THREE.Group();
  const wandGroup = new THREE.Group();
  const wandRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.02, 16, 40),
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.28,
    })
  );
  wandGroup.add(wandRing);

  const wandCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.036, 36),
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#10b981',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  wandCore.rotation.x = Math.PI / 2;
  wandGroup.add(wandCore);

  const wandHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.03, 0.34, 16),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.55 })
  );
  wandHandle.position.set(0.24, 0.14, 0.02);
  wandHandle.rotation.z = -Math.PI / 3;
  wandGroup.add(wandHandle);

  wandGroup.position.set(0, 0, 0.38);
  step2Group.add(wandGroup);

  // Cryptographic NFC coupling wave rings
  const nfcRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.072, 36),
      new THREE.MeshBasicMaterial({
        color: '#10b981',
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    step2Group.add(r);
    nfcRings.push(r);
  }
  root.add(step2Group);

  // ── STEP 3: 22G Non-Coring Huber Needle & 1.5 mL Syringe Refill ────────
  const step3Group = new THREE.Group();
  const needleGroup = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.96,
    roughness: 0.12,
  });

  // 22G slender stainless steel needle shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.006, 0.42, 14),
    steelMat
  );
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.21;
  needleGroup.add(shaft);

  // Luer-lock hub collar
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.022, 0.09, 20),
    new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.32, metalness: 0.1 })
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.45;
  needleGroup.add(hub);

  // Clear medical syringe barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.42, 24),
    new THREE.MeshPhysicalMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      depthWrite: false,
    })
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 0.7;
  needleGroup.add(barrel);

  // Syringe liquid column (drains smoothly as DoseCore bladder fills!)
  const syringeFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.34, 20),
    new THREE.MeshPhysicalMaterial({
      color: '#06b6d4',
      emissive: '#0891b2',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
    })
  );
  syringeFluid.rotation.x = Math.PI / 2;
  syringeFluid.position.z = 0.68;
  needleGroup.add(syringeFluid);

  // Plunger rod + rubber stopper
  const plungerGroup = new THREE.Group();
  const stopper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.032, 20),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
  );
  stopper.rotation.x = Math.PI / 2;
  plungerGroup.add(stopper);

  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35 })
  );
  rod.rotation.x = Math.PI / 2;
  rod.position.z = 0.19;
  plungerGroup.add(rod);

  const thumbRest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.018, 20),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35 })
  );
  thumbRest.rotation.x = Math.PI / 2;
  thumbRest.position.z = 0.37;
  plungerGroup.add(thumbRest);

  needleGroup.add(plungerGroup);
  step3Group.add(needleGroup);
  root.add(step3Group);

  // ── STEP 4: Septum Self-Seal Ring & Sterile Adhesive Bandage / Tape ────
  const step4Group = new THREE.Group();

  const sealRing = new THREE.Mesh(
    new THREE.RingGeometry(0.055, 0.12, 40),
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sealRing.position.z = 0.025;
  step4Group.add(sealRing);

  // Sterile semi-transparent Tegaderm-style adhesive film dressing
  const dressingGroup = new THREE.Group();
  const filmMat = new THREE.MeshPhysicalMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.56,
    roughness: 0.25,
    metalness: 0,
    clearcoat: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const film = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.28), filmMat);
  film.renderOrder = 4;
  dressingGroup.add(film);

  // White woven sterile adhesive tape border strips
  const tapeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.85,
    metalness: 0,
    transparent: true,
    opacity: 0.92,
  });
  for (const xSign of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.008), tapeMat);
    strip.position.set(xSign * 0.17, 0, 0.004);
    dressingGroup.add(strip);
  }
  // Center sterile gauze pad
  const gauze = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.012),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.92 })
  );
  gauze.position.z = 0.006;
  dressingGroup.add(gauze);

  dressingGroup.position.z = 0.11;
  step4Group.add(dressingGroup);
  root.add(step4Group);

  const update: RefillingAssembly['update'] = ({
    elapsed,
    visible,
    step,
    stepProgress,
  }) => {
    root.visible = visible;
    if (!visible) {
      return { fillLevelOverride: null, septumSealGlow: 0 };
    }

    step1Group.visible = step === 1;
    step2Group.visible = step === 2;
    step3Group.visible = step === 3 || (step === 4 && stepProgress < 0.35);
    step4Group.visible = step === 4;

    let fillLevelOverride: number | null = null;
    let septumSealGlow = 0;

    if (step === 1) {
      const scan = 0.88 + Math.sin(elapsed * 3.2) * 0.12;
      outerReticle.scale.setScalar(scan);
      innerReticle.rotation.z = elapsed * 0.8;
      probeGroup.position.y = Math.sin(elapsed * 1.4) * 0.03;
      fillLevelOverride = 0.22;
    } else if (step === 2) {
      wandGroup.position.z = 0.36 + Math.sin(elapsed * 1.8) * 0.025;
      nfcRings.forEach((ring, i) => {
        const phase = (elapsed * 1.1 + i * 0.25) % 1;
        ring.position.z = 0.35 * (1 - phase);
        ring.scale.setScalar(0.8 + phase * 1.5);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.85;
      });
      fillLevelOverride = 0.22;
    } else if (step === 3) {
      // Needle inserts smoothly into septum, then plunger depresses and fills DoseCore
      const insertT = THREE.MathUtils.clamp(stepProgress / 0.28, 0, 1);
      const injectT = THREE.MathUtils.clamp((stepProgress - 0.28) / 0.68, 0, 1);
      needleGroup.position.z = THREE.MathUtils.lerp(0.45, -0.04, insertT);
      const remaining = 1 - injectT;
      syringeFluid.scale.y = Math.max(0.02, remaining);
      syringeFluid.position.z = 0.51 + remaining * 0.17;
      plungerGroup.position.z = 0.52 + remaining * 0.34;
      fillLevelOverride = THREE.MathUtils.lerp(0.22, 1.0, injectT);
    } else if (step === 4) {
      // Smooth withdrawal + self-seal glow + sterile adhesive bandage lowers onto skin
      const withdrawT = THREE.MathUtils.clamp(stepProgress / 0.32, 0, 1);
      const dressT = THREE.MathUtils.clamp((stepProgress - 0.32) / 0.45, 0, 1);
      needleGroup.position.z = THREE.MathUtils.lerp(-0.04, 0.72, withdrawT);
      syringeFluid.scale.y = 0.02;
      plungerGroup.position.z = 0.52;

      septumSealGlow = Math.sin(Math.min(1, stepProgress * 1.4) * Math.PI);
      sealRing.scale.setScalar(0.85 + Math.sin(elapsed * 2.5) * 0.1);
      dressingGroup.position.z = THREE.MathUtils.lerp(0.62, 0.11, dressT);
      filmMat.opacity = dressT * 0.64;
      fillLevelOverride = 1.0;
    }

    return { fillLevelOverride, septumSealGlow };
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return { root, update, dispose };
}
