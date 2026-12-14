import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import {
  buildCategoryTree,
  CategoryDTO,
  CategorySeedNode,
  DEFAULT_CATEGORY_TAXONOMY,
  expandCategoryDescendantIds,
  wouldCreateCategoryCycle,
} from '@mallcity/shared';
import { CategoryDocument, CategoryModel } from '../src/models/category.model';
import { ShopModel } from '../src/models/shop.model';
import {
  createCategoryRecord,
  expandCategoryFilterTerms,
  listCategories,
  restoreCategoryRecord,
  retireCategoryRecord,
  seedDefaultCategories,
  updateCategoryRecord,
} from '../src/services/category.service';
import { ApiError } from '../src/utils/ApiError';

describe('MC-018 Category schema, taxonomy tree, cycle checks, and retirement', () => {
  it('validates CategoryModel fields, aliases, self-parent rejection, and indexes', async () => {
    const parentId = new Types.ObjectId();
    const footwear = new CategoryModel({
      name: 'Footwear',
      aliases: ['Shoes', 'footwear'],
      parentId,
      icon: 'hiking',
    });

    await footwear.validate();
    assert.equal(footwear.slug, 'footwear');
    assert.deepEqual(footwear.aliases, ['Footwear', 'Shoes']);
    assert.deepEqual(footwear.normalizedAliases, ['footwear', 'shoes']);
    assert.equal(footwear.isActive, true);

    const json = footwear.toJSON() as unknown as Record<string, unknown>;
    assert.equal(typeof json.id, 'string');
    assert.equal(json.parentId, parentId.toHexString());
    assert.equal('normalizedAliases' in json, false);

    const selfParent = new CategoryModel({
      name: 'Loop',
      parentId: new Types.ObjectId(),
    });
    selfParent.parentId = selfParent._id as Types.ObjectId;
    await assert.rejects(() => selfParent.validate(), /own parent/i);

    const indexes = CategoryModel.schema.indexes();
    const keys = indexes.map(([fields]) => JSON.stringify(fields));
    assert.ok(keys.includes(JSON.stringify({ parentId: 1, name: 1 })));
    assert.ok(keys.includes(JSON.stringify({ normalizedAliases: 1 })));
    assert.ok(keys.includes(JSON.stringify({ isActive: 1, name: 1 })));
    assert.equal(CategoryModel.schema.path('slug').options.unique, true);
  });

  it('ships valid DEFAULT_CATEGORY_TAXONOMY and pure tree/cycle/descendant helpers', () => {
    assert.equal(DEFAULT_CATEGORY_TAXONOMY.length, 7);

    const slugs = new Set<string>();
    const collectSlugs = (nodes: readonly CategorySeedNode[]) => {
      for (const node of nodes) {
        assert.equal(slugs.has(node.slug), false, `Duplicate seed slug: ${node.slug}`);
        slugs.add(node.slug);
        if (node.children) collectSlugs(node.children);
      }
    };
    collectSlugs(DEFAULT_CATEGORY_TAXONOMY);
    assert.ok(slugs.has('sports-shoes'));
    assert.ok(slugs.has('food-court'));

    const flat: CategoryDTO[] = [
      { id: 'c1', name: 'Fashion', slug: 'fashion', aliases: ['Fashion'], parentId: null, isActive: true },
      { id: 'c2', name: 'Footwear', slug: 'footwear', aliases: ['Footwear', 'Shoes'], parentId: 'c1', isActive: true },
      { id: 'c3', name: 'Sports shoes', slug: 'sports-shoes', aliases: ['Sports shoes'], parentId: 'c2', isActive: true },
      { id: 'c4', name: 'Electronics', slug: 'electronics', aliases: ['Electronics'], parentId: null, isActive: true },
    ];

    const tree = buildCategoryTree(flat);
    assert.equal(tree.length, 2);
    assert.equal(tree[0].name, 'Electronics');
    assert.equal(tree[1].children[0].children[0].slug, 'sports-shoes');

    assert.equal(wouldCreateCategoryCycle(flat, 'c1', 'c3'), true);
    assert.equal(wouldCreateCategoryCycle(flat, 'c1', 'c1'), true);
    assert.equal(wouldCreateCategoryCycle(flat, 'c4', 'c2'), false);

    assert.deepEqual(
      expandCategoryDescendantIds(flat, ['Shoes']).sort(),
      ['c2', 'c3'],
    );
    assert.deepEqual(
      expandCategoryDescendantIds(flat, ['fashion']).sort(),
      ['c1', 'c2', 'c3'],
    );
  });

  it('seeds taxonomy idempotently, rejects cycles, and requires reassignment before retiring referenced categories', async (t) => {
    const store: CategoryDocument[] = [];
    const shops: Array<Record<string, unknown>> = [];

    const origFind = CategoryModel.find;
    const origFindOne = CategoryModel.findOne;
    const origFindById = CategoryModel.findById;
    const origCountDocs = CategoryModel.countDocuments;
    const origUpdateMany = CategoryModel.updateMany;
    const origSave = CategoryModel.prototype.save;
    const origShopCount = ShopModel.countDocuments;
    const origShopUpdateMany = ShopModel.updateMany;

    t.after(() => {
      CategoryModel.find = origFind;
      CategoryModel.findOne = origFindOne;
      CategoryModel.findById = origFindById;
      CategoryModel.countDocuments = origCountDocs;
      CategoryModel.updateMany = origUpdateMany;
      CategoryModel.prototype.save = origSave;
      ShopModel.countDocuments = origShopCount;
      ShopModel.updateMany = origShopUpdateMany;
    });

    const matches = (doc: Record<string, unknown>, filter: Record<string, unknown>): boolean => {
      for (const [key, expected] of Object.entries(filter)) {
        if (key === '$and' && Array.isArray(expected)) {
          if (!expected.every((b) => matches(doc, b as Record<string, unknown>))) return false;
          continue;
        }
        if (key === '$or' && Array.isArray(expected)) {
          if (!expected.some((b) => matches(doc, b as Record<string, unknown>))) return false;
          continue;
        }
        if (key === 'offerings.categoryId') {
          const offerings = Array.isArray(doc.offerings)
            ? (doc.offerings as Array<{ categoryId?: unknown }>)
            : [];
          const ops = expected as { $in?: unknown[] };
          const ids = (ops.$in ?? []).map(String);
          if (!offerings.some((o) => ids.includes(String(o.categoryId)))) return false;
          continue;
        }

        const actual = doc[key];
        if (expected && typeof expected === 'object' && !(expected instanceof RegExp) && !(expected instanceof Types.ObjectId)) {
          const ops = expected as Record<string, unknown>;
          if ('$ne' in ops && String(actual) === String(ops.$ne)) return false;
          if ('$in' in ops && Array.isArray(ops.$in)) {
            const hit = ops.$in.some((item) =>
              item instanceof RegExp
                ? typeof actual === 'string' && item.test(actual)
                : String(item) === String(actual),
            );
            if (!hit) return false;
          }
          continue;
        }
        if (Array.isArray(actual)) {
          const hit = actual.some((item) =>
            expected instanceof RegExp ? expected.test(String(item)) : String(item) === String(expected),
          );
          if (!hit) return false;
          continue;
        }
        if (expected instanceof RegExp) {
          if (typeof actual !== 'string' || !expected.test(actual)) return false;
        } else if (expected instanceof Types.ObjectId) {
          if (!(actual instanceof Types.ObjectId) || !expected.equals(actual)) return false;
        } else if (actual !== expected) {
          return false;
        }
      }
      return true;
    };

    const wrapQuery = <T>(rows: T[]) => ({
      sort: () => wrapQuery(rows),
      select: () => wrapQuery(rows),
      lean: async () => rows,
      then: (resolve: (v: T[]) => void, reject?: (e: unknown) => void) =>
        Promise.resolve(rows).then(resolve, reject),
    });

    (CategoryModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(store.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CategoryModel as unknown as Record<string, unknown>).findOne = async (f: Record<string, unknown>) =>
      store.find((c) => matches(c as unknown as Record<string, unknown>, f)) ?? null;
    (CategoryModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      store.find((c) => String(c._id) === String(id)) ?? null;
    (CategoryModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      store.filter((c) => matches(c as unknown as Record<string, unknown>, f)).length;
    (CategoryModel as unknown as Record<string, unknown>).updateMany = async (
      f: Record<string, unknown>,
      u: { $set: Record<string, unknown> },
    ) => {
      let modifiedCount = 0;
      for (const c of store) {
        if (matches(c as unknown as Record<string, unknown>, f)) {
          Object.assign(c, u.$set);
          modifiedCount++;
        }
      }
      return { modifiedCount };
    };
    CategoryModel.prototype.save = async function () {
      const idx = store.findIndex((c) => String(c._id) === String(this._id));
      if (idx === -1) store.push(this as CategoryDocument);
      return this;
    };

    (ShopModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      shops.filter((s) => matches(s, f)).length;
    (ShopModel as unknown as Record<string, unknown>).updateMany = async (
      f: Record<string, unknown>,
      u: { $set: Record<string, unknown> },
    ) => {
      let modifiedCount = 0;
      for (const s of shops) {
        if (matches(s, f)) {
          if ('offerings.$[elem].categoryId' in u.$set && Array.isArray(s.offerings)) {
            const nextId = u.$set['offerings.$[elem].categoryId'];
            const targetIn = (f['offerings.categoryId'] as { $in?: unknown[] } | undefined)?.$in?.map(String) ?? [];
            for (const off of s.offerings as Array<{ categoryId?: unknown }>) {
              if (targetIn.includes(String(off.categoryId))) {
                off.categoryId = nextId;
              }
            }
          } else {
            Object.assign(s, u.$set);
          }
          modifiedCount++;
        }
      }
      return { modifiedCount };
    };

    const seededFirst = await seedDefaultCategories();
    assert.ok(seededFirst > 25);
    const seededSecond = await seedDefaultCategories();
    assert.equal(seededSecond, 0);

    const tree = await listCategories({ tree: true });
    assert.equal(tree.length, 7);

    const fashion = store.find((c) => c.slug === 'fashion')!;
    const footwear = store.find((c) => c.slug === 'footwear')!;
    const sportsShoes = store.find((c) => c.slug === 'sports-shoes')!;
    const clothing = store.find((c) => c.slug === 'clothing')!;
    const accessories = store.find((c) => c.slug === 'accessories')!;

    // Reject creating a cycle Fashion -> Sports shoes.
    await assert.rejects(
      () => updateCategoryRecord(fashion.id, { parentId: sportsShoes.id }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Expand filter term "Shoes" to Footwear + Sports shoes + sibling shoe leaves.
    const expanded = await expandCategoryFilterTerms(['Shoes']);
    assert.ok(expanded.categoryIds.includes(footwear.id));
    assert.ok(expanded.categoryIds.includes(sportsShoes.id));

    // Attach a shop to Footwear and verify retiring without reassignment fails.
    shops.push({
      _id: new Types.ObjectId(),
      name: 'Nike',
      shopType: 'Shoes',
      offerings: [{ categoryId: footwear._id, audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    });

    await assert.rejects(
      () => retireCategoryRecord(footwear.id),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Reject reassigning into a descendant (Sports shoes under Footwear).
    await assert.rejects(
      () => retireCategoryRecord(footwear.id, sportsShoes.id),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Retire Footwear with reassignment into Clothing -> moves children and updates shop offerings.
    const retired = await retireCategoryRecord(footwear.id, clothing.id);
    assert.equal(retired.category.isActive, false);
    assert.equal(retired.reassignedChildren, 4);
    assert.equal(String(sportsShoes.parentId), String(clothing._id));
    assert.equal(String((shops[0].offerings as Array<{ categoryId: unknown }>)[0].categoryId), String(clothing._id));

    // Restore Footwear cleanly when parent (Fashion) is active.
    const restored = await restoreCategoryRecord(footwear.id);
    assert.equal(restored.isActive, true);

    // Create a custom leaf category and check duplicate slug rejection.
    const custom = await createCategoryRecord({
      name: 'Sunglasses',
      parentId: accessories.id,
      aliases: ['Eyewear'],
    });
    assert.equal(custom.slug, 'sunglasses');

    await assert.rejects(
      () => createCategoryRecord({ name: 'Sunglasses', parentId: accessories.id }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );
  });
});
