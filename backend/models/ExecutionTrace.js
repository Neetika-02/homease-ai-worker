const mongoose = require('mongoose');

const ExecutionTraceSchema = new mongoose.Schema({
  traceId: { type: String, required: true, unique: true },
  runId: { type: String, required: true, index: true },
  stepKey: { type: String, required: true },
  agentRole: { type: String, required: true },
  actionType: { type: String, required: true },
  toolName: { type: String, default: null },
  modelUsed: { type: String, default: 'deterministic-policy-v1' },
  fallbackTriggered: { type: Boolean, default: false },
  piiRedacted: { type: Boolean, default: true },
  attempt: { type: Number, default: 1 },
  latencyMs: { type: Number, default: 0 },
  estimatedCostInr: { type: Number, default: 0 },
  status: { type: String, required: true },
  summary: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  timestamp: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('ExecutionTrace', ExecutionTraceSchema);
