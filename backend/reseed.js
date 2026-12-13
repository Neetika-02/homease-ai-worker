const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Service = require('./models/Service');

dotenv.config();

const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/homeease_ai_worker';

const defaultServices = [
  // Plumbing
  { name: 'Pipe Leakage Repair', category: 'plumbing', price: 250, description: 'Fixing water leaks in pipes, under sinks, or ceiling leakages.', image: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=400&q=80' },
  { name: 'Taps & Faucet Installation', category: 'plumbing', price: 150, description: 'Quick installation and alignment of kitchen, bathroom, and garden taps.', image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80' },
  { name: 'Complete Piping Installation', category: 'plumbing', price: 1500, description: 'Complete pipeline laying and bathroom plumbing setup.', image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=400&q=80' },
  
  // Electrical
  { name: 'Ceiling Fan Installation', category: 'electrical', price: 180, description: 'Safe installation and speed regulator connection for ceiling fans.', image: '/images/ceiling-fan.png' },
  { name: 'House Rewiring & Fixing', category: 'electrical', price: 2500, description: 'Complete checkup, fixing short-circuits, and replacement of old copper wires.', image: 'https://images.unsplash.com/photo-1455165814004-1126a7199f9b?auto=format&fit=crop&w=400&q=80' },
  { name: 'Switchboard Replacement', category: 'electrical', price: 120, description: 'Replacing broken switches, sockets, and installing smart boards.', image: '/images/switchboard.png' },

  // Carpentry
  { name: 'Sofa & Furniture Repair', category: 'carpentry', price: 400, description: 'Fixing broken wooden parts, replacing fabric support, and general alignment.', image: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80' },
  { name: 'Door & Window Installation', category: 'carpentry', price: 500, description: 'Hanging doors, locks installation, and fitting sliders.', image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=400&q=80' },
  { name: 'Modular Wardrobe Fitting', category: 'carpentry', price: 3000, description: 'Assembling and mounting customized wardrobes and shelves.', image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80' },

  // Appliance Repair
  { name: 'AC Servicing & Repair', category: 'appliance', price: 350, description: 'Cleaning filters, cooling gas checkup, and condenser coil washing.', image: 'https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=400&q=80' },
  { name: 'Washing Machine Fixing', category: 'appliance', price: 450, description: 'Solving noise issues, water draining errors, and motor replacement.', image: '/images/washing-machine.png' },

  // Pest Control
  { name: 'Bedbug & Cockroach Pest Control', category: 'pestcontrol', price: 600, description: 'Odourless spray treatment protecting your home for up to 6 months.', image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80' },

  // Cleaning
  { name: 'Deep Home Cleaning', category: 'cleaning', price: 1200, description: 'Complete vacuuming, kitchen scrubbing, bathroom sanitizing, and floor mopping.', image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80' },

  // Painting
  { name: 'Wall Interior Painting', category: 'painting', price: 2000, description: 'Premium emulsion wall coat with smooth finish, putty, and primer application.', image: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=400&q=80' }
];

async function seed() {
  try {
    await mongoose.connect(mongoURI);
    console.log('Connected to MongoDB for re-seeding...');
    await Service.deleteMany({});
    console.log('Cleared old services...');
    await Service.insertMany(defaultServices);
    console.log('Successfully re-seeded services with updated faucet image!');
    process.exit(0);
  } catch (err) {
    console.error('Error re-seeding:', err);
    process.exit(1);
  }
}

seed();
