export const AUDIENCE_CODES = ['MEN', 'WOMEN', 'KIDS'] as const;

export type AudienceCode = (typeof AUDIENCE_CODES)[number];

export const AUDIENCE_LABELS: Record<AudienceCode, string> = {
  MEN: 'Men',
  WOMEN: 'Women',
  KIDS: 'Kids',
};

export function formatAudienceLabel(code: string): string {
  const normalized = code.trim().toUpperCase() as AudienceCode;
  return AUDIENCE_LABELS[normalized] ?? code;
}

export interface ShopOfferingDTO {
  categoryId: string;
  categorySlug?: string;
  categoryName?: string;
  audiences: AudienceCode[];
}

export interface CategoryDTO {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
  aliases?: string[];
  parentId?: string | null;
  icon?: string;
  isActive?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateCategoryDTO {
  name: string;
  slug?: string;
  aliases?: string[];
  parentId?: string | null;
  icon?: string;
  isActive?: boolean;
}

export interface UpdateCategoryDTO {
  name?: string;
  slug?: string;
  aliases?: string[];
  parentId?: string | null;
  icon?: string;
  isActive?: boolean;
  reassignToCategoryId?: string;
}

export interface CategoryTreeNodeDTO extends CategoryDTO {
  children: CategoryTreeNodeDTO[];
}
