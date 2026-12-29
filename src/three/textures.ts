import * as THREE from 'three';

import titaniumUrl from '../assets/images/tex_titanium_brushed_1798490752812.jpg';
import siliconeUrl from '../assets/images/tex_silicone_septum_1798490753149.jpg';
import myocardiumUrl from '../assets/images/tex_myocardium_1798490753331.jpg';
import endotheliumUrl from '../assets/images/tex_endothelium_1798490753927.jpg';
import studioBackdropUrl from '../assets/images/studio_clinical_backdrop_1798490756478.jpg';

export interface ClinicalTextureSet {
  titaniumMap: THREE.Texture;
  titaniumNormal: THREE.CanvasTexture;
  titaniumRoughness: THREE.CanvasTexture;
  siliconeMap: THREE.Texture;
  siliconeNormal: THREE.CanvasTexture;
  siliconeRoughness: THREE.CanvasTexture;
  myocardiumMap: THREE.Texture;
  myocardiumNormal: THREE.CanvasTexture;
  myocardiumRoughness: THREE.CanvasTexture;
  endotheliumMap: THREE.Texture;
  endotheliumNormal: THREE.CanvasTexture;
  endotheliumRoughness: THREE.CanvasTexture;
  studioBackdrop: THREE.Texture;
  pulseNodeLabel: THREE.CanvasTexture;
  doseCoreLabel: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a tangent-space normal map from an image luminance grid using a Sobel kernel.
 * Returns a linear (NoColorSpace) CanvasTexture.
 */
function buildNormalFromImage(
  img: HTMLImageElement,
  strength: number,
  target: HTMLCanvasElement
): void {
  const size = target.width;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = size;
  srcCanvas.height = size;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, size, size);
  const src = srcCtx.getImageData(0, 0, size, size).data;

  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    lum[i] = (0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2]) / 255;
  }

  const outCtx = target.getContext('2d')!;
  const outImg = outCtx.createImageData(size, size);
  const dst = outImg.data;
  const sample = (x: number, y: number) =>
    lum[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const o = (y * size + x) * 4;
      dst[o] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[o + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[o + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[o + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
}

function makeLinearCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeNeutralNormalTexture(
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  return makeLinearCanvasTexture(
    256,
    (ctx, size) => {
      ctx.fillStyle = 'rgb(128,128,255)';
      ctx.fillRect(0, 0, size, size);
    },
    repeatX,
    repeatY,
    maxAnisotropy
  );
}

function makeDeviceEtchTexture(
  title: string,
  subtitle: string,
  specs: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
  ctx.font = '600 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(title, 34, 46);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(subtitle, 34, 108);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 152);
  ctx.lineTo(476, 152);
  ctx.stroke();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(specs, 34, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClinicalTextures(maxAnisotropy: number): ClinicalTextureSet {
  const loader = new THREE.TextureLoader();

  const titaniumNormal = makeNeutralNormalTexture(2, 2, maxAnisotropy);
  const siliconeNormal = makeNeutralNormalTexture(1, 1, maxAnisotropy);
  const myocardiumNormal = makeNeutralNormalTexture(2, 2, maxAnisotropy);
  const endotheliumNormal = makeNeutralNormalTexture(3, 2, maxAnisotropy);

  const configureMap = (
    url: string,
    repeatX: number,
    repeatY: number,
    normalTarget: THREE.CanvasTexture,
    normalStrength: number
  ): THREE.Texture => {
    const tex = loader.load(url, (loaded) => {
      if (loaded.image instanceof HTMLImageElement) {
        buildNormalFromImage(
          loaded.image,
          normalStrength,
          normalTarget.image as HTMLCanvasElement
        );
        normalTarget.needsUpdate = true;
      }
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const titaniumMap = configureMap(titaniumUrl, 2, 2, titaniumNormal, 1.8);
  const siliconeMap = configureMap(siliconeUrl, 1, 1, siliconeNormal, 0.85);
  const myocardiumMap = configureMap(myocardiumUrl, 2, 2, myocardiumNormal, 3.2);
  const endotheliumMap = configureMap(endotheliumUrl, 3, 2, endotheliumNormal, 2.4);

  // Calibrated procedural roughness maps (linear NoColorSpace)
  const titaniumRoughness = makeLinearCanvasTexture(
    256,
    (ctx, size) => {
      ctx.fillStyle = '#4a4a4a';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y++) {
        const shade = 58 + Math.floor(Math.sin(y * 0.43) * 16 + Math.random() * 26);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(0, y, size, 1);
      }
    },
    2,
    2,
    maxAnisotropy
  );

  const siliconeRoughness = makeLinearCanvasTexture(
    128,
    (ctx, size) => {
      ctx.fillStyle = '#626262';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const shade = 86 + Math.floor(Math.random() * 24);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
        ctx.fillRect(x, y, 4, 4);
      }
    },
    1,
    1,
    maxAnisotropy
  );

  const myocardiumRoughness = makeLinearCanvasTexture(
    256,
    (ctx, size) => {
      ctx.fillStyle = '#757575';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        const wave = 102 + Math.floor(Math.sin(y * 0.18) * 18 + Math.random() * 14);
        ctx.fillStyle = `rgb(${wave},${wave},${wave})`;
        ctx.fillRect(0, y, size, 2);
      }
    },
    2,
    2,
    maxAnisotropy
  );

  const endotheliumRoughness = makeLinearCanvasTexture(
    256,
    (ctx, size) => {
      ctx.fillStyle = '#5c5c5c';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const shade = 78 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.4)`;
        ctx.beginPath();
        ctx.ellipse(x, y, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    3,
    2,
    maxAnisotropy
  );

  const studioBackdrop = loader.load(studioBackdropUrl);
  studioBackdrop.colorSpace = THREE.SRGBColorSpace;
  studioBackdrop.anisotropy = maxAnisotropy;

  const pulseNodeLabel = makeDeviceEtchTexture(
    'PulseNode',
    'MODULE A · SENSOR SENTINEL',
    '45×18×4.5 mm · Ti-6Al-4V · ECG/PPG/NIRS'
  );
  pulseNodeLabel.anisotropy = maxAnisotropy;

  const doseCoreLabel = makeDeviceEtchTexture(
    'DoseCore',
    'MODULE B · RESPONDER',
    '55×38×10 mm · 1.5 mL · DUAL INTERLOCK'
  );
  doseCoreLabel.anisotropy = maxAnisotropy;

  return {
    titaniumMap,
    titaniumNormal,
    titaniumRoughness,
    siliconeMap,
    siliconeNormal,
    siliconeRoughness,
    myocardiumMap,
    myocardiumNormal,
    myocardiumRoughness,
    endotheliumMap,
    endotheliumNormal,
    endotheliumRoughness,
    studioBackdrop,
    pulseNodeLabel,
    doseCoreLabel,
    dispose: () => {
      titaniumMap.dispose();
      titaniumNormal.dispose();
      titaniumRoughness.dispose();
      siliconeMap.dispose();
      siliconeNormal.dispose();
      siliconeRoughness.dispose();
      myocardiumMap.dispose();
      myocardiumNormal.dispose();
      myocardiumRoughness.dispose();
      endotheliumMap.dispose();
      endotheliumNormal.dispose();
      endotheliumRoughness.dispose();
      studioBackdrop.dispose();
      pulseNodeLabel.dispose();
      doseCoreLabel.dispose();
    },
  };
}
