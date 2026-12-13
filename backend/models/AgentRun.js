const mongoose = require('mongoose');

const AgentRunSchema = new mongoose.Schema({
  runId: { type: String, required: true, unique: true },
  entrepreneurId: { type: String, required: true },
  entrepreneurName: { type: String, required: true },
  scenario: { type: String, default: 'live_cycle' },
  goal: { type: mongoose.Schema.Types.Mixed, required: true },
  status: {
    type: String,
    enum: ['RUNNING', 'PAUSED_FOR_APPROVAL', 'COMPLETED', 'FAILED', 'PARTIAL_RECOVERY'],
    default: 'RUNNING'
  },
  currentStepIndex: { type: Number, default: 0 },
  planSteps: [{ type: mongoose.Schema.Types.Mixed }],
  completedStepKeys: [{ type: String }],
  opportunities: [{ type: mongoose.Schema.Types.Mixed }],
  blockedOpportunities: [{ type: mongoose.Schema.Types.Mixed }],
  pendingApprovals: [{ type: mongoose.Schema.Types.Mixed }],
  dispatchedActions: [{ type: mongoose.Schema.Types.Mixed }],
  contextBudgetStats: { type: mongoose.Schema.Types.Mixed, default: {} },
  metricsBefore: { type: mongoose.Schema.Types.Mixed, default: {} },
  metricsAfter: { type: mongoose.Schema.Types.Mixed, default: {} },
  inferenceSummary: { type: mongoose.Schema.Types.Mixed, default: {} },
  checkpointVersion: { type: Number, default: 1 },
  lastError: { type: String, default: null },
  startedAt: { type: String, required: true },
  updatedAtIso: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('AgentRun', AgentRunSchema);
