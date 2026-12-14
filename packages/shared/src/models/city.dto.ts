import { GeoPointDTO } from './geo.dto';

export interface CityDTO {
  id?: string;
  _id?: string;
  name: string;
  /** Preferred guest-facing city label when distinct from official name (e.g. Gurgaon vs Gurugram). */
  displayName?: string;
  /** Searchable alternative city names/spellings (e.g. ["Gurgaon", "Gurugram"]). */
  aliases?: string[];
  /** Normalized URL-safe slug (e.g. "gurugram"). */
  slug?: string;
  /** Legacy numeric city identifier retained during client transition. */
  cityCode: number;
  /** State / province / region name (e.g. "Haryana"). */
  state: string;
  /** ISO 3166-1 alpha-2 country code (e.g. "IN"). */
  countryCode?: string;
  /** IANA timezone identifier (e.g. "Asia/Kolkata"). */
  timezone?: string;
  /** Optional GeoJSON Point [longitude, latitude]. */
  center?: GeoPointDTO;
  /** Whether the city is active in public discovery. */
  isActive?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateCityDTO {
  name: string;
  displayName?: string;
  aliases?: string[];
  slug?: string;
  cityCode: number;
  state: string;
  countryCode?: string;
  timezone?: string;
  center?: GeoPointDTO;
  isActive?: boolean;
}

export interface UpdateCityDTO {
  name?: string;
  displayName?: string;
  aliases?: string[];
  slug?: string;
  cityCode?: number;
  state?: string;
  countryCode?: string;
  timezone?: string;
  center?: GeoPointDTO | null;
  isActive?: boolean;
}

export interface CheckCityResponseDTO {
  value: boolean;
  msg: string;
  name: string;
  displayName?: string;
  slug?: string;
  state: string;
  countryCode?: string;
  cityCode: number;
  id?: string;
}
