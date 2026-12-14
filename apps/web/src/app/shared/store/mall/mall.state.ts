import { MallDTO } from '@mallcity/shared';

export const MALL_FEATURE_KEY = 'mall';

export interface MallState {
  malls: MallDTO[];
  adminMalls: MallDTO[];
  loading: boolean;
  error: string | null;
}

export const initialMallState: MallState = {
  malls: [],
  adminMalls: [],
  loading: false,
  error: null,
};
