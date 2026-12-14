import { Schema, model, Document, Types } from 'mongoose';
import {
  buildCategoryAliases,
  CategoryDTO,
  isValidSlug,
} from '@mallcity/shared';

export interface CategoryDocument extends Document, Omit<CategoryDTO, 'id' | '_id' | 'parentId'> {
  parentId: Types.ObjectId | null;
  normalizedAliases: string[];
}

const categorySchema = new Schema<CategoryDocument>(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => isValidSlug(value),
        message: 'Category slug must contain lowercase letters, numbers, and hyphens only',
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
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    icon: {
      type: String,
      trim: true,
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
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id ? String(ret._id) : '';
        ret.parentId = ret.parentId ? String(ret.parentId) : null;
        delete ret._id;
        delete ret.__v;
        delete ret.normalizedAliases;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

categorySchema.pre('validate', function (next) {
  if (this.name) {
    const result = buildCategoryAliases({
      name: this.name,
      slug: this.slug,
      aliases: this.aliases,
    });
    if (!result.slug) {
      this.invalidate('slug', 'Unable to derive a valid slug from category name');
    } else {
      this.slug = result.slug;
    }
    this.aliases = result.aliases;
    this.normalizedAliases = result.normalizedAliases;
  }

  if (this.parentId && this._id && String(this.parentId) === String(this._id)) {
    this.invalidate('parentId', 'Category cannot be its own parent');
  }

  next();
});

categorySchema.index({ parentId: 1, name: 1 });
categorySchema.index({ normalizedAliases: 1 });
categorySchema.index({ isActive: 1, name: 1 });

export const CategoryModel = model<CategoryDocument>('Category', categorySchema);
