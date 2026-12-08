import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ARCHIVE_ITEM_ID = 'oregon-trail-the-1990_202208';
const ARCHIVE_ZIP_URL = `https://archive.org/download/${ARCHIVE_ITEM_ID}/Oregon_The_1990.zip`;
const ARCHIVE_DETAILS_URL = `https://archive.org/details/${ARCHIVE_ITEM_ID}`;

let cachedZipBuffer: Buffer | null = null;

async function getOregonTrailZip(): Promise<Buffer> {
  if (cachedZipBuffer) return cachedZipBuffer;

  const localCachePath = path.resolve(__dirname, '.cache/Oregon_The_1990.zip');
  if (fs.existsSync(localCachePath)) {
    cachedZipBuffer = fs.readFileSync(localCachePath);
    return cachedZipBuffer;
  }

  const tmpCachePath = '/tmp/oregon1990.zip';
  if (fs.existsSync(tmpCachePath)) {
    const buf = fs.readFileSync(tmpCachePath);
    fs.mkdirSync(path.dirname(localCachePath), { recursive: true });
    fs.writeFileSync(localCachePath, buf);
    cachedZipBuffer = buf;
    return buf;
  }

  const res = await fetch(ARCHIVE_ZIP_URL, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Failed to fetch Oregon Trail 1990 from archive.org: ${res.status}`);
  }
  const arr = await res.arrayBuffer();
  const buf = Buffer.from(arr);
  fs.mkdirSync(path.dirname(localCachePath), { recursive: true });
  fs.writeFileSync(localCachePath, buf);
  cachedZipBuffer = buf;
  return buf;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Serve emulators WASM/worker assets locally from node_modules/emulators/dist
  const emulatorsDistDir = path.resolve(__dirname, 'node_modules/emulators/dist');
  app.use(
    '/emulators',
    express.static(emulatorsDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    })
  );

  // Serve the authentic 1990 MS-DOS Oregon Trail package from archive.org
  app.get('/api/oregon-trail.zip', async (_req, res) => {
    try {
      const zipBuf = await getOregonTrailZip();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(zipBuf);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to download Oregon Trail archive';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/oregon-info', (_req, res) => {
    res.json({
      title: 'The Oregon Trail (1990 MS-DOS)',
      publisher: 'MECC',
      executable: 'OREGON.EXE',
      archiveItem: ARCHIVE_ITEM_ID,
      detailsUrl: ARCHIVE_DETAILS_URL,
      downloadUrl: ARCHIVE_ZIP_URL,
    });
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ChimpBNA Oregon Trail server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
