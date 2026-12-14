import { Schema, model, Document, Types } from 'mongoose';
import { BrandDTO, buildSlugAndAliases, isValidSlug } from '@mallcity/shared';

export interface BrandDocument
  extends Document,
    Omit<BrandDTO, 'id' | '_id' | 'defaultCategoryIds'> {
  defaultCategoryIds: Types.ObjectId[];
  normalizedAliases: string[];
}

const brandSchema = new Schema<BrandDocument>(
  {
    name: {
      type: String,
      required: [true, 'Brand name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Brand slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => isValidSlug(value),
        message: 'Brand slug must contain lowercase letters, numbers, and hyphens only',
      },
    },
    aliases: {
      type: [String],
      default: [],
    },
    normalizedAliases: {
      type: [String],
      default: [],
    },
    logo: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    website: {
      type: String,
      trim: true,
    },
    defaultCategoryIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id ? String(ret._id) : '';
        ret.defaultCategoryIds = Array.isArray(ret.defaultCategoryIds)
          ? ret.defaultCategoryIds.map((id: unknown) => String(id))
          : [];
        delete ret._id;
        delete ret.__v;
        delete ret.normalizedAliases;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

brandSchema.pre('validate', function (next) {
  if (this.name) {
    const result = buildSlugAndAliases({
      name: this.name,
      slug: this.slug,
      aliases: this.aliases,
    });
    if (!result.slug) {
      this.invalidate('slug', 'Unable to derive a valid slug from brand name');
    } else {
      this.slug = result.slug;
    }
    this.aliases = result.aliases;
    this.normalizedAliases = result.normalizedAliases;
  }

  if (Array.isArray(this.defaultCategoryIds)) {
    const unique = new Map<string, Types.ObjectId>();
    for (const id of this.defaultCategoryIds) {
      if (id) unique.set(String(id), id);
    }
    this.defaultCategoryIds = Array.from(unique.values());
  }

  next();
});

brandSchema.index({ normalizedAliases: 1 });
brandSchema.index({ isActive: 1, name: 1 });

export const BrandModel = model<BrandDocument>('Brand', brandSchema);
