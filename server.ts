import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

const GITHUB_COMMIT_SHA = '0d5f7dfe497f97850e3af483a9e21880472d4e92';
const CDN_SHA_BASE = `https://cdn.jsdelivr.net/gh/Ihumeran/Vita-Pulse-simulation-v2@${GITHUB_COMMIT_SHA}/`;
const RAW_BRANCH_BASE = 'https://raw.githubusercontent.com/Ihumeran/Vita-Pulse-simulation-v2/vita-pulse-files/';

// Strictly allowlisted repository assets with accurate MIME types
const ALLOWED_ASSETS: Record<string, string> = {
  '3D/anatomical-human-heart.glb': 'model/gltf-binary',
  '3D/human_heart_3d_model.glb': 'model/gltf-binary',
  '3D/overview-skeleton.glb': 'model/gltf-binary',
  '3D/upper-limb.glb': 'model/gltf-binary',
  'doc/Synopsis': 'application/pdf',
  'images/Module A- Breakdown': 'image/png',
  'images/Module A- Placement': 'image/png',
  'images/Module A- Sketch': 'image/png',
  'images/Module B- Breakdown': 'image/png',
  'images/Module B- Placement': 'image/png',
  'images/Module B- Sketch': 'image/png',
  'images/Steps': 'image/png',
  'images/VitaPulse system': 'image/png',
};

const assetCache = new Map<string, { buffer: Buffer; contentType: string }>();

function encodeRepoPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/asset', async (req, res) => {
    const requestedPath = String(req.query.path || '');
    const contentType = ALLOWED_ASSETS[requestedPath];
    if (!contentType) {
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

    const encoded = encodeRepoPath(requestedPath);
    const urls = [`${CDN_SHA_BASE}${encoded}`, `${RAW_BRANCH_BASE}${encoded}`];

    for (const url of urls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15_000);
        const upstream = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!upstream.ok) continue;

        const arrayBuf = await upstream.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        if (buffer.length < 64) {
          res.status(404).json({
            error: 'Repository asset is a placeholder stub (empty file).',
            size: buffer.length,
          });
          return;
        }

        assetCache.set(requestedPath, { buffer, contentType });
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.send(buffer);
        return;
      } catch {
        // Try next upstream URL
      }
    }

    res.status(502).json({ error: 'Failed to retrieve asset from GitHub/CDN.' });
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
