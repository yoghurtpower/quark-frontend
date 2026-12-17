import { bootstrapApplication } from "@angular/platform-browser";
import { environment } from "./environments/environment";

async function start(): Promise<void> {
  if (environment.mode === "production") {
    const { bootstrapProduction } = await import("./app/production/bootstrap");
    await bootstrapProduction();
    return;
  }
  const { AppComponent } = await import("./app/app.component");
  await bootstrapApplication(AppComponent);
}

start().catch(console.error);
