import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { config } from '../configs/env.config';
import { logger } from '../configs/logger';
import { CityModel } from '../models/city.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import {
  applyRelationshipMigration,
  createMongoRelationshipAdapter,
  deserializeManifest,
  planRelationshipMigration,
  rollbackRelationshipMigration,
  serializeManifest,
} from '../services/relationship-migration.service';

interface ExplainStage {
  stage?: string;
  indexName?: string;
  inputStage?: ExplainStage;
  inputStages?: ExplainStage[];
}

function summarizePlanStages(stage: ExplainStage | undefined): string {
  if (!stage) return 'UNKNOWN';
  const name = stage.indexName ? `${stage.stage}(${stage.indexName})` : stage.stage || 'UNKNOWN';
  if (stage.inputStage) {
    return `${name} <- ${summarizePlanStages(stage.inputStage)}`;
  }
  if (stage.inputStages && stage.inputStages.length > 0) {
    return `${name} <- [${stage.inputStages.map((s) => summarizePlanStages(s)).join(', ')}]`;
  }
  return name;
}

async function reportQueryPlans(): Promise<void> {
  const sampleCity = await CityModel.findOne({}).lean();
  const sampleMall = await MallModel.findOne({}).lean();

  const checks: Array<{ label: string; explainPromise: Promise<unknown> }> = [
    {
      label: 'City list sorted by name',
      explainPromise: CityModel.find({}).sort({ name: 1 }).explain('executionStats'),
    },
    {
      label: 'City lookup by normalized alias',
      explainPromise: CityModel.find({
        normalizedAliases: /^gurgaon/,
        isActive: { $ne: false },
      }).explain('executionStats'),
    },
    {
      label: 'City lookup by name + state',
      explainPromise: CityModel.find({
        name: sampleCity?.name ?? 'Gurgaon',
        state: sampleCity?.state ?? 'Haryana',
      }).explain('executionStats'),
    },
    {
      label: 'Mall lookup by cityId + visible status sorted by name',
      explainPromise: MallModel.find({
        cityId: sampleCity?._id ?? new mongoose.Types.ObjectId(),
        status: { $in: ['ACTIVE', 'TEMPORARILY_CLOSED'] },
      })
        .sort({ name: 1, _id: 1 })
        .explain('executionStats'),
    },
    {
      label: 'Mall lookup by cityId sorted by name',
      explainPromise: MallModel.find({
        cityId: sampleCity?._id ?? new mongoose.Types.ObjectId(),
      })
        .sort({ name: 1 })
        .explain('executionStats'),
    },
    {
      label: 'Shop lookup by mallId sorted by name',
      explainPromise: ShopModel.find({
        mallId: sampleMall?._id ?? new mongoose.Types.ObjectId(),
      })
        .sort({ name: 1 })
        .explain('executionStats'),
    },
    {
      label: 'Shop lookup by mallId + floorCodes sorted by name',
      explainPromise: ShopModel.find({
        mallId: sampleMall?._id ?? new mongoose.Types.ObjectId(),
        floorCodes: 'L1',
      })
        .sort({ name: 1, _id: 1 })
        .explain('executionStats'),
    },
    {
      label: 'Shop lookup by mallId + offerings category/audience $elemMatch',
      explainPromise: ShopModel.find({
        mallId: sampleMall?._id ?? new mongoose.Types.ObjectId(),
        offerings: { $elemMatch: { categoryId: new mongoose.Types.ObjectId(), audiences: 'KIDS' } },
      }).explain('executionStats'),
    },
    {
      label: 'Shop lookup by mallId + floorNo sorted by name',
      explainPromise: ShopModel.find({
        mallId: sampleMall?._id ?? new mongoose.Types.ObjectId(),
        floorNo: 'L1',
      })
        .sort({ name: 1 })
        .explain('executionStats'),
    },
  ];

  logger.info('Checking query plans for canonical indexes...');
  for (const check of checks) {
    const result = (await check.explainPromise) as {
      queryPlanner?: { winningPlan?: ExplainStage };
    };
    const winning = summarizePlanStages(result.queryPlanner?.winningPlan);
    logger.info(`[Index Plan] ${check.label}: ${winning}`);
  }
}

function getArgValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) return undefined;
  return process.argv[index + 1];
}

async function run(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) {
    console.log(
      [
        'Usage: migrate-relationships [--dry-run] [--apply [--backup <path>]] [--rollback <path>] [--explain]',
        '  --dry-run   Inspect relationships and report planned updates, ambiguities, and unresolved links (default).',
        '  --apply     Write rollback manifest and apply idempotent backfill/normalization.',
        '  --rollback  Restore exact pre-migration fields from a rollback manifest.',
        '  --explain   Print MongoDB query plans for canonical City, Mall, and Shop indexes.',
      ].join('\n'),
    );
    return;
  }
  const apply = args.has('--apply');
  const rollbackPath = getArgValue('--rollback');
  const explain = args.has('--explain');
  const backupPath =
    getArgValue('--backup') ||
    path.resolve(process.cwd(), `relationship-rollback-${Date.now()}.json`);

  await mongoose.connect(config.mongoUri);
  const adapter = createMongoRelationshipAdapter();

  try {
    if (rollbackPath) {
      const resolvedPath = path.resolve(process.cwd(), rollbackPath);
      const manifest = deserializeManifest(fs.readFileSync(resolvedPath, 'utf-8'));
      const result = await rollbackRelationshipMigration(adapter, manifest);
      logger.info(`Rollback complete: ${JSON.stringify(result)}`);
    } else if (apply) {
      const result = await applyRelationshipMigration(adapter);
      if (result.manifest.operations.length > 0) {
        fs.writeFileSync(backupPath, serializeManifest(result.manifest), 'utf-8');
        logger.info(`Saved rollback manifest to ${backupPath}`);
      }
      logger.info(
        `Relationship migration applied: ${JSON.stringify({
          countsBefore: result.plan.counts,
          countsAfter: result.countsAfter,
          countsPreserved: result.countsPreserved,
          idempotentAfterApply: result.idempotentAfterApply,
          mallSummary: result.plan.mallSummary,
          shopSummary: result.plan.shopSummary,
          ambiguousCount: result.plan.ambiguousRecords.length,
          unresolvedCount: result.plan.unresolvedRecords.length,
        })}`,
      );
      if (result.plan.ambiguousRecords.length > 0) {
        logger.warn(`Ambiguous records: ${JSON.stringify(result.plan.ambiguousRecords)}`);
      }
      if (result.plan.unresolvedRecords.length > 0) {
        logger.warn(`Unresolved records: ${JSON.stringify(result.plan.unresolvedRecords)}`);
      }
    } else {
      const snapshot = await adapter.readSnapshot();
      const plan = planRelationshipMigration(snapshot);
      logger.info(
        `Relationship migration dry-run: ${JSON.stringify({
          counts: plan.counts,
          plannedOperations: plan.operations.length,
          mallSummary: plan.mallSummary,
          shopSummary: plan.shopSummary,
          ambiguousRecords: plan.ambiguousRecords,
          unresolvedRecords: plan.unresolvedRecords,
        })}`,
      );
    }

    if (explain) {
      await reportQueryPlans();
    }
  } finally {
    await mongoose.disconnect();
  }
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error('Relationship migration script failed:', error);
    process.exit(1);
  });
