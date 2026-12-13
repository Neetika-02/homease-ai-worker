const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Service = require('../models/Service');
const { getFallbackMode, readJSON, writeJSON } = require('../config/db');

// Sample services data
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

// @route   GET api/services
// @desc    Get all services
router.get('/', async (req, res) => {
  try {
    const isFallback = getFallbackMode();
    if (isFallback) {
      let services = readJSON('services');
      if (services.length === 0) {
        // Auto-seed in fallback mode if empty
        services = defaultServices.map((s, idx) => ({ ...s, _id: `service_fake_${idx + 1}` }));
        writeJSON('services', services);
      }
      res.json(services);
    } else {
      let services = await Service.find();
      if (services.length === 0) {
        // Auto-seed in mongoose mode if empty
        await Service.insertMany(defaultServices);
        services = await Service.find();
      }
      res.json(services);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/services/seed
// @desc    Seed default services
router.post('/seed', async (req, res) => {
  try {
    const isFallback = getFallbackMode();
    if (isFallback) {
      const seeded = defaultServices.map((s, idx) => ({ ...s, _id: `service_fake_${idx + 1}` }));
      writeJSON('services', seeded);
      res.json({ message: 'Services seeded successfully (local fallback)', services: seeded });
    } else {
      await Service.deleteMany({});
      const seeded = await Service.insertMany(defaultServices);
      res.json({ message: 'Services seeded successfully (MongoDB)', services: seeded });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/services
// @desc    Add a new service
router.post('/', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied: Admin only' });
  }

  const { name, category, price, description, image } = req.body;

  try {
    const isFallback = getFallbackMode();

    if (isFallback) {
      const services = readJSON('services');
      const newService = {
        _id: 'service_fake_' + Math.random().toString(36).substring(2, 15),
        name,
        category,
        price: parseFloat(price),
        description,
        image: image || ''
      };

      services.push(newService);
      writeJSON('services', services);
      res.json(newService);
    } else {
      const newService = new Service({
        name,
        category,
        price: parseFloat(price),
        description,
        image: image || ''
      });

      await newService.save();
      res.json(newService);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/services/:id
// @desc    Update a service
router.put('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied: Admin only' });
  }

  const { name, category, price, description, image } = req.body;
  const serviceId = req.params.id;

  try {
    const isFallback = getFallbackMode();

    if (isFallback) {
      const services = readJSON('services');
      const serviceIdx = services.findIndex(s => s._id === serviceId);
      if (serviceIdx === -1) {
        return res.status(404).json({ message: 'Service not found' });
      }

      if (name) services[serviceIdx].name = name;
      if (category) services[serviceIdx].category = category;
      if (price !== undefined) services[serviceIdx].price = parseFloat(price);
      if (description) services[serviceIdx].description = description;
      if (image !== undefined) services[serviceIdx].image = image;

      writeJSON('services', services);
      res.json(services[serviceIdx]);
    } else {
      let service = await Service.findById(serviceId);
      if (!service) {
        return res.status(404).json({ message: 'Service not found' });
      }

      if (name) service.name = name;
      if (category) service.category = category;
      if (price !== undefined) service.price = parseFloat(price);
      if (description) service.description = description;
      if (image !== undefined) service.image = image;

      await service.save();
      res.json(service);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   DELETE api/services/:id
// @desc    Delete a service
router.delete('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied: Admin only' });
  }

  const serviceId = req.params.id;

  try {
    const isFallback = getFallbackMode();

    if (isFallback) {
      const services = readJSON('services');
      const serviceIdx = services.findIndex(s => s._id === serviceId);
      if (serviceIdx === -1) {
        return res.status(404).json({ message: 'Service not found' });
      }

      services.splice(serviceIdx, 1);
      writeJSON('services', services);
      res.json({ message: 'Service deleted successfully' });
    } else {
      const service = await Service.findById(serviceId);
      if (!service) {
        return res.status(404).json({ message: 'Service not found' });
      }

      await Service.findByIdAndDelete(serviceId);
      res.json({ message: 'Service deleted successfully' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
