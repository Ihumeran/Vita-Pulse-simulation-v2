import * as THREE from 'three';
import type { ClinicalTextureSet } from './textures';

export interface AnatomyAssembly {
  torsoGroup: THREE.Group;
  torsoMat: THREE.MeshPhysicalMaterial;
  skeletonGroup: THREE.Group;
  lungsGroup: THREE.Group;
  vasculatureGroup: THREE.Group;
  upperLimbGroup: THREE.Group;
  plaqueIndicator: THREE.Group;
  update: (opts: {
    elapsed: number;
    layer1Opaque: boolean;
    showCutaway: boolean;
    showSkeleton: boolean;
    showUpperLimb: boolean;
    showProceduralVessels: boolean;
    plaqueSeverity: number; // 0..1
    medicineFlow: number; // 0..1
    transitProgress: number; // 0..1 position along full A-to-Z route
  }) => {
    transitStageIndex: number;
  };
  dispose: () => void;
}

const FLOW_PARTICLE_COUNT = 78;
const _dummy = new THREE.Object3D();
const _pt = new THREE.Vector3();
const _col = new THREE.Color();

/**
 * Builds anatomically faithful thorax layers with ZERO X-ray bleed in Mode 1
 * and the complete 11-waypoint A-to-Z drug transit pathway in Mode 2:
 *   Subclavian/SVC → RA → RV → Pulmonary Arteries → Lungs → Pulmonary Veins
 *   → LA → LV → Ascending Aorta → Coronary Arteries (LAD) → Clot Lysis → Washout
 */
export function buildAnatomyAssembly(
  textures: ClinicalTextureSet
): AnatomyAssembly {
  // ── 1. Sculpted Upper Torso Silhouette (Mode 1: Strictly Opaque, Zero Bleed) ──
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
  const torsoGeo = new THREE.LatheGeometry(torsoPoints, 52);
  torsoGeo.scale(1.16, 1, 0.56);

  const torsoMat = new THREE.MeshPhysicalMaterial({
    color: '#cbd5e1',
    roughness: 0.54,
    metalness: 0.03,
    clearcoat: 0.12,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.position.set(0.05, 0.05, 0.02);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Subtle exterior pocket locator contour flush on outside of left upper chest
  const pocketRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.455, 48),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  pocketRing.position.set(0.88, 1.12, 0.94);
  pocketRing.rotation.set(-0.08, 0.34, 0);
  torsoGroup.add(pocketRing);

  // ── 2. Anatomical Thorax Skeleton (Clavicles, Sternum, Ribcage) ──
  const skeletonGroup = new THREE.Group();
  skeletonGroup.name = 'ThoraxSkeletonOverlay';

  const boneMat = new THREE.MeshStandardMaterial({
    color: '#e2dcd0',
    roughness: 0.66,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
  });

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

  for (const side of [-1, 1]) {
    const clavCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 1.22, 0.66),
      new THREE.Vector3(side * 0.65, 1.38, 0.62),
      new THREE.Vector3(side * 1.18, 1.46, 0.42),
      new THREE.Vector3(side * 1.62, 1.44, 0.24),
    ]);
    skeletonGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(clavCurve, 28, 0.056, 12, false), boneMat)
    );
  }

  for (let i = 0; i < 6; i++) {
    const y = 0.92 - i * 0.31;
    const width = 1.3 + Math.sin(i * 0.45) * 0.26;
    const frontGap = i >= 3 ? 0.44 : 0.24;
    for (const side of [-1, 1]) {
      if (side === 1 && i === 0) continue; // Keep left subclavicular pocket unobstructed
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * frontGap, y + 0.02, 0.56 - i * 0.02),
        new THREE.Vector3(side * width * 0.72, y + 0.05, 0.34 - i * 0.02),
        new THREE.Vector3(side * width, y + 0.14, -0.18),
        new THREE.Vector3(side * width * 0.62, y + 0.22, -0.68),
      ]);
      skeletonGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 24, 0.036, 10, false), boneMat)
      );
    }
  }

  // ── 3. Bilateral Translucent Lung Silhouettes (Pulmonary Transit Context) ──
  const lungsGroup = new THREE.Group();
  lungsGroup.name = 'BilateralLungsOverlay';

  const lungMat = new THREE.MeshPhysicalMaterial({
    color: '#93c5fd',
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.3,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const lungExchangeHaloMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    const lobeGeo = new THREE.SphereGeometry(0.56, 28, 22);
    lobeGeo.scale(0.84, 1.56, 0.72);
    const lungMesh = new THREE.Mesh(lobeGeo, lungMat);
    lungMesh.position.set(side * 0.94, 0.18, -0.22);
    lungMesh.rotation.z = side * -0.14;
    lungsGroup.add(lungMesh);

    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), lungExchangeHaloMat);
    halo.position.set(side * 0.92, 0.24, -0.12);
    lungsGroup.add(halo);
  }

  // ── 4. Layer 4 — Complete A-to-Z Circulatory Pathway ──
  const vasculatureGroup = new THREE.Group();
  vasculatureGroup.name = 'CirculatoryPathwayLayer4';

  const vesselBridges = new THREE.Group();
  vesselBridges.name = 'ProceduralVesselBridges';
  vasculatureGroup.add(vesselBridges);

  const veinMat = new THREE.MeshPhysicalMaterial({
    color: '#2563eb',
    normalMap: textures.endotheliumNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.32,
    metalness: 0.06,
    clearcoat: 0.5,
    transparent: true,
    opacity: 0.84,
  });

  const arteryMat = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    normalMap: textures.endotheliumNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.52,
    transparent: true,
    opacity: 0.86,
  });

  const pulmonaryMat = new THREE.MeshPhysicalMaterial({
    color: '#6366f1',
    roughness: 0.34,
    metalness: 0.05,
    clearcoat: 0.45,
    transparent: true,
    opacity: 0.82,
  });

  // Left subclavian vein → brachiocephalic → SVC → right atrium
  const svcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.48, 1.3, 0.26),
    new THREE.Vector3(0.92, 1.24, 0.28),
    new THREE.Vector3(0.35, 1.12, 0.14),
    new THREE.Vector3(-0.22, 0.94, 0.04),
    new THREE.Vector3(-0.34, 0.45, -0.02),
    new THREE.Vector3(-0.28, 0.06, 0.08),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(svcCurve, 44, 0.068, 16, false), veinMat)
  );

  // Right brachiocephalic vein
  const rbcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, 1.32, 0.18),
    new THREE.Vector3(-0.48, 1.05, 0.08),
    new THREE.Vector3(-0.24, 0.82, 0.04),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(rbcCurve, 22, 0.052, 12, false), veinMat)
  );

  // Pulmonary artery trunk → bilateral lungs
  const pulmLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.24, 0.28),
    new THREE.Vector3(0.24, 0.56, 0.12),
    new THREE.Vector3(0.84, 0.48, -0.08),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(pulmLeftCurve, 28, 0.058, 14, false), pulmonaryMat)
  );

  const pulmRightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.55, 0.1),
    new THREE.Vector3(-0.82, 0.48, -0.08),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(pulmRightCurve, 24, 0.054, 12, false), pulmonaryMat)
  );

  // Pulmonary veins returning oxygenated blood + drug from lungs → left atrium
  const pvLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, 0.14, -0.14),
    new THREE.Vector3(0.46, 0.24, -0.12),
    new THREE.Vector3(0.2, 0.28, -0.04),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(pvLeftCurve, 20, 0.048, 12, false), arteryMat)
  );

  // Ascending aorta, aortic arch, descending aorta
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.26, 0.1),
    new THREE.Vector3(0.02, 0.78, 0.08),
    new THREE.Vector3(0.2, 1.04, -0.08),
    new THREE.Vector3(0.26, 0.78, -0.34),
    new THREE.Vector3(0.14, 0.1, -0.44),
    new THREE.Vector3(0.08, -0.86, -0.4),
  ]);
  vesselBridges.add(
    new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 44, 0.082, 16, false), arteryMat)
  );

  // Continuous 12-stage A-to-Z Drug Transit Ribbon Curve:
  // DoseCore Catheter → Subclavian/SVC → RA → RV → Pulmonary Art → Left Lung
  // → Pulmonary Vein → LA → LV → Ascending Aorta → Coronary (LAD) → Clot → Washout
  const fullTransitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, 0.99, 0.54), // 0: Catheter / Left Subclavian Vein entry
    new THREE.Vector3(0.42, 1.12, 0.22), // 1: Brachiocephalic / SVC
    new THREE.Vector3(-0.26, 0.72, 0.06), // 2: Distal SVC
    new THREE.Vector3(-0.28, 0.26, 0.14), // 3: Right Atrium
    new THREE.Vector3(-0.2, -0.14, 0.24), // 4: Right Ventricle
    new THREE.Vector3(0.08, 0.44, 0.18), // 5: Pulmonary Trunk / Arteries
    new THREE.Vector3(0.88, 0.46, -0.08), // 6: Left Lung Entry
    new THREE.Vector3(0.94, 0.12, -0.12), // 7: Lung Capillary Exchange
    new THREE.Vector3(0.42, 0.24, -0.12), // 8: Pulmonary Vein Return
    new THREE.Vector3(0.22, 0.28, -0.02), // 9: Left Atrium
    new THREE.Vector3(0.2, -0.16, 0.16), // 10: Left Ventricle
    new THREE.Vector3(0.06, 0.62, 0.16), // 11: Ascending Aorta Root
    new THREE.Vector3(0.14, 0.34, 0.44), // 12: Coronary Ostium / Proximal LAD
    new THREE.Vector3(0.16, -0.02, 0.62), // 13: Clot Lysis Site (LAD Plaque)
    new THREE.Vector3(0.0, -0.52, 0.46), // 14: Distal LAD Washout
    new THREE.Vector3(-0.24, -0.22, 0.34), // 15: Coronary Sinus / Venous Clearance
  ]);

  const ribbonGeo = new THREE.TubeGeometry(fullTransitCurve, 140, 0.022, 10, false);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const transitRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  vasculatureGroup.add(transitRibbon);

  // Leading bolus marker beacon advancing strictly with the shared timeline
  const leadBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 18, 14),
    new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  vasculatureGroup.add(leadBeacon);

  // Animated stream of drug nanocarriers flowing along the full A-to-Z route
  const flowGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const flowMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const flowParticles = new THREE.InstancedMesh(flowGeo, flowMat, FLOW_PARTICLE_COUNT);
  flowParticles.frustumCulled = false;
  vasculatureGroup.add(flowParticles);

  // ── 5. Upper Limb Silhouette (toggleable anatomical context) ──
  const upperLimbGroup = new THREE.Group();
  upperLimbGroup.name = 'UpperLimbFallback';
  const limbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.62, 1.38, 0.08),
    new THREE.Vector3(2.05, 0.85, 0.02),
    new THREE.Vector3(2.22, 0.02, 0.14),
    new THREE.Vector3(2.3, -0.95, 0.3),
  ]);
  upperLimbGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(limbCurve, 28, 0.22, 16, false),
      new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        roughness: 0.56,
        metalness: 0.02,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    )
  );
  upperLimbGroup.visible = false;

  // ── 6. Coronary Plaque Rupture Hotspot Marker (LAD) ──
  const plaqueIndicator = new THREE.Group();
  plaqueIndicator.name = 'CoronaryPlaqueHotspot';
  plaqueIndicator.position.set(0.16, -0.02, 0.62);

  const plaqueCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.092, 20, 16),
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
    showProceduralVessels,
    plaqueSeverity,
    medicineFlow,
    transitProgress,
  }) => {
    // Mode 1 = ZERO X-ray bleed (fully opaque front torso hiding all interior meshes)
    if (layer1Opaque) {
      torsoMat.transparent = false;
      torsoMat.opacity = 1.0;
      torsoMat.depthWrite = true;
      torsoGroup.visible = true;
      pocketRing.visible = true;
    } else if (showCutaway) {
      torsoMat.transparent = true;
      torsoMat.opacity = 0.1;
      torsoMat.depthWrite = false;
      torsoGroup.visible = true;
      pocketRing.visible = false;
    } else {
      torsoGroup.visible = false;
    }

    skeletonGroup.visible = showSkeleton && !layer1Opaque && showCutaway;
    lungsGroup.visible = !layer1Opaque && showCutaway;
    vasculatureGroup.visible = !layer1Opaque && showCutaway;
    vesselBridges.visible = showProceduralVessels;
    upperLimbGroup.visible = showUpperLimb && !layer1Opaque && showCutaway;

    // Leading bolus marker & stage index along the 12-stage A-to-Z route
    const clampedP = THREE.MathUtils.clamp(transitProgress, 0, 1);
    const transitStageIndex = Math.min(11, Math.floor(clampedP * 12));

    transitRibbon.visible = medicineFlow > 0.05;
    leadBeacon.visible = medicineFlow > 0.05;
    flowMat.opacity = medicineFlow > 0.05 ? 0.94 : 0.0;

    if (medicineFlow > 0.05) {
      fullTransitCurve.getPoint(clampedP, _pt);
      leadBeacon.position.copy(_pt);
      const beaconScale = 0.9 + Math.sin(elapsed * 6) * 0.22;
      leadBeacon.scale.setScalar(beaconScale);
      const bMat = leadBeacon.material as THREE.MeshBasicMaterial;
      if (transitStageIndex === 10) bMat.color.set('#f59e0b');
      else if (transitStageIndex === 11) bMat.color.set('#34d399');
      else bMat.color.set('#38bdf8');

      // Highlight pulmonary exchange glow inside the lungs
      lungExchangeHaloMat.opacity =
        transitStageIndex === 4
          ? 0.28 + Math.sin(elapsed * 5) * 0.08
          : transitStageIndex === 3 || transitStageIndex === 5
            ? 0.12
            : 0.02;

      // Trailing stream of nanocarriers colored by physiological zone
      for (let i = 0; i < FLOW_PARTICLE_COUNT; i++) {
        const u = ((i / FLOW_PARTICLE_COUNT) + elapsed * 0.14) % 1;
        // Fade particles ahead of the leading wave slightly for clear directional read
        const activeTail = u <= clampedP + 0.04;
        fullTransitCurve.getPoint(u, _pt);
        _dummy.position.copy(_pt);
        const s = activeTail ? 0.8 + Math.sin(elapsed * 5 + i) * 0.18 : 0.28;
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        flowParticles.setMatrixAt(i, _dummy.matrix);

        if (u > 0.78 && u < 0.88) {
          _col.set('#f59e0b'); // Coronary clot lysis burst
        } else if (u >= 0.88) {
          _col.set('#34d399'); // Washout / clearance
        } else if (u > 0.34 && u < 0.52) {
          _col.set('#818cf8'); // Pulmonary transit
        } else {
          _col.set('#38bdf8'); // Sealed laminar carriers
        }
        flowParticles.setColorAt(i, _col);
      }
      flowParticles.instanceMatrix.needsUpdate = true;
      if (flowParticles.instanceColor) flowParticles.instanceColor.needsUpdate = true;
    } else {
      lungExchangeHaloMat.opacity = 0;
    }

    // Plaque rupture & shear hotspot pulse
    plaqueIndicator.visible = plaqueSeverity > 0.04 && !layer1Opaque && showCutaway;
    const pScale = 0.65 + plaqueSeverity * 0.72;
    plaqueCore.scale.setScalar(pScale);
    const pulse = (elapsed * 1.4) % 1;
    plaqueRingA.scale.setScalar(0.85 + pulse * 0.9);
    (plaqueRingA.material as THREE.MeshBasicMaterial).opacity =
      (1 - pulse) * 0.9 * plaqueSeverity;
    plaqueRingB.rotation.z = elapsed * 0.6;
    plaqueRingB.rotation.x = Math.sin(elapsed * 0.9) * 0.4;
    (plaqueRingB.material as THREE.MeshBasicMaterial).opacity = 0.4 * plaqueSeverity;

    return { transitStageIndex };
  };

  const dispose = () => {
    [
      torsoGroup,
      skeletonGroup,
      lungsGroup,
      vasculatureGroup,
      upperLimbGroup,
      plaqueIndicator,
    ].forEach((grp) => {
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
    lungsGroup,
    vasculatureGroup,
    upperLimbGroup,
    plaqueIndicator,
    update,
    dispose,
  };
}

/**
 * Multi-chamber sculpted anatomical fallback heart with Nano Banana myocardium
 * albedo, tangent-space normal, and roughness maps.
 */
export function buildProceduralHeartFallback(
  textures: ClinicalTextureSet,
  variant: 'primary' | 'alternate' = 'primary'
): THREE.Group {
  const heart = new THREE.Group();
  heart.name = variant === 'primary' ? 'ProceduralHeartPrimary' : 'ProceduralHeartAlternate';

  const myoMat = new THREE.MeshPhysicalMaterial({
    map: textures.myocardiumMap,
    normalMap: textures.myocardiumNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.myocardiumRoughness,
    color: variant === 'primary' ? '#a83232' : '#992b3b',
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.46,
    clearcoatRoughness: 0.3,
  });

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

  const la = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 20), myoMat);
  la.position.set(0.22, 0.34, -0.08);
  heart.add(la);

  const ra = new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 20), myoMat);
  ra.position.set(-0.28, 0.28, 0.04);
  heart.add(ra);

  const ladCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.34, 0.42),
    new THREE.Vector3(0.08, 0.06, 0.48),
    new THREE.Vector3(0.02, -0.28, 0.42),
    new THREE.Vector3(-0.08, -0.62, 0.26),
  ]);
  heart.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ladCurve, 28, 0.032, 10, false),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.28, metalness: 0.06 })
    )
  );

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

  heart.scale.setScalar(1.05);
  return heart;
}
