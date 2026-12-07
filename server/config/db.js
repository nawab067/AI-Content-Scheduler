const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas using Mongoose.
 * Supports MONGO_URI (standard) or MONGOAPI (legacy env key).
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGOAPI;

  if (!mongoUri) {
    throw new Error('Missing MongoDB connection string. Set MONGO_URI in server/.env');
  }

  const conn = await mongoose.connect(mongoUri, {
    dbName: process.env.MONGO_DB_NAME || 'ai_content_scheduler',
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`);
  return conn;
};

module.exports = connectDB;
