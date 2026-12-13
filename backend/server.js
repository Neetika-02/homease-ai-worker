const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const { recoverInterruptedRunsOnBoot } = require('./ai/workerOrchestrator');
const { seedAiWorkerSandbox } = require('./ai/store');

// Load environment variables
dotenv.config();

const app = express();

let initPromise = null;
const ensureInitialized = () => {
  if (!initPromise) {
    initPromise = connectDB()
      .then(async () => {
        await seedAiWorkerSandbox(false);
        const recovered = await recoverInterruptedRunsOnBoot();
        if (recovered > 0) {
          console.log(`Recovered ${recovered} interrupted AI Worker run(s) on startup.`);
        }
      })
      .catch((err) => {
        initPromise = null;
        console.error('Initialization error:', err);
        throw err;
      });
  }
  return initPromise;
};

// Init Middleware
app.use(cors());
app.use(express.json());

// Base & Health Routes
app.get('/', async (req, res) => {
  await ensureInitialized();
  res.send('HomeEase API (Autonomous AI Worker Edition) is running...');
});

app.get('/api/health', async (req, res) => {
  await ensureInitialized();
  res.json({ ok: true, service: 'homeease-ai-worker-backend', timestamp: new Date().toISOString() });
});

// Ensure DB & seed initialization completes before API routes handle requests (critical for serverless)
app.use('/api', async (req, res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (err) {
    res.status(500).json({ message: 'Backend initialization error', error: err.message });
  }
});

// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/services', require('./routes/services'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/ai-worker', require('./routes/aiWorker'));

const PORT = process.env.PORT || 5001;

if (require.main === module) {
  ensureInitialized();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server started on port ${PORT}`);
  });
}

module.exports = app;
