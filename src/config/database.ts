import mongoose from 'mongoose';
import { logger } from './logger';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Use environment variables for sensitive data
const MONGODB_USERNAME = process.env.MONGODB_USERNAME || 'tpiyush';
const MONGODB_PASSWORD = process.env.MONGODB_PASSWORD || '1zZvded2kCOVaIn4'; // Replace with env var in production
const MONGODB_CLUSTER = process.env.MONGODB_CLUSTER || 'cluster0.q4rajfx.mongodb.net';
const MONGODB_DATABASE = process.env.MONGODB_DATABASE || 'webhook_db';

// SRV connection string (recommended for Atlas)
const MONGODB_URI = `mongodb+srv://${MONGODB_USERNAME}:${MONGODB_PASSWORD}@${MONGODB_CLUSTER}/${MONGODB_DATABASE}?retryWrites=true&w=majority&appName=Cluster0`;

// Minimal connection attempt log
logger.info('Connecting to MongoDB');

export const connectToDatabase = async (): Promise<boolean> => {
  try {
    // Set Mongoose options
    mongoose.set('strictQuery', false);

    // Connect to MongoDB with modern options
    await mongoose.connect(MONGODB_URI, {
      serverApi: { version: '1', strict: true, deprecationErrors: true }, // Stable API
      maxPoolSize: 10, // Limit connection pool size
      connectTimeoutMS: 10000, // Timeout after 10 seconds
      socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
    });

    logger.info('MongoDB connected');

    // Verify the webhook_data collection exists
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    const collections = await db.listCollections().toArray();
    const collectionExists = collections.some((col) => col.name === 'webhook_data');
    if (!collectionExists) {
      logger.warn('webhook_data collection not found');
    }

    // Handle connection errors
    mongoose.connection.on('error', (error) => {
      logger.error('MongoDB connection error:', error);
    });

    // Handle disconnection
    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
      // Optional: Implement reconnection logic
      setTimeout(async () => {
        try {
          await mongoose.connect(MONGODB_URI);
          logger.info('MongoDB reconnected');
        } catch (err) {
        logger.error('MongoDB reconnection failed:', err);
        }
      }, 5000); // Retry after 5 seconds
    });

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      try {
        await mongoose.connection.close();
        logger.info('MongoDB connection closed');
        process.exit(0);
      } catch (error) {
        logger.error('Error closing MongoDB connection:', error);
        process.exit(1);
      }
    });

    return true;
  } catch (error) {
    logger.error('Failed to connect to MongoDB:', error);
    logger.warn('Application will continue without database functionality');
    return false;
  }
};
