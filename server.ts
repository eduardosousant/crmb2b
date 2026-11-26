import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SNIRH_BASE_URL =
  'https://portal1.snirh.gov.br/server/rest/services/Hosted/outorgas_estaduais_subterraneas/FeatureServer/0';

const ALLOWED_QUERY_PARAMS = new Set([
  'where',
  'outFields',
  'outSR',
  'resultRecordCount',
  'resultOffset',
  'returnCountOnly',
  'returnDistinctValues',
  'returnGeometry',
  'orderByFields',
  'f',
]);

async function fetchWithTimeout(url: string, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'NexusB2B-OutorgasMonitor/1.0',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Proxy for ANA/SNIRH ArcGIS Layer Metadata (avoids browser CORS restriction)
  app.get('/api/snirh/metadata', async (_req, res) => {
    try {
      const upstreamUrl = `${SNIRH_BASE_URL}?f=json`;
      const upstream = await fetchWithTimeout(upstreamUrl, 15000);

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: {
            code: upstream.status,
            message: `O servidor da ANA/SNIRH retornou status HTTP ${upstream.status}.`,
          },
        });
        return;
      }

      const data = await upstream.json();
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.json(data);
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(isAbort ? 504 : 502).json({
        error: {
          code: isAbort ? 504 : 502,
          message: isAbort
            ? 'Tempo limite excedido ao consultar os metadados da API ANA/SNIRH.'
            : 'Não foi possível conectar ao servidor da ANA/SNIRH no momento.',
        },
      });
    }
  });

  // Proxy for ANA/SNIRH ArcGIS FeatureServer Query
  app.get('/api/snirh/query', async (req, res) => {
    try {
      const params = new URLSearchParams();
      for (const [key, rawValue] of Object.entries(req.query)) {
        if (!ALLOWED_QUERY_PARAMS.has(key)) continue;
        const val = Array.isArray(rawValue) ? String(rawValue[0]) : String(rawValue ?? '');
        params.set(key, val);
      }

      if (!params.has('f')) params.set('f', 'json');
      if (!params.has('where')) params.set('where', '1=1');

      // Enforce safe record count cap when not requesting count or distinct values
      const isCountOnly = params.get('returnCountOnly') === 'true';
      const isDistinct = params.get('returnDistinctValues') === 'true';
      if (!isCountOnly && !isDistinct) {
        const requestedCount = Number(params.get('resultRecordCount') || 100);
        const safeCount = Number.isFinite(requestedCount)
          ? Math.min(Math.max(1, requestedCount), 500)
          : 100;
        params.set('resultRecordCount', String(safeCount));
      }

      const upstreamUrl = `${SNIRH_BASE_URL}/query?${params.toString()}`;
      const upstream = await fetchWithTimeout(upstreamUrl, 25000);

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: {
            code: upstream.status,
            message: `O servidor da ANA/SNIRH retornou status HTTP ${upstream.status}.`,
          },
        });
        return;
      }

      const data = await upstream.json();
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(data);
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(isAbort ? 504 : 502).json({
        error: {
          code: isAbort ? 504 : 502,
          message: isAbort
            ? 'Tempo limite excedido ao aguardar resposta do servidor da ANA/SNIRH.'
            : 'Falha de comunicação com o servidor REST da ANA/SNIRH.',
        },
      });
    }
  });

  // Vite middleware for development or static build in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
