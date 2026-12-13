import mongoose from 'mongoose';
import { config } from './env.config';
import { logger } from './logger';

export const dbConnect = async (): Promise<void> => {
  try {
    if (!config.mongoUri) {
      logger.error('FATAL ERROR: MONGO_URI is not defined.');
      process.exit(1);
    }

    await mongoose.connect(config.mongoUri);
    logger.info('Database connection established successfully');
  } catch (error) {
    if (error instanceof Error && error.message.includes('querySrv ENOTFOUND')) {
      logger.error('MongoDB DNS lookup failed (querySrv ENOTFOUND). Check the Atlas cluster status and MONGO_URI in your shell or apps/api/.env. See README.md for troubleshooting.');
    } else {
      logger.error('Database connection error:', error);
    }
    process.exit(1);
  }
};
