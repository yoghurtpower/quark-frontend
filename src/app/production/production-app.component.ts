import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from "@angular/core";
import { ApiClient } from "../api/api-client";
import { AuthService } from "../api/auth.service";
import { environment } from "../../environments/environment";
import { IconComponent } from "../icon.component";
import { ThemeService } from "../theme.service";
import { AccountsComponent } from "./accounts.component";
import { OverviewComponent } from "./overview.component";
import { productionIconProviders, productionIcons } from "./production-icons";
import { SessionService } from "./session.service";
import { TicketsComponent } from "./tickets.component";
import { ToastService } from "./toast.service";
import { ProductionView } from "./view";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [IconComponent, OverviewComponent, TicketsComponent, AccountsComponent],
  providers: [productionIconProviders],
  templateUrl: "./production-app.component.html",
})
export class ProductionAppComponent implements OnInit, OnDestroy {
  readonly theme = inject(ThemeService);
  readonly auth = inject(AuthService);
  readonly session = inject(SessionService);
  readonly toast = inject(ToastService);
  private readonly api = inject(ApiClient);

  readonly icons = productionIcons;
  readonly backend = environment.apiBaseUrl || location.origin;
  readonly navItems: { name: ProductionView; icon: string }[] = [
    { name: "Overview", icon: productionIcons.LayoutDashboard },
    { name: "Tickets", icon: productionIcons.Ticket },
    { name: "Accounts", icon: productionIcons.Boxes },
  ];
  readonly descriptions: Record<ProductionView, string> = {
    Overview: "The state of your MeshQuark backend, accounts, and tickets.",
    Tickets: "Track tasks and change requests, and decide on approvals.",
    Accounts: "Provider accounts and the credentials MeshQuark uses for them.",
  };
  readonly view = signal<ProductionView>("Overview");
  readonly mobileNav = signal(false);
  readonly profileOpen = signal(false);
  readonly health = signal<"checking" | "up" | "down">("checking");
  private healthTimer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    if (!this.auth.signedIn()) return;
    void this.session.load();
    void this.checkHealth();
    this.healthTimer = setInterval(() => void this.checkHealth(), 30_000);
  }

  ngOnDestroy(): void {
    clearInterval(this.healthTimer);
  }

  navigate(view: ProductionView): void {
    this.view.set(view);
    this.mobileNav.set(false);
    this.profileOpen.set(false);
  }

  async checkHealth(): Promise<void> {
    try {
      const { status } = await this.api.health();
      this.health.set(status === "ok" ? "up" : "down");
    } catch {
      this.health.set("down");
    }
  }

  @HostListener("document:keydown.escape")
  closeOverlays(): void {
    this.profileOpen.set(false);
    this.mobileNav.set(false);
  }
}
