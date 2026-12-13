const { getFallbackMode, readJSON, writeJSON } = require('../config/db');
const User = require('../models/User');
const Service = require('../models/Service');
const Order = require('../models/Order');
const Enquiry = require('../models/Enquiry');
const Feedback = require('../models/Feedback');
const KnowledgeDoc = require('../models/KnowledgeDoc');
const AgentRun = require('../models/AgentRun');
const ExecutionTrace = require('../models/ExecutionTrace');
const AiStateBucket = require('../models/AiStateBucket');
const { buildSyntheticSeedData } = require('./syntheticData');

const normalizeDoc = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (obj._id !== undefined) obj._id = String(obj._id);
  return obj;
};

/**
 * Unified Multi-Model Data Store supporting both isolated MongoDB (`homeease_ai_worker`)
 * and isolated local JSON persistence (`data_ai_worker/`) with identical semantics.
 */
async function getAll(collection) {
  if (getFallbackMode()) {
    return readJSON(collection);
  }
  switch (collection) {
    case 'users': return (await User.find().lean()).map(normalizeDoc);
    case 'services': return (await Service.find().lean()).map(normalizeDoc);
    case 'orders': return (await Order.find().lean()).map(normalizeDoc);
    case 'enquiries': return (await Enquiry.find().lean()).map(normalizeDoc);
    case 'feedbacks': return (await Feedback.find().lean()).map(normalizeDoc);
    case 'knowledge_docs': return (await KnowledgeDoc.find().lean()).map(normalizeDoc);
    case 'agent_runs': return (await AgentRun.find().lean()).map(normalizeDoc);
    case 'execution_traces': return (await ExecutionTrace.find().lean()).map(normalizeDoc);
    default: {
      const bucket = await AiStateBucket.findOne({ bucketKey: collection }).lean();
      return bucket?.items || [];
    }
  }
}

async function replaceCollection(collection, items) {
  if (getFallbackMode()) {
    writeJSON(collection, items);
    return items;
  }
  switch (collection) {
    case 'enquiries':
      await Enquiry.deleteMany({});
      if (items.length) await Enquiry.insertMany(items);
      return items;
    case 'feedbacks':
      await Feedback.deleteMany({});
      if (items.length) await Feedback.insertMany(items);
      return items;
    case 'knowledge_docs':
      await KnowledgeDoc.deleteMany({});
      if (items.length) await KnowledgeDoc.insertMany(items);
      return items;
    case 'agent_runs':
      await AgentRun.deleteMany({});
      if (items.length) await AgentRun.insertMany(items);
      return items;
    case 'execution_traces':
      await ExecutionTrace.deleteMany({});
      if (items.length) await ExecutionTrace.insertMany(items);
      return items;
    default:
      await AiStateBucket.findOneAndUpdate(
        { bucketKey: collection },
        { bucketKey: collection, items },
        { upsert: true, new: true }
      );
      return items;
  }
}

async function seedAiWorkerSandbox(forceReset = false) {
  const existingEnquiries = await getAll('enquiries');
  if (!forceReset && existingEnquiries.length > 0) {
    return { seeded: false, reason: 'Synthetic AI Worker dataset already present.' };
  }

  const seed = await buildSyntheticSeedData();

  if (getFallbackMode()) {
    writeJSON('services', seed.services);
    writeJSON('users', seed.users);
    writeJSON('orders', seed.orders);
    writeJSON('enquiries', seed.enquiries);
    writeJSON('feedbacks', seed.feedbacks);
    writeJSON('knowledge_docs', seed.knowledgeDocs);
    writeJSON('customer_relationships', seed.customerRelationships);
    writeJSON('entrepreneur_goals', [seed.entrepreneurGoal]);
    if (forceReset) {
      writeJSON('agent_runs', []);
      writeJSON('execution_traces', []);
      writeJSON('outreach_logs', []);
    }
  } else {
    // MongoDB mode (homeease_ai_worker DB only - never touches D:\HomeEase's `homeease` DB)
    const existingRamesh = await User.findOne({ email: 'ramesh@homeease.demo' });
    if (forceReset || !existingRamesh) {
      await Service.deleteMany({});
      const insertedServices = await Service.insertMany(
        seed.services.map(({ _id, ...rest }) => rest)
      );
      const svcIdByName = new Map(insertedServices.map((s) => [s.name, s._id]));

      // Preserve existing user _ids on reset so active JWT sessions stay valid
      const userIdByEmail = new Map();
      for (const u of seed.users) {
        const { _id, ...rest } = u;
        let dbUser = await User.findOne({ email: u.email });
        if (!dbUser) {
          dbUser = await User.create(rest);
        }
        userIdByEmail.set(u.email, dbUser._id);
      }
      const oldUserToMongoId = new Map(
        seed.users.map((u) => [u._id, String(userIdByEmail.get(u.email))])
      );

      await Order.deleteMany({});
      const rameshMongoId = userIdByEmail.get('ramesh@homeease.demo');
      for (const ord of seed.orders) {
        const mappedCust = seed.users.find((u) => u._id === ord.customer);
        const custMongoId = mappedCust ? userIdByEmail.get(mappedCust.email) : rameshMongoId;
        await Order.create({
          customer: custMongoId,
          worker: rameshMongoId,
          services: ord.services.map((s) => ({
            serviceId: svcIdByName.get(s.name),
            name: s.name,
            price: s.price,
            category: s.category
          })),
          deliveryDetails: ord.deliveryDetails,
          subtotal: ord.subtotal,
          serviceCharges: ord.serviceCharges,
          total: ord.total,
          paymentId: ord.paymentId,
          status: ord.status
        });
      }

      const mappedEnquiries = seed.enquiries.map((e) => ({
        ...e,
        customerId: e.customerId ? (oldUserToMongoId.get(e.customerId) || e.customerId) : null
      }));
      const mappedFeedbacks = seed.feedbacks.map((f) => ({
        ...f,
        customerId: oldUserToMongoId.get(f.customerId) || f.customerId,
        workerId: oldUserToMongoId.get(f.workerId) || f.workerId
      }));
      const mappedRelationships = seed.customerRelationships.map((r) => ({
        ...r,
        customerId: oldUserToMongoId.get(r.customerId) || r.customerId,
        preferredWorkerId: oldUserToMongoId.get(r.preferredWorkerId) || r.preferredWorkerId
      }));
      const mappedGoal = {
        ...seed.entrepreneurGoal,
        entrepreneurId: String(rameshMongoId)
      };

      await replaceCollection('enquiries', mappedEnquiries);
      await replaceCollection('feedbacks', mappedFeedbacks);
      await replaceCollection('knowledge_docs', seed.knowledgeDocs);
      await replaceCollection('customer_relationships', mappedRelationships);
      await replaceCollection('entrepreneur_goals', [mappedGoal]);
      if (forceReset) {
        await replaceCollection('agent_runs', []);
        await replaceCollection('execution_traces', []);
        await replaceCollection('outreach_logs', []);
      }
    }
  }

  return { seeded: true, database: getFallbackMode() ? 'json:data_ai_worker' : 'mongodb:homeease_ai_worker' };
}

async function saveAgentRun(run) {
  run.updatedAtIso = new Date().toISOString();
  if (getFallbackMode()) {
    const runs = readJSON('agent_runs');
    const idx = runs.findIndex((r) => r.runId === run.runId);
    if (idx >= 0) runs[idx] = run;
    else runs.unshift(run);
    writeJSON('agent_runs', runs);
    return run;
  }
  await AgentRun.findOneAndUpdate({ runId: run.runId }, run, { upsert: true, new: true });
  return run;
}

async function getAgentRun(runId) {
  if (getFallbackMode()) {
    const runs = readJSON('agent_runs');
    return runs.find((r) => r.runId === runId) || null;
  }
  return normalizeDoc(await AgentRun.findOne({ runId }).lean());
}

async function listAgentRuns(entrepreneurId) {
  const runs = await getAll('agent_runs');
  const filtered = entrepreneurId ? runs.filter((r) => r.entrepreneurId === entrepreneurId) : runs;
  return filtered.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
}

async function appendTrace(trace) {
  if (getFallbackMode()) {
    const traces = readJSON('execution_traces');
    traces.push(trace);
    writeJSON('execution_traces', traces);
    return trace;
  }
  await ExecutionTrace.create(trace);
  return trace;
}

async function getTracesForRun(runId) {
  if (getFallbackMode()) {
    const traces = readJSON('execution_traces');
    return traces.filter((t) => t.runId === runId);
  }
  return (await ExecutionTrace.find({ runId }).sort({ timestamp: 1 }).lean()).map(normalizeDoc);
}

async function getOutreachLogs() {
  return getAll('outreach_logs');
}

async function appendOutreachLog(entry) {
  const logs = await getAll('outreach_logs');
  const existing = logs.find((l) => l.idempotencyKey === entry.idempotencyKey);
  if (existing) return existing;
  logs.push(entry);
  await replaceCollection('outreach_logs', logs);
  return entry;
}

async function updateEnquiryStatus(enquiryId, status) {
  if (getFallbackMode()) {
    const enquiries = readJSON('enquiries');
    const idx = enquiries.findIndex((e) => e.enquiryId === enquiryId);
    if (idx >= 0) {
      enquiries[idx].status = status;
      writeJSON('enquiries', enquiries);
      return enquiries[idx];
    }
    return null;
  }
  return normalizeDoc(await Enquiry.findOneAndUpdate({ enquiryId }, { status }, { new: true }).lean());
}

async function recordConvertedOrder({ customerId, workerId, servicesList, customerDetails, paymentId, totalAmount, subtotalAmount, serviceCharges = 200 }) {
  if (getFallbackMode()) {
    const orders = readJSON('orders');
    const newOrder = {
      _id: 'ord_ai_' + Math.random().toString(36).substring(2, 10),
      customer: customerId || 'cust_walkin',
      worker: workerId,
      services: servicesList,
      deliveryDetails: customerDetails,
      subtotal: subtotalAmount,
      serviceCharges,
      total: totalAmount,
      paymentId,
      status: 'Accepted',
      attributedToAiWorker: true,
      createdAt: new Date().toISOString()
    };
    orders.push(newOrder);
    writeJSON('orders', orders);
    return newOrder;
  }
  const created = await Order.create({
    customer: customerId || workerId,
    worker: workerId,
    services: servicesList,
    deliveryDetails: customerDetails,
    subtotal: subtotalAmount,
    serviceCharges,
    total: totalAmount,
    paymentId,
    status: 'Accepted'
  });
  return normalizeDoc(created);
}

module.exports = {
  getAll,
  seedAiWorkerSandbox,
  saveAgentRun,
  getAgentRun,
  listAgentRuns,
  appendTrace,
  getTracesForRun,
  getOutreachLogs,
  appendOutreachLog,
  updateEnquiryStatus,
  recordConvertedOrder
};
