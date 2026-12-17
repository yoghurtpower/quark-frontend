import { KeyValuePipe } from "@angular/common";
import { Component, HostListener, OnInit, computed, inject, signal } from "@angular/core";
import { A11yModule } from "@angular/cdk/a11y";
import { FormsModule } from "@angular/forms";
import { ApiClient } from "../api/api-client";
import { describeError } from "../api/errors";
import {
  Decision,
  NewTicket,
  Ticket,
  TicketFilter,
  TicketApproval,
  TicketPatch,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "../api/models";
import { IconComponent } from "../icon.component";
import { formatDate, parseTags, splitList, statusLabel, tagsToText, toIso } from "./format";
import { productionIcons } from "./production-icons";
import { SessionService } from "./session.service";
import { ToastService } from "./toast.service";

const NEXT_STATUSES: Record<TicketStatus, TicketStatus[]> = {
  open: ["inProgress", "resolved", "withdrawn"],
  pendingApproval: ["withdrawn"],
  approved: ["inProgress", "withdrawn"],
  inProgress: ["open", "resolved", "withdrawn"],
  resolved: ["open", "closed"],
  rejected: [],
  closed: [],
  withdrawn: [],
};

const ACTION_LABELS: Partial<Record<TicketStatus, string>> = {
  inProgress: "Start work",
  resolved: "Mark resolved",
  open: "Reopen",
  closed: "Close ticket",
  withdrawn: "Withdraw",
};

const PRIORITIES: TicketPriority[] = ["low", "medium", "high", "critical"];

@Component({
  selector: "app-tickets",
  standalone: true,
  imports: [FormsModule, A11yModule, KeyValuePipe, IconComponent],
  templateUrl: "./tickets.component.html",
})
export class TicketsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);
  readonly icons = productionIcons;
  readonly label = statusLabel;
  readonly date = formatDate;
  readonly priorities = PRIORITIES;
  readonly actionLabels = ACTION_LABELS;

  readonly tickets = signal<Ticket[]>([]);
  readonly loading = signal(true);
  readonly error = signal("");
  readonly search = signal("");
  readonly typeFilter = signal("");
  readonly statusFilter = signal("");
  readonly scope = signal<"all" | "requested" | "assigned">("all");
  readonly fabricFilter = signal("");
  readonly filtered = computed(() => {
    const term = this.search().toLowerCase();
    return this.tickets().filter((ticket) =>
      `${ticket.title} ${ticket.description ?? ""} ${ticket.requester} ${ticket.assignee ?? ""}`
        .toLowerCase()
        .includes(term),
    );
  });

  readonly createOpen = signal(false);
  readonly formError = signal("");
  readonly busy = signal(false);
  draft = this.emptyDraft();

  readonly selected = signal<Ticket | null>(null);
  readonly editing = signal(false);
  readonly actionError = signal("");
  edit = { title: "", description: "", priority: "medium" as TicketPriority, tags: "" };
  assignee = "";
  comment = "";
  reason = "";

  readonly isFinal = computed(() => {
    const ticket = this.selected();
    return !ticket || NEXT_STATUSES[ticket.status].length === 0;
  });
  readonly nextStatuses = computed(() => {
    const ticket = this.selected();
    if (!ticket) return [];
    return NEXT_STATUSES[ticket.status].filter(
      (status) => status !== "withdrawn" || ticket.requester === this.session.userId(),
    );
  });
  readonly canDecide = computed(() => {
    const ticket = this.selected();
    const me = this.session.userId();
    return (
      !!ticket &&
      ticket.status === "pendingApproval" &&
      (ticket.approvers ?? []).includes(me) &&
      !(ticket.approvals ?? []).some((approval) => approval.approver === me)
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  @HostListener("document:keydown.escape")
  closeOverlays(): void {
    this.createOpen.set(false);
    this.closeDrawer();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const filter: TicketFilter = {
      type: this.typeFilter(),
      status: this.statusFilter(),
      fabric: this.fabricFilter().trim(),
    };
    if (this.scope() === "requested") filter.requester = this.session.userId();
    if (this.scope() === "assigned") filter.assignee = this.session.userId();
    try {
      this.tickets.set(await this.api.listTickets(filter));
      this.error.set("");
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  setFilter(kind: "type" | "status" | "scope", value: string): void {
    if (kind === "type") this.typeFilter.set(value);
    else if (kind === "status") this.statusFilter.set(value);
    else this.scope.set(value as "all" | "requested" | "assigned");
    void this.load();
  }

  openCreate(): void {
    this.draft = this.emptyDraft();
    this.formError.set("");
    this.createOpen.set(true);
  }

  async create(): Promise<void> {
    let tags: Record<string, string>;
    try {
      tags = parseTags(this.draft.tags);
    } catch (error) {
      this.formError.set((error as Error).message);
      return;
    }
    const draft = this.draft;
    const ticket: NewTicket = {
      type: draft.type,
      title: draft.title.trim(),
      description: draft.description.trim() || undefined,
      priority: draft.priority,
      fabric: draft.fabric.trim() || undefined,
      assignee: draft.assignee.trim() || undefined,
      tags: Object.keys(tags).length ? tags : undefined,
      approvers: draft.type === "changeRequest" ? splitList(draft.approvers) : undefined,
      details:
        draft.type === "task"
          ? { dueAt: toIso(draft.dueAt) }
          : {
              justification: draft.justification.trim(),
              rollbackPlan: draft.rollbackPlan.trim() || undefined,
              plannedAt: toIso(draft.plannedAt),
            },
    };
    this.busy.set(true);
    try {
      const created = await this.api.createTicket(ticket);
      this.tickets.update((tickets) => [...tickets, created]);
      this.createOpen.set(false);
      this.toast.show(`Ticket "${created.title}" created.`);
    } catch (error) {
      this.formError.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  decisionOf(ticket: Ticket, approver: string): TicketApproval | undefined {
    return (ticket.approvals ?? []).find((approval) => approval.approver === approver);
  }

  async select(ticket: Ticket): Promise<void> {
    this.open(ticket);
    try {
      this.replace(await this.api.getTicket(ticket.id));
    } catch (error) {
      this.actionError.set(describeError(error));
    }
  }

  closeDrawer(): void {
    this.selected.set(null);
    this.editing.set(false);
  }

  startEdit(ticket: Ticket): void {
    this.edit = {
      title: ticket.title,
      description: ticket.description ?? "",
      priority: ticket.priority,
      tags: tagsToText(ticket.tags),
    };
    this.actionError.set("");
    this.editing.set(true);
  }

  saveEdit(ticket: Ticket): Promise<void> {
    let tags: Record<string, string>;
    try {
      tags = parseTags(this.edit.tags);
    } catch (error) {
      this.actionError.set((error as Error).message);
      return Promise.resolve();
    }
    const patch: TicketPatch = {};
    if (this.edit.title.trim() !== ticket.title) patch.title = this.edit.title.trim();
    if (this.edit.description !== (ticket.description ?? "")) patch.description = this.edit.description;
    if (this.edit.priority !== ticket.priority) patch.priority = this.edit.priority;
    if (this.edit.tags.trim() !== tagsToText(ticket.tags).trim()) patch.tags = tags;
    if (!Object.keys(patch).length) {
      this.editing.set(false);
      return Promise.resolve();
    }
    return this.run(() => this.api.updateTicket(ticket.id, patch), "Ticket updated.", () =>
      this.editing.set(false),
    );
  }

  assign(ticket: Ticket, assignee: string): Promise<void> {
    return this.run(
      () => this.api.assignTicket(ticket.id, assignee.trim()),
      assignee.trim() ? "Ticket assigned." : "Ticket unassigned.",
    );
  }

  changeStatus(ticket: Ticket, status: TicketStatus): Promise<void> {
    return this.run(() => this.api.setTicketStatus(ticket.id, status), `Ticket is now ${statusLabel(status).toLowerCase()}.`);
  }

  addComment(ticket: Ticket): Promise<void> {
    return this.run(() => this.api.commentOnTicket(ticket.id, this.comment), "Comment added.", () =>
      (this.comment = ""),
    );
  }

  decide(ticket: Ticket, decision: Decision): Promise<void> {
    return this.run(
      () => this.api.decideTicket(ticket.id, decision, this.reason.trim()),
      decision === "approve" ? "Approval recorded." : "Denial recorded.",
      () => (this.reason = ""),
    );
  }

  private open(ticket: Ticket): void {
    this.selected.set(ticket);
    this.editing.set(false);
    this.actionError.set("");
    this.assignee = ticket.assignee ?? "";
    this.comment = "";
    this.reason = "";
  }

  private async run(action: () => Promise<Ticket>, message: string, after?: () => void): Promise<void> {
    this.busy.set(true);
    this.actionError.set("");
    try {
      this.replace(await action());
      after?.();
      this.toast.show(message);
    } catch (error) {
      this.actionError.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private replace(ticket: Ticket): void {
    this.tickets.update((tickets) => tickets.map((item) => (item.id === ticket.id ? ticket : item)));
    this.selected.set(ticket);
    this.assignee = ticket.assignee ?? "";
  }

  private emptyDraft() {
    return {
      type: "task" as TicketType,
      title: "",
      description: "",
      priority: "medium" as TicketPriority,
      fabric: "",
      assignee: "",
      approvers: "",
      tags: "",
      dueAt: "",
      justification: "",
      rollbackPlan: "",
      plannedAt: "",
    };
  }
}
