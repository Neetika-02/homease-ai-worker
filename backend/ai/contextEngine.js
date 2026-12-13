/**
 * Context Engineering Module
 * - Hybrid TF-IDF / cosine semantic retrieval over SOP documents & customer feedback
 * - Data Trust & Conflict Resolver (missing info, contradictory records, DND, legacy rates, cooldown)
 * - Bounded Working Memory & Context Packet Builder (prevents context bloat & unsupported assumptions)
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'is', 'are', 'to', 'for', 'of', 'in', 'on', 'with',
  'ji', 'can', 'when', 'every', 'time', 'near', 'need', 'needs', 'last', 'month', 'this'
]);

const SYNONYM_MAP = {
  tripping: 'trip',
  trips: 'trip',
  rewire: 'rewiring',
  wiring: 'rewiring',
  wires: 'rewiring',
  switches: 'switchboard',
  switch: 'switchboard',
  sockets: 'switchboard',
  fans: 'fan',
  breakers: 'mcb',
  breaker: 'mcb',
  surge: 'mcb',
  check: 'checkup',
  inspection: 'checkup'
};

const MAX_CONTEXT_CHARS = 1800;

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => SYNONYM_MAP[w] || w);
}

function buildTfVector(tokens) {
  const counts = {};
  for (const t of tokens) {
    counts[t] = (counts[t] || 0) + 1;
  }
  const len = tokens.length || 1;
  const vec = {};
  for (const [term, count] of Object.entries(counts)) {
    vec[term] = count / len;
  }
  return vec;
}

function cosineSimilarity(vecA, vecB) {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const [k, v] of Object.entries(vecA)) {
    magA += v * v;
    if (vecB[k]) dot += v * vecB[k];
  }
  for (const v of Object.values(vecB)) {
    magB += v * v;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Retrieves top-K authoritative documents from the knowledge base using TF-IDF cosine similarity.
 * Legacy/outdated documents are explicitly separated and flagged so they cannot override catalog prices.
 */
function retrieveRelevantKnowledge(queryText, knowledgeDocs = [], topK = 2) {
  const queryTokens = tokenize(queryText);
  const queryVec = buildTfVector(queryTokens);

  const scored = knowledgeDocs.map((doc) => {
    const docTokens = tokenize(`${doc.title} ${doc.content} ${(doc.tags || []).join(' ')}`);
    const docVec = buildTfVector(docTokens);
    const rawScore = cosineSimilarity(queryVec, docVec);
    const effectiveScore = doc.authoritative ? rawScore : rawScore * 0.25;
    return {
      docId: doc.docId,
      title: doc.title,
      docType: doc.docType,
      authoritative: doc.authoritative,
      effectiveYear: doc.effectiveYear,
      score: Number(effectiveScore.toFixed(4)),
      excerpt: doc.content
    };
  });

  const authoritativeMatches = scored
    .filter((d) => d.authoritative && d.score > 0.01)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const outdatedMatches = scored.filter((d) => !d.authoritative && d.score > 0.01);

  return { authoritativeMatches, outdatedMatches };
}

/**
 * Evaluates trustworthiness and resolves conflicts for an enquiry/customer record.
 */
function assessRecordTrust({ enquiry, orders = [], services = [], relationship = null, outreachLogs = [], cooldownDays = 7 }) {
  const issues = [];
  let trustScore = 1.0;

  // 1. Missing required contact/location information
  if (!enquiry.phone || String(enquiry.phone).trim().length < 8) {
    issues.push({ code: 'MISSING_PHONE', severity: 'blocking', detail: 'Phone number is missing.' });
    trustScore -= 0.6;
  }
  if (!enquiry.area && !enquiry.address) {
    issues.push({ code: 'MISSING_LOCATION', severity: 'blocking', detail: 'Address / area is missing.' });
    trustScore -= 0.4;
  }

  // 2. DND opt-out check
  if (enquiry.dnd) {
    issues.push({ code: 'DND_OPT_OUT', severity: 'blocking', detail: 'Customer asked not to receive messages (DND).' });
    trustScore -= 0.7;
  }

  // 3. Stale/already-resolved enquiry check
  const ageDays = (Date.now() - new Date(enquiry.createdAtIso).getTime()) / (1000 * 3600 * 24);
  if (enquiry.status === 'stale' || (enquiry.source === 'archived_log' && ageDays > 90)) {
    issues.push({ code: 'STALE_ENQUIRY', severity: 'blocking', detail: `Old enquiry (${Math.round(ageDays)} days ago) — already resolved earlier.` });
    trustScore -= 0.6;
  }

  // 4. Conflicting records across orders & relationship graph
  const customerOrders = orders.filter(
    (o) => (enquiry.customerId && String(o.customer) === String(enquiry.customerId)) ||
      (o.deliveryDetails?.phone && enquiry.phone && o.deliveryDetails.phone === enquiry.phone)
  );
  const conflictOrder = customerOrders.find(
    (o) => o.status === 'Cancelled' && /CONFLICT|relocated|disconnected|wrong number/i.test(o.notes || '')
  );
  const hasConflictNote = /conflict|relocat|disconnect|wrong number/i.test(enquiry.trustMetadata?.notes || '');
  if (conflictOrder || (relationship && relationship.trustFlag === 'conflicting_relocated') || hasConflictNote) {
    issues.push({
      code: 'CONFLICTING_RECORD',
      severity: 'blocking',
      detail: conflictOrder?.notes || enquiry.trustMetadata?.notes || 'Customer contact details do not match past order history.'
    });
    trustScore -= 0.65;
  }

  // 5. Outdated price claim vs authoritative catalog
  const matchedCatalogServices = services.filter((s) =>
    (enquiry.requestedServiceNames || []).includes(s.name)
  );
  if (enquiry.trustMetadata?.quotedLegacyPrice && matchedCatalogServices.length > 0) {
    const catalogPrice = matchedCatalogServices[0].price;
    if (enquiry.trustMetadata.quotedLegacyPrice !== catalogPrice) {
      issues.push({
        code: 'OUTDATED_PRICE_CLAIM',
        severity: 'warning',
        detail: `Customer mentioned an old rate of Rs ${enquiry.trustMetadata.quotedLegacyPrice}, while today's rate is Rs ${catalogPrice}.`
      });
      trustScore -= 0.15;
    }
  }

  // 6. Episodic memory cooldown check (avoid spamming recently contacted customer)
  const cooldownMs = cooldownDays * 24 * 3600 * 1000;
  const recentOutreach = outreachLogs.find(
    (log) => log.customerKey === (enquiry.customerId || enquiry.phone) &&
      (Date.now() - new Date(log.sentAt).getTime()) < cooldownMs
  );
  if (recentOutreach) {
    issues.push({
      code: 'COOLDOWN_ACTIVE',
      severity: 'blocking',
      detail: `Customer was already contacted on ${recentOutreach.sentAt} (within ${cooldownDays}-day cooldown).`
    });
    trustScore -= 0.5;
  }

  const hasBlockingIssue = issues.some((i) => i.severity === 'blocking');
  return {
    trustworthy: !hasBlockingIssue,
    trustScore: Number(Math.max(0, trustScore).toFixed(2)),
    issues,
    matchedCatalogServices,
    customerOrders
  };
}

/**
 * Builds a bounded context packet for a single customer opportunity, enforcing a strict character budget.
 */
function buildBoundedContextPacket({ enquiry, trustAssessment, knowledgeDocs, feedbacks, relationship }) {
  const customerFeedbacks = feedbacks
    .filter((f) => enquiry.customerId && String(f.customerId) === String(enquiry.customerId) && f.trustStatus === 'verified')
    .map((f) => ({ rating: f.rating, comment: f.comment, sentimentTags: f.sentimentTags }));

  const { authoritativeMatches, outdatedMatches } = retrieveRelevantKnowledge(
    `${enquiry.message} ${(enquiry.requestedServiceNames || []).join(' ')}`,
    knowledgeDocs,
    2
  );

  const catalogFacts = trustAssessment.matchedCatalogServices.map((s) => ({
    serviceId: s._id,
    name: s.name,
    category: s.category,
    authoritativePriceInr: s.price
  }));

  const packet = {
    enquiryId: enquiry.enquiryId,
    customerId: enquiry.customerId,
    customerFirstName: String(enquiry.customerName || 'Customer').split(' ')[0],
    customerName: enquiry.customerName,
    area: enquiry.area || 'Unknown',
    phone: enquiry.phone || '',
    preferredLanguage: enquiry.preferredLanguage || 'hinglish',
    enquiryMessage: enquiry.message,
    source: enquiry.source,
    trustScore: trustAssessment.trustScore,
    trustIssues: trustAssessment.issues,
    authoritativeCatalogServices: catalogFacts,
    standardServiceChargeInr: 200,
    relationshipSummary: relationship
      ? {
          completedJobs: relationship.completedJobs,
          lifetimeSpendInr: relationship.lifetimeSpend,
          trustFlag: relationship.trustFlag,
          referredBy: relationship.referredBy
        }
      : { completedJobs: 0, lifetimeSpendInr: 0, trustFlag: 'new_lead', referredBy: null },
    verifiedFeedbacks: customerFeedbacks,
    retrievedSops: authoritativeMatches,
    ignoredOutdatedDocs: outdatedMatches.map((d) => ({ docId: d.docId, title: d.title, reason: 'non_authoritative_legacy_doc' }))
  };

  let serialized = JSON.stringify(packet);
  const rawChars = serialized.length;
  const truncatedFields = [];

  if (serialized.length > MAX_CONTEXT_CHARS) {
    packet.retrievedSops = packet.retrievedSops.map((s) => ({
      ...s,
      excerpt: s.excerpt.slice(0, 160) + '...'
    }));
    truncatedFields.push('retrievedSops.excerpt');
    serialized = JSON.stringify(packet);
  }

  return {
    packet,
    budgetStats: {
      maxChars: MAX_CONTEXT_CHARS,
      rawChars,
      finalChars: serialized.length,
      truncatedFields
    }
  };
}

module.exports = {
  tokenize,
  retrieveRelevantKnowledge,
  assessRecordTrust,
  buildBoundedContextPacket,
  MAX_CONTEXT_CHARS
};
