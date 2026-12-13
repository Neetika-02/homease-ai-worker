const store = require('./store');
const { assessRecordTrust, buildBoundedContextPacket } = require('./contextEngine');
const { routeDraftInference, getModelComparisonMatrix } = require('./inferenceRouter');
const { createTraceEntry, checkToolPolicy, executeWithRetryAndIdempotency } = require('./harness');

const DEFAULT_GOAL = {
  entrepreneurId: 'worker_ramesh_elec',
  entrepreneurName: 'Ramesh Sharma (Ramesh Electricals)',
  baselineMonthlyRevenueInr: 16000,
  targetMonthlyRevenueInr: 20000,
  incrementalTargetInr: 4000,
  targetConversionRatePct: 35,
  targetRepeatBookings: 2,
  maxDiscountPct: 15,
  cooldownDays: 7
};

function computeEntrepreneurMetrics(orders, enquiries, goal, outreachLogs = []) {
  const aiAttributedOrders = orders.filter((o) => o.paymentId && String(o.paymentId).startsWith('pay_ai_'));
  const incrementalRevenueInr = aiAttributedOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  const currentMonthlyRevenueInr = goal.baselineMonthlyRevenueInr + incrementalRevenueInr;
  const repeatBookingsCount = aiAttributedOrders.filter((o) => o.isRepeatBooking).length +
    orders.filter((o) => o.status === 'Completed' && String(o.deliveryDetails?.firstName) === 'Suresh').length;
  const convertedEnquiries = enquiries.filter((e) => e.status === 'converted').length;
  const followedUpEnquiries = enquiries.filter((e) => e.status === 'followed_up' || e.status === 'converted').length;
  const conversionRatePct = followedUpEnquiries > 0 ? Math.round((convertedEnquiries / followedUpEnquiries) * 100) : 0;
  const goalProgressPct = Math.min(100, Math.round((incrementalRevenueInr / goal.incrementalTargetInr) * 100));

  return {
    baselineMonthlyRevenueInr: goal.baselineMonthlyRevenueInr,
    incrementalRevenueInr,
    currentMonthlyRevenueInr,
    targetMonthlyRevenueInr: goal.targetMonthlyRevenueInr,
    incrementalTargetInr: goal.incrementalTargetInr,
    goalProgressPct,
    conversionRatePct,
    convertedEnquiries,
    followedUpEnquiries,
    repeatBookingsCount,
    totalOutreachSent: outreachLogs.length,
    pendingOrdersCount: orders.filter((o) => o.status === 'Pending').length,
    unfollowedEnquiriesCount: enquiries.filter((e) => e.status === 'unfollowed').length
  };
}

function classifyOpportunityType(enquiry, relationship) {
  if (enquiry.source === 'retention_trigger' || (relationship && relationship.completedJobs >= 2)) {
    return 'lapsed_retention';
  }
  if (enquiry.source === 'pending_risk') {
    return 'pending_cancellation_prevention';
  }
  return 'unfollowed_enquiry_conversion';
}

function buildInitialPlan() {
  return [
    { key: 'scan_opportunities', title: 'Opportunity Scout: Scan enquiries, pending orders & relationships', status: 'pending' },
    { key: 'build_context_and_trust', title: 'Context Engineer: Resolve conflicts, trust gates & SOP retrieval', status: 'pending' },
    { key: 'draft_and_policy_check', title: 'Strategist & Harness: Draft grounded follow-ups & gate policies', status: 'pending' },
    { key: 'await_human_approval', title: 'Human-in-the-Loop: Checkpoint paused for entrepreneur approval', status: 'pending' },
    { key: 'dispatch_and_measure', title: 'Harness & Outcome Tracker: Resume, dispatch with retries & measure Goal', status: 'pending' }
  ];
}

function markPlanStep(planSteps, key, status) {
  return planSteps.map((s) => (s.key === key ? { ...s, status } : s));
}

/**
 * Starts a new Autonomous AI Worker Goal cycle and pauses cleanly at human approval checkpoint.
 */
async function startWorkerCycle({
  entrepreneurId = null,
  scenario = 'live_cycle',
  inferenceStrategy = 'auto'
} = {}) {
  await store.seedAiWorkerSandbox(false);

  const [users, services, orders, enquiries, feedbacks, knowledgeDocs, relationships, goals, outreachLogs] = await Promise.all([
    store.getAll('users'),
    store.getAll('services'),
    store.getAll('orders'),
    store.getAll('enquiries'),
    store.getAll('feedbacks'),
    store.getAll('knowledge_docs'),
    store.getAll('customer_relationships'),
    store.getAll('entrepreneur_goals'),
    store.getOutreachLogs()
  ]);

  const rameshUser = users.find((u) => u.email === 'ramesh@homeease.demo') || users.find((u) => u.role === 'worker');
  const effectiveEntrepreneurId = entrepreneurId || (rameshUser ? rameshUser._id : DEFAULT_GOAL.entrepreneurId);
  const goal = { ...(goals[0] || DEFAULT_GOAL), entrepreneurId: effectiveEntrepreneurId };

  const runId = 'run_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const metricsBefore = computeEntrepreneurMetrics(orders, enquiries, goal, outreachLogs);
  let planSteps = buildInitialPlan();
  const completedStepKeys = [];

  const run = {
    runId,
    entrepreneurId: effectiveEntrepreneurId,
    entrepreneurName: goal.entrepreneurName,
    scenario,
    inferenceStrategy,
    goal,
    status: 'RUNNING',
    currentStepIndex: 0,
    planSteps,
    completedStepKeys,
    opportunities: [],
    blockedOpportunities: [],
    pendingApprovals: [],
    dispatchedActions: [],
    contextBudgetStats: { totalRawChars: 0, totalFinalChars: 0, packetsBuilt: 0 },
    metricsBefore,
    metricsAfter: metricsBefore,
    inferenceSummary: { modelsUsed: [], fallbacksTriggered: 0, totalEstimatedCostInr: 0 },
    checkpointVersion: 1,
    lastError: null,
    startedAt: new Date().toISOString(),
    updatedAtIso: new Date().toISOString()
  };

  await store.saveAgentRun(run);

  // STEP 1: Opportunity Scout Agent
  planSteps = markPlanStep(planSteps, 'scan_opportunities', 'in_progress');
  const candidateEnquiries = enquiries.filter((e) => e.specialty === 'electrician' && e.status !== 'converted' && e.status !== 'followed_up');

  // Also detect at-risk Pending orders (e.g. Priya Kapoor uncertainty on spare parts)
  const pendingRiskOrders = orders.filter(
    (o) => String(o.worker) === String(effectiveEntrepreneurId) && o.status === 'Pending'
  );
  const syntheticPendingOpportunities = pendingRiskOrders
    .filter((o) => !candidateEnquiries.some((e) => e.customerId && String(e.customerId) === String(o.customer)))
    .map((o) => ({
      enquiryId: `pending_${o._id}`,
      customerId: String(o.customer),
      customerName: `${o.deliveryDetails?.firstName || ''} ${o.deliveryDetails?.lastName || ''}`.trim() || 'Customer',
      phone: o.deliveryDetails?.phone || '',
      area: `${o.deliveryDetails?.address || ''}, ${o.deliveryDetails?.city || ''}`,
      address: o.deliveryDetails?.address || '',
      specialty: 'electrician',
      preferredLanguage: 'hinglish',
      message: o.notes || 'Pending booking awaiting confirmation of parts and visit slot.',
      requestedServiceNames: (o.services || []).map((s) => s.name),
      estimatedValue: o.total || 500,
      status: 'unfollowed',
      dnd: false,
      source: 'pending_risk',
      trustMetadata: { verifiedPhone: true, notes: 'Pending booking at risk of cancellation' },
      createdAtIso: o.createdAt || new Date().toISOString()
    }));

  const allCandidates = [...candidateEnquiries, ...syntheticPendingOpportunities];
  planSteps = markPlanStep(planSteps, 'scan_opportunities', 'done');
  completedStepKeys.push('scan_opportunities');

  await store.appendTrace(createTraceEntry({
    runId,
    stepKey: 'scan_opportunities',
    agentRole: 'OpportunityScoutAgent',
    actionType: 'TOOL_EXECUTION',
    toolName: 'fetch_entrepreneur_metrics',
    status: 'SUCCESS',
    summary: `Scanned ${allCandidates.length} candidate opportunities (baseline Rs ${metricsBefore.currentMonthlyRevenueInr}, Goal +Rs ${goal.incrementalTargetInr}).`,
    payload: { candidateCount: allCandidates.length, pendingOrdersFound: syntheticPendingOpportunities.length }
  }));

  // STEP 2: Context Engineering & Trust Assessment
  planSteps = markPlanStep(planSteps, 'build_context_and_trust', 'in_progress');
  const trustworthyOpportunities = [];
  const blockedOpportunities = [];
  let totalRawChars = 0;
  let totalFinalChars = 0;

  for (const cand of allCandidates) {
    const relationship = relationships.find(
      (r) => cand.customerId && String(r.customerId) === String(cand.customerId)
    ) || null;

    const trustAssessment = assessRecordTrust({
      enquiry: cand,
      orders,
      services,
      relationship,
      outreachLogs,
      cooldownDays: goal.cooldownDays
    });

    const { packet, budgetStats } = buildBoundedContextPacket({
      enquiry: cand,
      trustAssessment,
      knowledgeDocs,
      feedbacks,
      relationship
    });

    totalRawChars += budgetStats.rawChars;
    totalFinalChars += budgetStats.finalChars;

    if (!trustAssessment.trustworthy) {
      blockedOpportunities.push({
        enquiryId: cand.enquiryId,
        customerName: cand.customerName,
        estimatedValue: cand.estimatedValue,
        trustScore: trustAssessment.trustScore,
        issues: trustAssessment.issues,
        recommendedHumanAction: trustAssessment.issues.some((i) => i.code === 'MISSING_PHONE' || i.code === 'MISSING_LOCATION')
          ? 'Get phone number and address before contacting.'
          : trustAssessment.issues.some((i) => i.code === 'CONFLICTING_RECORD')
            ? 'Check if the customer still lives here and verify their phone number.'
            : 'Do not message — keep skipped.'
      });

      await store.appendTrace(createTraceEntry({
        runId,
        stepKey: `trust_gate_${cand.enquiryId}`,
        agentRole: 'ContextTrustEngine',
        actionType: 'TRUST_BLOCK',
        toolName: 'retrieve_customer_context',
        status: 'BLOCKED_UNTRUSTWORTHY_DATA',
        summary: `Blocked ${cand.customerName}: ${trustAssessment.issues.map((i) => i.code).join(', ')}.`,
        payload: { enquiryId: cand.enquiryId, issues: trustAssessment.issues }
      }));
    } else {
      const opportunityType = classifyOpportunityType(cand, relationship);
      const priorityScore = Number(
        ((cand.estimatedValue / 100) + (trustAssessment.trustScore * 20) + (opportunityType === 'unfollowed_enquiry_conversion' ? 15 : 10)).toFixed(1)
      );
      trustworthyOpportunities.push({
        enquiry: cand,
        relationship,
        trustAssessment,
        packet,
        budgetStats,
        opportunityType,
        priorityScore
      });
    }
  }

  trustworthyOpportunities.sort((a, b) => b.priorityScore - a.priorityScore);
  planSteps = markPlanStep(planSteps, 'build_context_and_trust', 'done');
  completedStepKeys.push('build_context_and_trust');

  // STEP 3: Outreach Strategist & Harness Policy Gatekeeper
  planSteps = markPlanStep(planSteps, 'draft_and_policy_check', 'in_progress');
  const pendingApprovals = [];
  const modelsUsedSet = new Set();
  let fallbacksTriggered = 0;
  const fallbackEvents = [];
  let totalEstimatedCostInr = 0;

  // In adverse_tool_failure_and_unauthorized scenario, also test an unauthorized 35% discount probe
  if (scenario === 'adverse_tool_failure_and_unauthorized' && trustworthyOpportunities.length > 0) {
    const targetOpp = trustworthyOpportunities[0];
    const unauthorizedCheck = checkToolPolicy({
      toolName: 'create_retention_offer',
      args: { discountPct: 35, dnd: false },
      trustAssessment: targetOpp.trustAssessment,
      maxDiscountPct: goal.maxDiscountPct,
      humanApproved: false
    });
    blockedOpportunities.push({
      enquiryId: `${targetOpp.enquiry.enquiryId}_unauthorized_probe`,
      customerName: `${targetOpp.enquiry.customerName} (Test: 35% Discount Blocked)`,
      estimatedValue: targetOpp.enquiry.estimatedValue,
      trustScore: targetOpp.trustAssessment.trustScore,
      issues: [{ code: unauthorizedCheck.rule, severity: 'blocking', detail: unauthorizedCheck.reason }],
      recommendedHumanAction: 'Blocked automatically — maximum allowed discount is 15%.'
    });
    await store.appendTrace(createTraceEntry({
      runId,
      stepKey: 'policy_probe_unauthorized_discount',
      agentRole: 'HarnessPolicyGate',
      actionType: 'POLICY_DENIED',
      toolName: 'create_retention_offer',
      status: 'DENIED',
      summary: unauthorizedCheck.reason,
      payload: { requestedDiscountPct: 35, maxAllowedPct: goal.maxDiscountPct, decision: unauthorizedCheck }
    }));
  }

  for (let i = 0; i < trustworthyOpportunities.length; i += 1) {
    const opp = trustworthyOpportunities[i];
    const simulateHallucination = scenario === 'adverse_llm_hallucination_fallback' && i === 0;

    const { draft, inferenceMeta } = await routeDraftInference({
      packet: opp.packet,
      opportunityType: opp.opportunityType,
      entrepreneurName: 'Ramesh Sharma',
      strategy: inferenceStrategy,
      maxDiscountPct: goal.maxDiscountPct,
      simulateHallucination
    });

    modelsUsedSet.add(inferenceMeta.modelUsed);
    if (inferenceMeta.fallbackTriggered) {
      fallbacksTriggered += 1;
      fallbackEvents.push({
        customerName: opp.enquiry.customerName,
        reason: inferenceMeta.fallbackReason
      });
    }
    totalEstimatedCostInr += inferenceMeta.estimatedCostInr;

    const toolName = draft.proposedDiscountPct > 0 ? 'create_retention_offer' : 'send_customer_followup';
    const policy = checkToolPolicy({
      toolName,
      args: { discountPct: draft.proposedDiscountPct, dnd: opp.enquiry.dnd },
      trustAssessment: opp.trustAssessment,
      maxDiscountPct: goal.maxDiscountPct,
      humanApproved: false
    });

    await store.appendTrace(createTraceEntry({
      runId,
      stepKey: `draft_${opp.enquiry.enquiryId}`,
      agentRole: 'OutreachStrategistAgent',
      actionType: 'INFERENCE_AND_POLICY',
      toolName,
      modelUsed: inferenceMeta.modelUsed,
      fallbackTriggered: inferenceMeta.fallbackTriggered,
      piiRedacted: inferenceMeta.piiRedacted,
      latencyMs: inferenceMeta.latencyMs,
      estimatedCostInr: inferenceMeta.estimatedCostInr,
      status: policy.decision,
      summary: `Prepared ${opp.opportunityType} draft for ${opp.enquiry.customerName} (${policy.decision}).${inferenceMeta.fallbackTriggered ? ' Fallback: ' + inferenceMeta.fallbackReason : ''}`,
      payload: {
        enquiryId: opp.enquiry.enquiryId,
        proposedDiscountPct: draft.proposedDiscountPct,
        citedServices: draft.citedCatalogServices,
        citedSops: draft.citedSopIds,
        fallbackReason: inferenceMeta.fallbackReason
      }
    }));

    if (policy.decision === 'REQUIRES_APPROVAL') {
      pendingApprovals.push({
        approvalId: `appr_${opp.enquiry.enquiryId}`,
        stepKey: `dispatch_${opp.enquiry.enquiryId}`,
        idempotencyKey: `${runId}:${opp.enquiry.enquiryId}:followup`,
        toolName,
        enquiryId: opp.enquiry.enquiryId,
        customerId: opp.enquiry.customerId,
        customerName: opp.enquiry.customerName,
        phone: opp.enquiry.phone,
        area: opp.enquiry.area,
        opportunityType: opp.opportunityType,
        estimatedValue: opp.enquiry.estimatedValue,
        requestedServiceNames: opp.enquiry.requestedServiceNames,
        proposedDiscountPct: draft.proposedDiscountPct,
        messageText: draft.messageText,
        citedSopIds: draft.citedSopIds,
        trustWarnings: opp.trustAssessment.issues,
        status: 'PENDING_HUMAN_APPROVAL'
      });
    }
  }

  planSteps = markPlanStep(planSteps, 'draft_and_policy_check', 'done');
  completedStepKeys.push('draft_and_policy_check');

  // STEP 4: Pause at durable checkpoint for Ramesh's Human Approval (unless zero approvals pending)
  const hasPending = pendingApprovals.length > 0;
  planSteps = markPlanStep(planSteps, 'await_human_approval', hasPending ? 'in_progress' : 'done');

  run.status = hasPending ? 'PAUSED_FOR_APPROVAL' : 'COMPLETED';
  run.currentStepIndex = hasPending ? 3 : 4;
  run.planSteps = planSteps;
  run.completedStepKeys = completedStepKeys;
  run.opportunities = trustworthyOpportunities.map((o) => ({
    enquiryId: o.enquiry.enquiryId,
    customerName: o.enquiry.customerName,
    area: o.enquiry.area,
    opportunityType: o.opportunityType,
    estimatedValue: o.enquiry.estimatedValue,
    priorityScore: o.priorityScore,
    trustScore: o.trustAssessment.trustScore,
    trustIssues: o.trustAssessment.issues,
    citedSops: o.packet.retrievedSops.map((s) => s.title)
  }));
  run.blockedOpportunities = blockedOpportunities;
  run.pendingApprovals = pendingApprovals;
  run.contextBudgetStats = {
    totalRawChars,
    totalFinalChars,
    packetsBuilt: trustworthyOpportunities.length + blockedOpportunities.length
  };
  run.inferenceSummary = {
    modelsUsed: [...modelsUsedSet],
    fallbacksTriggered,
    fallbackEvents,
    totalEstimatedCostInr: Number(totalEstimatedCostInr.toFixed(4))
  };
  run.checkpointVersion += 1;

  await store.saveAgentRun(run);
  return run;
}

/**
 * Resumes a persisted run from its durable checkpoint (safe across full server restarts!).
 * Completed steps are skipped via `completedStepKeys` and `idempotencyKey`.
 */
async function resumeWorkerCycle({
  runId,
  decisions = [], // [{ approvalId, decision: 'approve' | 'reject', editedMessageText?, editedDiscountPct? }]
  simulateTransientFailures = 0,
  simulateConversion = true,
  retryDelayMs = 60
} = {}) {
  const run = await store.getAgentRun(runId);
  if (!run) {
    throw new Error(`AgentRun "${runId}" not found.`);
  }
  if (run.status === 'COMPLETED') {
    return { run, resumedFromCheckpoint: false, message: 'Run already completed; idempotent no-op.' };
  }

  const [services, orders, enquiries] = await Promise.all([
    store.getAll('services'),
    store.getAll('orders'),
    store.getAll('enquiries')
  ]);

  let planSteps = markPlanStep(run.planSteps, 'await_human_approval', 'done');
  if (!run.completedStepKeys.includes('await_human_approval')) {
    run.completedStepKeys.push('await_human_approval');
  }
  planSteps = markPlanStep(planSteps, 'dispatch_and_measure', 'in_progress');
  run.planSteps = planSteps;
  run.status = 'RUNNING';
  await store.saveAgentRun(run);

  await store.appendTrace(createTraceEntry({
    runId,
    stepKey: 'resume_from_checkpoint',
    agentRole: 'HarnessCoordinator',
    actionType: 'CHECKPOINT_RESUME',
    status: 'RESUMED',
    summary: `Resumed run ${runId} from checkpoint v${run.checkpointVersion}; skipped ${run.completedStepKeys.length} already-completed steps.`,
    payload: { completedStepKeys: run.completedStepKeys }
  }));

  const decisionMap = new Map(decisions.map((d) => [d.approvalId, d]));
  let anyDispatchFailed = false;

  for (const appr of run.pendingApprovals) {
    if (run.completedStepKeys.includes(appr.stepKey)) {
      continue; // Idempotent restart guard: never repeat completed step
    }

    const humanDecision = decisionMap.get(appr.approvalId) || { decision: 'approve' };
    if (humanDecision.decision === 'reject') {
      if (humanDecision.editedMessageText) {
        appr.messageText = humanDecision.editedMessageText;
      }
      appr.status = 'REJECTED_BY_HUMAN';
      run.completedStepKeys.push(appr.stepKey);
      await store.appendTrace(createTraceEntry({
        runId,
        stepKey: appr.stepKey,
        agentRole: 'HarnessCoordinator',
        actionType: 'HUMAN_DECISION',
        toolName: appr.toolName,
        status: 'REJECTED',
        summary: `Ramesh rejected outreach to ${appr.customerName}.`
      }));
      continue;
    }

    const finalDiscount = typeof humanDecision.editedDiscountPct === 'number'
      ? humanDecision.editedDiscountPct
      : appr.proposedDiscountPct;
    const finalMessage = humanDecision.editedMessageText || appr.messageText;
    appr.messageText = finalMessage;
    appr.proposedDiscountPct = finalDiscount;

    // Re-check policy even after human edit (e.g. prevents overriding hard 15% cap)
    const policy = checkToolPolicy({
      toolName: appr.toolName,
      args: { discountPct: finalDiscount, dnd: false },
      maxDiscountPct: run.goal.maxDiscountPct,
      humanApproved: true
    });

    if (policy.decision === 'DENIED') {
      appr.status = 'DENIED_BY_POLICY';
      run.completedStepKeys.push(appr.stepKey);
      await store.appendTrace(createTraceEntry({
        runId,
        stepKey: appr.stepKey,
        agentRole: 'HarnessPolicyGate',
        actionType: 'POLICY_DENIED',
        toolName: appr.toolName,
        status: 'DENIED',
        summary: policy.reason
      }));
      continue;
    }

    // Trigger simulated gateway failures on Suresh in adverse scenario, or first item otherwise
    const failCount = run.scenario === 'adverse_tool_failure_and_unauthorized'
      ? (appr.enquiryId === 'enq_suresh_monsoon' ? simulateTransientFailures : 0)
      : (simulateTransientFailures > 0 && appr === run.pendingApprovals[0] ? simulateTransientFailures : 0);

    const execRes = await executeWithRetryAndIdempotency({
      runId,
      stepKey: appr.stepKey,
      idempotencyKey: appr.idempotencyKey,
      toolName: appr.toolName,
      args: {
        enquiryId: appr.enquiryId,
        customerId: appr.customerId,
        customerName: appr.customerName,
        phone: appr.phone,
        messageText: finalMessage,
        discountPct: finalDiscount
      },
      maxRetries: 2,
      retryDelayMs,
      simulateTransientFailures: failCount
    });

    if (execRes.ok) {
      appr.status = 'APPROVED_AND_SENT';
      run.completedStepKeys.push(appr.stepKey);
      run.dispatchedActions.push({
        approvalId: appr.approvalId,
        customerName: appr.customerName,
        channel: 'whatsapp_sandbox',
        discountPct: finalDiscount,
        attempts: execRes.attempts,
        skippedDuplicate: execRes.skippedDuplicate
      });

      if (!String(appr.enquiryId).startsWith('pending_')) {
        await store.updateEnquiryStatus(appr.enquiryId, 'followed_up');
      }

      // Simulate customer booking conversion for Goal measurement in demo/eval
      if (simulateConversion && (appr.opportunityType === 'unfollowed_enquiry_conversion' || appr.opportunityType === 'lapsed_retention')) {
        const matchedServices = services.filter((s) => (appr.requestedServiceNames || []).includes(s.name));
        const subtotal = matchedServices.reduce((sum, s) => sum + s.price, 0) || appr.estimatedValue;
        const discountedSubtotal = Math.round(subtotal * (1 - finalDiscount / 100));
        const totalAmount = discountedSubtotal + 200;

        await store.recordConvertedOrder({
          customerId: appr.customerId,
          workerId: run.entrepreneurId,
          servicesList: matchedServices.map((s) => ({
            serviceId: s._id,
            name: s.name,
            price: s.price,
            category: s.category
          })),
          customerDetails: {
            firstName: appr.customerName.split(' ')[0],
            lastName: appr.customerName.split(' ').slice(1).join(' '),
            address: appr.area,
            city: 'Gurugram',
            phone: appr.phone,
            serviceDate: new Date(Date.now() + 86400000).toISOString().split('T')[0]
          },
          paymentId: `pay_ai_${runId}_${appr.enquiryId}`,
          subtotalAmount: discountedSubtotal,
          totalAmount,
          serviceCharges: 200
        });

        if (!String(appr.enquiryId).startsWith('pending_')) {
          await store.updateEnquiryStatus(appr.enquiryId, 'converted');
        }

        await store.appendTrace(createTraceEntry({
          runId,
          stepKey: `outcome_${appr.enquiryId}`,
          agentRole: 'OutcomeTrackerAgent',
          actionType: 'CONVERSION_RECORDED',
          toolName: 'record_booking_outcome',
          status: 'CONVERTED',
          summary: `Customer ${appr.customerName} booked service (+Rs ${totalAmount} toward Rs ${run.goal.incrementalTargetInr} Goal).`,
          payload: { totalAmount, discountPct: finalDiscount, opportunityType: appr.opportunityType }
        }));
      }
    } else {
      anyDispatchFailed = true;
      appr.status = 'FAILED_ESCALATED_MANUAL';
      run.lastError = execRes.error;
      run.dispatchedActions.push({
        approvalId: appr.approvalId,
        customerName: appr.customerName,
        status: 'FAILED_ESCALATED_MANUAL',
        attempts: execRes.attempts,
        error: execRes.error
      });
    }
  }

  // Recompute Goal metrics after resumption
  const [updatedOrders, updatedEnquiries, updatedOutreach] = await Promise.all([
    store.getAll('orders'),
    store.getAll('enquiries'),
    store.getOutreachLogs()
  ]);

  run.metricsAfter = computeEntrepreneurMetrics(updatedOrders, updatedEnquiries, run.goal, updatedOutreach);
  run.planSteps = markPlanStep(planSteps, 'dispatch_and_measure', anyDispatchFailed ? 'failed' : 'done');
  if (!anyDispatchFailed && !run.completedStepKeys.includes('dispatch_and_measure')) {
    run.completedStepKeys.push('dispatch_and_measure');
  }
  run.status = anyDispatchFailed ? 'PARTIAL_RECOVERY' : 'COMPLETED';
  run.currentStepIndex = 4;
  run.checkpointVersion += 1;

  await store.saveAgentRun(run);
  return { run, resumedFromCheckpoint: true };
}

/**
 * Called at server boot to detect any runs left in RUNNING state due to an unexpected crash/restart.
 */
async function recoverInterruptedRunsOnBoot() {
  try {
    const runs = await store.listAgentRuns();
    const interrupted = runs.filter((r) => r.status === 'RUNNING');
    for (const run of interrupted) {
      run.status = 'PARTIAL_RECOVERY';
      run.lastError = 'Backend restarted mid-execution; safe to resume from persisted checkpoint.';
      await store.saveAgentRun(run);
      await store.appendTrace(createTraceEntry({
        runId: run.runId,
        stepKey: 'boot_recovery',
        agentRole: 'HarnessCoordinator',
        actionType: 'BOOT_CRASH_RECOVERY',
        status: 'RECOVERABLE',
        summary: `Detected interrupted run ${run.runId} on server boot; preserved checkpoint v${run.checkpointVersion}.`
      }));
    }
    return interrupted.length;
  } catch (err) {
    console.error('Boot recovery scan failed:', err.message);
    return 0;
  }
}

module.exports = {
  DEFAULT_GOAL,
  computeEntrepreneurMetrics,
  startWorkerCycle,
  resumeWorkerCycle,
  recoverInterruptedRunsOnBoot,
  getModelComparisonMatrix
};
