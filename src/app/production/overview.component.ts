import { Component, OnInit, computed, inject, output, signal } from "@angular/core";
import { ApiClient } from "../api/api-client";
import { describeError } from "../api/errors";
import { Account, Ticket } from "../api/models";
import { IconComponent } from "../icon.component";
import { formatDate, statusLabel } from "./format";
import { productionIcons } from "./production-icons";
import { SessionService } from "./session.service";
import { ProductionView } from "./view";

const OPEN_STATUSES = new Set(["open", "pendingApproval", "approved", "inProgress", "resolved"]);

@Component({
  selector: "app-overview",
  standalone: true,
  imports: [IconComponent],
  template: `
    @if (error()) {
      <p class="form-error" role="alert">{{ error() }}</p>
    }
    <div class="stat-grid">
      <button class="stat-card" (click)="navigateTo.emit('Accounts')">
        <h3>Accounts</h3>
        <strong>{{ accounts().length }}</strong>
        <small
          >{{ countProvider("azure") }} Azure · {{ countProvider("aws") }} AWS ·
          {{ countProvider("onprem") }} on-prem</small
        >
        <small>{{ withCredentials() }} with stored credentials</small>
      </button>
      <button class="stat-card" (click)="navigateTo.emit('Tickets')">
        <h3>Open tickets</h3>
        <strong>{{ openTickets() }}</strong>
        <small>{{ pendingApproval() }} waiting for approval</small>
        <small>{{ awaitingMe() }} waiting for your decision</small>
      </button>
      <div class="stat-card">
        <h3>Signed in as</h3>
        <strong class="stat-text">{{ session.label() || "—" }}</strong>
        <small>{{ session.me()?.email }}</small>
      </div>
    </div>

    <section class="network-section">
      <div class="section-heading">
        <h2>
          Recent tickets
          <span class="count-badge">{{ tickets().length }}</span>
        </h2>
        <button class="text-button" (click)="navigateTo.emit('Tickets')">
          View all tickets<lucide-icon [img]="icons.ArrowRight" [size]="15" />
        </button>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            @for (ticket of recent(); track ticket.id) {
              <tr>
                <td>{{ ticket.title }}</td>
                <td><span class="role-badge">{{ ticket.type }}</span></td>
                <td>{{ ticket.priority }}</td>
                <td>
                  <span [class]="'status ' + ticket.status"
                    ><i></i>{{ label(ticket.status) }}</span
                  >
                </td>
                <td>{{ date(ticket.updatedAt) }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">
                  <div class="empty-state">
                    <lucide-icon [img]="icons.Ticket" [size]="24" /><strong
                      >No tickets yet</strong
                    >
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class OverviewComponent implements OnInit {
  private readonly api = inject(ApiClient);
  readonly session = inject(SessionService);
  readonly icons = productionIcons;
  readonly label = statusLabel;
  readonly date = formatDate;
  readonly navigateTo = output<ProductionView>();

  readonly accounts = signal<Account[]>([]);
  readonly tickets = signal<Ticket[]>([]);
  readonly error = signal("");

  readonly withCredentials = computed(
    () => this.accounts().filter((account) => account.credentialRef).length,
  );
  readonly openTickets = computed(
    () => this.tickets().filter((ticket) => OPEN_STATUSES.has(ticket.status)).length,
  );
  readonly pendingApproval = computed(
    () => this.tickets().filter((ticket) => ticket.status === "pendingApproval").length,
  );
  readonly awaitingMe = computed(
    () =>
      this.tickets().filter(
        (ticket) =>
          ticket.status === "pendingApproval" &&
          (ticket.approvers ?? []).includes(this.session.userId()) &&
          !(ticket.approvals ?? []).some((approval) => approval.approver === this.session.userId()),
      ).length,
  );
  readonly recent = computed(() =>
    [...this.tickets()]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 5),
  );

  async ngOnInit(): Promise<void> {
    const [accounts, tickets] = await Promise.allSettled([
      this.api.listAccounts(),
      this.api.listTickets(),
    ]);
    const failures: string[] = [];
    if (accounts.status === "fulfilled") this.accounts.set(accounts.value);
    else failures.push(`Accounts: ${describeError(accounts.reason)}`);
    if (tickets.status === "fulfilled") this.tickets.set(tickets.value);
    else failures.push(`Tickets: ${describeError(tickets.reason)}`);
    this.error.set(failures.join(" "));
  }

  countProvider(provider: string): number {
    return this.accounts().filter((account) => account.provider === provider).length;
  }
}
