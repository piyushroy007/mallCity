import { Schema, model, Document, Types } from 'mongoose';
import {
  buildDefaultFloors,
  CATALOG_STATUSES,
  formatAddressSummary,
  isValidGeoPoint,
  isValidSlug,
  MallDTO,
  normalizeAndSortFloors,
  normalizeSlug,
  validateDatedExceptions,
  validateWeeklySchedule,
} from '@mallcity/shared';
import {
  addressDetailsSchema,
  contactSchema,
  datedExceptionSchema,
  geoPointSchema,
  verificationSchema,
  weekdayScheduleSchema,
} from './common.schemas';

export interface MallDocument extends Document, Omit<MallDTO, 'id' | '_id' | 'cityId'> {
  cityId?: Types.ObjectId;
}

const floorSchema = new Schema(
  {
    code: {
      type: String,
      required: [true, 'Floor code is required'],
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Floor name is required'],
      trim: true,
    },
    order: {
      type: Number,
      required: [true, 'Floor order is required'],
    },
  },
  { _id: false },
);

const mallSchema = new Schema<MallDocument>(
  {
    name: {
      type: String,
      required: [true, 'Mall name is required'],
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => !value || isValidSlug(value),
        message: 'Mall slug must contain lowercase letters, numbers, and hyphens only',
      },
    },
    cityId: {
      type: Schema.Types.ObjectId,
      ref: 'City',
    },
    city: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
    },
    cityCode: {
      type: Number,
      required: [true, 'City code is required'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    noOffloor: {
      type: Number,
      required: [true, 'Number of floors is required'],
      min: 1,
    },
    floors: {
      type: [floorSchema],
      default: [],
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    addressDetails: {
      type: addressDetailsSchema,
      default: undefined,
    },
    location: {
      type: geoPointSchema,
      default: undefined,
      validate: {
        validator: (value: unknown) => value === undefined || value === null || isValidGeoPoint(value),
        message: 'location must be a valid GeoJSON Point [longitude, latitude]',
      },
    },
    contact: {
      type: contactSchema,
      default: undefined,
    },
    website: {
      type: String,
      trim: true,
    },
    mallImg: {
      type: String,
      required: [true, 'Mall image is required'],
    },
    images: {
      type: [String],
      default: [],
    },
    venueType: {
      type: String,
      enum: ['MALL', 'SHOPPING_COMPLEX', 'HIGH_STREET', 'MARKET'],
      default: 'MALL',
    },
    facilities: {
      type: [String],
      default: [],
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
    coverage: {
      type: String,
      enum: ['unknown', 'partial', 'verified'],
      default: 'unknown',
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
        if (ret.cityId) {
          ret.cityId = String(ret.cityId);
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

mallSchema.pre('validate', function (next) {
  if (this.name) {
    const candidateSlug = this.slug ? normalizeSlug(this.slug) : normalizeSlug(this.name);
    if (!candidateSlug) {
      this.invalidate('slug', 'Unable to derive a valid slug from mall name');
    } else {
      this.slug = candidateSlug;
    }
  }

  if (this.isModified('address') && !this.isModified('addressDetails') && this.address) {
    this.addressDetails = {
      ...(this.addressDetails ?? {}),
      street: this.address.trim(),
    };
  } else if (this.addressDetails?.street) {
    if (!this.address || this.isModified('addressDetails')) {
      this.address = formatAddressSummary(this.addressDetails, this.address);
    }
  } else if (this.address) {
    this.addressDetails = {
      ...(this.addressDetails ?? {}),
      street: this.address.trim(),
    };
  }

  if (Array.isArray(this.floors) && this.floors.length > 0) {
    const rawCount = this.floors.length;
    const { floors, duplicateCodes } = normalizeAndSortFloors(this.floors);
    if (duplicateCodes.length > 0) {
      this.invalidate(
        'floors',
        `Duplicate floor codes are not allowed within a mall: ${duplicateCodes.join(', ')}`,
      );
    } else if (floors.length !== rawCount) {
      this.invalidate('floors', 'Each floor requires a non-empty code, name, and numeric order');
    } else {
      this.floors = floors;
      this.noOffloor = floors.length;
    }
  } else if (typeof this.noOffloor === 'number' && this.noOffloor >= 1) {
    this.floors = buildDefaultFloors(this.noOffloor);
  }

  if (Array.isArray(this.images) && this.images.length > 0) {
    const cleanImages = this.images.map((item) => item.trim()).filter(Boolean);
    this.images = cleanImages;
    if (cleanImages.length > 0 && (!this.mallImg || (this.isModified('images') && !this.isModified('mallImg')))) {
      this.mallImg = cleanImages[0];
    }
  } else if (this.mallImg) {
    this.images = [this.mallImg];
  }

  if (this.website && (!this.contact || !this.contact.website || (this.isModified('website') && !this.isModified('contact')))) {
    this.contact = {
      ...(this.contact ?? {}),
      website: this.website,
    };
  } else if (this.contact?.website && !this.website) {
    this.website = this.contact.website;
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

mallSchema.index(
  { cityId: 1, slug: 1 },
  {
    unique: true,
    partialFilterExpression: {
      cityId: { $type: 'objectId' },
      slug: { $type: 'string' },
    },
  },
);
mallSchema.index({ cityId: 1, status: 1, name: 1, _id: 1 });
mallSchema.index({ cityId: 1, name: 1 });
mallSchema.index({ city: 1, name: 1 });
mallSchema.index({ location: '2dsphere' }, { sparse: true });

export const MallModel = model<MallDocument>('Mall', mallSchema);
