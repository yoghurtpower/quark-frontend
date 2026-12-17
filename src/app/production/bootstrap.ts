import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { inject, provideAppInitializer } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { AuthService } from "../api/auth.service";
import { authInterceptor } from "../api/auth.interceptor";
import { ProductionAppComponent } from "./production-app.component";

export function bootstrapProduction(): Promise<unknown> {
  return bootstrapApplication(ProductionAppComponent, {
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideAppInitializer(() => inject(AuthService).init()),
    ],
  });
}
