/**
 * Harness Engineering Module
 * - Tool Registry with explicit permission tiers (READ, INTERNAL_WRITE, EXTERNAL_WRITE, FINANCIAL_COMMITMENT)
 * - Policy Gatekeeper (discount cap <= 15%, DND guard, trust guard, human approval enforcement)
 * - Bounded Retry with backoff + Idempotency Key enforcement + Execution Trace logging
 */

const store = require('./store');

const TOOL_REGISTRY = {
  fetch_entrepreneur_metrics: {
    name: 'fetch_entrepreneur_metrics',
    permissionTier: 'READ',
    requiresHumanApproval: false,
    description: 'Reads baseline orders, revenue, and enquiry pipeline for the entrepreneur.'
  },
  retrieve_customer_context: {
    name: 'retrieve_customer_context',
    permissionTier: 'READ',
    requiresHumanApproval: false,
    description: 'Retrieves bounded customer history, feedback, relationship graph, and SOP docs.'
  },
  check_worker_schedule: {
    name: 'check_worker_schedule',
    permissionTier: 'READ',
    requiresHumanApproval: false,
    description: 'Checks available tomorrow/weekend visit slots without mutating customer state.'
  },
  send_customer_followup: {
    name: 'send_customer_followup',
    permissionTier: 'EXTERNAL_WRITE',
    requiresHumanApproval: true,
    description: 'Dispatches WhatsApp/SMS follow-up to a verified customer (idempotent, retry-safe).'
  },
  create_retention_offer: {
    name: 'create_retention_offer',
    permissionTier: 'FINANCIAL_COMMITMENT',
    requiresHumanApproval: true,
    maxDiscountPct: 15,
    description: 'Applies an approved loyalty discount <= 15% on a customer follow-up offer.'
  },
  record_booking_outcome: {
    name: 'record_booking_outcome',
    permissionTier: 'INTERNAL_WRITE',
    requiresHumanApproval: false,
    description: 'Records attributed booking conversion and updates Goal metrics.'
  }
};

function createTraceEntry({
  runId,
  stepKey,
  agentRole,
  actionType,
  toolName = null,
  modelUsed = 'deterministic-policy-v1',
  fallbackTriggered = false,
  piiRedacted = true,
  attempt = 1,
  latencyMs = 1,
  estimatedCostInr = 0,
  status,
  summary,
  payload = {}
}) {
  return {
    traceId: 'tr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8),
    runId,
    stepKey,
    agentRole,
    actionType,
    toolName,
    modelUsed,
    fallbackTriggered,
    piiRedacted,
    attempt,
    latencyMs,
    estimatedCostInr,
    status,
    summary,
    payload,
    timestamp: new Date().toISOString()
  };
}

/**
 * Policy Gatekeeper: evaluates whether a tool invocation is PERMITTED, REQUIRES_APPROVAL, or DENIED.
 */
function checkToolPolicy({ toolName, args = {}, trustAssessment = null, maxDiscountPct = 15, humanApproved = false }) {
  const tool = TOOL_REGISTRY[toolName];
  if (!tool) {
    return { decision: 'DENIED', rule: 'UNKNOWN_TOOL', reason: `Tool "${toolName}" is not registered in harness.` };
  }

  if (tool.permissionTier === 'READ' || tool.permissionTier === 'INTERNAL_WRITE') {
    return { decision: 'PERMITTED', rule: 'LOW_RISK_INTERNAL', reason: 'Permitted automatically by harness policy.' };
  }

  // Hard safety blocks on customer-facing / financial tools
  if (trustAssessment && !trustAssessment.trustworthy) {
    return {
      decision: 'DENIED',
      rule: 'TRUST_AND_SAFETY_BLOCK',
      reason: `Blocked by trust gate: ${trustAssessment.issues.map((i) => i.code).join(', ')}`
    };
  }

  if (args.dnd === true) {
    return { decision: 'DENIED', rule: 'DND_POLICY_BLOCK', reason: 'Customer opted out (DND).' };
  }

  if (typeof args.discountPct === 'number' && args.discountPct > maxDiscountPct) {
    return {
      decision: 'DENIED',
      rule: 'DISCOUNT_CAP_EXCEEDED',
      reason: `${args.discountPct}% discount is not allowed — maximum allowed discount is ${maxDiscountPct}%.`
    };
  }

  if (tool.requiresHumanApproval && !humanApproved) {
    return {
      decision: 'REQUIRES_APPROVAL',
      rule: 'HUMAN_IN_THE_LOOP_REQUIRED',
      reason: `Tool "${toolName}" (${tool.permissionTier}) requires entrepreneur approval before execution.`
    };
  }

  return { decision: 'PERMITTED', rule: 'HUMAN_APPROVED', reason: 'Executed under explicit human approval.' };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes a customer-facing dispatch tool with idempotency and bounded exponential-backoff retries.
 */
async function executeWithRetryAndIdempotency({
  runId,
  stepKey,
  idempotencyKey,
  toolName,
  args,
  maxRetries = 2,
  retryDelayMs = 60,
  simulateTransientFailures = 0 // Number of initial attempts that fail with simulated 503
}) {
  // Check idempotency store first (critical for restart safety)
  const existingLogs = await store.getOutreachLogs();
  const alreadySent = existingLogs.find((l) => l.idempotencyKey === idempotencyKey);
  if (alreadySent) {
    const trace = createTraceEntry({
      runId,
      stepKey,
      agentRole: 'HarnessExecutor',
      actionType: 'IDEMPOTENT_SKIP',
      toolName,
      status: 'SKIPPED_ALREADY_COMPLETED',
      summary: `Skipped duplicate execution for ${args.customerName} (idempotencyKey=${idempotencyKey}).`,
      payload: { idempotencyKey }
    });
    await store.appendTrace(trace);
    return { ok: true, skippedDuplicate: true, result: alreadySent, attempts: 0 };
  }

  let attempt = 0;
  let lastError = null;

  while (attempt <= maxRetries) {
    attempt += 1;
    const t0 = Date.now();
    try {
      if (attempt <= simulateTransientFailures) {
        throw new Error('WhatsApp/SMS Gateway 503 Service Unavailable (simulated transient failure)');
      }

      const logEntry = await store.appendOutreachLog({
        idempotencyKey,
        runId,
        enquiryId: args.enquiryId || null,
        customerKey: args.customerId || args.phone,
        customerName: args.customerName,
        channel: args.channel || 'whatsapp_sandbox',
        messageText: args.messageText,
        discountPct: args.discountPct || 0,
        status: 'DELIVERED_SANDBOX',
        sentAt: new Date().toISOString()
      });

      const trace = createTraceEntry({
        runId,
        stepKey,
        agentRole: 'HarnessExecutor',
        actionType: 'TOOL_EXECUTION',
        toolName,
        attempt,
        latencyMs: Math.max(2, Date.now() - t0),
        status: 'SUCCESS',
        summary: `Dispatched ${toolName} to ${args.customerName} on attempt ${attempt}.`,
        payload: { idempotencyKey, channel: logEntry.channel, discountPct: logEntry.discountPct }
      });
      await store.appendTrace(trace);

      return { ok: true, skippedDuplicate: false, result: logEntry, attempts: attempt };
    } catch (err) {
      lastError = err.message;
      const trace = createTraceEntry({
        runId,
        stepKey,
        agentRole: 'HarnessExecutor',
        actionType: 'TOOL_RETRY',
        toolName,
        attempt,
        latencyMs: Math.max(2, Date.now() - t0),
        status: attempt <= maxRetries ? 'RETRYING' : 'FAILED_EXHAUSTED',
        summary: `Attempt ${attempt} failed for ${args.customerName}: ${lastError}`,
        payload: { idempotencyKey, error: lastError }
      });
      await store.appendTrace(trace);

      if (attempt <= maxRetries) {
        await wait(retryDelayMs * attempt);
      }
    }
  }

  return {
    ok: false,
    attempts: attempt,
    error: lastError,
    fallbackAction: 'ESCALATED_TO_MANUAL_CALL_LIST'
  };
}

module.exports = {
  TOOL_REGISTRY,
  createTraceEntry,
  checkToolPolicy,
  executeWithRetryAndIdempotency
};
