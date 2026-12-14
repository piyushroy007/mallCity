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
export class AuthGuard implements CanActivate, CanMatch {
  private authService = inject(AuthService);
  private router = inject(Router);
  private toastr = inject(ToastrService);

  canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.checkAuth(state.url);
  }

  canMatch(_route: Route, segments: UrlSegment[]): boolean | UrlTree {
    const returnUrl = '/' + segments.map((s) => s.path).join('/');
    return this.checkAuth(returnUrl || '/');
  }

  private checkAuth(returnUrl: string): boolean | UrlTree {
    if (this.authService.isAuthenticated()) {
      return true;
    }

    this.toastr.warning('Please log in to continue.', 'Authentication Required');
    return this.router.createUrlTree(['/login'], { queryParams: { returnUrl } });
  }
}
