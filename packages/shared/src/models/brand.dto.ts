import { CityDTO } from './city.dto';
import { MallDTO } from './mall.dto';
import { ShopDTO } from './shop.dto';

export interface BrandDTO {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
  aliases?: string[];
  logo?: string;
  description?: string;
  website?: string;
  /** Suggested default categories for outlets of this brand (outlets may override). */
  defaultCategoryIds?: string[];
  isActive?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateBrandDTO {
  name: string;
  slug?: string;
  aliases?: string[];
  logo?: string;
  description?: string;
  website?: string;
  defaultCategoryIds?: string[];
  isActive?: boolean;
}

export interface UpdateBrandDTO {
  name?: string;
  slug?: string;
  aliases?: string[];
  logo?: string | null;
  description?: string | null;
  website?: string | null;
  defaultCategoryIds?: string[];
  isActive?: boolean;
}

export interface BrandBranchDTO {
  shop: ShopDTO;
  mall: Pick<MallDTO, 'id' | 'name' | 'slug' | 'address' | 'directionsUrl' | 'status'>;
}

export interface CityBrandBranchesResponseDTO {
  city: CityDTO;
  brand: BrandDTO;
  branches: BrandBranchDTO[];
}
