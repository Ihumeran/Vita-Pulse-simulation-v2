import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

const MAIN_SHA = '13f10198a4ecda860d57772782f8ce680045d24c';
const FILES_SHA = 'b4722f1599d35c7187294c60daf2f6eaff78d9f8';

const CDN_MAIN_BASE = `https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@${MAIN_SHA}/`;
const RAW_MAIN_BASE = 'https://raw.githubusercontent.com/Ihumeran/Vita-Pulse-simulation-v2/main/';
const CDN_FILES_BASE = `https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@${FILES_SHA}/`;
const RAW_FILES_BASE =
  'https://raw.githubusercontent.com/Ihumeran/Vita-Pulse-simulation-v2/vita-pulse-files/';

interface AssetSpec {
  contentType: string;
  candidates: string[];
}

function encodeRepoPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

function mainFileUrls(mainPath: string, filesPath?: string): string[] {
  const urls = [
    `${CDN_MAIN_BASE}${encodeRepoPath(mainPath)}`,
    `${RAW_MAIN_BASE}${encodeRepoPath(mainPath)}`,
  ];
  if (filesPath) {
    urls.push(`${CDN_FILES_BASE}${encodeRepoPath(filesPath)}`);
    urls.push(`${RAW_FILES_BASE}${encodeRepoPath(filesPath)}`);
  }
  return urls;
}

function branchFileUrls(filesPath: string): string[] {
  return [
    `${CDN_FILES_BASE}${encodeRepoPath(filesPath)}`,
    `${RAW_FILES_BASE}${encodeRepoPath(filesPath)}`,
  ];
}

// Strictly allowlisted repository assets with accurate MIME types across main + vita-pulse-files
const ALLOWED_ASSETS: Record<string, AssetSpec> = {
  '3D/Beating heart.glb': {
    contentType: 'model/gltf-binary',
    candidates: mainFileUrls('Beating heart.glb', '3D/Beating heart.glb'),
  },
  '3D/CirculatorySystem.glb': {
    contentType: 'model/gltf-binary',
    candidates: mainFileUrls('CirculatorySystem.glb', '3D/CirculatorySystem.glb'),
  },
  '3D/Module A- Actual Product.glb': {
    contentType: 'model/gltf-binary',
    candidates: mainFileUrls('Module A- Actual Product.glb', '3D/Module A- Actual Product.glb'),
  },
  '3D/Module B- Actual Product.glb': {
    contentType: 'model/gltf-binary',
    candidates: mainFileUrls('Module B- Actual Product.glb', '3D/Module B- Actual Product.glb'),
  },
  '3D/anatomical-human-heart.glb': {
    contentType: 'model/gltf-binary',
    candidates: branchFileUrls('3D/anatomical-human-heart.glb'),
  },
  '3D/human_heart_3d_model.glb': {
    contentType: 'model/gltf-binary',
    candidates: branchFileUrls('3D/human_heart_3d_model.glb'),
  },
  '3D/overview-skeleton.glb': {
    contentType: 'model/gltf-binary',
    candidates: branchFileUrls('3D/overview-skeleton.glb'),
  },
  '3D/upper-limb.glb': {
    contentType: 'model/gltf-binary',
    candidates: branchFileUrls('3D/upper-limb.glb'),
  },
  'doc/Synopsis': {
    contentType: 'application/pdf',
    candidates: branchFileUrls('doc/Synopsis'),
  },
  'images/Module A- Breakdown': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module A- Breakdown'),
  },
  'images/Module A- Placement': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module A- Placement'),
  },
  'images/Module A- Sketch': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module A- Sketch'),
  },
  'images/Module B- Breakdown': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module B- Breakdown'),
  },
  'images/Module B- Placement': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module B- Placement'),
  },
  'images/Module B- Sketch': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Module B- Sketch'),
  },
  'images/Steps': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/Steps'),
  },
  'images/VitaPulse system': {
    contentType: 'image/png',
    candidates: branchFileUrls('images/VitaPulse system'),
  },
};

const assetCache = new Map<string, { buffer: Buffer; contentType: string }>();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/asset', async (req, res) => {
    const requestedPath = String(req.query.path || '');
    const spec = ALLOWED_ASSETS[requestedPath];
    if (!spec) {
      res.status(404).json({ error: 'Asset path is not allowlisted.' });
      return;
    }

    const cached = assetCache.get(requestedPath);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(cached.buffer);
      return;
    }

    for (const url of spec.candidates) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30_000);
        const upstream = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!upstream.ok) continue;

        const arrayBuf = await upstream.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        if (buffer.length < 128) {
          // Placeholder stub in this candidate; try next
          continue;
        }

        // Only cache files <= 18 MB to stay memory friendly
        if (buffer.length <= 18 * 1024 * 1024) {
          assetCache.set(requestedPath, { buffer, contentType: spec.contentType });
        }
        res.setHeader('Content-Type', spec.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.send(buffer);
        return;
      } catch {
        // Try next upstream URL
      }
    }

    res.status(404).json({
      error: 'Asset unavailable or only a placeholder stub exists in the repository.',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`VITA-PULSE server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
