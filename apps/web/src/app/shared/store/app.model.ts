import { CheckCityResponseDTO, CityDTO, MallDTO, ShopDTO } from '@mallcity/shared';

export interface AppStateModel {
  cities: CityDTO[];
  adminCities: CityDTO[];
  malls: MallDTO[];
  adminMalls: MallDTO[];
  shops: ShopDTO[];
  adminShops: ShopDTO[];
  selectedCity: string;
  selectedMall: MallDTO | null;
  checkCityResponse: CheckCityResponseDTO;
  loading: boolean;
  error: string | null;
}
