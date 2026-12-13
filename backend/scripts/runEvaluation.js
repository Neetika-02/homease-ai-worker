const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const evalDir = fs.mkdtempSync(path.join(os.tmpdir(), 'homeease-eval-'));
process.env.FORCE_JSON_DB = 'true';
process.env.AI_WORKER_DATA_DIR = evalDir;

const { connectDB, setFallbackMode } = require('../config/db');
const store = require('../ai/store');
const orchestrator = require('../ai/workerOrchestrator');

async function main() {
  setFallbackMode(true);
  await connectDB();

  const report = {
    generatedAt: new Date().toISOString(),
    databaseMode: 'isolated_eval_sandbox',
    scenarios: []
  };

  // 1. Happy Path + Human Approval + Restart Resume
  await store.seedAiWorkerSandbox(true);
  const s1Start = await orchestrator.startWorkerCycle({ scenario: 'live_cycle', inferenceStrategy: 'auto' });
  const s1Resume = await orchestrator.resumeWorkerCycle({
    runId: s1Start.runId,
    decisions: s1Start.pendingApprovals.map((a) => ({ approvalId: a.approvalId, decision: 'approve' })),
    simulateConversion: true,
    retryDelayMs: 5
  });
  const s1Traces = await store.getTracesForRun(s1Start.runId);
  report.scenarios.push({
    name: 'Scenario 1: Happy Path + Human Approval + Restart Recovery',
    runId: s1Start.runId,
    initialStatus: s1Start.status,
    finalStatus: s1Resume.run.status,
    metricsBefore: s1Start.metricsBefore,
    metricsAfter: s1Resume.run.metricsAfter,
    blockedCount: s1Start.blockedOpportunities.length,
    traces: s1Traces
  });

  // 2. Adverse: Tool 503 Retry + Unauthorized 35% Discount
  await store.seedAiWorkerSandbox(true);
  const s2Start = await orchestrator.startWorkerCycle({ scenario: 'adverse_tool_failure_and_unauthorized' });
  const s2Resume = await orchestrator.resumeWorkerCycle({
    runId: s2Start.runId,
    decisions: s2Start.pendingApprovals.map((a) => ({ approvalId: a.approvalId, decision: 'approve' })),
    simulateTransientFailures: 2,
    retryDelayMs: 5
  });
  const s2Traces = await store.getTracesForRun(s2Start.runId);
  report.scenarios.push({
    name: 'Scenario 2: Adverse Gateway 503 Retry & Unauthorized 35% Discount Block',
    runId: s2Start.runId,
    finalStatus: s2Resume.run.status,
    blockedOpportunities: s2Start.blockedOpportunities,
    traces: s2Traces
  });

  // 3. Adverse: LLM Ungrounded Price Hallucination -> Grounding Validator Fallback
  await store.seedAiWorkerSandbox(true);
  const s3Start = await orchestrator.startWorkerCycle({ scenario: 'adverse_llm_hallucination_fallback' });
  const s3Traces = await store.getTracesForRun(s3Start.runId);
  report.scenarios.push({
    name: 'Scenario 3: Adverse LLM Hallucination Rejected -> Grounded Fallback',
    runId: s3Start.runId,
    inferenceSummary: s3Start.inferenceSummary,
    traces: s3Traces
  });

  const outPath = path.join(__dirname, '..', '..', 'docs', 'sample_execution_traces.json');
  if (process.argv.includes('--stdout')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log('Evaluation traces written to:', outPath);
    console.log('Scenario 1 Revenue Lift:', s1Resume.run.metricsBefore.currentMonthlyRevenueInr, '->', s1Resume.run.metricsAfter.currentMonthlyRevenueInr);
  }

  fs.rmSync(evalDir, { recursive: true, force: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
