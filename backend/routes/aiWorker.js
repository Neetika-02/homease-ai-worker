const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const store = require('../ai/store');
const orchestrator = require('../ai/workerOrchestrator');
const { TOOL_REGISTRY } = require('../ai/harness');

// Ensure only authenticated worker/admin can operate the entrepreneur AI worker
function requireWorkerOrAdmin(req, res, next) {
  if (!req.user || (req.user.role !== 'worker' && req.user.role !== 'admin')) {
    return res.status(403).json({ message: 'Access denied: Worker or Admin role required.' });
  }
  return next();
}

// @route   GET api/ai-worker/overview
// @desc    Get entrepreneur Goal metrics, synthetic pipeline, models comparison, and recent runs
router.get('/overview', auth, requireWorkerOrAdmin, async (req, res) => {
  try {
    await store.seedAiWorkerSandbox(false);
    const [orders, enquiries, feedbacks, knowledgeDocs, relationships, goals, outreachLogs, runs] = await Promise.all([
      store.getAll('orders'),
      store.getAll('enquiries'),
      store.getAll('feedbacks'),
      store.getAll('knowledge_docs'),
      store.getAll('customer_relationships'),
      store.getAll('entrepreneur_goals'),
      store.getOutreachLogs(),
      store.listAgentRuns()
    ]);

    const goal = goals[0] || orchestrator.DEFAULT_GOAL;
    const metrics = orchestrator.computeEntrepreneurMetrics(orders, enquiries, goal, outreachLogs);
    const latestRun = runs[0] || null;
    const latestTraces = latestRun ? await store.getTracesForRun(latestRun.runId) : [];

    res.json({
      goal,
      metrics,
      enquiries,
      feedbacks,
      knowledgeDocs,
      relationships,
      outreachLogs,
      runs,
      latestRun,
      latestTraces,
      modelComparison: orchestrator.getModelComparisonMatrix(),
      tools: Object.values(TOOL_REGISTRY)
    });
  } catch (err) {
    console.error('AI Worker overview error:', err);
    res.status(500).json({ message: 'Server error loading AI Worker overview', error: err.message });
  }
});

// @route   POST api/ai-worker/seed
// @desc    Reset and re-seed isolated synthetic AI Worker dataset
router.post('/seed', auth, requireWorkerOrAdmin, async (req, res) => {
  try {
    const result = await store.seedAiWorkerSandbox(true);
    res.json({ message: 'Synthetic AI Worker sandbox reset and seeded.', ...result });
  } catch (err) {
    res.status(500).json({ message: 'Failed to seed AI Worker sandbox', error: err.message });
  }
});

// @route   POST api/ai-worker/runs/start
// @desc    Start a multi-step Autonomous AI Worker Goal cycle (pauses at human approval checkpoint)
router.post('/runs/start', auth, requireWorkerOrAdmin, async (req, res) => {
  try {
    const { scenario = 'live_cycle', inferenceStrategy = 'auto' } = req.body || {};
    const run = await orchestrator.startWorkerCycle({
      entrepreneurId: req.user.id,
      scenario,
      inferenceStrategy
    });
    const traces = await store.getTracesForRun(run.runId);
    res.json({ run, traces });
  } catch (err) {
    console.error('Start AI Worker run error:', err);
    res.status(500).json({ message: 'Failed to start AI Worker run', error: err.message });
  }
});

// @route   POST api/ai-worker/runs/:runId/resume
// @desc    Resume a paused/restarted AI Worker run with human approval/edit/rejection decisions
router.post('/runs/:runId/resume', auth, requireWorkerOrAdmin, async (req, res) => {
  try {
    const { decisions = [], simulateTransientFailures = 0, simulateConversion = true } = req.body || {};
    const result = await orchestrator.resumeWorkerCycle({
      runId: req.params.runId,
      decisions,
      simulateTransientFailures: Number(simulateTransientFailures) || 0,
      simulateConversion: Boolean(simulateConversion)
    });
    const traces = await store.getTracesForRun(req.params.runId);
    res.json({ ...result, traces });
  } catch (err) {
    console.error('Resume AI Worker run error:', err);
    res.status(500).json({ message: 'Failed to resume AI Worker run', error: err.message });
  }
});

// @route   GET api/ai-worker/runs/:runId/traces
// @desc    Get full execution traces for a run
router.get('/runs/:runId/traces', auth, requireWorkerOrAdmin, async (req, res) => {
  try {
    const run = await store.getAgentRun(req.params.runId);
    if (!run) return res.status(404).json({ message: 'Run not found' });
    const traces = await store.getTracesForRun(req.params.runId);
    res.json({ run, traces });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load traces', error: err.message });
  }
});

module.exports = router;
