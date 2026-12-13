const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Order = require('../models/Order');
const User = require('../models/User');
const { getFallbackMode, readJSON, writeJSON } = require('../config/db');

// Map service category to worker specialty
const categoryToSpecialty = {
  'plumbing': 'plumber',
  'electrical': 'electrician',
  'carpentry': 'carpenter',
  'appliance': 'appliance',
  'pestcontrol': 'pestcontrol',
  'cleaning': 'cleaning',
  'painting': 'painting'
};

// @route   POST api/orders
// @desc    Create a new order/booking
router.post('/', auth, async (req, res) => {
  const { services, deliveryDetails, subtotal, serviceCharges, total, paymentId } = req.body;

  try {
    const isFallback = getFallbackMode();
    const customerId = req.user.id;

    // Group services by target worker specialty
    const grouped = {};
    services.forEach(s => {
      const specialty = categoryToSpecialty[s.category] || 'plumber';
      if (!grouped[specialty]) {
        grouped[specialty] = [];
      }
      grouped[specialty].push(s);
    });

    const specialtiesList = Object.keys(grouped);
    const count = specialtiesList.length;
    const splitCharges = count > 0 ? parseFloat(serviceCharges) / count : 0;

    const createdOrders = [];

    if (isFallback) {
      const orders = readJSON('orders');
      const users = readJSON('users');

      for (const specialty of specialtiesList) {
        const groupServices = grouped[specialty];
        const groupSubtotal = groupServices.reduce((sum, s) => sum + s.price, 0);
        const groupTotal = groupSubtotal + splitCharges;

        // Find worker with matching specialty
        const workers = users.filter(u => u.role === 'worker' && u.specialty === specialty);
        const assignedWorker = workers.length > 0 ? workers[0]._id : null;

        const newOrder = {
          _id: 'order_fake_' + Math.random().toString(36).substring(2, 15),
          customer: customerId,
          worker: assignedWorker,
          services: groupServices.map((s, index) => ({
            _id: s._id || `s_${index}`,
            serviceId: s._id,
            name: s.name,
            price: s.price,
            category: s.category
          })),
          deliveryDetails,
          subtotal: groupSubtotal,
          serviceCharges: splitCharges,
          total: groupTotal,
          paymentId,
          status: 'Pending',
          createdAt: new Date().toISOString()
        };

        orders.push(newOrder);
        createdOrders.push(newOrder);
      }

      writeJSON('orders', orders);
      res.json(createdOrders[0]); // Return the first one, or the full list (frontend handles response.ok)
    } else {
      for (const specialty of specialtiesList) {
        const groupServices = grouped[specialty];
        const groupSubtotal = groupServices.reduce((sum, s) => sum + s.price, 0);
        const groupTotal = groupSubtotal + splitCharges;

        // Find worker with matching specialty
        const workers = await User.find({ role: 'worker', specialty: specialty });
        const assignedWorker = workers.length > 0 ? workers[0]._id : null;

        const newOrder = new Order({
          customer: customerId,
          worker: assignedWorker,
          services: groupServices.map(s => ({
            serviceId: s._id,
            name: s.name,
            price: s.price,
            category: s.category
          })),
          deliveryDetails,
          subtotal: groupSubtotal,
          serviceCharges: splitCharges,
          total: groupTotal,
          paymentId,
          status: 'Pending'
        });

        await newOrder.save();
        createdOrders.push(newOrder);
      }

      res.json(createdOrders[0]);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/orders/customer
// @desc    Get logged in customer's orders
router.get('/customer', auth, async (req, res) => {
  try {
    const isFallback = getFallbackMode();
    const customerId = req.user.id;

    if (isFallback) {
      const orders = readJSON('orders');
      const users = readJSON('users');
      
      // Filter customer orders
      const customerOrders = orders.filter(o => o.customer === customerId);

      // Join worker info
      const ordersWithWorkers = customerOrders.map(order => {
        const workerInfo = users.find(u => u._id === order.worker);
        return {
          ...order,
          worker: workerInfo ? { id: workerInfo._id, name: workerInfo.name, email: workerInfo.email, specialty: workerInfo.specialty } : null
        };
      });

      res.json(ordersWithWorkers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } else {
      const orders = await Order.find({ customer: customerId })
        .populate('worker', 'name email specialty')
        .sort({ createdAt: -1 });
      res.json(orders);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/orders/worker
// @desc    Get orders relevant for the logged in worker
router.get('/worker', auth, async (req, res) => {
  try {
    const isFallback = getFallbackMode();
    const workerId = req.user.id;

    if (isFallback) {
      const orders = readJSON('orders');
      const users = readJSON('users');
      const workerUser = users.find(u => u._id === workerId);

      if (!workerUser || workerUser.role !== 'worker') {
        return res.status(403).json({ message: 'Access denied: not a worker' });
      }

      const specialty = workerUser.specialty;

      // Worker should see:
      // 1. Orders assigned to them.
      // 2. Orders that are unassigned (worker == null) but have services matching their specialty
      const workerOrders = orders.filter(order => {
        const isAssignedToMe = order.worker === workerId;
        const isUnassigned = !order.worker;
        const matchesSpecialty = order.services.some(s => categoryToSpecialty[s.category] === specialty);
        return isAssignedToMe || (isUnassigned && matchesSpecialty);
      });

      // Join customer info
      const ordersWithCustomers = workerOrders.map(order => {
        const customerInfo = users.find(u => u._id === order.customer);
        return {
          ...order,
          customer: customerInfo ? { id: customerInfo._id, name: customerInfo.name, email: customerInfo.email } : null
        };
      });

      res.json(ordersWithCustomers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } else {
      const workerUser = await User.findById(workerId);
      if (!workerUser || workerUser.role !== 'worker') {
        return res.status(403).json({ message: 'Access denied: not a worker' });
      }

      const specialty = workerUser.specialty;

      // Find primary categories corresponding to specialty
      const categories = Object.keys(categoryToSpecialty).filter(cat => categoryToSpecialty[cat] === specialty);

      const orders = await Order.find({
        $or: [
          { worker: workerId },
          { 
            worker: null,
            'services.category': { $in: categories }
          }
        ]
      })
      .populate('customer', 'name email')
      .sort({ createdAt: -1 });

      res.json(orders);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/orders/:id/status
// @desc    Update order status / Accept job
router.put('/:id/status', auth, async (req, res) => {
  const { status } = req.body;
  const orderId = req.params.id;

  try {
    const isFallback = getFallbackMode();
    const userId = req.user.id;
    const userRole = req.user.role;

    if (userRole !== 'worker') {
      return res.status(403).json({ message: 'Only workers can update order status' });
    }

    if (isFallback) {
      const orders = readJSON('orders');
      const users = readJSON('users');
      const orderIndex = orders.findIndex(o => o._id === orderId);

      if (orderIndex === -1) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const order = orders[orderIndex];

      // If status is being updated, verify worker assignment
      if (!order.worker) {
        order.worker = userId; // Auto-assign to worker who accepted
      } else if (order.worker !== userId) {
        return res.status(403).json({ message: 'This job is assigned to another worker' });
      }

      order.status = status;
      orders[orderIndex] = order;
      writeJSON('orders', orders);

      const customerInfo = users.find(u => u._id === order.customer);
      res.json({
        ...order,
        customer: customerInfo ? { id: customerInfo._id, name: customerInfo.name, email: customerInfo.email } : null
      });
    } else {
      let order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }

      if (!order.worker) {
        order.worker = userId;
      } else if (order.worker.toString() !== userId) {
        return res.status(403).json({ message: 'This job is assigned to another worker' });
      }

      order.status = status;
      await order.save();

      order = await Order.findById(orderId).populate('customer', 'name email');
      res.json(order);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   DELETE api/orders/:id
// @desc    Cancel/Delete a booking
router.delete('/:id', auth, async (req, res) => {
  const orderId = req.params.id;

  try {
    const isFallback = getFallbackMode();
    const userId = req.user.id;

    if (isFallback) {
      const orders = readJSON('orders');
      const orderIndex = orders.findIndex(o => o._id === orderId);

      if (orderIndex === -1) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const order = orders[orderIndex];

      if (order.customer !== userId) {
        return res.status(401).json({ message: 'User not authorized to cancel this order' });
      }

      if (order.status !== 'Pending') {
        return res.status(400).json({ message: 'Cannot cancel an order that is already in progress or completed' });
      }

      orders.splice(orderIndex, 1);
      writeJSON('orders', orders);

      res.json({ message: 'Order cancelled/deleted successfully' });
    } else {
      const order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }

      if (order.customer.toString() !== userId) {
        return res.status(401).json({ message: 'User not authorized to cancel this order' });
      }

      if (order.status !== 'Pending') {
        return res.status(400).json({ message: 'Cannot cancel an order that is already in progress or completed' });
      }

      await Order.findByIdAndDelete(orderId);
      res.json({ message: 'Order cancelled/deleted successfully' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
