const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema({
  feedbackId: { type: String, required: true, unique: true },
  orderId: { type: String, default: null },
  customerId: { type: String, required: true },
  customerName: { type: String, required: true },
  workerId: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, required: true },
  sentimentTags: [{ type: String }],
  trustStatus: { type: String, enum: ['verified', 'disputed', 'outdated'], default: 'verified' },
  createdAtIso: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Feedback', FeedbackSchema);
