import { Schema, model, Document, Types } from 'mongoose';
import {
  AUDIENCE_CODES,
  AudienceCode,
  CATALOG_STATUSES,
  isValidSlug,
  normalizeFloorCode,
  normalizeSlug,
  ShopDTO,
  validateDatedExceptions,
  validateWeeklySchedule,
} from '@mallcity/shared';
import {
  contactSchema,
  datedExceptionSchema,
  verificationSchema,
  weekdayScheduleSchema,
} from './common.schemas';

export interface ShopOfferingDocument {
  categoryId: Types.ObjectId;
  categorySlug?: string;
  categoryName?: string;
  audiences: AudienceCode[];
}

export interface ShopDocument
  extends Document,
    Omit<ShopDTO, 'id' | '_id' | 'mallId' | 'brandId' | 'offerings'> {
  mallId?: Types.ObjectId;
  brandId?: Types.ObjectId;
  offerings: ShopOfferingDocument[];
}

const offeringSchema = new Schema<ShopOfferingDocument>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    categorySlug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    categoryName: {
      type: String,
      trim: true,
    },
    audiences: [
      {
        type: String,
        enum: [...AUDIENCE_CODES],
      },
    ],
  },
  { _id: false },
);

const shopSchema = new Schema<ShopDocument>(
  {
    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => !value || isValidSlug(value),
        message: 'Shop slug must contain lowercase letters, numbers, and hyphens only',
      },
    },
    city: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
    },
    mallName: {
      type: String,
      required: [true, 'Mall name is required'],
      trim: true,
    },
    mallId: {
      type: Schema.Types.ObjectId,
      ref: 'Mall',
    },
    brandId: {
      type: Schema.Types.ObjectId,
      ref: 'Brand',
    },
    externalKey: {
      type: String,
      trim: true,
    },
    shopNumber: {
      type: String,
      trim: true,
    },
    floorCodes: {
      type: [String],
      default: [],
    },
    zone: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    shopType: {
      type: String,
      required: [true, 'Shop category/type is required'],
      index: true,
    },
    offerings: {
      type: [offeringSchema],
      default: [],
    },
    cuisineIds: {
      type: [String],
      default: [],
    },
    floorNo: {
      type: String,
      required: [true, 'Floor number is required'],
      index: true,
    },
    shopImg: {
      type: String,
      required: [true, 'Shop image is required'],
    },
    images: {
      type: [String],
      default: [],
    },
    address: {
      type: String,
    },
    contactNumber: {
      type: String,
      trim: true,
    },
    contact: {
      type: contactSchema,
      default: undefined,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
    },
    status: {
      type: String,
      enum: Object.values(CATALOG_STATUSES),
      default: CATALOG_STATUSES.ACTIVE,
    },
    previousStatus: {
      type: String,
      enum: Object.values(CATALOG_STATUSES),
    },
    closureReason: {
      type: String,
      trim: true,
    },
    reopenAt: {
      type: Date,
    },
    verification: {
      type: verificationSchema,
      default: undefined,
    },
    hoursMode: {
      type: String,
      enum: ['INHERIT', 'OVERRIDE'],
      default: 'INHERIT',
    },
    openingHours: {
      type: [weekdayScheduleSchema],
      default: [],
    },
    exceptions: {
      type: [datedExceptionSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id ? String(ret._id) : '';
        if (ret.mallId) {
          ret.mallId = String(ret.mallId);
        }
        if (ret.brandId) {
          ret.brandId = String(ret.brandId);
        }
        if (Array.isArray(ret.offerings)) {
          ret.offerings = ret.offerings.map((item: Record<string, unknown>) => ({
            ...item,
            categoryId: item?.categoryId ? String(item.categoryId) : item?.categoryId,
          }));
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

shopSchema.pre('validate', function (next) {
  if (this.name) {
    const candidateSlug = this.slug ? normalizeSlug(this.slug) : normalizeSlug(this.name);
    if (!candidateSlug) {
      this.invalidate('slug', 'Unable to derive a valid slug from shop name');
    } else {
      this.slug = candidateSlug;
    }
  }

  if (this.isModified('floorNo') && !this.isModified('floorCodes') && this.floorNo) {
    const code = normalizeFloorCode(this.floorNo);
    this.floorCodes = code ? [code] : [];
  } else if (Array.isArray(this.floorCodes) && this.floorCodes.length > 0) {
    const normalized = Array.from(
      new Set(this.floorCodes.map((code) => normalizeFloorCode(code)).filter(Boolean)),
    );
    this.floorCodes = normalized;
    if (normalized.length > 0 && (!this.floorNo || this.isModified('floorCodes'))) {
      this.floorNo = normalized[0];
    }
  } else if (this.floorNo) {
    const code = normalizeFloorCode(this.floorNo);
    this.floorCodes = code ? [code] : [];
  }

  if (Array.isArray(this.offerings) && this.offerings.length > 0) {
    const merged = new Map<string, ShopOfferingDocument>();
    for (const off of this.offerings) {
      if (!off?.categoryId) continue;
      const key = String(off.categoryId);
      const validAudiences = Array.from(
        new Set(
          (off.audiences ?? []).filter((aud): aud is AudienceCode =>
            (AUDIENCE_CODES as readonly string[]).includes(aud),
          ),
        ),
      );
      const prev = merged.get(key);
      if (prev) {
        prev.audiences = Array.from(new Set([...prev.audiences, ...validAudiences]));
      } else {
        merged.set(key, {
          categoryId: off.categoryId,
          categorySlug: off.categorySlug,
          categoryName: off.categoryName,
          audiences: validAudiences,
        });
      }
    }
    this.offerings = Array.from(merged.values());
    if (!this.shopType && this.offerings[0]?.categoryName) {
      this.shopType = this.offerings[0].categoryName;
    }
  }

  if (Array.isArray(this.cuisineIds) && this.cuisineIds.length > 0) {
    this.cuisineIds = Array.from(
      new Set(this.cuisineIds.map((c) => normalizeSlug(c)).filter(Boolean)),
    );
  }

  if (Array.isArray(this.images) && this.images.length > 0) {
    const clean = this.images.map((item) => item.trim()).filter(Boolean);
    this.images = clean;
    if (clean.length > 0 && (!this.shopImg || (this.isModified('images') && !this.isModified('shopImg')))) {
      this.shopImg = clean[0];
    }
  } else if (this.shopImg) {
    this.images = [this.shopImg];
  }

  if (this.isModified('contactNumber') && !this.isModified('contact')) {
    if (this.contactNumber) {
      this.contact = { ...(this.contact ?? {}), phone: this.contactNumber };
    } else if (this.contact) {
      this.contact.phone = undefined;
    }
  } else if (this.contact?.phone && (!this.contactNumber || this.isModified('contact'))) {
    this.contactNumber = this.contact.phone;
  } else if (this.contactNumber && !this.contact?.phone) {
    this.contact = { ...(this.contact ?? {}), phone: this.contactNumber };
  }

  if (Array.isArray(this.openingHours) && this.openingHours.length > 0) {
    const errors = validateWeeklySchedule(this.openingHours);
    if (errors.length > 0) {
      this.invalidate('openingHours', errors.join('; '));
    }
  }

  if (Array.isArray(this.exceptions) && this.exceptions.length > 0) {
    const errors = validateDatedExceptions(this.exceptions);
    if (errors.length > 0) {
      this.invalidate('exceptions', errors.join('; '));
    }
  }

  next();
});

shopSchema.index(
  { mallId: 1, slug: 1 },
  {
    unique: true,
    partialFilterExpression: {
      mallId: { $type: 'objectId' },
      slug: { $type: 'string' },
    },
  },
);
shopSchema.index(
  { mallId: 1, externalKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      mallId: { $type: 'objectId' },
      externalKey: { $type: 'string' },
    },
  },
);
shopSchema.index({ mallId: 1, status: 1, name: 1, _id: 1 });
shopSchema.index({ mallId: 1, floorCodes: 1, name: 1 });
shopSchema.index({ mallId: 1, 'offerings.categoryId': 1, 'offerings.audiences': 1 });
shopSchema.index({ brandId: 1, status: 1, name: 1 });
shopSchema.index({ mallId: 1, name: 1 });
shopSchema.index({ mallId: 1, floorNo: 1, name: 1 });
shopSchema.index({ mallId: 1, shopType: 1, name: 1 });
shopSchema.index({ city: 1, name: 1 });

export const ShopModel = model<ShopDocument>('Shop', shopSchema);
