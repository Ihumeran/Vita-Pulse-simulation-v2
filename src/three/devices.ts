import * as THREE from 'three';
import type { ClinicalTextureSet } from './textures';

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

export interface ImplantAssembly {
  root: THREE.Group;
  pulseNode: THREE.Group;
  doseCore: THREE.Group;
  doseCoreLid: THREE.Mesh;
  bladderFluid: THREE.Mesh;
  septumMesh: THREE.Mesh;
  statusBarMat: THREE.MeshStandardMaterial;
  rfRings: THREE.Mesh[];
  interlockLight: THREE.MeshStandardMaterial;
  septumWorldTarget: THREE.Object3D;
  catheter: THREE.Mesh;
  pacingLead: THREE.Mesh;
  update: (opts: {
    elapsed: number;
    cutaway: boolean;
    fillLevel: number; // 0..1
    rfStrength: number; // 0..1
    locked: boolean;
    alertLevel: number; // 0..1
    septumSealGlow: number; // 0..1
  }) => void;
  dispose: () => void;
}

/**
 * Builds anatomically proportioned PulseNode (Module A: 45×18×4.5 mm)
 * and DoseCore (Module B: 55×38×10 mm) positioned side-by-side in the
 * patient's LEFT subclavicular subcutaneous pocket (+X in anatomical anterior view).
 * Scale: 1 scene unit ≈ 100 mm (so 45 mm = 0.45 units).
 */
export function buildImplantAssembly(
  textures: ClinicalTextureSet,
  isSoftwareGl: boolean
): ImplantAssembly {
  const root = new THREE.Group();
  root.name = 'VitaPulseImplantAssembly';

  const tiMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.titaniumMap,
    normalMap: textures.titaniumNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.titaniumRoughness,
    color: new THREE.Color('#cfd8e3'),
    metalness: 0.92,
    roughness: 0.28,
    anisotropy: 0.75,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
  });

  const tiLidCutawayMat = new THREE.MeshPhysicalMaterial({
    map: textures.titaniumMap,
    normalMap: textures.titaniumNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: textures.titaniumRoughness,
    color: new THREE.Color('#cbd5e1'),
    metalness: 0.88,
    roughness: 0.24,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });

  const tiDarkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    metalness: 0.85,
    roughness: 0.42,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eab308'),
    metalness: 0.96,
    roughness: 0.2,
  });

  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0ea5e9'),
    metalness: 0.05,
    roughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.95,
    ior: 1.77,
    thickness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });

  const siliconeMat = new THREE.MeshPhysicalMaterial({
    map: textures.siliconeMap,
    normalMap: textures.siliconeNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: textures.siliconeRoughness,
    color: new THREE.Color('#bae6fd'),
    metalness: 0.0,
    roughness: 0.38,
    transparent: true,
    opacity: 0.86,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.05,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0f3a4a'),
    metalness: 0.25,
    roughness: 0.55,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d97706'),
    metalness: 0.92,
    roughness: 0.26,
  });

  const fluidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#06b6d4'),
    emissive: new THREE.Color('#0891b2'),
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });

  const statusBarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#22d3ee'),
    emissive: new THREE.Color('#06b6d4'),
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.1,
  });

  const interlockLight = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#10b981'),
    emissive: new THREE.Color('#10b981'),
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.1,
  });

  // =========================================================================
  // 1. PULSENODE (Module A: 45 mm × 18 mm × 4.5 mm -> 0.45 × 0.18 × 0.045)
  // =========================================================================
  const pulseNode = new THREE.Group();
  pulseNode.name = 'PulseNode_ModuleA';
  // Scale slightly magnified for crisp clinical inspection while preserving 45:18:4.5 ratio
  const devScale = 1.32;

  const pnShape = roundedRectShape(0.45 * devScale, 0.18 * devScale, 0.068 * devScale);
  const pnGeo = new THREE.ExtrudeGeometry(pnShape, {
    depth: 0.045 * devScale,
    bevelEnabled: true,
    bevelThickness: 0.012 * devScale,
    bevelSize: 0.012 * devScale,
    bevelSegments: 4,
    curveSegments: 16,
  });
  pnGeo.center();
  const pnBody = new THREE.Mesh(pnGeo, tiMaterial);
  pnBody.castShadow = true;
  pnBody.receiveShadow = true;
  pulseNode.add(pnBody);

  // Recessed dark bezel for sapphire optical PPG/NIRS window
  const opticBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.16 * devScale, 0.092 * devScale, 0.012 * devScale),
    tiDarkMat
  );
  opticBezel.position.set(0.08 * devScale, 0, 0.032 * devScale);
  pulseNode.add(opticBezel);

  // Sapphire PPG/NIRS crystal window
  const opticGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.135 * devScale, 0.07 * devScale, 0.016 * devScale),
    sapphireMat
  );
  opticGlass.position.set(0.08 * devScale, 0, 0.036 * devScale);
  opticGlass.renderOrder = 2;
  pulseNode.add(opticGlass);

  // Internal optical diodes behind sapphire
  const diodeColors = ['#10b981', '#ef4444', '#38bdf8'];
  diodeColors.forEach((hex, idx) => {
    const diode = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012 * devScale, 0.012 * devScale, 0.008 * devScale, 16),
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.4,
        roughness: 0.15,
      })
    );
    diode.rotation.x = Math.PI / 2;
    diode.position.set((0.045 + idx * 0.035) * devScale, 0, 0.03 * devScale);
    pulseNode.add(diode);
  });

  // Dual gold ECG & bio-impedance electrodes
  for (const xSign of [-1, 1]) {
    const elec = new THREE.Mesh(
      new THREE.BoxGeometry(0.042 * devScale, 0.118 * devScale, 0.009 * devScale),
      goldMat
    );
    elec.position.set(xSign * 0.185 * devScale, 0, 0.034 * devScale);
    pulseNode.add(elec);
  }

  // Core thermistor bead
  const thermistor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016 * devScale, 0.016 * devScale, 0.01 * devScale, 18),
    copperMat
  );
  thermistor.rotation.x = Math.PI / 2;
  thermistor.position.set(-0.085 * devScale, 0.048 * devScale, 0.034 * devScale);
  pulseNode.add(thermistor);

  // Laser-etched faceplate decal
  const pnLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24 * devScale, 0.11 * devScale),
    new THREE.MeshBasicMaterial({
      map: textures.pulseNodeLabel,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  pnLabel.position.set(-0.068 * devScale, -0.012 * devScale, 0.039 * devScale);
  pulseNode.add(pnLabel);

  // Suture anchor eyelet tabs
  for (const xSign of [-1, 1]) {
    const tab = new THREE.Mesh(
      new THREE.TorusGeometry(0.022 * devScale, 0.007 * devScale, 10, 20),
      tiDarkMat
    );
    tab.position.set(xSign * 0.248 * devScale, 0, 0);
    pulseNode.add(tab);
  }

  // Wireless telemetry concentric arcs (for HELIOS-AI stream in Tab 1)
  const rfRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ringGeo = new THREE.RingGeometry(0.11 + i * 0.08, 0.125 + i * 0.08, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0.05, 0.02, 0.06);
    pulseNode.add(ring);
    rfRings.push(ring);
  }

  // Seated superior-medial in LEFT subclavicular pocket (side-by-side with DoseCore)
  pulseNode.position.set(0.66, 1.32, 0.57);
  pulseNode.rotation.set(-0.08, -0.24, -0.1);
  root.add(pulseNode);

  // =========================================================================
  // 2. DOSECORE (Module B: 55 mm × 38 mm × 10 mm -> 0.55 × 0.38 × 0.10)
  // =========================================================================
  const doseCore = new THREE.Group();
  doseCore.name = 'DoseCore_ModuleB';
  const dcW = 0.55 * devScale;
  const dcH = 0.38 * devScale;
  const dcD = 0.1 * devScale;

  // Lower titanium shell chassis
  const dcShape = roundedRectShape(dcW, dcH, 0.095 * devScale);
  const dcBaseGeo = new THREE.ExtrudeGeometry(dcShape, {
    depth: dcD * 0.65,
    bevelEnabled: true,
    bevelThickness: 0.015 * devScale,
    bevelSize: 0.015 * devScale,
    bevelSegments: 4,
    curveSegments: 20,
  });
  dcBaseGeo.center();
  const dcBase = new THREE.Mesh(dcBaseGeo, tiMaterial);
  dcBase.position.z = -dcD * 0.2;
  dcBase.castShadow = true;
  dcBase.receiveShadow = true;
  doseCore.add(dcBase);

  // Interior PCB deck
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(dcW * 0.84, dcH * 0.82, 0.014 * devScale),
    pcbMat
  );
  pcb.position.set(0, 0, dcD * 0.06);
  doseCore.add(pcb);

  // Internal 1.5 mL locked medication cartridge frame + dynamic fluid bladder
  const cartFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.24 * devScale, 0.17 * devScale, 0.052 * devScale),
    tiDarkMat
  );
  cartFrame.position.set(-0.11 * devScale, 0.06 * devScale, dcD * 0.18);
  doseCore.add(cartFrame);

  const bladderShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.215 * devScale, 0.145 * devScale, 0.042 * devScale),
    new THREE.MeshPhysicalMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0,
      depthWrite: false,
    })
  );
  bladderShell.position.set(-0.11 * devScale, 0.06 * devScale, dcD * 0.22);
  doseCore.add(bladderShell);

  const bladderFluid = new THREE.Mesh(
    new THREE.BoxGeometry(0.205 * devScale, 0.135 * devScale, 0.036 * devScale),
    fluidMat
  );
  bladderFluid.position.set(-0.11 * devScale, 0.06 * devScale, dcD * 0.22);
  doseCore.add(bladderFluid);

  // Piezoelectric micro-pump + one-way check valve
  const pumpBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055 * devScale, 0.055 * devScale, 0.042 * devScale, 28),
    copperMat
  );
  pumpBody.rotation.x = Math.PI / 2;
  pumpBody.position.set(0.11 * devScale, -0.08 * devScale, dcD * 0.22);
  doseCore.add(pumpBody);

  const checkValve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022 * devScale, 0.022 * devScale, 0.085 * devScale, 18),
    goldMat
  );
  checkValve.rotation.z = Math.PI / 2;
  checkValve.position.set(0.02 * devScale, -0.08 * devScale, dcD * 0.22);
  doseCore.add(checkValve);

  // Pacing / defibrillation capacitor cylinder
  const capBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045 * devScale, 0.045 * devScale, 0.2 * devScale, 24),
    tiDarkMat
  );
  capBody.rotation.z = Math.PI / 2;
  capBody.position.set(-0.11 * devScale, -0.095 * devScale, dcD * 0.22);
  doseCore.add(capBody);

  // Dual-domain hardware interlock block
  const interlockBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.075 * devScale, 0.075 * devScale, 0.038 * devScale),
    goldMat
  );
  interlockBlock.position.set(0.13 * devScale, 0.07 * devScale, dcD * 0.22);
  doseCore.add(interlockBlock);

  const interlockLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.045 * devScale, 0.016 * devScale, 0.012 * devScale),
    interlockLight
  );
  interlockLed.position.set(0.13 * devScale, 0.07 * devScale, dcD * 0.42);
  doseCore.add(interlockLed);

  // Upper titanium removable/cutaway lid
  const lidShape = roundedRectShape(dcW * 0.99, dcH * 0.99, 0.095 * devScale);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
    depth: dcD * 0.34,
    bevelEnabled: true,
    bevelThickness: 0.01 * devScale,
    bevelSize: 0.01 * devScale,
    bevelSegments: 3,
    curveSegments: 20,
  });
  lidGeo.center();
  const doseCoreLid = new THREE.Mesh(lidGeo, tiLidCutawayMat);
  doseCoreLid.position.z = dcD * 0.34;
  doseCoreLid.castShadow = true;
  doseCoreLid.receiveShadow = true;
  doseCore.add(doseCoreLid);

  // Laser-etched faceplate decal on DoseCore lid
  const dcLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32 * devScale, 0.15 * devScale),
    new THREE.MeshBasicMaterial({
      map: textures.doseCoreLabel,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  dcLabel.position.set(-0.08 * devScale, -0.09 * devScale, dcD * 0.62);
  doseCore.add(dcLabel);

  // Raised 12 mm self-sealing silicone septum refill port bezel
  const septumBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.072 * devScale, 0.016 * devScale, 16, 36),
    tiDarkMat
  );
  septumBezel.position.set(0.115 * devScale, 0.075 * devScale, dcD * 0.6);
  doseCore.add(septumBezel);

  const septumInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.056 * devScale, 0.006 * devScale, 12, 32),
    goldMat
  );
  septumInnerRing.position.set(0.115 * devScale, 0.075 * devScale, dcD * 0.62);
  doseCore.add(septumInnerRing);

  const septumMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * devScale, 0.064 * devScale, 0.032 * devScale, 32),
    siliconeMat
  );
  septumMesh.rotation.x = Math.PI / 2;
  septumMesh.position.set(0.115 * devScale, 0.075 * devScale, dcD * 0.58);
  doseCore.add(septumMesh);

  // Target anchor inside DoseCore for refilling tools
  const septumWorldTarget = new THREE.Object3D();
  septumWorldTarget.position.set(0.115 * devScale, 0.075 * devScale, dcD * 0.64);
  doseCore.add(septumWorldTarget);

  // Mechanical status bar edge indicator
  const statusBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.14 * devScale, 0.014 * devScale, 0.014 * devScale),
    statusBarMat
  );
  statusBar.position.set(-0.08 * devScale, 0.145 * devScale, dcD * 0.61);
  doseCore.add(statusBar);

  // Strain-relief catheter header on medial-inferior edge
  const header = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028 * devScale, 0.034 * devScale, 0.095 * devScale, 18),
    tiDarkMat
  );
  header.rotation.z = Math.PI / 2;
  header.position.set(-dcW * 0.54, 0.02 * devScale, 0);
  doseCore.add(header);

  // Placed side-by-side (lateral-inferior) to PulseNode in LEFT subclavicular pocket
  doseCore.position.set(1.18, 0.96, 0.56);
  doseCore.rotation.set(-0.08, -0.32, -0.06);
  root.add(doseCore);

  // Micro-catheter routing: DoseCore header → Left subclavian vein → Superior Vena Cava (SVC) above right atrium
  const catheterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.84, 0.98, 0.54),
    new THREE.Vector3(0.58, 1.09, 0.35),
    new THREE.Vector3(0.2, 1.06, 0.12),
    new THREE.Vector3(-0.24, 0.86, 0.02),
    new THREE.Vector3(-0.34, 0.44, -0.04),
    new THREE.Vector3(-0.28, 0.14, 0.04),
  ]);
  const catheter = new THREE.Mesh(
    new THREE.TubeGeometry(catheterCurve, 48, 0.02, 12, false),
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.8,
    })
  );
  root.add(catheter);

  // Pacing lead curving toward the sternum
  const pacingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.84, 0.86, 0.52),
    new THREE.Vector3(0.52, 0.62, 0.58),
    new THREE.Vector3(0.18, 0.46, 0.62),
    new THREE.Vector3(0.02, 0.22, 0.56),
  ]);
  const pacingLead = new THREE.Mesh(
    new THREE.TubeGeometry(pacingCurve, 36, 0.013, 10, false),
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.6,
      roughness: 0.35,
    })
  );
  root.add(pacingLead);

  const update: ImplantAssembly['update'] = ({
    elapsed,
    cutaway,
    fillLevel,
    rfStrength,
    locked,
    alertLevel,
    septumSealGlow,
  }) => {
    // Lid transparency toggle for inspecting internal 1.5 mL cartridge & piezo pump
    const targetOpacity = cutaway ? 0.18 : 1.0;
    tiLidCutawayMat.opacity = THREE.MathUtils.lerp(tiLidCutawayMat.opacity, targetOpacity, 0.12);
    doseCoreLid.renderOrder = cutaway ? 3 : 0;
    tiLidCutawayMat.depthWrite = !cutaway;

    // Cartridge fluid level
    const clampedFill = Math.max(0.08, Math.min(1, fillLevel));
    bladderFluid.scale.x = clampedFill;
    bladderFluid.position.x = (-0.11 - 0.1025 * (1 - clampedFill)) * devScale;

    // Status bar & hardware interlock color signaling
    if (locked) {
      statusBarMat.color.set('#10b981');
      statusBarMat.emissive.set('#059669');
      interlockLight.color.set('#10b981');
      interlockLight.emissive.set('#059669');
    } else if (alertLevel > 0.35) {
      statusBarMat.color.set('#f59e0b');
      statusBarMat.emissive.set('#d97706');
      interlockLight.color.set('#f59e0b');
      interlockLight.emissive.set('#d97706');
    } else {
      statusBarMat.color.set('#22d3ee');
      statusBarMat.emissive.set('#06b6d4');
      interlockLight.color.set('#22d3ee');
      interlockLight.emissive.set('#06b6d4');
    }

    // Septum self-seal feedback glow (Step 4)
    siliconeMat.emissiveIntensity = 0.05 + septumSealGlow * 1.1;

    // Concentric RF telemetry waves emitting outward from PulseNode
    rfRings.forEach((ring, i) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (rfStrength <= 0.02) {
        mat.opacity = 0;
        return;
      }
      const phase = ((elapsed * 0.9 + i * 0.25) % 1);
      const scale = 0.7 + phase * 3.8;
      ring.scale.setScalar(scale);
      mat.opacity = (1 - phase) * 0.65 * rfStrength;
    });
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

  return {
    root,
    pulseNode,
    doseCore,
    doseCoreLid,
    bladderFluid,
    septumMesh,
    statusBarMat,
    rfRings,
    interlockLight,
    septumWorldTarget,
    catheter,
    pacingLead,
    update,
    dispose,
  };
}
