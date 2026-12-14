import { ShopDTO } from '@mallcity/shared';

export const SHOP_FEATURE_KEY = 'shop';

export interface ShopState {
  shops: ShopDTO[];
  adminShops: ShopDTO[];
  loading: boolean;
  error: string | null;
}

export const initialShopState: ShopState = {
  shops: [],
  adminShops: [],
  loading: false,
  error: null,
};
