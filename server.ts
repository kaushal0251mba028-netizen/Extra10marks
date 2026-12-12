import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { generateAIAdvisory, GeminiAdvisoryError } from './server/geminiAdvisor.ts';
import { parseUploadedFile, profileDataset } from './server/profiler.ts';
import { getSampleDatasetBuffer, SAMPLE_DATASETS_INFO } from './server/sampleDatasets.ts';
import type { DatasetProfile } from './src/types/analytics.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

const AdviseRequestSchema = z.object({
  profile: z.object({
    metadata: z.object({
      filename: z.string().min(1),
      fileSize: z.number().nonnegative(),
      fileType: z.enum(['csv', 'xls', 'xlsx']),
      sheetName: z.string().optional(),
      availableSheets: z.array(z.string()).optional(),
      rowCount: z.number().int().positive(),
      columnCount: z.number().int().positive(),
      sampledRowCount: z.number().int().positive(),
      isSampledForProfiling: z.boolean(),
    }),
    columns: z.array(z.any()).min(1),
  }).passthrough(),
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Sample datasets metadata
  app.get('/api/samples', (_req: Request, res: Response) => {
    res.json({ samples: SAMPLE_DATASETS_INFO });
  });

  // Download sample dataset file
  app.get('/api/samples/:id/download', (req: Request, res: Response) => {
    const sample = getSampleDatasetBuffer(String(req.params.id));
    if (!sample) {
      res.status(404).json({ error: 'Sample dataset not found.' });
      return;
    }
    const contentType =
      sample.filename.endsWith('.xlsx')
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${sample.filename}"`);
    res.send(sample.buffer);
  });

  // Profile a sample dataset through the exact same parser + profiler pipeline
  app.post('/api/samples/:id/profile', (req: Request, res: Response) => {
    try {
      const sample = getSampleDatasetBuffer(String(req.params.id));
      if (!sample) {
        res.status(404).json({ error: 'Sample dataset not found.' });
        return;
      }
      const requestedSheet =
        typeof req.body?.sheetName === 'string' ? req.body.sheetName : undefined;
      const { format, data } = parseUploadedFile(sample.buffer, sample.filename, requestedSheet);
      const profile = profileDataset(data, sample.filename, sample.buffer.length, format);
      res.json({ profile });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to profile sample dataset.';
      res.status(400).json({ error: message });
    }
  });

  // Upload & profile CSV / XLS / XLSX file
  app.post('/api/profile', upload.single('file'), (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No dataset file provided. Please attach a .csv, .xls, or .xlsx file.' });
        return;
      }

      const safeFilename = path.basename(file.originalname || 'dataset.csv');
      const requestedSheet =
        typeof req.body?.sheetName === 'string' ? req.body.sheetName : undefined;

      const { format, data } = parseUploadedFile(file.buffer, safeFilename, requestedSheet);
      const profile = profileDataset(data, safeFilename, file.size, format);
      res.json({ profile });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse uploaded dataset.';
      res.status(400).json({ error: message });
    }
  });

  // Generate dynamic Gemini AI analysis from actual computed profile
  app.post('/api/advise', async (req: Request, res: Response) => {
    try {
      const parsedBody = AdviseRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Invalid dataset profile payload. Please re-upload your dataset and try again.',
        });
        return;
      }

      const profile = parsedBody.data.profile as unknown as DatasetProfile;
      const advisory = await generateAIAdvisory(profile);
      res.json({
        advisory,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof GeminiAdvisoryError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unexpected server error while generating AI advisory.';
      res.status(500).json({ error: message });
    }
  });

  // Multer & global API error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: 'File exceeds the 50 MB upload limit. Please upload a smaller CSV or Excel file.',
        });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
      return;
    }
    next();
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI-Powered Data Analytics Advisor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
