import { Injectable, inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  CanMatch,
  Route,
  Router,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
} from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastrService } from 'ngx-toastr';

@Injectable({
  providedIn: 'root',
})
export class RoleGuard implements CanActivate, CanMatch {
  private authService = inject(AuthService);
  private router = inject(Router);
  private toastr = inject(ToastrService);

  canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.checkAdminRole(state.url);
  }

  canMatch(_route: Route, segments: UrlSegment[]): boolean | UrlTree {
    const returnUrl = '/' + segments.map((s) => s.path).join('/');
    return this.checkAdminRole(returnUrl || '/');
  }

  private checkAdminRole(returnUrl: string): boolean | UrlTree {
    const user = this.authService.currentUserValue;

    if (!this.authService.isAuthenticated() || !user) {
      this.toastr.warning('Please login first', 'Unauthorized');
      return this.router.createUrlTree(['/login'], { queryParams: { returnUrl } });
    }

    if (!this.authService.isAdmin()) {
      this.toastr.error(
        'Access Denied: Only administrators can access this section.',
        'Forbidden (403)',
      );
      return this.router.createUrlTree(['/']);
    }

    return true;
  }
}
