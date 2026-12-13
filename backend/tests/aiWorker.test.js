const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Isolate tests to a temporary JSON directory so neither D:\HomeEase nor live E:\HomeEase data is polluted
const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'homeease-ai-test-'));
process.env.FORCE_JSON_DB = 'true';
process.env.AI_WORKER_DATA_DIR = testDataDir;
process.env.JWT_SECRET = 'test_secret_key';

const { connectDB, setFallbackMode } = require('../config/db');
const store = require('../ai/store');
const orchestrator = require('../ai/workerOrchestrator');
const { assessRecordTrust } = require('../ai/contextEngine');
const { redactPiiForCloud, validateDraftGrounding, routeDraftInference } = require('../ai/inferenceRouter');
const { checkToolPolicy } = require('../ai/harness');

describe('HomeEase Autonomous AI Worker — Full Evaluation Suite', () => {
  beforeEach(async () => {
    setFallbackMode(true);
    await connectDB();
    await store.seedAiWorkerSandbox(true);
  });

  after(() => {
    fs.rmSync(testDataDir, { recursive: true, force: true });
  });

  it('Scenario 1: Happy path, human approval checkpoint, simulated restart recovery, idempotency & Goal lift', async () => {
    const run = await orchestrator.startWorkerCycle({ scenario: 'live_cycle', inferenceStrategy: 'auto' });

    assert.equal(run.status, 'PAUSED_FOR_APPROVAL');
    assert.equal(run.pendingApprovals.length, 2, 'Should queue 2 trustworthy opportunities for approval');
    assert.equal(run.blockedOpportunities.length, 2, 'Should block 2 untrustworthy leads (conflicting + missing info)');
    assert.equal(run.metricsBefore.baselineMonthlyRevenueInr, 16000);

    // Simulate backend restart: fetch run cleanly from persisted store and ensure boot scan does not corrupt paused run
    const recoveredCount = await orchestrator.recoverInterruptedRunsOnBoot();
    assert.equal(recoveredCount, 0);
    const reloadedRun = await store.getAgentRun(run.runId);
    assert.equal(reloadedRun.status, 'PAUSED_FOR_APPROVAL');

    // Approve first 1 opportunity (Ananya) with an edited message, and reject #2 (Suresh) to test human edit/control
    const decisions = reloadedRun.pendingApprovals.map((appr, idx) => ({
      approvalId: appr.approvalId,
      decision: idx === 0 ? 'approve' : 'reject',
      editedMessageText: idx === 0 ? `${appr.messageText} [Edited by Ramesh]` : appr.messageText,
      editedDiscountPct: appr.proposedDiscountPct
    }));

    const resumed = await orchestrator.resumeWorkerCycle({
      runId: run.runId,
      decisions,
      simulateConversion: true,
      retryDelayMs: 5
    });

    assert.equal(resumed.run.status, 'COMPLETED');
    assert.ok(resumed.run.pendingApprovals[0].messageText.includes('[Edited by Ramesh]'));
    assert.ok(resumed.run.metricsAfter.incrementalRevenueInr > 0, 'Should record positive incremental revenue');
    assert.ok(resumed.run.metricsAfter.currentMonthlyRevenueInr > 16000, 'Monthly revenue should increase above baseline');

    // Verify idempotency: resuming a completed run does not re-dispatch messages
    const secondResume = await orchestrator.resumeWorkerCycle({ runId: run.runId, decisions, retryDelayMs: 5 });
    assert.equal(secondResume.resumedFromCheckpoint, false);
    const outreachLogs = await store.getOutreachLogs();
    assert.equal(outreachLogs.length, 1, 'Should have sent exactly 1 message with zero duplicates');
  });

  it('Scenario 2: Context Trust Engine blocks conflicting, outdated, missing-info, DND, and stale records', async () => {
    const run = await orchestrator.startWorkerCycle({ scenario: 'live_cycle' });

    const byName = new Map(run.blockedOpportunities.map((b) => [b.customerName, b]));
    assert.ok(byName.has('Karan Malhotra'));
    assert.ok(byName.get('Karan Malhotra').issues.some((i) => i.code === 'CONFLICTING_RECORD'));
    assert.ok(byName.get('Karan Malhotra').issues.some((i) => i.code === 'OUTDATED_PRICE_CLAIM'));

    assert.ok(byName.has('Meera Joshi'));
    assert.ok(byName.get('Meera Joshi').issues.some((i) => i.code === 'MISSING_PHONE'));
    assert.ok(byName.get('Meera Joshi').issues.some((i) => i.code === 'MISSING_LOCATION'));

    // Also verify DND and stale enquiry guards directly
    const dndTrust = assessRecordTrust({
      enquiry: { enquiryId: 'e_dnd', customerName: 'Test DND', phone: '+91-9000033001', area: 'DLF Phase 3', dnd: true, createdAtIso: new Date().toISOString() }
    });
    assert.equal(dndTrust.trustworthy, false);
    assert.ok(dndTrust.issues.some((i) => i.code === 'DND_OPT_OUT'));

    const staleTrust = assessRecordTrust({
      enquiry: { enquiryId: 'e_stale', customerName: 'Test Stale', phone: '+91-9000044001', area: 'Sector 56', status: 'stale', source: 'archived_log', createdAtIso: new Date(Date.now() - 140 * 86400000).toISOString() }
    });
    assert.equal(staleTrust.trustworthy, false);
    assert.ok(staleTrust.issues.some((i) => i.code === 'STALE_ENQUIRY'));
  });

  it('Scenario 3: Adverse tool failure (503 retry recovery + exhaustion) and unauthorized 35% discount denial', async () => {
    const run = await orchestrator.startWorkerCycle({ scenario: 'adverse_tool_failure_and_unauthorized' });

    // Unauthorized 35% discount probe must be blocked by policy gate
    const probeBlock = run.blockedOpportunities.find((b) => b.enquiryId.includes('unauthorized_probe'));
    assert.ok(probeBlock, 'Unauthorized 35% discount probe should be recorded in blockedOpportunities');
    assert.ok(probeBlock.issues.some((i) => i.code === 'DISCOUNT_CAP_EXCEEDED'));

    // Also verify policy gate directly rejects >15% discount
    const directPolicy = checkToolPolicy({
      toolName: 'create_retention_offer',
      args: { discountPct: 35, dnd: false },
      maxDiscountPct: 15,
      humanApproved: true
    });
    assert.equal(directPolicy.decision, 'DENIED');

    // Resume with 2 transient 503 failures -> succeeds on 3rd attempt
    const decisions = run.pendingApprovals.map((a) => ({ approvalId: a.approvalId, decision: 'approve' }));
    const recovered = await orchestrator.resumeWorkerCycle({
      runId: run.runId,
      decisions,
      simulateTransientFailures: 2,
      retryDelayMs: 5
    });
    assert.equal(recovered.run.status, 'COMPLETED');
    const traces = await store.getTracesForRun(run.runId);
    assert.ok(traces.some((t) => t.actionType === 'TOOL_RETRY' && t.status === 'RETRYING'));

    // Fresh run where gateway fails 3 times (exhausts maxRetries=2) -> graceful PARTIAL_RECOVERY
    await store.seedAiWorkerSandbox(true);
    const run2 = await orchestrator.startWorkerCycle({ scenario: 'adverse_tool_failure_and_unauthorized' });
    const exhausted = await orchestrator.resumeWorkerCycle({
      runId: run2.runId,
      decisions: run2.pendingApprovals.map((a) => ({ approvalId: a.approvalId, decision: 'approve' })),
      simulateTransientFailures: 3,
      retryDelayMs: 5
    });
    assert.equal(exhausted.run.status, 'PARTIAL_RECOVERY');
    assert.ok(exhausted.run.dispatchedActions.some((d) => d.status === 'FAILED_ESCALATED_MANUAL'));
  });

  it('Scenario 4: Inference grounding rejects hallucinated Rs 99 price, redacts PII, and falls back deterministically', async () => {
    const run = await orchestrator.startWorkerCycle({ scenario: 'adverse_llm_hallucination_fallback' });
    assert.ok(run.inferenceSummary.fallbacksTriggered >= 1);

    const traces = await store.getTracesForRun(run.runId);
    assert.ok(traces.some((t) => t.fallbackTriggered === true && t.modelUsed === 'deterministic-policy-v1'));

    // Verify PII redaction strips phone numbers
    const redacted = redactPiiForCloud({
      customerFirstName: 'Ananya',
      area: 'Sector 14',
      preferredLanguage: 'hinglish',
      enquiryMessage: 'Call me at +91-9000011001 for MCB issue',
      authoritativeCatalogServices: [{ name: 'House Rewiring & Fixing', authoritativePriceInr: 2500 }],
      standardServiceChargeInr: 200,
      relationshipSummary: {},
      retrievedSops: []
    });
    assert.ok(!redacted.enquiryMessage.includes('9000011001'));
    assert.ok(redacted.enquiryMessage.includes('[REDACTED_PHONE]'));

    // Verify grounding validator blocks unverified Rs 99 price
    const badCheck = validateDraftGrounding(
      { messageText: 'Book rewiring for Rs 99 with lifetime warranty!', proposedDiscountPct: 0 },
      { authoritativeCatalogServices: [{ name: 'House Rewiring & Fixing', authoritativePriceInr: 2500 }] },
      15
    );
    assert.equal(badCheck.grounded, false);
    assert.ok(badCheck.issues.includes('UNGROUNDED_PRICE_MENTIONED_RS_99'));
    assert.ok(badCheck.issues.includes('UNVERIFIED_WARRANTY_OR_FREE_CLAIM'));

    // Verify timeout fallback routing
    const timeoutRes = await routeDraftInference({
      packet: {
        customerFirstName: 'Ananya',
        area: 'Sector 14',
        preferredLanguage: 'english',
        authoritativeCatalogServices: [{ name: 'House Rewiring & Fixing', authoritativePriceInr: 2500 }],
        standardServiceChargeInr: 200,
        retrievedSops: []
      },
      opportunityType: 'unfollowed_enquiry_conversion',
      strategy: 'simulate_llm_failure'
    });
    assert.equal(timeoutRes.inferenceMeta.fallbackTriggered, true);
    assert.equal(timeoutRes.inferenceMeta.modelUsed, 'deterministic-policy-v1');
  });

  it('Crash recovery: detects RUNNING run on server boot and allows safe resume', async () => {
    const run = await orchestrator.startWorkerCycle({ scenario: 'live_cycle' });
    // Simulate unexpected crash mid-RUNNING before save completed
    run.status = 'RUNNING';
    await store.saveAgentRun(run);

    const recovered = await orchestrator.recoverInterruptedRunsOnBoot();
    assert.equal(recovered, 1);

    const postCrashRun = await store.getAgentRun(run.runId);
    assert.equal(postCrashRun.status, 'PARTIAL_RECOVERY');

    const resumed = await orchestrator.resumeWorkerCycle({
      runId: run.runId,
      decisions: postCrashRun.pendingApprovals.map((a) => ({ approvalId: a.approvalId, decision: 'approve' })),
      retryDelayMs: 5
    });
    assert.equal(resumed.run.status, 'COMPLETED');
  });
});
