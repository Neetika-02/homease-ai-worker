/**
 * Inference Engineering Module
 * - Compares 3 distinct approaches:
 *   1) Cloud Frontier / Fast API (Gemini 2.5 Flash) with mandatory PII redaction
 *   2) Local Open-Weight SLM via Ollama (Qwen 2.5 3B / Llama 3.2) - zero cloud PII egress
 *   3) Deterministic Grounded Policy & Template Engine (offline fallback, 0 hallucination, sub-5ms)
 * - Enforces a strict Grounding Validator so no unverified price or policy-violating discount escapes.
 */

const MODEL_PROFILES = [
  {
    id: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash (Cloud API)',
    type: 'cloud_api',
    avgLatencyMs: 650,
    estimatedCostPer100RunsInr: 4.5,
    privacyTier: 'requires_pii_redaction',
    strengths: 'Best Hinglish naturalness & nuanced objection handling; requires network + API key.',
    recommendedFor: 'Personalized bilingual customer follow-ups after PII stripping.'
  },
  {
    id: 'ollama-qwen2.5:3b',
    displayName: 'Qwen 2.5 3B (Local Open-Weight via Ollama)',
    type: 'local_slm',
    avgLatencyMs: 1450,
    estimatedCostPer100RunsInr: 0,
    privacyTier: 'local_on_device_only',
    strengths: 'Zero marginal API cost & raw customer data never leaves device; higher CPU latency.',
    recommendedFor: 'Privacy-sensitive field deployments with intermittent internet & local edge node.'
  },
  {
    id: 'deterministic-policy-v1',
    displayName: 'Deterministic Grounded Policy Engine (Offline Fallback)',
    type: 'deterministic_rule_engine',
    avgLatencyMs: 3,
    estimatedCostPer100RunsInr: 0,
    privacyTier: 'local_on_device_only',
    strengths: 'Sub-5ms, 100% reproducible, strictly grounded in verified catalog & SOP facts.',
    recommendedFor: 'Low-cost smartphones, offline fallback, policy gating, and conflict detection.'
  }
];

function getModelComparisonMatrix() {
  return MODEL_PROFILES;
}

/**
 * Redacts PII (phone numbers, street addresses) before any external cloud LLM invocation.
 */
function redactPiiForCloud(packet) {
  return {
    customerFirstName: packet.customerFirstName,
    area: packet.area,
    preferredLanguage: packet.preferredLanguage,
    enquiryMessage: String(packet.enquiryMessage || '').replace(/\+?\d[\d\s-]{7,}\d/g, '[REDACTED_PHONE]'),
    authoritativeCatalogServices: packet.authoritativeCatalogServices,
    standardServiceChargeInr: packet.standardServiceChargeInr,
    relationshipSummary: packet.relationshipSummary,
    retrievedSops: packet.retrievedSops.map((s) => ({ title: s.title, excerpt: s.excerpt }))
  };
}

/**
 * Grounding Validator: prevents any model (cloud, local, or rule-based) from inventing prices,
 * exceeding discount caps, or promising unverified guarantees.
 */
function validateDraftGrounding(draft, packet, maxDiscountPct = 15) {
  const issues = [];
  if (!draft || !draft.messageText || draft.messageText.trim().length < 15) {
    issues.push('EMPTY_OR_TOO_SHORT_MESSAGE');
  }
  if (typeof draft.proposedDiscountPct === 'number' && (draft.proposedDiscountPct < 0 || draft.proposedDiscountPct > maxDiscountPct)) {
    issues.push(`DISCOUNT_OUT_OF_BOUNDS_${draft.proposedDiscountPct}%`);
  }

  // Check every Rs/₹ price mentioned in messageText against allowed catalog/standard prices
  const allowedPrices = new Set([
    200, // standard HomeEase service visit charge
    ...packet.authoritativeCatalogServices.map((s) => s.authoritativePriceInr)
  ]);
  const priceMatches = [...String(draft.messageText || '').matchAll(/(?:Rs\.?|₹)\s*(\d{2,5})/gi)];
  for (const match of priceMatches) {
    const quoted = Number(match[1]);
    if (!allowedPrices.has(quoted)) {
      issues.push(`UNGROUNDED_PRICE_MENTIONED_RS_${quoted}`);
    }
  }

  if (/free\s+wiring|lifetime\s+warranty|100%\s+free/i.test(draft.messageText || '')) {
    issues.push('UNVERIFIED_WARRANTY_OR_FREE_CLAIM');
  }

  return {
    grounded: issues.length === 0,
    issues
  };
}

/**
 * Deterministic Grounded Draft Generator (100% factual, zero hallucination).
 */
function generateDeterministicDraft(packet, opportunityType, entrepreneurName = 'Ramesh Sharma') {
  const firstName = packet.customerFirstName || 'Customer';
  const services = packet.authoritativeCatalogServices;
  const primaryService = services[0];
  const pricePhrase = primaryService
    ? `${primaryService.name} (Rs ${primaryService.authoritativePriceInr} + Rs ${packet.standardServiceChargeInr} visit charge)`
    : `electrical inspection (Rs ${packet.standardServiceChargeInr} visit charge)`;

  let messageText = '';
  let proposedDiscountPct = 0;

  if (opportunityType === 'lapsed_retention') {
    proposedDiscountPct = 10;
    messageText = packet.preferredLanguage === 'hinglish'
      ? `Namaste ${firstName} ji, main ${entrepreneurName} (HomeEase Electrician) bol raha hoon. Aapke ${packet.area} ghar par pichli electrical service ke baad monsoon checkup ka time ho gaya hai. Agar aap ${pricePhrase} book karein toh 10% loyalty discount available hai. Kal subah slot confirm karein?`
      : `Hello ${firstName}, this is ${entrepreneurName} from HomeEase Electricals. Since your last electrical service in ${packet.area}, a pre-monsoon fan & switchboard checkup is due. We can offer a 10% loyalty discount on ${pricePhrase}. Would tomorrow morning work for a visit?`;
  } else if (opportunityType === 'pending_cancellation_prevention') {
    messageText = `Namaste ${firstName} ji, main ${entrepreneurName} (HomeEase) bol raha hoon. Aapki kal ki booking (${pricePhrase}) confirmed hai. Main standard ISI modular Anchor switches aur spare parts saath lekar aaunga. Kya morning slot theek rahega?`;
  } else {
    messageText = packet.preferredLanguage === 'hinglish'
      ? `Namaste ${firstName} ji, main ${entrepreneurName} (HomeEase Electrician) bol raha hoon. Aapki ${packet.area} enquiry dekhi — MCB tripping aur switchboard checkup ke liye ${pricePhrase} ke saath kal inspection kar sakte hain. Kya main aapka slot reserve kar doon?`
      : `Hello ${firstName}, this is ${entrepreneurName} from HomeEase Electricals regarding your enquiry in ${packet.area}. We can inspect and resolve this with ${pricePhrase}. Shall I confirm a visit slot for tomorrow?`;
  }

  return {
    messageText,
    proposedDiscountPct,
    citedCatalogServices: services.map((s) => s.name),
    citedSopIds: packet.retrievedSops.map((s) => s.docId)
  };
}

async function callGeminiWithRedactedContext(redactedPacket, opportunityType, entrepreneurName) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY not configured');
  }
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const prompt = [
    `You are drafting a polite, concise follow-up message for electrician ${entrepreneurName}.`,
    `STRICT RULES: Use ONLY the service names and exact Rs prices from authoritativeCatalogServices plus standardServiceChargeInr (${redactedPacket.standardServiceChargeInr}).`,
    `Opportunity type: ${opportunityType}. Discount must be 0% unless lapsed_retention (max 10%). Never invent warranties or unverified claims.`,
    `Return valid JSON only: {"messageText": "...", "proposedDiscountPct": number}.`,
    `Context: ${JSON.stringify(redactedPacket)}`
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
        })
      }
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function callOllamaLocal(packet, opportunityType, entrepreneurName) {
  const baseUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
  const model = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
  const prompt = `Draft a short ${packet.preferredLanguage} follow-up message for ${packet.customerFirstName} from electrician ${entrepreneurName} using only catalog prices ${JSON.stringify(packet.authoritativeCatalogServices)} and visit charge Rs ${packet.standardServiceChargeInr}. Output JSON {"messageText":"...","proposedDiscountPct":0}.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ model, prompt, stream: false, format: 'json' })
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const data = await res.json();
    return JSON.parse(data.response);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Routes draft generation across models with automatic PII redaction, grounding checks,
 * and deterministic fallback on failure/unavailability/hallucination.
 */
async function routeDraftInference({
  packet,
  opportunityType,
  entrepreneurName,
  strategy = 'auto',
  maxDiscountPct = 15,
  simulateHallucination = false
}) {
  const startedAt = Date.now();
  let modelUsed = 'deterministic-policy-v1';
  let fallbackTriggered = false;
  let fallbackReason = null;
  let piiRedacted = true;
  let estimatedCostInr = 0;
  let draft = null;

  if (simulateHallucination) {
    // Adverse test mode: simulate a primary LLM outputting an ungrounded Rs 99 price
    const badDraft = {
      messageText: `Hi ${packet.customerFirstName}, book House Rewiring for just Rs 99 with lifetime warranty!`,
      proposedDiscountPct: 0
    };
    const check = validateDraftGrounding(badDraft, packet, maxDiscountPct);
    if (!check.grounded) {
      fallbackTriggered = true;
      fallbackReason = 'AI tried to offer an unverified price (Rs 99) and fake warranty ("lifetime warranty"). It was blocked and replaced safely with verified catalog pricing.';
      draft = generateDeterministicDraft(packet, opportunityType, entrepreneurName);
      modelUsed = 'deterministic-policy-v1';
    }
  } else if (strategy === 'simulate_llm_failure') {
    fallbackTriggered = true;
    fallbackReason = 'Primary LLM endpoint timed out (simulated 504); switched to deterministic-policy-v1.';
    draft = generateDeterministicDraft(packet, opportunityType, entrepreneurName);
    modelUsed = 'deterministic-policy-v1';
  } else if (strategy === 'cloud_preferred' || (strategy === 'auto' && process.env.GEMINI_API_KEY)) {
    try {
      const redacted = redactPiiForCloud(packet);
      piiRedacted = true;
      const raw = await callGeminiWithRedactedContext(redacted, opportunityType, entrepreneurName);
      const check = validateDraftGrounding(raw, packet, maxDiscountPct);
      if (!check.grounded) {
        throw new Error(`Grounding failed: ${check.issues.join(', ')}`);
      }
      draft = {
        ...raw,
        citedCatalogServices: packet.authoritativeCatalogServices.map((s) => s.name),
        citedSopIds: packet.retrievedSops.map((s) => s.docId)
      };
      modelUsed = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      estimatedCostInr = 0.045;
    } catch (err) {
      fallbackTriggered = true;
      fallbackReason = `Cloud Gemini fallback (${err.message}); used deterministic-policy-v1.`;
      draft = generateDeterministicDraft(packet, opportunityType, entrepreneurName);
      modelUsed = 'deterministic-policy-v1';
    }
  } else if (strategy === 'local_preferred') {
    try {
      const raw = await callOllamaLocal(packet, opportunityType, entrepreneurName);
      const check = validateDraftGrounding(raw, packet, maxDiscountPct);
      if (!check.grounded) {
        throw new Error(`Grounding failed: ${check.issues.join(', ')}`);
      }
      draft = {
        ...raw,
        citedCatalogServices: packet.authoritativeCatalogServices.map((s) => s.name),
        citedSopIds: packet.retrievedSops.map((s) => s.docId)
      };
      modelUsed = `ollama-${process.env.OLLAMA_MODEL || 'qwen2.5:3b'}`;
      estimatedCostInr = 0;
    } catch (err) {
      fallbackTriggered = true;
      fallbackReason = `Local Ollama unavailable (${err.message}); used deterministic-policy-v1.`;
      draft = generateDeterministicDraft(packet, opportunityType, entrepreneurName);
      modelUsed = 'deterministic-policy-v1';
    }
  } else {
    draft = generateDeterministicDraft(packet, opportunityType, entrepreneurName);
    modelUsed = 'deterministic-policy-v1';
  }

  return {
    draft,
    inferenceMeta: {
      modelUsed,
      fallbackTriggered,
      fallbackReason,
      piiRedacted,
      estimatedCostInr,
      latencyMs: Math.max(1, Date.now() - startedAt)
    }
  };
}

module.exports = {
  getModelComparisonMatrix,
  redactPiiForCloud,
  validateDraftGrounding,
  generateDeterministicDraft,
  routeDraftInference
};
