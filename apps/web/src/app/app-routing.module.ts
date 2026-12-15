import { NgModule } from '@angular/core';
import { RouterModule, Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { AuthGuard } from './core/guards/auth.guard';
import { RoleGuard } from './core/guards/role.guard';

export function canonicalRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 2 || segments.length === 3) {
    return { consumed: segments };
  }
  return null;
}

const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  {
    path: 'malls',
    loadChildren: () => import('./features/malls/malls.module').then((m) => m.MallsModule),
  },
  {
    path: 'shops',
    loadChildren: () => import('./features/shops/shops.module').then((m) => m.ShopsModule),
  },
  {
    path: 'dining',
    data: { presetCategory: 'food-and-beverages', pageTitle: 'Dining & Restaurants' },
    loadChildren: () => import('./features/shops/shops.module').then((m) => m.ShopsModule),
  },
  {
    path: 'brands',
    loadChildren: () => import('./features/brands/brands.module').then((m) => m.BrandsModule),
  },
  {
    path: 'search',
    loadChildren: () => import('./features/search/search.module').then((m) => m.SearchModule),
  },
  {
    path: 'login',
    loadChildren: () => import('./features/auth/auth.module').then((m) => m.AuthModule),
  },
  {
    path: 'admin',
    canMatch: [AuthGuard, RoleGuard],
    canActivate: [AuthGuard, RoleGuard],
    loadChildren: () => import('./features/admin/admin.module').then((m) => m.AdminModule),
  },
  // Legacy aliases
  { path: 'core/mallslist', redirectTo: 'malls', pathMatch: 'full' },
  { path: 'core/shopslist', redirectTo: 'shops', pathMatch: 'full' },
  { path: 'auth', redirectTo: 'login', pathMatch: 'full' },
  {
    matcher: canonicalRouteMatcher,
    loadChildren: () =>
      import('./features/canonical/canonical.module').then((m) => m.CanonicalModule),
  },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
