import { AudienceCode } from './category.dto';
import { CityDTO } from './city.dto';
import { MallDTO } from './mall.dto';
import { ShopDTO } from './shop.dto';
import { PaginationMetaDTO } from './api.dto';

export type IntentMallMatchState = 'MATCH' | 'VERIFIED_ZERO' | 'UNVERIFIED_ZERO';

export interface ParsedSearchIntentDTO {
  rawQuery: string;
  cityQuery?: string;
  matchedCategorySlugs: string[];
  matchedCategoryNames: string[];
  audiences: AudienceCode[];
  matchedBrandSlugs: string[];
  matchedBrandNames: string[];
  floorCodes: string[];
  openNow: boolean;
  freeKeywords: string[];
}

export interface SearchOutletPreviewDTO {
  id: string;
  name: string;
  slug?: string;
  shopNumber?: string;
  floorCodes: string[];
  floorNo?: string;
  status?: ShopDTO['status'];
  openingStatus?: ShopDTO['openingStatus'];
}

export interface RankedSearchMallDTO {
  mall: MallDTO;
  matchingCount: number;
  matchedBrandCount: number;
  matchState: IntentMallMatchState;
  explanation: string;
  matchingShops: SearchOutletPreviewDTO[];
}

export interface ShoppingIntentSearchResponseDTO {
  query: string;
  parsedIntent: ParsedSearchIntentDTO;
  city?: CityDTO;
  ambiguousCities?: CityDTO[];
  unavailableCity?: string;
  onlyMatches: boolean;
  totalMatchedMalls: number;
  topRecommendation?: string;
  rankedMalls: RankedSearchMallDTO[];
  meta: PaginationMetaDTO;
}
