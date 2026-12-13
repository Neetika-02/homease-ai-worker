const mongoose = require('mongoose');

const AiStateBucketSchema = new mongoose.Schema({
  bucketKey: { type: String, required: true, unique: true },
  items: [{ type: mongoose.Schema.Types.Mixed }]
}, { timestamps: true });

module.exports = mongoose.model('AiStateBucket', AiStateBucketSchema);
