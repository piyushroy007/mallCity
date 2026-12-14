import { Schema, model, Document } from 'mongoose';
import {
  buildCityAliases,
  CityDTO,
  isValidGeoPoint,
  isValidIanaTimezone,
  isValidSlug,
  normalizeCityText,
  normalizeCountryCode,
  normalizeSlug,
} from '@mallcity/shared';

export interface CityDocument extends Document, Omit<CityDTO, 'id' | '_id'> {
  stateKey: string;
  normalizedAliases: string[];
}

const geoPointSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  { _id: false },
);

const citySchema = new Schema<CityDocument>(
  {
    name: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
    },
    displayName: {
      type: String,
      trim: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    normalizedAliases: {
      type: [String],
      default: [],
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => !value || isValidSlug(value),
        message: 'City slug must contain lowercase letters, numbers, and hyphens only',
      },
    },
    cityCode: {
      type: Number,
      required: [true, 'City code is required'],
      unique: true,
      index: true,
    },
    state: {
      type: String,
      required: [true, 'State name is required'],
      trim: true,
    },
    stateKey: {
      type: String,
      trim: true,
      lowercase: true,
    },
    countryCode: {
      type: String,
      default: 'IN',
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2}$/, 'countryCode must be a 2-letter ISO code'],
    },
    timezone: {
      type: String,
      trim: true,
      validate: {
        validator: (value: string) => !value || isValidIanaTimezone(value),
        message: 'timezone must be a valid IANA timezone identifier',
      },
    },
    center: {
      type: geoPointSchema,
      default: undefined,
      validate: {
        validator: (value: unknown) => value === undefined || value === null || isValidGeoPoint(value),
        message: 'center must be a valid GeoJSON Point [longitude, latitude]',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret: any) => {
        ret.id = ret._id ? ret._id.toString() : '';
        delete ret._id;
        delete ret.__v;
        delete ret.stateKey;
        delete ret.normalizedAliases;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

citySchema.pre('validate', function (next) {
  this.countryCode = normalizeCountryCode(this.countryCode);
  if (this.state) {
    this.stateKey = normalizeCityText(this.state);
  }
  if (this.name) {
    const candidateSlug = this.slug ? normalizeSlug(this.slug) : normalizeSlug(this.name);
    if (!candidateSlug) {
      this.invalidate('slug', 'Unable to derive a valid slug from city name');
    } else {
      this.slug = candidateSlug;
    }

    const aliasResult = buildCityAliases({
      name: this.name,
      displayName: this.displayName,
      aliases: this.aliases,
      slug: this.slug,
    });
    this.displayName = aliasResult.displayName;
    this.aliases = aliasResult.aliases;
    this.normalizedAliases = aliasResult.normalizedAliases;
  }

  if (!this.timezone) {
    if (this.countryCode === 'IN') {
      this.timezone = 'Asia/Kolkata';
    } else {
      this.invalidate('timezone', 'timezone is required for cities outside India (IN)');
    }
  }

  next();
});

citySchema.index(
  { countryCode: 1, stateKey: 1, slug: 1 },
  {
    unique: true,
    partialFilterExpression: {
      countryCode: { $type: 'string' },
      stateKey: { $type: 'string' },
      slug: { $type: 'string' },
    },
  },
);
citySchema.index({ normalizedAliases: 1 });
citySchema.index({ isActive: 1, name: 1 });
citySchema.index({ name: 1, state: 1 });
citySchema.index({ center: '2dsphere' }, { sparse: true });

export const CityModel = model<CityDocument>('City', citySchema);
