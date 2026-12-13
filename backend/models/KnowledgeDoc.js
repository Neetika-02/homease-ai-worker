const mongoose = require('mongoose');

const KnowledgeDocSchema = new mongoose.Schema({
  docId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  docType: { type: String, enum: ['sop', 'policy', 'pricing_rule', 'playbook', 'legacy_note'], default: 'sop' },
  specialty: { type: String, default: 'electrician' },
  content: { type: String, required: true },
  authoritative: { type: Boolean, default: true },
  effectiveYear: { type: Number, default: 2026 },
  tags: [{ type: String }]
}, { timestamps: true });

module.exports = mongoose.model('KnowledgeDoc', KnowledgeDocSchema);
