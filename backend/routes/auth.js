const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const User = require('../models/User');
const { getFallbackMode, readJSON, writeJSON } = require('../config/db');

// @route   POST api/auth/signup
// @desc    Register a user
router.post('/signup', async (req, res) => {
  const { name, email, password, role, specialty, phone } = req.body;

  try {
    const isFallback = getFallbackMode();
    const userRole = role || 'customer';
    const userSpecialty = userRole === 'worker' ? (specialty || 'plumber') : '';

    if (isFallback) {
      const users = readJSON('users');
      const userExists = users.some(u => u.email === email);
      if (userExists) {
        return res.status(400).json({ message: 'User already exists' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newUser = {
        _id: 'fake_usr_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15),
        name,
        email,
        password: hashedPassword,
        role: userRole,
        specialty: userSpecialty,
        phone: phone || '',
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      writeJSON('users', users);

      const payload = { user: { id: newUser._id, role: newUser.role } };
      jwt.sign(
        payload,
        process.env.JWT_SECRET || 'homeeasejwtsecrettoken',
        { expiresIn: 360000 },
        (err, token) => {
          if (err) throw err;
          res.json({ token, user: { id: newUser._id, name: newUser.name, email: newUser.email, role: newUser.role, specialty: newUser.specialty, phone: newUser.phone } });
        }
      );
    } else {
      let user = await User.findOne({ email });
      if (user) {
        return res.status(400).json({ message: 'User already exists' });
      }

      user = new User({
        name,
        email,
        password,
        role: userRole,
        specialty: userSpecialty,
        phone: phone || ''
      });

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);

      await user.save();

      const payload = { user: { id: user.id, role: user.role } };
      jwt.sign(
        payload,
        process.env.JWT_SECRET || 'homeeasejwtsecrettoken',
        { expiresIn: 360000 },
        (err, token) => {
          if (err) throw err;
          res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, specialty: user.specialty, phone: user.phone } });
        }
      );
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const isFallback = getFallbackMode();

    if (isFallback) {
      const users = readJSON('users');
      const user = users.find(u => u.email === email);
      if (!user) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const payload = { user: { id: user._id, role: user.role } };
      jwt.sign(
        payload,
        process.env.JWT_SECRET || 'homeeasejwtsecrettoken',
        { expiresIn: 360000 },
        (err, token) => {
          if (err) throw err;
          res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role, specialty: user.specialty, phone: user.phone || '' } });
    }
  );
} else {
  let user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  const payload = { user: { id: user.id, role: user.role } };
  jwt.sign(
    payload,
    process.env.JWT_SECRET || 'homeeasejwtsecrettoken',
    { expiresIn: 360000 },
    (err, token) => {
      if (err) throw err;
      res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, specialty: user.specialty, phone: user.phone || '' } });
    }
  );
}
} catch (err) {
console.error(err.message);
res.status(500).send('Server error');
}
});

// @route   GET api/auth/user
// @desc    Get logged in user
router.get('/user', auth, async (req, res) => {
try {
const isFallback = getFallbackMode();

if (isFallback) {
  const users = readJSON('users');
  const user = users.find(u => u._id === req.user.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, specialty: user.specialty, phone: user.phone || '' });
} else {
  const user = await User.findById(req.user.id).select('-password');
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  res.json(user);
}
} catch (err) {
console.error(err.message);
res.status(500).send('Server error');
}
});

// @route   PUT api/auth/user
// @desc    Update user profile details
router.put('/user', auth, async (req, res) => {
const { name, phone, password } = req.body;

try {
const isFallback = getFallbackMode();
const userId = req.user.id;

if (isFallback) {
  const users = readJSON('users');
  const userIndex = users.findIndex(u => u._id === userId);
  if (userIndex === -1) {
    return res.status(404).json({ message: 'User not found' });
  }

  const user = users[userIndex];
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (password) {
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
  }

  users[userIndex] = user;
  writeJSON('users', users);

  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, specialty: user.specialty, phone: user.phone || '' });
} else {
  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (password) {
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
  }

  await user.save();

  res.json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    specialty: user.specialty,
    phone: user.phone || ''
  });
}
} catch (err) {
console.error(err.message);
res.status(500).send('Server error');
}
});

module.exports = router;
