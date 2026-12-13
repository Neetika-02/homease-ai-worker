import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot, Target, Play, CheckCircle2, XCircle, ShieldAlert,
  RotateCcw, Cpu, Database, Clock, Sparkles
} from 'lucide-react';

const OPPORTUNITY_LABELS = {
  unfollowed_enquiry_conversion: 'New Enquiry',
  lapsed_retention: 'Repeat Customer',
  pending_cancellation_prevention: 'Pending Booking'
};

const APPROVAL_STATUS_LABELS = {
  PENDING_HUMAN_APPROVAL: 'Waiting for Approval',
  APPROVED_AND_SENT: 'Sent',
  REJECTED_BY_HUMAN: 'Skipped by You',
  DENIED_BY_POLICY: 'Blocked by Policy',
  FAILED_ESCALATED_MANUAL: 'Needs Manual Call'
};

const RUN_STATUS_LABELS = {
  RUNNING: 'Running',
  PAUSED_FOR_APPROVAL: 'Waiting for Your Approval',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
  PARTIAL_RECOVERY: 'Partial Recovery'
};

export default function AiWorkerPanel({ token, API_URL, onOrdersUpdated }) {
  const [overview, setOverview] = useState(null);
  const [activeRun, setActiveRun] = useState(null);
  const [subTab, setSubTab] = useState('execution'); // execution | models | architecture
  const [scenario, setScenario] = useState('live_cycle');
  const [decisions, setDecisions] = useState({});
  const [simulateRetries, setSimulateRetries] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/ai-worker/overview`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      setOverview(data);
      if (data.latestRun) {
        setActiveRun(data.latestRun);
        const initDecisions = {};
        (data.latestRun.pendingApprovals || []).forEach((appr) => {
          initDecisions[appr.approvalId] = {
            decision: 'approve',
            editedMessageText: appr.messageText,
            editedDiscountPct: appr.proposedDiscountPct
          };
        });
        setDecisions(initDecisions);
      }
    } catch (err) {
      console.error('Failed to load AI Worker overview:', err);
    }
  }, [API_URL, token]);

  useEffect(() => {
    if (token) loadOverview();
  }, [token, loadOverview]);

  const handleStartCycle = async () => {
    setBusy(true);
    setStatusNote('');
    try {
      const res = await fetch(`${API_URL}/ai-worker/runs/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ scenario, inferenceStrategy: 'auto' })
      });
      const data = await res.json();
      if (res.ok && data.run) {
        setActiveRun(data.run);
        const initDecisions = {};
        (data.run.pendingApprovals || []).forEach((appr) => {
          initDecisions[appr.approvalId] = {
            decision: 'approve',
            editedMessageText: appr.messageText,
            editedDiscountPct: appr.proposedDiscountPct
          };
        });
        setDecisions(initDecisions);
        setStatusNote(
          data.run.status === 'PAUSED_FOR_APPROVAL'
            ? 'AI Worker checked all customers and is waiting for your approval below.'
            : `AI Worker status: ${RUN_STATUS_LABELS[data.run.status] || data.run.status}`
        );
        await loadOverview();
      } else {
        setStatusNote(data.message || 'Failed to start run');
      }
    } catch (err) {
      setStatusNote(`Error starting run: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleResumeCheckpoint = async () => {
    if (!activeRun) return;
    setBusy(true);
    setStatusNote('');
    try {
      const decisionList = Object.entries(decisions).map(([approvalId, d]) => ({
        approvalId,
        decision: d.decision,
        editedMessageText: d.editedMessageText,
        editedDiscountPct: Number(d.editedDiscountPct)
      }));

      const res = await fetch(`${API_URL}/ai-worker/runs/${activeRun.runId}/resume`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          decisions: decisionList,
          simulateTransientFailures: simulateRetries ? 2 : 0,
          simulateConversion: true
        })
      });
      const data = await res.json();
      if (res.ok && data.run) {
        setActiveRun(data.run);
        setStatusNote(
          data.run.status === 'COMPLETED'
            ? 'Approved messages sent and monthly income progress updated!'
            : `Resumed from saved step (Status: ${RUN_STATUS_LABELS[data.run.status] || data.run.status})`
        );
        await loadOverview();
        if (onOrdersUpdated) onOrdersUpdated();
      } else {
        setStatusNote(data.message || 'Failed to resume run');
      }
    } catch (err) {
      setStatusNote(`Error resuming run: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleResetSandbox = async () => {
    setBusy(true);
    setStatusNote('');
    try {
      const res = await fetch(`${API_URL}/ai-worker/seed`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setActiveRun(null);
        setStatusNote('Synthetic sandbox reset to baseline (Rs 16,000 monthly revenue).');
        await loadOverview();
        if (onOrdersUpdated) onOrdersUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  if (!overview) {
    return (
      <div className="ai-worker-shell">
        <p>Loading Autonomous AI Worker workspace...</p>
      </div>
    );
  }

  const { goal, metrics, modelComparison, tools } = overview;

  return (
    <div className="ai-worker-shell">
      {/* Goal & Revenue KPI Banner */}
      <div className="ai-goal-card">
        <div className="ai-goal-header">
          <div>
            <span className="ai-pill-tag"><Bot size={14} /> Autonomous AI Growth Worker</span>
            <h3>Goal: +25% Monthly Booking Income (+Rs {goal.incrementalTargetInr})</h3>
            <p className="ai-muted">
              Entrepreneur: <strong>{goal.entrepreneurName}</strong> | Isolated DB: <code>homeease_ai_worker</code>
            </p>
          </div>
          <div className="ai-goal-actions">
            <button onClick={handleResetSandbox} disabled={busy} className="btn-ai-secondary">
              <RotateCcw size={15} /> Reset Synthetic Sandbox
            </button>
          </div>
        </div>

        <div className="ai-kpi-grid">
          <div className="ai-kpi-box">
            <span className="ai-kpi-label">Monthly Revenue</span>
            <strong className="ai-kpi-val">Rs {metrics.currentMonthlyRevenueInr.toLocaleString()}</strong>
            <span className="ai-kpi-sub">Baseline Rs {metrics.baselineMonthlyRevenueInr.toLocaleString()} → Target Rs {metrics.targetMonthlyRevenueInr.toLocaleString()}</span>
          </div>
          <div className="ai-kpi-box">
            <span className="ai-kpi-label">AI-Attributed Lift</span>
            <strong className="ai-kpi-val ai-text-green">+Rs {metrics.incrementalRevenueInr.toLocaleString()}</strong>
            <span className="ai-kpi-sub">{metrics.goalProgressPct}% of +Rs {goal.incrementalTargetInr} Goal</span>
          </div>
          <div className="ai-kpi-box">
            <span className="ai-kpi-label">Enquiry Conversion</span>
            <strong className="ai-kpi-val">{metrics.conversionRatePct}%</strong>
            <span className="ai-kpi-sub">{metrics.convertedEnquiries}/{metrics.followedUpEnquiries} followed-up converted (Target ≥ {goal.targetConversionRatePct}%)</span>
          </div>
          <div className="ai-kpi-box">
            <span className="ai-kpi-label">Repeat Bookings</span>
            <strong className="ai-kpi-val">{metrics.repeatBookingsCount}</strong>
            <span className="ai-kpi-sub">Target ≥ {goal.targetRepeatBookings} | Unfollowed left: {metrics.unfollowedEnquiriesCount}</span>
          </div>
        </div>

        <div className="ai-progress-track" aria-label="Goal progress">
          <div className="ai-progress-fill" style={{ width: `${metrics.goalProgressPct}%` }} />
        </div>
      </div>

      {/* Run Orchestrator Controls */}
      <div className="ai-control-bar">
        <div className="ai-control-field">
          <label htmlFor="aiScenario">Choose Demo Mode</label>
          <select id="aiScenario" value={scenario} onChange={(e) => setScenario(e.target.value)}>
            <option value="live_cycle">1. Normal Cycle (Find Leads, Filter Bad Data, Ask Approval)</option>
            <option value="adverse_tool_failure_and_unauthorized">2. Adverse Test: Weak Network Retry + Blocked 35% Discount</option>
            <option value="adverse_llm_hallucination_fallback">3. Adverse Test: Wrong AI Price Caught → Safe Fallback</option>
          </select>
        </div>

        <button onClick={handleStartCycle} disabled={busy} className="btn-ai-primary">
          <Play size={16} /> {busy ? 'Running...' : 'Run Autonomous AI Cycle'}
        </button>
      </div>

      {statusNote && (
        <div className="ai-status-banner">
          <Sparkles size={16} /> <span>{statusNote}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="ai-subtabs">
        <button className={subTab === 'execution' ? 'active' : ''} onClick={() => setSubTab('execution')}>
          <Target size={15} /> Plan, Approvals &amp; Safety Checks
        </button>
        <button className={subTab === 'models' ? 'active' : ''} onClick={() => setSubTab('models')}>
          <Cpu size={15} /> Inference &amp; Model Comparison
        </button>
        <button className={subTab === 'architecture' ? 'active' : ''} onClick={() => setSubTab('architecture')}>
          <Database size={15} /> Multi-Model Data &amp; Harness Tools
        </button>
      </div>

      {/* TAB 1: Execution Plan, Approvals & Trust Gates */}
      {subTab === 'execution' && (
        <div className="ai-section-stack">
          {!activeRun ? (
            <div className="ai-empty-box">
              Click <strong>Run Autonomous AI Cycle</strong> above to scan Ramesh&apos;s enquiries, check record trust, draft grounded follow-ups, and pause for human approval.
            </div>
          ) : (
            <>
              <div className="ai-panel-card">
                <div className="ai-panel-head">
                  <h4>Multi-Step Plan &amp; Saved Progress</h4>
                  <div className="ai-badges-row">
                    <span className="ai-badge-neutral">Saved Step v{activeRun.checkpointVersion}</span>
                    <span className={`ai-badge-status status-${activeRun.status.toLowerCase()}`}>
                      {RUN_STATUS_LABELS[activeRun.status] || activeRun.status}
                    </span>
                  </div>
                </div>
                <ol className="ai-plan-list">
                  {(activeRun.planSteps || []).map((step) => (
                    <li key={step.key} className={`ai-plan-step step-${step.status}`}>
                      <span className="step-dot">{step.status.replace('_', ' ').toUpperCase()}</span>
                      <span>{step.title}</span>
                    </li>
                  ))}
                </ol>
                {(activeRun.inferenceSummary?.fallbackEvents || []).length > 0 && (
                  <div className="ai-blocked-card" style={{ marginTop: 10 }}>
                    <div className="ai-blocked-title">
                      <ShieldAlert size={16} /> <strong>Wrong AI Price Caught &amp; Replaced (Safe Fallback)</strong>
                    </div>
                    <ul>
                      {activeRun.inferenceSummary.fallbackEvents.map((ev, idx) => (
                        <li key={idx}>
                          <strong>{ev.customerName}:</strong> {ev.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Human-in-the-loop Approval Queue */}
              <div className="ai-panel-card">
                <div className="ai-panel-head">
                  <h4>Human-in-the-Loop Approval Queue ({(activeRun.pendingApprovals || []).length})</h4>
                  {activeRun.status === 'PAUSED_FOR_APPROVAL' && (
                    <label className="ai-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={simulateRetries}
                        onChange={(e) => setSimulateRetries(e.target.checked)}
                      />
                      Test weak network retry (fails twice, succeeds on 3rd try)
                    </label>
                  )}
                </div>

                {(activeRun.pendingApprovals || []).map((appr) => {
                  const d = decisions[appr.approvalId] || {
                    decision: 'approve',
                    editedMessageText: appr.messageText,
                    editedDiscountPct: appr.proposedDiscountPct
                  };
                  const isPaused = activeRun.status === 'PAUSED_FOR_APPROVAL' || activeRun.status === 'PARTIAL_RECOVERY';

                  return (
                    <div key={appr.approvalId} className="ai-approval-item">
                      <div className="ai-approval-top">
                        <div>
                          <strong>{appr.customerName}</strong> ({appr.area}) —{' '}
                          <span className="ai-tag-mini">{OPPORTUNITY_LABELS[appr.opportunityType] || appr.opportunityType}</span>{' '}
                          <span className="ai-tag-mini">Est. Rs {appr.estimatedValue}</span>
                        </div>
                        <span className="ai-badge-neutral">{APPROVAL_STATUS_LABELS[appr.status] || appr.status}</span>
                      </div>

                      {isPaused ? (
                        <div className="ai-approval-editor">
                          <textarea
                            rows={3}
                            value={d.editedMessageText}
                            onChange={(e) => setDecisions({
                              ...decisions,
                              [appr.approvalId]: { ...d, editedMessageText: e.target.value }
                            })}
                          />
                          <div className="ai-approval-controls">
                            <label>
                              Discount % (Harness Max 15%):
                              <input
                                type="number"
                                min={0}
                                max={50}
                                value={d.editedDiscountPct}
                                onChange={(e) => setDecisions({
                                  ...decisions,
                                  [appr.approvalId]: { ...d, editedDiscountPct: e.target.value }
                                })}
                              />
                            </label>
                            <div className="ai-decision-btns">
                              <button
                                type="button"
                                className={d.decision === 'approve' ? 'btn-decide active-approve' : 'btn-decide'}
                                onClick={() => setDecisions({ ...decisions, [appr.approvalId]: { ...d, decision: 'approve' } })}
                              >
                                <CheckCircle2 size={14} /> Approve
                              </button>
                              <button
                                type="button"
                                className={d.decision === 'reject' ? 'btn-decide active-reject' : 'btn-decide'}
                                onClick={() => setDecisions({ ...decisions, [appr.approvalId]: { ...d, decision: 'reject' } })}
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="ai-sent-preview">
                          <strong>
                            {appr.status === 'REJECTED_BY_HUMAN'
                              ? 'Rejected by human (not sent): '
                              : appr.status === 'DENIED_BY_POLICY'
                                ? 'Blocked by policy (not sent): '
                                : `Dispatched (${appr.proposedDiscountPct}% discount): `}
                          </strong>
                          {appr.messageText}
                        </p>
                      )}
                    </div>
                  );
                })}

                {(activeRun.status === 'PAUSED_FOR_APPROVAL' || activeRun.status === 'PARTIAL_RECOVERY') && (
                  <button onClick={handleResumeCheckpoint} disabled={busy} className="btn-ai-primary">
                    <Clock size={16} /> Resume from Checkpoint & Dispatch Approved Actions
                  </button>
                )}
              </div>

              {/* Blocked / Untrustworthy Records */}
              <div className="ai-panel-card">
                <h4>Skipped Customers &amp; Safety Rules ({(activeRun.blockedOpportunities || []).length})</h4>
                <div className="ai-blocked-grid">
                  {(activeRun.blockedOpportunities || []).map((blk) => (
                    <div key={blk.enquiryId} className="ai-blocked-card">
                      <div className="ai-blocked-title">
                        <ShieldAlert size={16} /> <strong>{blk.customerName}</strong>
                      </div>
                      <ul>
                        {(blk.issues || []).map((iss, idx) => (
                          <li key={idx}>{iss.detail}</li>
                        ))}
                      </ul>
                      <p className="ai-muted">Suggested Action: {blk.recommendedHumanAction}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Inference & Model Comparison */}
      {subTab === 'models' && (
        <div className="ai-panel-card">
          <h4>Inference Engineering: Model Comparison & Routing Policy</h4>
          <div className="ai-table-wrap">
            <table className="ai-table">
              <thead>
                <tr>
                  <th>Model / Approach</th>
                  <th>Type</th>
                  <th>Avg Latency</th>
                  <th>Est. Cost / 100 Runs</th>
                  <th>Privacy Tier</th>
                  <th>Recommended Use</th>
                </tr>
              </thead>
              <tbody>
                {modelComparison.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.displayName}</strong></td>
                    <td><code>{m.type}</code></td>
                    <td>{m.avgLatencyMs} ms</td>
                    <td>Rs {m.estimatedCostPer100RunsInr}</td>
                    <td><code>{m.privacyTier}</code></td>
                    <td>{m.recommendedFor} — {m.strengths}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Multi-Model Data & Harness Tools */}
      {subTab === 'architecture' && (
        <div className="ai-section-stack">
          <div className="ai-panel-card">
            <h4>6-Pattern Multi-Model Data Architecture (Single Isolated DB: <code>homeease_ai_worker</code>)</h4>
            <ul className="ai-arch-list">
              <li><strong>1. Structured Transactions:</strong> {overview.enquiries.length} enquiries, orders & catalog services (authoritative ₹ prices).</li>
              <li><strong>2. Customer Feedback:</strong> {overview.feedbacks.length} verified ratings & sentiment tags guiding outreach tone.</li>
              <li><strong>3. Authoritative vs Legacy Documents:</strong> {overview.knowledgeDocs.length} SOPs & policies (2026 authoritative vs 2024 deprecated rate note).</li>
              <li><strong>4. Semantic Retrieval:</strong> Hybrid TF-IDF cosine similarity ranking SOPs per customer issue.</li>
              <li><strong>5. Relationship Graph:</strong> {overview.relationships.length} customer-area-worker-referral edges tracking lifetime value & trust flags.</li>
              <li><strong>6. Execution History:</strong> {overview.runs.length} persisted agent runs, {overview.outreachLogs.length} idempotent outreach logs & audit traces.</li>
            </ul>
          </div>

          <div className="ai-panel-card">
            <h4>Harness Tool Registry & Permission Tiers</h4>
            <div className="ai-table-wrap">
              <table className="ai-table">
                <thead>
                  <tr>
                    <th>Tool Name</th>
                    <th>Permission Tier</th>
                    <th>Human Approval</th>
                    <th>Guardrail Description</th>
                  </tr>
                </thead>
                <tbody>
                  {tools.map((tool) => (
                    <tr key={tool.name}>
                      <td><code>{tool.name}</code></td>
                      <td><code>{tool.permissionTier}</code></td>
                      <td>{tool.requiresHumanApproval ? 'Required' : 'Auto-Permitted'}</td>
                      <td>{tool.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
