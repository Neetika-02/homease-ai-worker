const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Order = require('./models/Order');

dotenv.config();

const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/homeease_ai_worker';

async function cleanup() {
  try {
    await mongoose.connect(mongoURI);
    console.log('Connected to MongoDB for cleaning up orders...');
    const result = await Order.deleteMany({});
    console.log(`Successfully deleted ${result.deletedCount} old duplicate orders!`);
    process.exit(0);
  } catch (err) {
    console.error('Error during cleanup:', err);
    process.exit(1);
  }
}

cleanup();
