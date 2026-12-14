import mongoose, { Document, Schema } from 'mongoose';
import {
  AuditAction,
  AuditEntityType,
  AuditLogDTO,
  USER_ROLES,
  UserRole,
} from '@mallcity/shared';

export interface AuditLogDocument extends Document {
  entityType: AuditEntityType;
  entityId: string;
  entityName?: string;
  action: AuditAction;
  actorId?: string;
  actorEmail?: string;
  actorRole?: UserRole;
  summary: string;
  changes?: Record<string, { before?: unknown; after?: unknown }>;
  createdAt: Date;
}

const AUDIT_ENTITY_TYPES: readonly AuditEntityType[] = [
  'City',
  'Mall',
  'Category',
  'Brand',
  'Shop',
  'Import',
  'User',
];

const AUDIT_ACTIONS: readonly AuditAction[] = [
  'CREATE',
  'UPDATE',
  'ARCHIVE',
  'RESTORE',
  'PUBLISH',
  'TEMP_CLOSE',
  'REOPEN',
  'MOVE',
  'IMPORT_COMMIT',
  'CATEGORY_RETIRE',
];

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    entityType: {
      type: String,
      enum: AUDIT_ENTITY_TYPES,
      required: true,
      index: true,
    },
    entityId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityName: {
      type: String,
      trim: true,
    },
    action: {
      type: String,
      enum: AUDIT_ACTIONS,
      required: true,
      index: true,
    },
    actorId: {
      type: String,
      trim: true,
    },
    actorEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    actorRole: {
      type: String,
      enum: Object.values(USER_ROLES),
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    changes: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>): AuditLogDTO => {
        const { _id, __v, ...rest } = ret;
        return {
          ...(rest as Omit<AuditLogDTO, 'id'>),
          id: _id ? String(_id) : undefined,
        };
      },
    },
  },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLogModel = mongoose.model<AuditLogDocument>('AuditLog', auditLogSchema);
