import path from 'path';
import { config } from '../configs/env.config';
import { logger } from '../configs/logger';
import {
  createStorageAdapterFromConfig,
  migrateLegacyMedia,
  rollbackMigratedMedia,
} from '../services/storage.service';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const rollbackOnFailure = !args.includes('--no-rollback');
  const sourceDir = path.resolve(process.cwd(), 'uploads');
  const targetAdapter = createStorageAdapterFromConfig(config.storage);

  logger.info(
    `Running legacy media migration (provider=${targetAdapter.providerName}, dryRun=${dryRun}) from ${sourceDir}`,
  );
  const report = await migrateLegacyMedia({ sourceDir, targetAdapter, dryRun });

  if (!dryRun && report.failedKeys.length > 0 && rollbackOnFailure) {
    const rolledBack = await rollbackMigratedMedia({
      keys: report.migratedKeys,
      targetAdapter,
    });
    logger.error(
      `Migration encountered ${report.failedKeys.length} failed objects; rolled back ${rolledBack} newly uploaded keys.`,
    );
    process.exitCode = 1;
  }

  logger.info(`Media migration report: ${JSON.stringify(report)}`);
}

main().catch((err) => {
  logger.error(`Media migration failed: ${String(err)}`);
  process.exit(1);
});
