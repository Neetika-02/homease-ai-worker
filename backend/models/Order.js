const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  services: [{
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    name: String,
    price: Number,
    category: String
  }],
  deliveryDetails: {
    firstName: String,
    lastName: String,
    email: String,
    city: String,
    address: String,
    state: String,
    zipCode: String,
    phone: String,
    altPhone: String,
    serviceDate: String
  },
  subtotal: { type: Number, required: true },
  serviceCharges: { type: Number, default: 200 },
  total: { type: Number, required: true },
  paymentId: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled'], default: 'Pending' }
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
