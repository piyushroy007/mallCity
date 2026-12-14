export interface PaginationQueryDTO {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginationMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PagedResponseDTO<T> {
  items: T[];
  meta: PaginationMetaDTO;
}

export interface ApiErrorDTO {
  success: false;
  statusCode: number;
  message: string;
  details?: string[];
  stack?: string;
}

export interface MutationResponseDTO<T> {
  msg: string;
  name?: string;
  data: T;
}

export interface IndianCityReferenceDTO {
  City: string;
  State: string;
  District: string;
}

export interface IndianCitiesPayloadDTO {
  cities: IndianCityReferenceDTO[];
}
