import mongoose from 'mongoose';
import { config } from '../configs/env.config';
import { logger } from '../configs/logger';
import { seedCatalogFixtures } from '../fixtures/gurgaon.fixtures';

async function run() {
  const args = new Set(process.argv.slice(2));
  const reset = args.has('--reset');
  const force = args.has('--force');

  try {
    logger.info(`Connecting to MongoDB for Gurgaon catalog fixture seed (reset=${reset})...`);
    await mongoose.connect(config.mongoUri);

    const summary = await seedCatalogFixtures({ reset, force });
    logger.info(
      `Fixture seed completed: categoriesTouched=${summary.categoriesTouched}, cities=${summary.citiesUpserted}, brands=${summary.brandsUpserted}, malls=${summary.mallsUpserted}, shops=${summary.shopsUpserted}`,
    );

    await mongoose.disconnect();
    process.exit(0);
  } catch (err: unknown) {
    logger.error('Failed to seed Gurgaon catalog fixtures:', err);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(1);
  }
}

run();
