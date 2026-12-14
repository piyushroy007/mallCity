import '@angular/compiler';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { combineReducers } from '@ngrx/store';
import { CityDTO, MallDTO, ShopDTO } from '@mallcity/shared';
import {
  getAdminCityList,
  getCityList,
  getCityListFailure,
  getCityListSuccess,
  updateCitySuccess,
} from '../src/app/shared/store/city/city.actions';
import { cityReducer } from '../src/app/shared/store/city/city.reducer';
import {
  selectAdminCities,
  selectCities,
  selectCityError,
  selectCityLoading,
} from '../src/app/shared/store/city/city.selectors';
import { CITY_FEATURE_KEY, CityState } from '../src/app/shared/store/city/city.state';
import {
  addMallFailure,
  getAdminMallList,
  getMallList,
  getMallListFailure,
  getMallListSuccess,
  updateMallSuccess,
} from '../src/app/shared/store/mall/mall.actions';
import { mallReducer } from '../src/app/shared/store/mall/mall.reducer';
import {
  selectAdminMalls,
  selectMallError,
  selectMallLoading,
  selectMalls,
} from '../src/app/shared/store/mall/mall.selectors';
import { MALL_FEATURE_KEY, MallState } from '../src/app/shared/store/mall/mall.state';
import {
  getAdminShopList,
  getAdminShopListFailure,
  getShopList,
  getShopListFailure,
  getShopListSuccess,
  updateShopSuccess,
} from '../src/app/shared/store/shop/shop.actions';
import { shopReducer } from '../src/app/shared/store/shop/shop.reducer';
import {
  selectAdminShops,
  selectShopError,
  selectShopLoading,
  selectShops,
} from '../src/app/shared/store/shop/shop.selectors';
import { SHOP_FEATURE_KEY, ShopState } from '../src/app/shared/store/shop/shop.state';

interface RootStoreShape {
  [CITY_FEATURE_KEY]: CityState;
  [MALL_FEATURE_KEY]: MallState;
  [SHOP_FEATURE_KEY]: ShopState;
}

const rootReducer = combineReducers<RootStoreShape>({
  [CITY_FEATURE_KEY]: cityReducer,
  [MALL_FEATURE_KEY]: mallReducer,
  [SHOP_FEATURE_KEY]: shopReducer,
});

function sampleCity(id: string, name: string): CityDTO {
  return { id, _id: id, cityCode: 101, name, state: 'Haryana', isActive: true };
}

function sampleMall(id: string, name: string): MallDTO {
  return {
    id,
    _id: id,
    name,
    city: 'Gurgaon',
    cityCode: 101,
    address: 'NH-8',
    noOffloor: 4,
    mallImg: 'img.jpg',
    description: 'Mall',
  };
}

function sampleShop(id: string, name: string): ShopDTO {
  return {
    id,
    _id: id,
    name,
    shopNumber: 'G-1',
    floorNo: 'ground',
    shopType: 'Clothes',
    mallId: 'mall-1',
    mallName: 'Ambience Mall',
    city: 'Gurgaon',
    description: 'Store',
    shopImg: 'shop.jpg',
  };
}

describe('MC-001: Separate NgRx Feature States Isolation', () => {
  it('keeps overlapping city, mall, and shop loading indicators completely isolated', () => {
    let state = rootReducer(undefined, { type: '@@INIT' });

    assert.equal(selectCityLoading(state), false);
    assert.equal(selectMallLoading(state), false);
    assert.equal(selectShopLoading(state), false);

    // Start overlapping requests for city and mall
    state = rootReducer(state, getCityList());
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectMallLoading(state), false);
    assert.equal(selectShopLoading(state), false);

    state = rootReducer(state, getMallList({ cityName: 'Gurgaon' }));
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectMallLoading(state), true);
    assert.equal(selectShopLoading(state), false);

    // Start shop request while both city and mall are pending
    state = rootReducer(state, getShopList({ filters: { mallId: 'mall-1' } }));
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectMallLoading(state), true);
    assert.equal(selectShopLoading(state), true);

    // Mall resolves first; city and shop must remain pending
    const malls = [sampleMall('mall-1', 'Ambience Mall')];
    state = rootReducer(state, getMallListSuccess({ malls }));
    assert.equal(selectMallLoading(state), false);
    assert.deepEqual(selectMalls(state), malls);
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectShopLoading(state), true);

    // Shop resolves next; city still stays loading
    const shops = [sampleShop('shop-1', 'Nike')];
    state = rootReducer(state, getShopListSuccess({ shops }));
    assert.equal(selectShopLoading(state), false);
    assert.deepEqual(selectShops(state), shops);
    assert.equal(selectCityLoading(state), true);

    // City finishes last
    const cities = [sampleCity('city-1', 'Gurgaon')];
    state = rootReducer(state, getCityListSuccess({ cities }));
    assert.equal(selectCityLoading(state), false);
    assert.deepEqual(selectCities(state), cities);
  });

  it('isolates errors across slices and preserves healthy sibling data', () => {
    let state = rootReducer(undefined, { type: '@@INIT' });
    const cities = [sampleCity('city-1', 'Gurgaon')];
    const malls = [sampleMall('mall-1', 'Ambience Mall')];

    state = rootReducer(state, getCityListSuccess({ cities }));
    state = rootReducer(state, getMallListSuccess({ malls }));
    state = rootReducer(state, getShopList({ filters: { mallId: 'mall-1' } }));
    state = rootReducer(state, getShopListFailure({ error: 'Shop API timeout' }));

    assert.equal(selectShopError(state), 'Shop API timeout');
    assert.equal(selectShopLoading(state), false);
    assert.equal(selectCityError(state), null);
    assert.equal(selectMallError(state), null);
    assert.deepEqual(selectCities(state), cities);
    assert.deepEqual(selectMalls(state), malls);

    // Triggering a fresh mall request clears mall error only, leaving shop error intact
    state = rootReducer(state, getMallListFailure({ error: 'Mall API down' }));
    assert.equal(selectMallError(state), 'Mall API down');
    assert.equal(selectShopError(state), 'Shop API timeout');

    state = rootReducer(state, getMallList({ cityName: 'Gurgaon' }));
    assert.equal(selectMallError(state), null);
    assert.equal(selectMallLoading(state), true);
    assert.equal(selectShopError(state), 'Shop API timeout');
  });

  it('tracks admin list loading/errors independently per resource and guards entity updates', () => {
    let state = rootReducer(undefined, { type: '@@INIT' });

    state = rootReducer(state, getAdminCityList());
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectMallLoading(state), false);

    state = rootReducer(state, getAdminMallList());
    assert.equal(selectCityLoading(state), true);
    assert.equal(selectMallLoading(state), true);

    state = rootReducer(state, addMallFailure({ error: 'Validation failed' }));
    assert.equal(selectMallError(state), 'Validation failed');
    assert.equal(selectMallLoading(state), false);
    assert.equal(selectCityLoading(state), true);

    state = rootReducer(state, getAdminShopList());
    state = rootReducer(state, getAdminShopListFailure({ error: 'Unauthorized' }));
    assert.equal(selectShopError(state), 'Unauthorized');

    // Update with missing IDs must not overwrite all entries via undefined === undefined
    state = rootReducer(
      state,
      getCityListSuccess({ cities: [sampleCity('city-1', 'Gurgaon'), sampleCity('city-2', 'Noida')] }),
    );
    state = rootReducer(state, getCityListFailure({ error: 'transient' }));
    state = rootReducer(
      state,
      updateCitySuccess({
        city: { cityCode: 999, name: 'Ghost', state: 'Delhi' },
      }),
    );
    assert.equal(selectCities(state)[0].name, 'Gurgaon');
    assert.equal(selectCities(state)[1].name, 'Noida');

    // Matching entity update updates only matching row cleanly
    state = rootReducer(
      state,
      updateCitySuccess({
        city: sampleCity('city-1', 'Gurugram'),
      }),
    );
    assert.equal(selectCities(state)[0].name, 'Gurugram');
    assert.equal(selectCities(state)[1].name, 'Noida');
    assert.deepEqual(selectAdminCities(state), []);
    assert.deepEqual(selectAdminMalls(state), []);
    assert.deepEqual(selectAdminShops(state), []);

    // Confirm mall/shop update actions only touch their own slice
    const mallRefBefore = state.mall;
    const shopRefBefore = state.shop;
    state = rootReducer(state, updateCitySuccess({ city: sampleCity('city-2', 'Greater Noida') }));
    assert.equal(state.mall, mallRefBefore);
    assert.equal(state.shop, shopRefBefore);

    state = rootReducer(state, updateMallSuccess({ mall: sampleMall('mall-1', 'X') }));
    state = rootReducer(state, updateShopSuccess({ shop: sampleShop('shop-1', 'Y') }));
    assert.equal(selectMallError(state), null);
    assert.equal(selectShopError(state), null);
  });
});
