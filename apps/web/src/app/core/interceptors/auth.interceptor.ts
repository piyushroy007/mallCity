import { Injectable, Injector, inject } from "@angular/core";
import {
    HttpErrorResponse,
    HttpEvent,
    HttpHandler,
    HttpInterceptor,
    HttpRequest,
} from "@angular/common/http";
import {
    HttpRequest,
    HttpHandler,
    HttpEvent,
    HttpInterceptor,
    HttpErrorResponse,
} from "@angular/common/http";
import { Observable, throwError } from "rxjs";
import { catchError } from "rxjs/operators";
import { AuthService } from "../services/auth.service";
import { API_BASEURL, APIS } from "../../constant/app.constant";
import { Router } from "@angular/router";
import { Observable, throwError } from "rxjs";
import { catchError, switchMap } from "rxjs/operators";
import { AuthService } from "../services/auth.service";

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
    private injector = inject(Injector);
    private router = inject(Router);

    intercept(
        request: HttpRequest<unknown>,
        next: HttpHandler,
    ): Observable<HttpEvent<unknown>> {
        // Login failures belong to the form. Preserve the guarded return URL for retries.
        if (
            request.method === "POST" &&
            request.url === API_BASEURL + APIS.AUTH + APIS.LOGIN
        ) {
            return next.handle(request);
        }

        const token = localStorage.getItem("authToken");

        let cloned = request.clone({ withCredentials: true });
        if (token) {
            cloned = cloned.clone({
                setHeaders: {
                    Authorization: `Bearer ${token}`,
                },
            });
        }

        const isAuthLifecycleEndpoint =
            request.url.includes("/auth/login") ||
            request.url.includes("/auth/refresh") ||
            request.url.includes("/auth/logout") ||
            request.url.endsWith("/v1/auth");

        return next.handle(cloned).pipe(
            catchError((error: HttpErrorResponse) => {
                if (error.status === 401) {
                    const authService = this.injector.get(AuthService);

                    if (!isAuthLifecycleEndpoint && token) {
                        return authService.refreshSession().pipe(
                            switchMap((refreshed) => {
                                const retryReq = request.clone({
                                    withCredentials: true,
                                    setHeaders: {
                                        Authorization: `Bearer ${refreshed.token}`,
                                    },
                                });
                                return next.handle(retryReq);
                            }),
                            catchError((refreshErr) => {
                                authService.clearLocalSession();
                                this.router.navigate(["/login"], {
                                    queryParams: {
                                        returnUrl: this.router.url || "/",
                                    },
                                });
                                return throwError(() => refreshErr);
                            }),
                        );
                    }

                    if (!isAuthLifecycleEndpoint) {
                        authService.clearLocalSession();
                        this.router.navigate(["/login"], {
                            queryParams: { returnUrl: this.router.url || "/" },
                        });
                    }
                }
                return throwError(() => error);
            }),
        );
    }
}
