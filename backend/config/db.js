const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

let isConnected = false;
let fallbackMode = false;

const getFallbackDir = () => {
  const dirName = process.env.AI_WORKER_DATA_DIR || 'data_ai_worker';
  const dirPath = path.isAbsolute(dirName) ? dirName : path.join(__dirname, '..', dirName);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
};

// Ensure default fallback directory exists
getFallbackDir();

const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/homeease_ai_worker';
  if (process.env.FORCE_JSON_DB === 'true') {
    isConnected = false;
    fallbackMode = true;
    console.log('FORCE_JSON_DB enabled. Using isolated JSON store:', getFallbackDir());
    return;
  }
  try {
    mongoose.set('strictQuery', false);
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 2000 // Try for 2 seconds
    });
    isConnected = true;
    fallbackMode = false;
    console.log(`MongoDB connected successfully (${mongoURI}).`);
  } catch (error) {
    console.error('MongoDB connection failed. Falling back to isolated local JSON database mode.');
    isConnected = false;
    fallbackMode = true;
  }
};

const getFallbackMode = () => fallbackMode;
const setFallbackMode = (val) => {
  fallbackMode = Boolean(val);
};

// Simple JSON-file DB operations for robust execution
const readJSON = (filename) => {
  const filePath = path.join(getFallbackDir(), `${filename}.json`);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify([], null, 2));
    return [];
  }
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data || '[]');
  } catch (e) {
    return [];
  }
};

const writeJSON = (filename, data) => {
  const filePath = path.join(getFallbackDir(), `${filename}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
};

module.exports = {
  connectDB,
  getFallbackMode,
  setFallbackMode,
  getFallbackDir,
  readJSON,
  writeJSON
};
