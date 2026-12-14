import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

// Material & UI Libraries
import { MaterialModule } from './Material.Module';
import { ToastrModule } from 'ngx-toastr';
import { JwtModule } from '@auth0/angular-jwt';

// NgRx
import { StoreModule } from '@ngrx/store';
import { EffectsModule } from '@ngrx/effects';
import { CITY_FEATURE_KEY } from './shared/store/city/city.state';
import { cityReducer } from './shared/store/city/city.reducer';
import { CityEffects } from './shared/store/city/city.effects';
import { MALL_FEATURE_KEY } from './shared/store/mall/mall.state';
import { mallReducer } from './shared/store/mall/mall.reducer';
import { MallEffects } from './shared/store/mall/mall.effects';
import { SHOP_FEATURE_KEY } from './shared/store/shop/shop.state';
import { shopReducer } from './shared/store/shop/shop.reducer';
import { ShopEffects } from './shared/store/shop/shop.effects';
import { loggerMetaReducer } from './shared/store/meta-reducers/logger.metareducer';

// Routing & Shell
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { HeaderComponent } from './shared/components/header/header.component';
import { FooterComponent } from './shared/components/footer/footer.component';
import { CardComponent } from './shared/components/card/card.component';
import { HighlightsColorDirective } from './shared/directives/highlights-color.directive';
import { RepeatitemsDirective } from './shared/directives/repeatitems.directive';

// Core Interceptors
import { AuthInterceptor } from './core/interceptors/auth.interceptor';

// Features
import { HomeComponent } from './features/home/home.component';
import { MallListComponent } from './features/malls/mall-list.component';
import { ShopListComponent } from './features/shops/shop-list.component';
import { LoginComponent } from './features/auth/login.component';
import { AdminHomeComponent } from './features/admin/components/admin-home/admin-home.component';
import { AddCityComponent } from './features/admin/components/add-city/add-city.component';
import { CityListComponent } from './features/admin/components/city-list/city-list.component';
import { MallsComponent } from './features/admin/components/malls/malls.component';
import { MallAdminListComponent } from './features/admin/components/mall-list/mall-list.component';
import { FloorsComponent } from './features/admin/components/floors/floors.component';
import { CategoriesComponent } from './features/admin/components/categories/categories.component';
import { BrandsComponent } from './features/admin/components/brands/brands.component';
import { ActivityComponent } from './features/admin/components/activity/activity.component';
import { ImportComponent } from './features/admin/components/import/import.component';
import { HoursEditorComponent } from './features/admin/components/hours-editor/hours-editor.component';
import { DashboardComponent } from './features/admin/components/dashboard/dashboard.component';
import { StoresComponent } from './features/admin/components/stores/stores.component';
import { StoreAdminListComponent } from './features/admin/components/store-list/store-list.component';

export function tokenGetter() {
  return localStorage.getItem('authToken');
}

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    FooterComponent,
    CardComponent,
    HighlightsColorDirective,
    RepeatitemsDirective,
    HomeComponent,
    MallListComponent,
    ShopListComponent,
    LoginComponent,
    AdminHomeComponent,
    AddCityComponent,
    CityListComponent,
    MallsComponent,
    MallAdminListComponent,
    FloorsComponent,
    CategoriesComponent,
    BrandsComponent,
    ActivityComponent,
    ImportComponent,
    HoursEditorComponent,
    DashboardComponent,
    StoresComponent,
    StoreAdminListComponent,
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    MaterialModule,
    AppRoutingModule,
    ToastrModule.forRoot({
      positionClass: 'toast-bottom-right',
      preventDuplicates: true,
      timeOut: 3500,
    }),
    JwtModule.forRoot({
      config: {
        tokenGetter,
        allowedDomains: ['localhost:5000'],
      },
    }),
    StoreModule.forRoot(
      {
        [CITY_FEATURE_KEY]: cityReducer,
        [MALL_FEATURE_KEY]: mallReducer,
        [SHOP_FEATURE_KEY]: shopReducer,
      },
      { metaReducers: [loggerMetaReducer] },
    ),
    EffectsModule.forRoot([CityEffects, MallEffects, ShopEffects]),
  ],
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true,
    },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
