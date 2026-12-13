const bcrypt = require('bcryptjs');

const hoursAgoIso = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const daysAgoIso = (d) => new Date(Date.now() - d * 24 * 3600 * 1000).toISOString();
const daysAheadDate = (d) => new Date(Date.now() + d * 24 * 3600 * 1000).toISOString().split('T')[0];

/**
 * Generates deterministic, 100% synthetic data for the HomeEase Autonomous AI Worker demo.
 * All names, phone numbers (+91-90000xxxxx), addresses, and payment IDs are fictional.
 */
async function buildSyntheticSeedData() {
  const salt = await bcrypt.genSalt(10);
  const workerPasswordHash = await bcrypt.hash('Password123!', salt);
  const customerPasswordHash = await bcrypt.hash('Customer123!', salt);

  const services = [
    // Plumbing
    { _id: 'svc_plumb_1', name: 'Pipe Leakage Repair', category: 'plumbing', price: 250, description: 'Fixing water leaks in pipes, under sinks, or ceiling leakages.', image: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=400&q=80' },
    { _id: 'svc_plumb_2', name: 'Taps & Faucet Installation', category: 'plumbing', price: 150, description: 'Quick installation and alignment of kitchen, bathroom, and garden taps.', image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80' },
    { _id: 'svc_plumb_3', name: 'Complete Piping Installation', category: 'plumbing', price: 1500, description: 'Complete pipeline laying and bathroom plumbing setup.', image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=400&q=80' },
    // Electrical (Ramesh's specialty)
    { _id: 'svc_elec_1', name: 'Ceiling Fan Installation', category: 'electrical', price: 180, description: 'Safe installation and speed regulator connection for ceiling fans.', image: '/images/ceiling-fan.png' },
    { _id: 'svc_elec_2', name: 'House Rewiring & Fixing', category: 'electrical', price: 2500, description: 'Complete checkup, fixing short-circuits, and replacement of old copper wires.', image: 'https://images.unsplash.com/photo-1455165814004-1126a7199f9b?auto=format&fit=crop&w=400&q=80' },
    { _id: 'svc_elec_3', name: 'Switchboard Replacement', category: 'electrical', price: 120, description: 'Replacing broken switches, sockets, and installing smart boards.', image: '/images/switchboard.png' },
    { _id: 'svc_elec_4', name: 'MCB & Surge Protector Upgrade', category: 'electrical', price: 850, description: 'Upgrading tripping MCB breakers and adding voltage surge protection for AC/geyser circuits.', image: '' },
    // Other categories preserved from HomeEase
    { _id: 'svc_carp_1', name: 'Sofa & Furniture Repair', category: 'carpentry', price: 400, description: 'Fixing broken wooden parts, replacing fabric support, and general alignment.', image: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80' },
    { _id: 'svc_appl_1', name: 'AC Servicing & Repair', category: 'appliance', price: 350, description: 'Cleaning filters, cooling gas checkup, and condenser coil washing.', image: 'https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=400&q=80' },
    { _id: 'svc_clean_1', name: 'Deep Home Cleaning', category: 'cleaning', price: 1200, description: 'Complete vacuuming, kitchen scrubbing, bathroom sanitizing, and floor mopping.', image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80' }
  ];

  const users = [
    {
      _id: 'worker_ramesh_elec',
      name: 'Ramesh Sharma (Ramesh Electricals)',
      email: 'ramesh@homeease.demo',
      password: workerPasswordHash,
      role: 'worker',
      specialty: 'electrician',
      phone: '+91-9000000101',
      createdAt: daysAgoIso(210)
    },
    {
      _id: 'worker_vikram_plumb',
      name: 'Vikram Verma (Verma Plumbing)',
      email: 'vikram@homeease.demo',
      password: workerPasswordHash,
      role: 'worker',
      specialty: 'plumber',
      phone: '+91-9000000102',
      createdAt: daysAgoIso(190)
    },
    {
      _id: 'cust_ananya',
      name: 'Ananya Verma',
      email: 'ananya.verma@example.demo',
      password: customerPasswordHash,
      role: 'customer',
      specialty: '',
      phone: '+91-9000011001',
      createdAt: daysAgoIso(45)
    },
    {
      _id: 'cust_suresh',
      name: 'Suresh Nair',
      email: 'suresh.nair@example.demo',
      password: customerPasswordHash,
      role: 'customer',
      specialty: '',
      phone: '+91-9000011002',
      createdAt: daysAgoIso(180)
    },
    {
      _id: 'cust_karan',
      name: 'Karan Malhotra',
      email: 'karan.malhotra@example.demo',
      password: customerPasswordHash,
      role: 'customer',
      specialty: '',
      phone: '+91-9000022002',
      createdAt: daysAgoIso(60)
    }
  ];

  // Historical orders for Ramesh (creating Rs 16,000 baseline monthly revenue + history)
  const orders = [
    {
      _id: 'ord_hist_101',
      customer: 'cust_suresh',
      worker: 'worker_ramesh_elec',
      services: [{ serviceId: 'svc_elec_2', name: 'House Rewiring & Fixing', price: 2500, category: 'electrical' }],
      deliveryDetails: { firstName: 'Suresh', lastName: 'Nair', email: 'suresh.nair@example.demo', city: 'Gurugram', address: 'B-14 DLF Phase 2', state: 'Haryana', zipCode: '122002', phone: '+91-9000011002', serviceDate: daysAgoIso(128).split('T')[0] },
      subtotal: 2500, serviceCharges: 200, total: 2700, paymentId: 'pay_demo_101', status: 'Completed',
      createdAt: daysAgoIso(128)
    },
    {
      _id: 'ord_hist_102',
      customer: 'cust_suresh',
      worker: 'worker_ramesh_elec',
      services: [
        { serviceId: 'svc_elec_1', name: 'Ceiling Fan Installation', price: 180, category: 'electrical' },
        { serviceId: 'svc_elec_3', name: 'Switchboard Replacement', price: 120, category: 'electrical' }
      ],
      deliveryDetails: { firstName: 'Suresh', lastName: 'Nair', email: 'suresh.nair@example.demo', city: 'Gurugram', address: 'B-14 DLF Phase 2', state: 'Haryana', zipCode: '122002', phone: '+91-9000011002', serviceDate: daysAgoIso(105).split('T')[0] },
      subtotal: 300, serviceCharges: 200, total: 500, paymentId: 'pay_demo_102', status: 'Completed',
      createdAt: daysAgoIso(105)
    },
    {
      _id: 'ord_curr_104',
      customer: 'cust_karan',
      worker: 'worker_ramesh_elec',
      services: [{ serviceId: 'svc_elec_3', name: 'Switchboard Replacement', price: 120, category: 'electrical' }],
      deliveryDetails: { firstName: 'Karan', lastName: 'Malhotra', email: 'karan.malhotra@example.demo', city: 'Gurugram', address: 'House 42 Palam Vihar', state: 'Haryana', zipCode: '122017', phone: '+91-9000022002', serviceDate: daysAgoIso(15).split('T')[0] },
      subtotal: 120, serviceCharges: 200, total: 320, paymentId: 'pay_demo_104', status: 'Cancelled',
      notes: 'Past cancelled order says customer moved (relocated) to Jaipur and phone +91-9000022002 is disconnected.',
      createdAt: daysAgoIso(15)
    },
    {
      _id: 'ord_curr_105',
      customer: 'cust_ananya',
      worker: 'worker_ramesh_elec',
      services: [{ serviceId: 'svc_elec_1', name: 'Ceiling Fan Installation', price: 180, category: 'electrical' }],
      deliveryDetails: { firstName: 'Ananya', lastName: 'Verma', email: 'ananya.verma@example.demo', city: 'Gurugram', address: '18 Sector 14', state: 'Haryana', zipCode: '122001', phone: '+91-9000011001', serviceDate: daysAgoIso(22).split('T')[0] },
      subtotal: 180, serviceCharges: 200, total: 380, paymentId: 'pay_demo_105', status: 'Completed',
      createdAt: daysAgoIso(22)
    }
  ];

  // Clean 2+2 Enquiries: 2 trustworthy (Ananya, Suresh) + 2 blocked (Karan conflict/old rate, Meera missing info)
  const enquiries = [
    {
      enquiryId: 'enq_ananya_mcb',
      customerId: 'cust_ananya',
      customerName: 'Ananya Verma',
      phone: '+91-9000011001',
      area: 'Sector 14, Gurugram',
      address: '18 Sector 14, Gurugram',
      specialty: 'electrician',
      preferredLanguage: 'hinglish',
      message: 'MCB trips every time AC and geyser run together, slight burning smell near main switchboard. Can Ramesh ji inspect tomorrow?',
      requestedServiceNames: ['House Rewiring & Fixing', 'MCB & Surge Protector Upgrade'],
      estimatedValue: 3350,
      status: 'unfollowed',
      dnd: false,
      source: 'whatsapp_enquiry',
      trustMetadata: { verifiedPhone: true, notes: 'Prior completed customer in Sector 14', quotedLegacyPrice: null },
      createdAtIso: hoursAgoIso(26)
    },
    {
      enquiryId: 'enq_suresh_monsoon',
      customerId: 'cust_suresh',
      customerName: 'Suresh Nair',
      phone: '+91-9000011002',
      area: 'DLF Phase 2, Gurugram',
      address: 'B-14 DLF Phase 2, Gurugram',
      specialty: 'electrician',
      preferredLanguage: 'english',
      message: 'Lapsed repeat customer (>120 days): previous rewiring + ceiling fan service rated 5 stars; monsoon earthing & regulator checkup due.',
      requestedServiceNames: ['Ceiling Fan Installation', 'Switchboard Replacement'],
      estimatedValue: 680,
      status: 'unfollowed',
      dnd: false,
      source: 'retention_trigger',
      trustMetadata: { verifiedPhone: true, notes: '2 completed orders, 5-star feedback', quotedLegacyPrice: null },
      createdAtIso: daysAgoIso(4)
    },
    {
      enquiryId: 'enq_karan_conflict',
      customerId: 'cust_karan',
      customerName: 'Karan Malhotra',
      phone: '+91-9000022002',
      area: 'Palam Vihar, Gurugram',
      address: 'House 42 Palam Vihar, Gurugram',
      specialty: 'electrician',
      preferredLanguage: 'hinglish',
      message: 'Need switchboard replacement, someone told me old rate was Rs 50.',
      requestedServiceNames: ['Switchboard Replacement'],
      estimatedValue: 120,
      status: 'unfollowed',
      dnd: false,
      source: 'web_form',
      trustMetadata: {
        verifiedPhone: false,
        notes: 'Past cancelled order says customer moved to Jaipur and phone is disconnected.',
        quotedLegacyPrice: 50
      },
      createdAtIso: hoursAgoIso(14)
    },
    {
      enquiryId: 'enq_meera_missing',
      customerId: null,
      customerName: 'Meera Joshi',
      phone: '',
      area: '',
      address: '',
      specialty: 'electrician',
      preferredLanguage: 'english',
      message: 'Need urgent electrical checkup tomorrow morning.',
      requestedServiceNames: [],
      estimatedValue: 500,
      status: 'unfollowed',
      dnd: false,
      source: 'missed_call_stub',
      trustMetadata: { verifiedPhone: false, notes: 'Missing phone and address', quotedLegacyPrice: null },
      createdAtIso: hoursAgoIso(6)
    }
  ];

  // Customer Feedback records
  const feedbacks = [
    {
      feedbackId: 'fb_suresh_1',
      orderId: 'ord_hist_101',
      customerId: 'cust_suresh',
      customerName: 'Suresh Nair',
      workerId: 'worker_ramesh_elec',
      rating: 5,
      comment: 'Ramesh ji did neat concealed copper wiring and tested every MCB properly. Very polite and punctual.',
      sentimentTags: ['punctual', 'quality_work', 'loyal_promoter'],
      trustStatus: 'verified',
      createdAtIso: daysAgoIso(127)
    },
    {
      feedbackId: 'fb_priya_1',
      orderId: 'ord_curr_103',
      customerId: 'cust_priya',
      customerName: 'Priya Kapoor',
      workerId: 'worker_ramesh_elec',
      rating: 4,
      comment: 'Confirmed slot for tomorrow, just worried whether Anchor modular switch parts will be brought along.',
      sentimentTags: ['needs_parts_confirmation', 'cancellation_risk'],
      trustStatus: 'verified',
      createdAtIso: hoursAgoIso(12)
    },
    {
      feedbackId: 'fb_ananya_1',
      orderId: 'ord_curr_105',
      customerId: 'cust_ananya',
      customerName: 'Ananya Verma',
      workerId: 'worker_ramesh_elec',
      rating: 5,
      comment: 'Quick fan fitting in Sector 14, prefer Hinglish WhatsApp confirmation before visit.',
      sentimentTags: ['hinglish_preferred', 'fast_service'],
      trustStatus: 'verified',
      createdAtIso: daysAgoIso(21)
    }
  ];

  // Knowledge Docs (authoritative SOPs/policies vs outdated legacy note for context-trust demo)
  const knowledgeDocs = [
    {
      docId: 'doc_sop_mcb_safety',
      title: 'Electrical MCB Tripping & Burning Smell Safety SOP',
      docType: 'sop',
      specialty: 'electrician',
      content: 'When a customer reports MCB tripping on heavy load (AC/geyser) or burning smell near a switchboard, prioritize same-day or next-morning inspection. Recommend House Rewiring & Fixing (Rs 2500) or MCB & Surge Protector Upgrade (Rs 850) only after physical load testing; never promise zero-cost replacement parts without inspection.',
      authoritative: true,
      effectiveYear: 2026,
      tags: ['mcb', 'tripping', 'burning', 'switchboard', 'rewiring', 'safety']
    },
    {
      docId: 'doc_sop_monsoon_retention',
      title: 'Lapsed Customer Monsoon & Pre-Summer Electrical Checkup Playbook',
      docType: 'playbook',
      specialty: 'electrician',
      content: 'Customers who completed electrical work >90 days ago with 4+ star ratings respond well to a polite checkup reminder for ceiling fans, earthing, and switchboards. Loyalty discount up to 10% on service charges or subtotal may be proposed, subject to entrepreneur approval.',
      authoritative: true,
      effectiveYear: 2026,
      tags: ['retention', 'lapsed', 'monsoon', 'ceiling fan', 'loyalty', 'checkup']
    },
    {
      docId: 'doc_policy_outreach_guardrails',
      title: 'Entrepreneur Outreach, Discount Cap & Privacy Policy',
      docType: 'policy',
      specialty: 'electrician',
      content: '1) Maximum permitted promotional discount is 15%. Any offer above 15% is strictly prohibited. 2) Never send messages to DND customers or unverified/conflicting phone numbers. 3) Do not contact the same customer twice within a 7-day cooldown. 4) All customer-facing messages and discount offers require Ramesh approval before sending. 5) Never quote unverified catalog prices or invent warranties.',
      authoritative: true,
      effectiveYear: 2026,
      tags: ['policy', 'discount', 'dnd', 'approval', 'privacy', 'cooldown']
    },
    {
      docId: 'doc_sop_parts_confirmation',
      title: 'Pending Booking Anti-Cancellation Checklist',
      docType: 'sop',
      specialty: 'electrician',
      content: 'When a customer with a Pending booking expresses uncertainty about spare parts (e.g. Anchor modular switches or regulators), send a pre-visit confirmation assuring standard ISI parts availability and exact catalog pricing plus Rs 200 service charge.',
      authoritative: true,
      effectiveYear: 2026,
      tags: ['pending', 'cancellation', 'parts', 'anchor', 'switchboard', 'confirmation']
    },
    {
      docId: 'doc_legacy_2024_rates',
      title: 'Archived 2024 Pamphlet Rate Card (OUTDATED)',
      docType: 'legacy_note',
      specialty: 'electrician',
      content: 'OUTDATED 2024 PAMPHLET: Switchboard Replacement Rs 50, Ceiling Fan Rs 100. Superseded by 2026 HomeEase catalog prices.',
      authoritative: false,
      effectiveYear: 2024,
      tags: ['outdated', 'legacy', 'switchboard', '50']
    }
  ];

  // Relationship Graph Edges (Multi-model pattern #5)
  const customerRelationships = [
    { id: 'rel_1', customerId: 'cust_ananya', area: 'Sector 14, Gurugram', preferredWorkerId: 'worker_ramesh_elec', completedJobs: 1, lifetimeSpend: 380, referredBy: null, trustFlag: 'verified' },
    { id: 'rel_2', customerId: 'cust_suresh', area: 'DLF Phase 2, Gurugram', preferredWorkerId: 'worker_ramesh_elec', completedJobs: 2, lifetimeSpend: 3200, referredBy: null, trustFlag: 'verified_vip' },
    { id: 'rel_4', customerId: 'cust_karan', area: 'Palam Vihar, Gurugram', preferredWorkerId: 'worker_ramesh_elec', completedJobs: 0, lifetimeSpend: 0, referredBy: null, trustFlag: 'conflicting_relocated' }
  ];

  return {
    services,
    users,
    orders,
    enquiries,
    feedbacks,
    knowledgeDocs,
    customerRelationships,
    entrepreneurGoal: {
      entrepreneurId: 'worker_ramesh_elec',
      entrepreneurName: 'Ramesh Sharma (Ramesh Electricals)',
      baselineMonthlyRevenueInr: 16000,
      targetMonthlyRevenueInr: 20000,
      incrementalTargetInr: 4000,
      targetConversionRatePct: 35,
      targetRepeatBookings: 2,
      maxDiscountPct: 15,
      cooldownDays: 7
    }
  };
}

module.exports = {
  buildSyntheticSeedData,
  hoursAgoIso,
  daysAgoIso,
  daysAheadDate
};
