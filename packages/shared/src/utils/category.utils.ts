import { CategoryDTO, CategoryTreeNodeDTO } from '../models/category.dto';
import { normalizeCityText, normalizeSlug } from './city.utils';
import { buildSlugAndAliases } from './slug.utils';

export interface CategorySeedNode {
  name: string;
  slug: string;
  aliases?: string[];
  icon?: string;
  children?: CategorySeedNode[];
}

export const DEFAULT_CATEGORY_TAXONOMY: readonly CategorySeedNode[] = [
  {
    name: 'Fashion',
    slug: 'fashion',
    aliases: ['Apparel', 'Style'],
    icon: 'checkroom',
    children: [
      { name: 'Clothing', slug: 'clothing', aliases: ['Clothes', 'Apparel'] },
      { name: 'Sportswear', slug: 'sportswear', aliases: ['Activewear'] },
      {
        name: 'Footwear',
        slug: 'footwear',
        aliases: ['Shoes'],
        children: [
          { name: 'Sports shoes', slug: 'sports-shoes', aliases: ['Running shoes', 'Sneakers'] },
          { name: 'Casual shoes', slug: 'casual-shoes' },
          { name: 'Formal shoes', slug: 'formal-shoes' },
          { name: 'Sandals', slug: 'sandals', aliases: ['Slippers'] },
        ],
      },
      { name: 'Accessories', slug: 'accessories' },
      { name: 'Watches', slug: 'watches' },
      { name: 'Bags', slug: 'bags', aliases: ['Luggage'] },
    ],
  },
  {
    name: 'Electronics',
    slug: 'electronics',
    aliases: ['Tech', 'Gadgets'],
    icon: 'devices',
    children: [
      { name: 'Mobiles', slug: 'mobiles', aliases: ['Smartphones'] },
      { name: 'Laptops', slug: 'laptops', aliases: ['Computers'] },
      { name: 'Audio', slug: 'audio', aliases: ['Headphones', 'Speakers'] },
      { name: 'Gaming devices', slug: 'gaming-devices', aliases: ['Gaming'] },
    ],
  },
  {
    name: 'Food and beverages',
    slug: 'food-and-beverages',
    aliases: ['Dining', 'Food'],
    icon: 'restaurant',
    children: [
      { name: 'Restaurant', slug: 'restaurant', aliases: ['Restaurants', 'Dining'] },
      { name: 'Cafe', slug: 'cafe', aliases: ['Coffee'] },
      { name: 'Fast food', slug: 'fast-food', aliases: ['QSR'] },
      { name: 'Desserts', slug: 'desserts', aliases: ['Ice cream', 'Bakery'] },
      { name: 'Food court', slug: 'food-court' },
    ],
  },
  {
    name: 'Beauty and wellness',
    slug: 'beauty-and-wellness',
    aliases: ['Beauty'],
    icon: 'spa',
    children: [
      { name: 'Cosmetics', slug: 'cosmetics', aliases: ['Makeup'] },
      { name: 'Salon', slug: 'salon', aliases: ['Saloon', 'Hair salon'] },
      { name: 'Spa', slug: 'spa' },
      { name: 'Skincare', slug: 'skincare' },
    ],
  },
  {
    name: 'Entertainment',
    slug: 'entertainment',
    aliases: ['Fun'],
    icon: 'theaters',
    children: [
      { name: 'Cinema', slug: 'cinema', aliases: ['Movies', 'Multiplex'] },
      { name: 'Games', slug: 'games', aliases: ['Arcade', 'Bowling'] },
      { name: 'Kids play area', slug: 'kids-play-area', aliases: ['Kids Zone', 'Kids'] },
    ],
  },
  {
    name: 'Home and lifestyle',
    slug: 'home-and-lifestyle',
    aliases: ['Home'],
    icon: 'chair',
    children: [
      { name: 'Furniture', slug: 'furniture' },
      { name: 'Home decor', slug: 'home-decor', aliases: ['Decor'] },
      { name: 'Kitchenware', slug: 'kitchenware', aliases: ['Kitchen'] },
    ],
  },
  {
    name: 'Other',
    slug: 'other',
    icon: 'category',
    children: [
      { name: 'Toys', slug: 'toys', aliases: ['Toys & games'] },
      { name: 'Books', slug: 'books', aliases: ['Stationery'] },
      { name: 'Jewellery', slug: 'jewellery', aliases: ['Jewelry'] },
      { name: 'Pharmacy', slug: 'pharmacy', aliases: ['Chemist'] },
      { name: 'Supermarket', slug: 'supermarket', aliases: ['Hypermarket', 'Grocery'] },
      { name: 'Services', slug: 'services', aliases: ['Tailoring', 'Opticals'] },
    ],
  },
];

export const buildCategoryAliases = buildSlugAndAliases;

function getCategoryId(cat: Pick<CategoryDTO, 'id' | '_id'>): string {
  return String(cat.id || cat._id || '');
}

/** Build a hierarchical tree sorted alphabetically by name at every depth. */
export function buildCategoryTree(categories: CategoryDTO[]): CategoryTreeNodeDTO[] {
  const nodes = new Map<string, CategoryTreeNodeDTO>();
  const roots: CategoryTreeNodeDTO[] = [];

  for (const cat of categories) {
    const id = getCategoryId(cat);
    if (!id) continue;
    nodes.set(id, { ...cat, id, children: [] });
  }

  for (const node of nodes.values()) {
    const parentId = node.parentId ? String(node.parentId) : '';
    if (parentId && nodes.has(parentId) && parentId !== node.id) {
      nodes.get(parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortRecursive = (items: CategoryTreeNodeDTO[]) => {
    items.sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      sortRecursive(item.children);
    }
  };
  sortRecursive(roots);

  return roots;
}

/** Detect whether setting categoryId's parent to nextParentId would introduce a cycle. */
export function wouldCreateCategoryCycle(
  categories: ReadonlyArray<Pick<CategoryDTO, 'id' | '_id' | 'parentId'>>,
  categoryId: string,
  nextParentId: string | null | undefined,
): boolean {
  if (!nextParentId) return false;
  const selfId = String(categoryId);
  let cursor: string | null = String(nextParentId);
  const parentById = new Map<string, string | null>();

  for (const cat of categories) {
    const id = getCategoryId(cat);
    if (id) {
      parentById.set(id, cat.parentId ? String(cat.parentId) : null);
    }
  }

  const visited = new Set<string>();
  while (cursor) {
    if (cursor === selfId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentById.get(cursor) ?? null;
  }
  return false;
}

/** Expand seed IDs, slugs, or aliases to include all active descendant category IDs. */
export function expandCategoryDescendantIds(
  categories: ReadonlyArray<CategoryDTO>,
  terms: ReadonlyArray<string>,
): string[] {
  const normalizedTerms = new Set(terms.map(normalizeCityText).filter(Boolean));
  const slugTerms = new Set(terms.map(normalizeSlug).filter(Boolean));
  if (normalizedTerms.size === 0 && slugTerms.size === 0) return [];

  const childrenByParent = new Map<string, string[]>();
  const matchedRootIds: string[] = [];

  for (const cat of categories) {
    const id = getCategoryId(cat);
    if (!id) continue;
    if (cat.parentId) {
      const parentId = String(cat.parentId);
      const list = childrenByParent.get(parentId) ?? [];
      list.push(id);
      childrenByParent.set(parentId, list);
    }

    const rawCandidates = [id, cat.slug, cat.name, ...(cat.aliases ?? [])].filter(
      (v): v is string => typeof v === 'string',
    );
    if (
      rawCandidates.some(
        (c) => normalizedTerms.has(normalizeCityText(c)) || slugTerms.has(normalizeSlug(c)),
      )
    ) {
      matchedRootIds.push(id);
    }
  }

  const result = new Set<string>();
  const queue = [...matchedRootIds];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (result.has(current)) continue;
    result.add(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      queue.push(childId);
    }
  }

  return Array.from(result);
}

/** Expand category search terms into descendant IDs, slugs, and names/aliases. */
export function expandCategoryFilterSet(
  categories: ReadonlyArray<CategoryDTO>,
  terms: ReadonlyArray<string>,
): {
  categoryIds: string[];
  categorySlugs: string[];
  categoryNames: string[];
} {
  const categoryIds = expandCategoryDescendantIds(categories, terms);
  const idSet = new Set(categoryIds);
  const matched = categories.filter((cat) => idSet.has(getCategoryId(cat)));

  const categorySlugs = Array.from(
    new Set(matched.map((cat) => normalizeSlug(cat.slug)).filter(Boolean)),
  );
  const categoryNames = Array.from(
    new Set(matched.flatMap((cat) => [cat.name, ...(cat.aliases ?? [])]).filter(Boolean)),
  );

  return { categoryIds, categorySlugs, categoryNames };
}

/** Materialize DEFAULT_CATEGORY_TAXONOMY into a flat DTO list with parent links. */
export function buildSeedCategoryList(
  nodes: readonly CategorySeedNode[] = DEFAULT_CATEGORY_TAXONOMY,
  parentId: string | null = null,
): CategoryDTO[] {
  const out: CategoryDTO[] = [];
  for (const node of nodes) {
    const id = `cat-${node.slug}`;
    out.push({
      id,
      name: node.name,
      slug: node.slug,
      aliases: node.aliases ?? [],
      icon: node.icon,
      parentId,
      isActive: true,
    });
    if (node.children && node.children.length > 0) {
      out.push(...buildSeedCategoryList(node.children, id));
    }
  }
  return out;
}

export interface FlatCategoryOptionDTO {
  id: string;
  slug: string;
  name: string;
  aliases: string[];
  parentId: string | null;
  depth: number;
}

/** Flatten category hierarchy in display order preserving tree depth. */
export function flattenCategoryTree(
  categories: ReadonlyArray<CategoryDTO>,
  rootSlug?: string,
): FlatCategoryOptionDTO[] {
  const tree = buildCategoryTree(categories.filter((c) => c.isActive !== false));
  const rootSubtree = rootSlug
    ? (() => {
        const findNode = (nodes: CategoryTreeNodeDTO[]): CategoryTreeNodeDTO | null => {
          for (const node of nodes) {
            if (normalizeSlug(node.slug) === normalizeSlug(rootSlug)) return node;
            const nested = findNode(node.children);
            if (nested) return nested;
          }
          return null;
        };
        const found = findNode(tree);
        return found ? found.children : tree;
      })()
    : tree;

  const flat: FlatCategoryOptionDTO[] = [];
  const visit = (nodes: CategoryTreeNodeDTO[], depth: number) => {
    for (const node of nodes) {
      flat.push({
        id: getCategoryId(node) || `cat-${node.slug}`,
        slug: node.slug,
        name: node.name,
        aliases: node.aliases ?? [],
        parentId: node.parentId ?? null,
        depth,
      });
      if (node.children.length > 0) {
        visit(node.children, depth + 1);
      }
    }
  };
  visit(rootSubtree, 0);
  return flat;
}
