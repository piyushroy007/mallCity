export interface ShopDTO {
  id?: string;
  _id?: string;
  name: string;
  /** Retained display city name synchronized from parent Mall/City during transition. */
  city: string;
  /** Retained display mall name synchronized from the parent Mall during transition. */
  mallName: string;
  /** Canonical Mall reference ID (string representation of Mall._id). */
  mallId?: string;
  description: string;
  shopType: string;
  floorNo: string;
  shopImg: string;
  address?: string;
  contactNumber?: string;
  rating?: number;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateShopDTO {
  name: string;
  city?: string;
  mallName?: string;
  mallId?: string;
  description: string;
  shopType: string;
  floorNo: string;
  shopImg?: string;
  address?: string;
  contactNumber?: string;
  rating?: number;
}
