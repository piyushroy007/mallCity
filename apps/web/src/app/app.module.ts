import { NgModule, ErrorHandler } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';

// UI Libraries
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
import { SharedModule } from './shared/shared.module';
import { AppComponent } from './app.component';
import { HeaderComponent } from './shared/components/header/header.component';
import { FooterComponent } from './shared/components/footer/footer.component';

// Core Interceptors & Handlers
import { AuthInterceptor } from './core/interceptors/auth.interceptor';
import { GlobalErrorHandler } from './core/services/global-error.handler';

// Eager Home Feature
import { HomeComponent } from './features/home/home.component';

export function tokenGetter() {
  return localStorage.getItem('authToken');
}

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    FooterComponent,
    HomeComponent,
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    HttpClientModule,
    SharedModule,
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
      provide: ErrorHandler,
      useClass: GlobalErrorHandler,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true,
    },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
