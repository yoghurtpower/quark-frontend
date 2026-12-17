import { Component, computed, inject, input, output, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiClient } from "../api/api-client";
import { describeError } from "../api/errors";
import { Account, CredentialDocument, CredentialsTestResult } from "../api/models";
import { IconComponent } from "../icon.component";
import { productionIcons } from "./production-icons";
import { ToastService } from "./toast.service";

interface TypeOption {
  value: string;
  label: string;
}

const TYPE_OPTIONS: Record<string, TypeOption[]> = {
  azure: [
    { value: "client_secret", label: "Service principal with client secret" },
    { value: "client_certificate", label: "Service principal with certificate" },
    { value: "managed_identity", label: "Managed identity of MeshQuark" },
    { value: "workload_identity", label: "Workload identity of MeshQuark" },
  ],
  aws: [
    { value: "static", label: "Static access key" },
    { value: "assume_role", label: "Assume role" },
    { value: "web_identity", label: "Web identity" },
    { value: "ec2_instance_role", label: "EC2 instance role of MeshQuark" },
  ],
};

const USED_BY: Record<string, string[]> = {
  tenantId: ["client_secret", "client_certificate", "workload_identity"],
  clientId: ["client_secret", "client_certificate", "managed_identity", "workload_identity"],
  clientSecret: ["client_secret"],
  certificate: ["client_certificate"],
  certificatePassword: ["client_certificate"],
  region: ["static", "assume_role", "web_identity", "ec2_instance_role"],
  accessKeyId: ["static"],
  secretAccessKey: ["static"],
  sessionToken: ["static"],
  roleArn: ["assume_role", "web_identity"],
  roleSessionName: ["assume_role", "web_identity"],
  externalId: ["assume_role"],
};

const EMPTY_FORM = {
  tenantId: "",
  clientId: "",
  clientSecret: "",
  certificate: "",
  certificatePassword: "",
  region: "",
  accessKeyId: "",
  secretAccessKey: "",
  sessionToken: "",
  roleArn: "",
  roleSessionName: "",
  externalId: "",
};

@Component({
  selector: "app-account-credentials",
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: "./account-credentials.component.html",
})
export class AccountCredentialsComponent {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(ToastService);
  readonly icons = productionIcons;

  readonly account = input.required<Account>();
  readonly changed = output<void>();

  readonly options = computed(() => TYPE_OPTIONS[this.account().provider] ?? []);
  readonly formOpen = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly confirmRemove = signal(false);
  readonly testResult = signal<CredentialsTestResult | null>(null);
  readonly types = signal<string[]>([]);
  form = { ...EMPTY_FORM };

  uses(field: string): boolean {
    return this.types().some((type) => USED_BY[field]?.includes(type));
  }

  toggleType(value: string): void {
    this.types.update((types) =>
      types.includes(value) ? types.filter((type) => type !== value) : [...types, value],
    );
  }

  openForm(): void {
    this.resetForm();
    this.error.set("");
    this.testResult.set(null);
    this.confirmRemove.set(false);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.resetForm();
    this.formOpen.set(false);
  }

  async submit(): Promise<void> {
    const document = this.buildDocument();
    this.busy.set(true);
    this.error.set("");
    try {
      const stored = await this.api.putCredentials(this.account().id, document);
      this.toast.show(stored.created ? "Credentials stored." : "Credentials replaced.");
      this.closeForm();
      this.changed.emit();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  async test(): Promise<void> {
    this.busy.set(true);
    this.error.set("");
    this.testResult.set(null);
    try {
      this.testResult.set(await this.api.testCredentials(this.account().id));
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(): Promise<void> {
    this.busy.set(true);
    this.error.set("");
    try {
      await this.api.deleteCredentials(this.account().id);
      this.confirmRemove.set(false);
      this.testResult.set(null);
      this.toast.show("Credentials removed.");
      this.changed.emit();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private buildDocument(): CredentialDocument {
    const document: CredentialDocument = { types: this.types() };
    for (const [field, value] of Object.entries(this.form)) {
      const trimmed = value.trim();
      if (trimmed && this.uses(field)) document[field] = trimmed;
    }
    return document;
  }

  private resetForm(): void {
    this.form = { ...EMPTY_FORM };
    this.types.set([]);
  }
}
