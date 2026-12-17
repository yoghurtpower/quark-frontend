import { HttpErrorResponse, HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, from, switchMap, throwError } from "rxjs";
import { environment } from "../../environments/environment";
import { AuthService } from "./auth.service";

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const base = environment.apiBaseUrl;
  if (!request.url.startsWith(`${base}/`) || request.url === `${base}/health`) {
    return next(request);
  }
  return from(auth.accessToken()).pipe(
    switchMap((token) => next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    catchError((error) => {
      if (error instanceof HttpErrorResponse && error.status === 401) void auth.login();
      return throwError(() => error);
    }),
  );
};
