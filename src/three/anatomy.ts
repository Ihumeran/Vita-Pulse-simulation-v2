import * as THREE from 'three';
import type { ClinicalTextureSet } from './textures';

export interface AnatomyAssembly {
  torsoGroup: THREE.Group;
  torsoMat: THREE.MeshPhysicalMaterial;
  skeletonGroup: THREE.Group;
  vasculatureGroup: THREE.Group;
  upperLimbGroup: THREE.Group;
  plaqueIndicator: THREE.Group;
  update: (opts: {
    elapsed: number;
    layer1Opaque: boolean;
    showCutaway: boolean;
    showSkeleton: boolean;
    showUpperLimb: boolean;
    plaqueSeverity: number; // 0..1
    medicineFlow: number; // 0..1
  }) => void;
  dispose: () => void;
}

const FLOW_PARTICLE_COUNT = 54;
const _dummy = new THREE.Object3D();
const _pt = new THREE.Vector3();

/**
 * Builds anatomically faithful thorax layers:
 * - Layer 1: Smooth upper torso silhouette & shoulder contour
 * - Layers 2–3: S-curved clavicles, sternum/manubrium, costal arches & ribcage
 * - Layer 4: Isolated left subclavian vein → SVC → right atrium + pulmonary trunk + aorta
 * - Coronary plaque rupture marker hovering along anterior LAD groove
 */
export function buildAnatomyAssembly(
  textures: ClinicalTextureSet
): AnatomyAssembly {
  // 1. Sculpted Upper Torso Silhouette (Layer 1)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'TorsoSilhouetteLayer1';

  const torsoPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.02, -1.55),
    new THREE.Vector2(1.18, -1.5),
    new THREE.Vector2(1.36, -0.95),
    new THREE.Vector2(1.48, -0.25),
    new THREE.Vector2(1.62, 0.45),
    new THREE.Vector2(1.76, 1.05),
    new THREE.Vector2(1.52, 1.48),
    new THREE.Vector2(0.92, 1.62),
    new THREE.Vector2(0.46, 1.72),
    new THREE.Vector2(0.42, 2.2),
    new THREE.Vector2(0.02, 2.26),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPoints, 48);
  torsoGeo.scale(1.16, 1, 0.56);

  const torsoMat = new THREE.MeshPhysicalMaterial({
    color: '#cbd5e1',
    roughness: 0.52,
    metalness: 0.04,
    clearcoat: 0.14,
    transparent: true,
    opacity: 0.94,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.position.set(0.05, 0.05, 0.02);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Subtle anatomical sternum midline & left subclavicular pocket skin contour ring
  const pocketRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.52, 48),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pocketRing.position.set(0.94, 1.12, 0.78);
  pocketRing.rotation.set(-0.08, 0.25, 0);
  torsoGroup.add(pocketRing);

  // 2. Anatomical Thorax Skeleton (Clavicles, Sternum, Ribcage)
  const skeletonGroup = new THREE.Group();
  skeletonGroup.name = 'ThoraxSkeletonOverlay';

  const boneMat = new THREE.MeshStandardMaterial({
    color: '#e2dcd0',
    roughness: 0.66,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
  });

  // Sternum (manubrium + body + xiphoid)
  const sternumShape = new THREE.Shape();
  sternumShape.moveTo(-0.18, 1.24);
  sternumShape.lineTo(0.18, 1.24);
  sternumShape.lineTo(0.13, 0.88);
  sternumShape.lineTo(0.11, -0.35);
  sternumShape.lineTo(0.04, -0.62);
  sternumShape.lineTo(0, -0.74);
  sternumShape.lineTo(-0.04, -0.62);
  sternumShape.lineTo(-0.11, -0.35);
  sternumShape.lineTo(-0.13, 0.88);
  sternumShape.closePath();
  const sternumGeo = new THREE.ExtrudeGeometry(sternumShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  sternumGeo.center();
  const sternum = new THREE.Mesh(sternumGeo, boneMat);
  sternum.position.set(0, 0.34, 0.68);
  skeletonGroup.add(sternum);

  // S-curved Left & Right Clavicles
  for (const side of [-1, 1]) {
    const clavCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 1.22, 0.66),
      new THREE.Vector3(side * 0.65, 1.38, 0.62),
      new THREE.Vector3(side * 1.18, 1.46, 0.42),
      new THREE.Vector3(side * 1.62, 1.44, 0.24),
    ]);
    const clav = new THREE.Mesh(
      new THREE.TubeGeometry(clavCurve, 28, 0.056, 12, false),
      boneMat
    );
    skeletonGroup.add(clav);
  }

  // Curved anterior rib pairs (6 pairs flanking the mediastinum cleanly)
  for (let i = 0; i < 6; i++) {
    const y = 0.92 - i * 0.31;
    const width = 1.28 + Math.sin(i * 0.45) * 0.26;
    const frontGap = i >= 3 ? 0.42 : 0.22; // slightly wider window over heart
    for (const side of [-1, 1]) {
      // Keep left pectoral window more open so PulseNode/DoseCore remain crisp
      if (side === 1 && i === 0) continue;
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * frontGap, y + 0.02, 0.56 - i * 0.02),
        new THREE.Vector3(side * width * 0.72, y + 0.05, 0.34 - i * 0.02),
        new THREE.Vector3(side * width, y + 0.14, -0.18),
        new THREE.Vector3(side * width * 0.62, y + 0.22, -0.68),
      ]);
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(ribCurve, 24, 0.036, 10, false),
        boneMat
      );
      skeletonGroup.add(rib);
    }
  }

  // 3. Layer 4 — Isolated Circulatory Pathway (Subclavian Vein → SVC → Pulmonary → Aorta)
  const vasculatureGroup = new THREE.Group();
  vasculatureGroup.name = 'CirculatoryPathwayLayer4';

  const veinMat = new THREE.MeshPhysicalMaterial({
    color: '#2563eb',
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.45,
    transparent: true,
    opacity: 0.88,
  });

  const arteryMat = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    roughness: 0.32,
    metalness: 0.06,
    clearcoat: 0.48,
    transparent: true,
    opacity: 0.88,
  });

  const pulmonaryMat = new THREE.MeshPhysicalMaterial({
    color: '#4f46e5',
    roughness: 0.36,
    metalness: 0.06,
    clearcoat: 0.4,
    transparent: true,
    opacity: 0.86,
  });

  // Left subclavian vein → left brachiocephalic → SVC → right atrium
  const svcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.52, 1.32, 0.24),
    new THREE.Vector3(0.95, 1.24, 0.28),
    new THREE.Vector3(0.35, 1.12, 0.12),
    new THREE.Vector3(-0.22, 0.94, 0.02),
    new THREE.Vector3(-0.34, 0.45, -0.04),
    new THREE.Vector3(-0.28, 0.02, 0.02),
  ]);
  const svcMesh = new THREE.Mesh(
    new THREE.TubeGeometry(svcCurve, 44, 0.072, 16, false),
    veinMat
  );
  vasculatureGroup.add(svcMesh);

  // Right brachiocephalic branch
  const rbcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, 1.32, 0.18),
    new THREE.Vector3(-0.48, 1.05, 0.08),
    new THREE.Vector3(-0.24, 0.82, 0.02),
  ]);
  vasculatureGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rbcCurve, 22, 0.056, 12, false), veinMat)
  );

  // Aortic arch + descending aorta
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.32, 0.08),
    new THREE.Vector3(0.0, 0.78, 0.06),
    new THREE.Vector3(0.18, 1.02, -0.08),
    new THREE.Vector3(0.24, 0.78, -0.34),
    new THREE.Vector3(0.12, 0.12, -0.44),
    new THREE.Vector3(0.08, -0.82, -0.4),
  ]);
  vasculatureGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 44, 0.085, 16, false), arteryMat)
  );

  // Pulmonary artery trunk + left/right branches
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.28, 0.28),
    new THREE.Vector3(0.24, 0.62, 0.14),
    new THREE.Vector3(0.68, 0.66, -0.02),
  ]);
  vasculatureGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 26, 0.066, 14, false), pulmonaryMat)
  );

  const rPulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.6, 0.12),
    new THREE.Vector3(-0.44, 0.62, -0.04),
  ]);
  vasculatureGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rPulmCurve, 18, 0.056, 12, false), pulmonaryMat)
  );

  // Animated medicine bolus particles travelling from DoseCore catheter into SVC → right atrium → pulmonary
  const flowGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const flowMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const flowParticles = new THREE.InstancedMesh(flowGeo, flowMat, FLOW_PARTICLE_COUNT);
  flowParticles.frustumCulled = false;
  vasculatureGroup.add(flowParticles);

  // 4. Anatomical Upper Limb Fallback Silhouette (Left Arm, toggleable)
  const upperLimbGroup = new THREE.Group();
  upperLimbGroup.name = 'UpperLimbFallback';
  const limbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.62, 1.38, 0.08),
    new THREE.Vector3(2.05, 0.85, 0.02),
    new THREE.Vector3(2.22, 0.02, 0.14),
    new THREE.Vector3(2.3, -0.95, 0.3),
  ]);
  const limbMesh = new THREE.Mesh(
    new THREE.TubeGeometry(limbCurve, 28, 0.22, 16, false),
    new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      roughness: 0.56,
      metalness: 0.02,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  upperLimbGroup.add(limbMesh);
  upperLimbGroup.visible = false;

  // 5. Coronary Plaque Rupture Hotspot Indicator (Anterior LAD position on heart)
  const plaqueIndicator = new THREE.Group();
  plaqueIndicator.name = 'CoronaryPlaqueHotspot';
  plaqueIndicator.position.set(0.16, -0.02, 0.62);

  const plaqueCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 20, 16),
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#ef4444',
      emissiveIntensity: 1.0,
      roughness: 0.32,
    })
  );
  plaqueIndicator.add(plaqueCore);

  const plaqueRingA = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.012, 10, 32),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  plaqueIndicator.add(plaqueRingA);

  const plaqueRingB = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.008, 10, 36),
    new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  plaqueIndicator.add(plaqueRingB);

  const update: AnatomyAssembly['update'] = ({
    elapsed,
    layer1Opaque,
    showCutaway,
    showSkeleton,
    showUpperLimb,
    plaqueSeverity,
    medicineFlow,
  }) => {
    // Smooth torso silhouette opacity
    const desiredTorsoOpacity = layer1Opaque ? 0.94 : showCutaway ? 0.14 : 0.0;
    torsoMat.opacity = THREE.MathUtils.lerp(torsoMat.opacity, desiredTorsoOpacity, 0.1);
    torsoMat.depthWrite = layer1Opaque;
    torsoGroup.visible = torsoMat.opacity > 0.02;
    pocketRing.visible = layer1Opaque || showCutaway;

    skeletonGroup.visible = showSkeleton && !layer1Opaque;
    vasculatureGroup.visible = !layer1Opaque;
    upperLimbGroup.visible = showUpperLimb;

    // Animated bolus medicine flow through SVC & catheter
    flowMat.opacity = medicineFlow > 0.05 ? 0.9 : 0.0;
    for (let i = 0; i < FLOW_PARTICLE_COUNT; i++) {
      const u = ((i / FLOW_PARTICLE_COUNT) + elapsed * (0.28 + medicineFlow * 0.25)) % 1;
      svcCurve.getPoint(u, _pt);
      _dummy.position.copy(_pt);
      const s = medicineFlow > 0.05 ? 0.75 + Math.sin(elapsed * 5 + i) * 0.2 : 0.001;
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      flowParticles.setMatrixAt(i, _dummy.matrix);
    }
    flowParticles.instanceMatrix.needsUpdate = true;

    // Plaque rupture & shear hotspot pulse
    plaqueIndicator.visible = plaqueSeverity > 0.04 && !layer1Opaque;
    const pScale = 0.65 + plaqueSeverity * 0.75;
    plaqueCore.scale.setScalar(pScale);
    const pulse = (elapsed * 1.4) % 1;
    plaqueRingA.scale.setScalar(0.85 + pulse * 0.9);
    (plaqueRingA.material as THREE.MeshBasicMaterial).opacity =
      (1 - pulse) * 0.9 * plaqueSeverity;
    plaqueRingB.rotation.z = elapsed * 0.6;
    plaqueRingB.rotation.x = Math.sin(elapsed * 0.9) * 0.4;
    (plaqueRingB.material as THREE.MeshBasicMaterial).opacity = 0.4 * plaqueSeverity;
  };

  const dispose = () => {
    [torsoGroup, skeletonGroup, vasculatureGroup, upperLimbGroup, plaqueIndicator].forEach((grp) => {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
    });
  };

  return {
    torsoGroup,
    torsoMat,
    skeletonGroup,
    vasculatureGroup,
    upperLimbGroup,
    plaqueIndicator,
    update,
    dispose,
  };
}

/**
 * Multi-chamber sculpted anatomical fallback heart (used only if GLB fetch fails
 * or for Alternate Heart selection when the GitHub placeholder file is empty).
 */
export function buildProceduralHeartFallback(
  textures: ClinicalTextureSet,
  variant: 'primary' | 'alternate' = 'primary'
): THREE.Group {
  const heart = new THREE.Group();
  heart.name = variant === 'primary' ? 'ProceduralHeartPrimary' : 'ProceduralHeartAlternate';

  const myoMat = new THREE.MeshPhysicalMaterial({
    map: textures.myocardiumMap,
    color: variant === 'primary' ? '#a83232' : '#992b3b',
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
  });

  // Left & Right ventricles fused asymmetrically
  const lvGeo = new THREE.SphereGeometry(0.48, 36, 28);
  lvGeo.scale(0.95, 1.38, 0.92);
  const lv = new THREE.Mesh(lvGeo, myoMat);
  lv.position.set(0.14, -0.14, 0.04);
  lv.rotation.z = -0.26;
  lv.castShadow = true;
  lv.receiveShadow = true;
  heart.add(lv);

  const rvGeo = new THREE.SphereGeometry(0.4, 32, 24);
  rvGeo.scale(0.9, 1.18, 0.85);
  const rv = new THREE.Mesh(rvGeo, myoMat);
  rv.position.set(-0.22, -0.06, 0.14);
  rv.rotation.z = 0.2;
  rv.castShadow = true;
  rv.receiveShadow = true;
  heart.add(rv);

  // Atria
  const la = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 20), myoMat);
  la.position.set(0.22, 0.34, -0.08);
  heart.add(la);

  const ra = new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 20), myoMat);
  ra.position.set(-0.28, 0.28, 0.04);
  heart.add(ra);

  // LAD coronary vessel hugging the anterior interventricular groove
  const ladCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.34, 0.42),
    new THREE.Vector3(0.08, 0.06, 0.48),
    new THREE.Vector3(0.02, -0.28, 0.42),
    new THREE.Vector3(-0.08, -0.62, 0.26),
  ]);
  const lad = new THREE.Mesh(
    new THREE.TubeGeometry(ladCurve, 28, 0.032, 10, false),
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  heart.add(lad);

  // Subtle epicardial coronary vein branch
  const diagCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.1, 0.48),
    new THREE.Vector3(0.32, -0.04, 0.42),
    new THREE.Vector3(0.46, -0.28, 0.26),
  ]);
  heart.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(diagCurve, 18, 0.022, 8, false),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.34 })
    )
  );

  // Normalize scale
  heart.scale.setScalar(1.05);
  return heart;
}
