import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  buildCategoryTree,
  CategoryDTO,
  CategorySeedNode,
  CategoryTreeNodeDTO,
  CreateCategoryDTO,
  DEFAULT_CATEGORY_TAXONOMY,
  expandCategoryDescendantIds,
  normalizeCityText,
  normalizeSlug,
  UpdateCategoryDTO,
  wouldCreateCategoryCycle,
} from '@mallcity/shared';
import { CategoryDocument, CategoryModel } from '../models/category.model';
import { ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import { escapeRegex, toObjectId } from './catalog-relationship.service';

export interface CategoryListQuery {
  q?: string;
  parentId?: string;
  includeInactive?: boolean | string;
  tree?: boolean | string;
}

export function buildCategoryListFilter(query: CategoryListQuery = {}): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [];
  const includeInactive =
    query.includeInactive === true || query.includeInactive === 'true';

  if (!includeInactive) {
    clauses.push({ isActive: { $ne: false } });
  }

  if (query.parentId !== undefined) {
    if (query.parentId === '' || query.parentId === 'null') {
      clauses.push({ parentId: null });
    } else {
      const parentObjectId = toObjectId(query.parentId);
      if (!parentObjectId) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid parentId format');
      }
      clauses.push({ parentId: parentObjectId });
    }
  }

  if (query.q && query.q.trim()) {
    const raw = query.q.trim();
    const norm = normalizeCityText(raw);
    const slugQuery = normalizeSlug(raw);
    const prefixRegex = new RegExp(`^${escapeRegex(norm)}`);
    const containsRegex = new RegExp(escapeRegex(raw), 'i');

    const branches: Record<string, unknown>[] = [
      { normalizedAliases: prefixRegex },
      { name: containsRegex },
    ];
    if (slugQuery) {
      branches.push({ slug: new RegExp(`^${escapeRegex(slugQuery)}`) });
    }
    clauses.push({ $or: branches });
  }

  if (clauses.length === 0) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

export async function listCategories(
  query: CategoryListQuery = {},
): Promise<CategoryDocument[] | CategoryTreeNodeDTO[]> {
  const wantTree = query.tree === true || query.tree === 'true';
  const docs = await CategoryModel.find(buildCategoryListFilter(query)).sort({ name: 1, _id: 1 });
  if (!wantTree) {
    return docs;
  }
  const dtos = docs.map((doc) => doc.toJSON() as unknown as CategoryDTO);
  return buildCategoryTree(dtos);
}

export async function findCategoryByIdentifier(identifier: string): Promise<CategoryDocument> {
  const trimmed = identifier.trim();
  const objectId = toObjectId(trimmed);

  let category: CategoryDocument | null = null;
  if (objectId) {
    category = await CategoryModel.findById(objectId);
  } else if (trimmed) {
    const slug = normalizeSlug(trimmed);
    const norm = normalizeCityText(trimmed);
    category = await CategoryModel.findOne({
      $or: [
        ...(slug ? [{ slug }] : []),
        { normalizedAliases: norm },
      ],
    });
  }

  if (!category) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');
  }
  return category;
}

export async function createCategoryRecord(input: CreateCategoryDTO): Promise<CategoryDocument> {
  let parentObjectId: Types.ObjectId | null = null;
  if (input.parentId) {
    parentObjectId = toObjectId(input.parentId);
    if (!parentObjectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid parentId format');
    }
    const parent = await CategoryModel.findById(parentObjectId);
    if (!parent) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Parent category not found');
    }
    if (parent.isActive === false) {
      throw new ApiError(httpStatus.CONFLICT, 'Cannot attach a new category to an inactive parent');
    }
  }

  const doc = new CategoryModel({
    ...input,
    parentId: parentObjectId,
  });
  await doc.validate();

  const duplicate = await CategoryModel.findOne({ slug: doc.slug });
  if (duplicate) {
    throw new ApiError(httpStatus.CONFLICT, `Category slug "${doc.slug}" already exists`);
  }

  return doc.save();
}

async function countCategoryReferences(category: CategoryDocument): Promise<{
  activeChildren: number;
  referencingShops: number;
}> {
  const categoryIdStr = category.id || String(category._id);
  const namePatterns = Array.from(
    new Set([category.name, ...(category.aliases ?? [])].filter(Boolean)),
  ).map((term) => new RegExp(`^${escapeRegex(term)}$`, 'i'));

  const [activeChildren, referencingShops] = await Promise.all([
    CategoryModel.countDocuments({
      parentId: category._id,
      isActive: { $ne: false },
    }),
    ShopModel.countDocuments(
      {
        $or: [
          { 'offerings.categoryId': { $in: [category._id, categoryIdStr] } },
          { shopType: { $in: namePatterns } },
        ],
      },
      { strict: false } as Record<string, unknown>,
    ),
  ]);

  return { activeChildren, referencingShops };
}

export async function retireCategoryRecord(
  categoryId: string,
  reassignToCategoryId?: string,
): Promise<{ category: CategoryDocument; reassignedChildren: number; reassignedShops: number }> {
  const objectId = toObjectId(categoryId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid categoryId format');
  }

  const existing = await CategoryModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');
  }

  const refs = await countCategoryReferences(existing);
  const hasReferences = refs.activeChildren > 0 || refs.referencingShops > 0;

  let reassignedChildren = 0;
  let reassignedShops = 0;

  if (hasReferences) {
    if (!reassignToCategoryId) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Category "${existing.name}" is referenced by ${refs.activeChildren} child category(ies) and ${refs.referencingShops} shop(s); provide reassignToCategoryId before retiring`,
      );
    }

    const targetObjectId = toObjectId(reassignToCategoryId);
    if (!targetObjectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid reassignToCategoryId format');
    }
    if (targetObjectId.equals(existing._id)) {
      throw new ApiError(httpStatus.CONFLICT, 'Cannot reassign a category to itself');
    }

    const targetCategory = await CategoryModel.findById(targetObjectId);
    if (!targetCategory || targetCategory.isActive === false) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Active reassignment target category not found');
    }

    const allCategories = await CategoryModel.find({}).select('_id parentId').lean();
    const allDtos = allCategories.map((item) => ({
      id: String(item._id),
      parentId: item.parentId ? String(item.parentId) : null,
    }));
    const descendantIds = new Set<string>();
    const childrenByParent = new Map<string, string[]>();
    for (const item of allDtos) {
      if (item.parentId) {
        const list = childrenByParent.get(item.parentId) ?? [];
        list.push(item.id);
        childrenByParent.set(item.parentId, list);
      }
    }
    const queue = [String(existing._id)];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const childId of childrenByParent.get(current) ?? []) {
        if (!descendantIds.has(childId)) {
          descendantIds.add(childId);
          queue.push(childId);
        }
      }
    }

    if (descendantIds.has(String(targetCategory._id))) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Cannot reassign references into a descendant of the retired category',
      );
    }

    if (refs.activeChildren > 0) {
      const childUpdate = await CategoryModel.updateMany(
        { parentId: existing._id, isActive: { $ne: false } },
        { $set: { parentId: targetCategory._id } },
      );
      reassignedChildren = childUpdate.modifiedCount ?? 0;
    }

    if (refs.referencingShops > 0) {
      const oldIdStr = existing.id || String(existing._id);
      const namePatterns = Array.from(
        new Set([existing.name, ...(existing.aliases ?? [])].filter(Boolean)),
      ).map((term) => new RegExp(`^${escapeRegex(term)}$`, 'i'));

      const offeringUpdate = await ShopModel.updateMany(
        { 'offerings.categoryId': { $in: [existing._id, oldIdStr] } },
        { $set: { 'offerings.$[elem].categoryId': targetCategory._id } },
        {
          arrayFilters: [{ 'elem.categoryId': { $in: [existing._id, oldIdStr] } }],
          strict: false,
        } as Record<string, unknown>,
      );

      const legacyUpdate = await ShopModel.updateMany(
        { shopType: { $in: namePatterns } },
        { $set: { shopType: targetCategory.name } },
      );

      reassignedShops = (offeringUpdate.modifiedCount ?? 0) + (legacyUpdate.modifiedCount ?? 0);
    }
  }

  existing.isActive = false;
  await existing.save();

  return {
    category: existing,
    reassignedChildren,
    reassignedShops,
  };
}

export async function updateCategoryRecord(
  categoryId: string,
  input: UpdateCategoryDTO,
): Promise<CategoryDocument> {
  const objectId = toObjectId(categoryId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid categoryId format');
  }

  const existing = await CategoryModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');
  }

  if (input.isActive === false && existing.isActive !== false) {
    const retired = await retireCategoryRecord(categoryId, input.reassignToCategoryId);
    return retired.category;
  }

  if (input.parentId !== undefined) {
    if (input.parentId === null || input.parentId === '') {
      existing.parentId = null;
    } else {
      const nextParentId = toObjectId(input.parentId);
      if (!nextParentId) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid parentId format');
      }
      const parentDoc = await CategoryModel.findById(nextParentId);
      if (!parentDoc) {
        throw new ApiError(httpStatus.NOT_FOUND, 'Parent category not found');
      }
      if (parentDoc.isActive === false) {
        throw new ApiError(httpStatus.CONFLICT, 'Cannot assign an inactive parent category');
      }

      const allCategories = await CategoryModel.find({}).select('_id parentId').lean();
      const allDtos = allCategories.map((item) => ({
        id: String(item._id),
        parentId: item.parentId ? String(item.parentId) : null,
      }));
      if (wouldCreateCategoryCycle(allDtos, String(existing._id), String(nextParentId))) {
        throw new ApiError(httpStatus.CONFLICT, 'Category parent update would introduce a cycle');
      }
      existing.parentId = nextParentId;
    }
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.slug !== undefined) existing.slug = input.slug;
  if (input.aliases !== undefined) existing.aliases = input.aliases;
  if (input.icon === null) {
    existing.icon = undefined;
  } else if (input.icon !== undefined) {
    existing.icon = input.icon;
  }
  if (input.isActive !== undefined) existing.isActive = input.isActive;

  await existing.validate();

  const duplicateSlug = await CategoryModel.findOne({
    _id: { $ne: existing._id },
    slug: existing.slug,
  });
  if (duplicateSlug) {
    throw new ApiError(httpStatus.CONFLICT, `Category slug "${existing.slug}" already exists`);
  }

  return existing.save();
}

export async function restoreCategoryRecord(categoryId: string): Promise<CategoryDocument> {
  const objectId = toObjectId(categoryId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid categoryId format');
  }

  const existing = await CategoryModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');
  }

  if (existing.parentId) {
    const parent = await CategoryModel.findById(existing.parentId);
    if (!parent || parent.isActive === false) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Cannot restore category while its parent category is inactive',
      );
    }
  }

  existing.isActive = true;
  return existing.save();
}

/** Expand category IDs, slugs, or aliases into matching category IDs and all active descendants. */
export async function expandCategoryFilterTerms(terms: string[]): Promise<{
  categoryIds: string[];
  categoryNames: string[];
}> {
  const cleanTerms = terms.map((t) => t.trim()).filter(Boolean);
  if (cleanTerms.length === 0) {
    return { categoryIds: [], categoryNames: [] };
  }

  const activeCategories = await CategoryModel.find({ isActive: { $ne: false } }).lean();
  const dtos: CategoryDTO[] = activeCategories.map((cat) => ({
    id: String(cat._id),
    name: cat.name,
    slug: cat.slug,
    aliases: cat.aliases ?? [],
    parentId: cat.parentId ? String(cat.parentId) : null,
    isActive: cat.isActive,
  }));

  const expandedIds = expandCategoryDescendantIds(dtos, cleanTerms);
  const idSet = new Set(expandedIds);
  const categoryNames = Array.from(
    new Set(
      dtos
        .filter((cat) => idSet.has(String(cat.id)))
        .flatMap((cat) => [cat.name, ...(cat.aliases ?? [])]),
    ),
  );

  return { categoryIds: expandedIds, categoryNames };
}

/** Idempotently seed the default MallCity taxonomy tree. */
export async function seedDefaultCategories(
  nodes: readonly CategorySeedNode[] = DEFAULT_CATEGORY_TAXONOMY,
  parentId: Types.ObjectId | null = null,
): Promise<number> {
  let createdOrUpdated = 0;

  for (const node of nodes) {
    let doc = await CategoryModel.findOne({ slug: node.slug });
    if (!doc) {
      doc = new CategoryModel({
        name: node.name,
        slug: node.slug,
        aliases: node.aliases ?? [],
        icon: node.icon,
        parentId,
        isActive: true,
      });
      await doc.save();
      createdOrUpdated++;
    } else if (
      doc.name !== node.name ||
      String(doc.parentId ?? null) !== String(parentId ?? null)
    ) {
      doc.name = node.name;
      doc.parentId = parentId;
      doc.aliases = Array.from(new Set([...(doc.aliases ?? []), ...(node.aliases ?? [])]));
      if (node.icon) doc.icon = node.icon;
      await doc.save();
      createdOrUpdated++;
    }

    if (node.children && node.children.length > 0) {
      createdOrUpdated += await seedDefaultCategories(node.children, doc._id as Types.ObjectId);
    }
  }

  return createdOrUpdated;
}
