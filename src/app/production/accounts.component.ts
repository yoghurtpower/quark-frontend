import { KeyValuePipe } from "@angular/common";
import { Component, HostListener, OnInit, computed, inject, signal } from "@angular/core";
import { A11yModule } from "@angular/cdk/a11y";
import { FormsModule } from "@angular/forms";
import { ApiClient } from "../api/api-client";
import { describeError } from "../api/errors";
import { Account, Provider } from "../api/models";
import { IconComponent } from "../icon.component";
import { AccountCredentialsComponent } from "./account-credentials.component";
import { formatDate, parseTags, statusLabel, tagsToText } from "./format";
import { productionIcons } from "./production-icons";
import { ToastService } from "./toast.service";

const PROVIDER_NAMES: Record<Provider, string> = { azure: "Azure", aws: "AWS", onprem: "On-prem" };

@Component({
  selector: "app-accounts",
  standalone: true,
  imports: [FormsModule, A11yModule, KeyValuePipe, IconComponent, AccountCredentialsComponent],
  templateUrl: "./accounts.component.html",
})
export class AccountsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(ToastService);
  readonly icons = productionIcons;
  readonly label = statusLabel;
  readonly date = formatDate;
  readonly providerName = (provider: Provider) => PROVIDER_NAMES[provider];

  readonly accounts = signal<Account[]>([]);
  readonly loading = signal(true);
  readonly error = signal("");
  readonly search = signal("");
  readonly providerFilter = signal<"all" | Provider>("all");
  readonly filtered = computed(() => {
    const term = this.search().toLowerCase();
    return this.accounts().filter((account) =>
      `${account.name} ${account.provider} ${account.externalId ?? ""} ${account.owner ?? ""}`
        .toLowerCase()
        .includes(term),
    );
  });

  readonly createOpen = signal(false);
  readonly formError = signal("");
  readonly busy = signal(false);
  draft = this.emptyDraft();

  readonly selected = signal<Account | null>(null);
  readonly editing = signal(false);
  readonly actionError = signal("");
  readonly confirmDelete = signal(false);
  edit = { name: "", owner: "", tags: "" };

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
    try {
      const provider = this.providerFilter();
      this.accounts.set(await this.api.listAccounts(provider === "all" ? undefined : provider));
      this.error.set("");
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  setProviderFilter(value: "all" | Provider): void {
    this.providerFilter.set(value);
    void this.load();
  }

  externalIdLabel(provider: Provider): string {
    return provider === "azure"
      ? "Subscription ID"
      : provider === "aws"
        ? "Account ID"
        : "Identifier (optional)";
  }

  externalIdHint(provider: Provider): string {
    return provider === "azure"
      ? "A GUID, for example 3f2504e0-4f89-41d3-9a0c-0305e82c3301."
      : provider === "aws"
        ? "The 12-digit AWS account ID."
        : "Free text, for example the site or organization name.";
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
    this.busy.set(true);
    try {
      const created = await this.api.createAccount({
        name: this.draft.name.trim(),
        provider: this.draft.provider,
        externalId: this.draft.externalId.trim() || undefined,
        owner: this.draft.owner.trim() || undefined,
        tags: Object.keys(tags).length ? tags : undefined,
      });
      this.accounts.update((accounts) => [...accounts, created]);
      this.createOpen.set(false);
      this.toast.show(`${created.name} registered.`);
    } catch (error) {
      this.formError.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  select(account: Account): void {
    this.selected.set(account);
    this.editing.set(false);
    this.confirmDelete.set(false);
    this.actionError.set("");
  }

  closeDrawer(): void {
    this.selected.set(null);
    this.editing.set(false);
    this.confirmDelete.set(false);
  }

  startEdit(account: Account): void {
    this.edit = { name: account.name, owner: account.owner ?? "", tags: tagsToText(account.tags) };
    this.actionError.set("");
    this.editing.set(true);
  }

  async saveEdit(account: Account): Promise<void> {
    let tags: Record<string, string>;
    try {
      tags = parseTags(this.edit.tags);
    } catch (error) {
      this.actionError.set((error as Error).message);
      return;
    }
    this.busy.set(true);
    try {
      this.replace(await this.api.updateAccount(account.id, { name: this.edit.name, owner: this.edit.owner, tags }));
      this.editing.set(false);
      this.actionError.set("");
      this.toast.show("Account updated.");
    } catch (error) {
      this.actionError.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  async refresh(account: Account): Promise<void> {
    try {
      this.replace(await this.api.getAccount(account.id));
    } catch (error) {
      this.actionError.set(describeError(error));
    }
  }

  async remove(account: Account): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.deleteAccount(account.id);
      this.accounts.update((accounts) => accounts.filter((item) => item.id !== account.id));
      this.closeDrawer();
      this.toast.show(`${account.name} deregistered.`);
    } catch (error) {
      this.confirmDelete.set(false);
      this.actionError.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private replace(account: Account): void {
    this.accounts.update((accounts) => accounts.map((item) => (item.id === account.id ? account : item)));
    this.selected.set(account);
  }

  private emptyDraft() {
    return { name: "", provider: "azure" as Provider, externalId: "", owner: "", tags: "" };
  }
}
