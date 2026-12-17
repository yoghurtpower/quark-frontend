import { Injectable, computed, inject, signal } from "@angular/core";
import { ApiClient } from "../api/api-client";
import { describeError } from "../api/errors";
import { Me } from "../api/models";

@Injectable({ providedIn: "root" })
export class SessionService {
  private readonly api = inject(ApiClient);

  readonly me = signal<Me | null>(null);
  readonly error = signal("");
  readonly userId = computed(() => this.me()?.id ?? "");
  readonly label = computed(() => {
    const me = this.me();
    return me ? me.displayName || me.name || me.email || me.id : "";
  });
  readonly initials = computed(
    () =>
      this.label()
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("") || "?",
  );

  async load(): Promise<void> {
    try {
      this.me.set(await this.api.me());
      this.error.set("");
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  who(userId: string | undefined): string {
    if (!userId) return "";
    return userId === this.userId() ? `${this.label()} (you)` : userId;
  }
}
