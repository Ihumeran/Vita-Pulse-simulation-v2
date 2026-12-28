import * as THREE from 'three';

import titaniumUrl from '../assets/images/tex_titanium_brushed_1798490752812.jpg';
import siliconeUrl from '../assets/images/tex_silicone_septum_1798490753149.jpg';
import myocardiumUrl from '../assets/images/tex_myocardium_1798490753331.jpg';
import endotheliumUrl from '../assets/images/tex_endothelium_1798490753927.jpg';
import studioBackdropUrl from '../assets/images/studio_clinical_backdrop_1798490756478.jpg';

export interface ClinicalTextureSet {
  titaniumMap: THREE.Texture;
  titaniumRoughness: THREE.CanvasTexture;
  siliconeMap: THREE.Texture;
  myocardiumMap: THREE.Texture;
  endotheliumMap: THREE.Texture;
  studioBackdrop: THREE.Texture;
  pulseNodeLabel: THREE.CanvasTexture;
  doseCoreLabel: THREE.CanvasTexture;
  dispose: () => void;
}

function makeBrushedRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 64 + Math.floor(Math.sin(y * 0.43) * 18 + Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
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
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '600 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(title, 34, 46);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(subtitle, 34, 108);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 152);
  ctx.lineTo(476, 152);
  ctx.stroke();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(specs, 34, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClinicalTextures(
  maxAnisotropy: number
): ClinicalTextureSet {
  const loader = new THREE.TextureLoader();

  const configureMap = (url: string, repeatX = 1, repeatY = 1): THREE.Texture => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const titaniumMap = configureMap(titaniumUrl, 2, 2);
  const titaniumRoughness = makeBrushedRoughnessTexture();
  titaniumRoughness.repeat.set(2, 2);
  titaniumRoughness.anisotropy = maxAnisotropy;

  const siliconeMap = configureMap(siliconeUrl, 1, 1);
  const myocardiumMap = configureMap(myocardiumUrl, 2, 2);
  const endotheliumMap = configureMap(endotheliumUrl, 3, 2);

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
    titaniumRoughness,
    siliconeMap,
    myocardiumMap,
    endotheliumMap,
    studioBackdrop,
    pulseNodeLabel,
    doseCoreLabel,
    dispose: () => {
      titaniumMap.dispose();
      titaniumRoughness.dispose();
      siliconeMap.dispose();
      myocardiumMap.dispose();
      endotheliumMap.dispose();
      studioBackdrop.dispose();
      pulseNodeLabel.dispose();
      doseCoreLabel.dispose();
    },
  };
}
