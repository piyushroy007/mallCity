import { CheckCityResponseDTO, CityDTO } from '@mallcity/shared';

export const CITY_FEATURE_KEY = 'city';

export interface CityState {
  cities: CityDTO[];
  adminCities: CityDTO[];
  checkCityResponse: CheckCityResponseDTO;
  loading: boolean;
  error: string | null;
}

export const initialCityState: CityState = {
  cities: [],
  adminCities: [],
  checkCityResponse: { cityCode: 0, msg: '', name: '', state: '', value: false },
  loading: false,
  error: null,
};
