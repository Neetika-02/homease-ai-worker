const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const { recoverInterruptedRunsOnBoot } = require('./ai/workerOrchestrator');
const { seedAiWorkerSandbox } = require('./ai/store');

// Load environment variables
dotenv.config();

const app = express();

// Connect Database (isolated `homeease_ai_worker` DB / `data_ai_worker` JSON store)
connectDB().then(async () => {
  await seedAiWorkerSandbox(false);
  const recovered = await recoverInterruptedRunsOnBoot();
  if (recovered > 0) {
    console.log(`Recovered ${recovered} interrupted AI Worker run(s) on startup.`);
  }
});

// Init Middleware
app.use(cors());
app.use(express.json());

// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/services', require('./routes/services'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/ai-worker', require('./routes/aiWorker'));

// Base & Health Routes
app.get('/', (req, res) => {
  res.send('HomeEase API (Autonomous AI Worker Edition) is running...');
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'homeease-ai-worker-backend', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
