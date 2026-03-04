import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import archiver from 'archiver';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const DOWNLOADS_DIR = path.join(__dirname, 'downloads');
if (!fs.existsSync(DOWNLOADS_DIR)) fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

// In-memory job store: { [jobId]: { id, url, status, title, filename, error } }
const jobs = {};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sanitizeTitle(title) {
  return title.replace(/[^a-zA-Z0-9\s\-_()]/g, '').trim().slice(0, 80) || 'audio';
}

async function convertToMp3(job) {
  const outputTemplate = path.join(DOWNLOADS_DIR, `${job.id}.%(ext)s`);

  jobs[job.id].status = 'processing';

  // Build common yt-dlp flags
  const ffmpegLoc = ffmpegPath.replace(/\\/g, '/');
  const nodeExec = process.execPath.replace(/\\/g, '/');
  const commonFlags = `--ffmpeg-location "${ffmpegLoc}" --js-runtimes "node:${nodeExec}" --no-playlist`;

  try {
    // Get video title first
    const { stdout: titleOut } = await execAsync(
      `yt-dlp --print title ${commonFlags} "${job.url}"`,
      { timeout: 30000 }
    );
    const title = sanitizeTitle(titleOut.trim());
    jobs[job.id].title = title || 'Sem título';

    // Extract audio as mp3
    await execAsync(
      `yt-dlp -x --audio-format mp3 --audio-quality 0 ${commonFlags} -o "${outputTemplate}" "${job.url}"`,
      { timeout: 300000 }
    );

    // Locate the output file
    const outputFile = path.join(DOWNLOADS_DIR, `${job.id}.mp3`);
    if (!fs.existsSync(outputFile)) {
      // Sometimes yt-dlp outputs with different name; find it
      const files = fs.readdirSync(DOWNLOADS_DIR).filter(f => f.startsWith(job.id));
      if (files.length === 0) throw new Error('Arquivo de saída não encontrado.');
      jobs[job.id].filename = files[0];
    } else {
      jobs[job.id].filename = `${job.id}.mp3`;
    }

    jobs[job.id].status = 'done';
  } catch (err) {
    jobs[job.id].status = 'error';
    jobs[job.id].error = err.stderr || err.message || 'Erro desconhecido';
    console.error(`[Job ${job.id}] Error:`, jobs[job.id].error);
  }
}

// ─── Routes ──────────────────────────────────────────────────────────────────

// POST /api/convert — accepts { urls: string[] }
app.post('/api/convert', (req, res) => {
  const { urls } = req.body;

  if (!Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: 'Forneça pelo menos uma URL.' });
  }

  if (urls.length > 20) {
    return res.status(400).json({ error: 'Máximo de 20 URLs por vez.' });
  }

  const createdJobs = [];

  for (const url of urls) {
    const trimmed = url.trim();
    if (!trimmed) continue;

    const jobId = uuidv4();
    const job = {
      id: jobId,
      url: trimmed,
      status: 'pending',
      title: 'Carregando...',
      filename: null,
      error: null,
    };
    jobs[jobId] = job;
    createdJobs.push({ id: jobId, url: trimmed });

    // Start conversion asynchronously (non-blocking)
    convertToMp3(job);
  }

  res.json({ jobs: createdJobs });
});

// GET /api/status/:jobId
app.get('/api/status/:jobId', (req, res) => {
  const job = jobs[req.params.jobId];
  if (!job) return res.status(404).json({ error: 'Job não encontrado.' });

  res.json({
    id: job.id,
    url: job.url,
    status: job.status,
    title: job.title,
    filename: job.filename,
    error: job.error,
  });
});

// GET /api/download/:jobId — stream the MP3
app.get('/api/download/:jobId', (req, res) => {
  const job = jobs[req.params.jobId];
  if (!job) return res.status(404).json({ error: 'Job não encontrado.' });
  if (job.status !== 'done') return res.status(400).json({ error: 'Conversão ainda não concluída.' });

  const filePath = path.join(DOWNLOADS_DIR, job.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Arquivo não encontrado.' });

  const safeTitle = encodeURIComponent(`${job.title}.mp3`);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${safeTitle}`);
  res.setHeader('Content-Type', 'audio/mpeg');
  fs.createReadStream(filePath).pipe(res);
});

// POST /api/download-all — zip multiple done jobs
app.post('/api/download-all', (req, res) => {
  const { jobIds } = req.body;
  if (!Array.isArray(jobIds) || jobIds.length === 0) {
    return res.status(400).json({ error: 'Nenhum job fornecido.' });
  }

  const doneJobs = jobIds
    .map(id => jobs[id])
    .filter(job => job && job.status === 'done' && job.filename);

  if (doneJobs.length === 0) {
    return res.status(400).json({ error: 'Nenhum arquivo concluído para baixar.' });
  }

  res.setHeader('Content-Disposition', 'attachment; filename="musicas_convertidas.zip"');
  res.setHeader('Content-Type', 'application/zip');

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', err => { console.error('Archive error:', err); res.end(); });
  archive.pipe(res);

  for (const job of doneJobs) {
    const filePath = path.join(DOWNLOADS_DIR, job.filename);
    if (fs.existsSync(filePath)) {
      archive.file(filePath, { name: `${job.title}.mp3` });
    }
  }

  archive.finalize();
});

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`✅ Server rodando em http://localhost:${PORT}`);
  console.log(`📁 Downloads: ${DOWNLOADS_DIR}`);
});
