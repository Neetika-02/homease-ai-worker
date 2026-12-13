const mongoose = require('mongoose');

const EnquirySchema = new mongoose.Schema({
  enquiryId: { type: String, required: true, unique: true },
  customerId: { type: String, default: null },
  customerName: { type: String, required: true },
  phone: { type: String, default: '' },
  area: { type: String, default: '' },
  address: { type: String, default: '' },
  specialty: { type: String, required: true, default: 'electrician' },
  preferredLanguage: { type: String, enum: ['english', 'hinglish', 'hindi'], default: 'hinglish' },
  message: { type: String, required: true },
  requestedServiceNames: [{ type: String }],
  estimatedValue: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['new', 'unfollowed', 'followed_up', 'converted', 'stale', 'conflicting', 'missing_info'],
    default: 'unfollowed'
  },
  dnd: { type: Boolean, default: false },
  source: { type: String, default: 'whatsapp_enquiry' },
  trustMetadata: {
    verifiedPhone: { type: Boolean, default: true },
    notes: { type: String, default: '' },
    quotedLegacyPrice: { type: Number, default: null }
  },
  createdAtIso: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Enquiry', EnquirySchema);
