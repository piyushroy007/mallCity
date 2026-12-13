export interface MallDTO {
  id?: string;
  _id?: string;
  /** Canonical City reference ID (string representation of City._id). */
  cityId?: string;
  name: string;
  /** Retained display city name synchronized from the parent City. */
  city: string;
  /** Retained legacy city code synchronized from the parent City during transition. */
  cityCode: number;
  description: string;
  noOffloor: number;
  address: string;
  mallImg: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateMallDTO {
  name: string;
  cityId?: string;
  city?: string;
  cityCode?: number;
  description: string;
  noOffloor: number;
  address: string;
  mallImg?: string;
}

export interface UpdateMallDTO {
  name?: string;
  cityId?: string;
  city?: string;
  cityCode?: number;
  description?: string;
  noOffloor?: number;
  address?: string;
  mallImg?: string;
}
