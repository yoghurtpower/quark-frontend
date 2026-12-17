import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";
import {
  Account,
  AccountPatch,
  CredentialDocument,
  CredentialsStored,
  CredentialsTestResult,
  Decision,
  Me,
  NewAccount,
  NewTicket,
  Provider,
  Ticket,
  TicketFilter,
  TicketPatch,
  TicketStatus,
} from "./models";

@Injectable({ providedIn: "root" })
export class ApiClient {
  private readonly http = inject(HttpClient);

  private url(path: string): string {
    return `${environment.apiBaseUrl}${path}`;
  }

  health(): Promise<{ status: string }> {
    return firstValueFrom(this.http.get<{ status: string }>(this.url("/health")));
  }

  me(): Promise<Me> {
    return firstValueFrom(this.http.get<Me>(this.url("/me")));
  }

  listTickets(filter: TicketFilter = {}): Promise<Ticket[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value) params = params.set(key, value);
    }
    return firstValueFrom(this.http.get<Ticket[]>(this.url("/tickets"), { params }));
  }

  getTicket(id: string): Promise<Ticket> {
    return firstValueFrom(this.http.get<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}`)));
  }

  createTicket(ticket: NewTicket): Promise<Ticket> {
    return firstValueFrom(this.http.post<Ticket>(this.url("/tickets"), ticket));
  }

  updateTicket(id: string, patch: TicketPatch): Promise<Ticket> {
    return firstValueFrom(
      this.http.patch<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}`), patch),
    );
  }

  assignTicket(id: string, assignee: string): Promise<Ticket> {
    return firstValueFrom(
      this.http.put<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}/assignee`), { assignee }),
    );
  }

  setTicketStatus(id: string, status: TicketStatus): Promise<Ticket> {
    return firstValueFrom(
      this.http.put<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}/status`), { status }),
    );
  }

  commentOnTicket(id: string, body: string): Promise<Ticket> {
    return firstValueFrom(
      this.http.post<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}/comments`), { body }),
    );
  }

  decideTicket(id: string, decision: Decision, reason: string): Promise<Ticket> {
    return firstValueFrom(
      this.http.post<Ticket>(this.url(`/tickets/${encodeURIComponent(id)}/decisions`), {
        decision,
        reason,
      }),
    );
  }

  listAccounts(provider?: Provider): Promise<Account[]> {
    const params = provider ? new HttpParams().set("provider", provider) : new HttpParams();
    return firstValueFrom(this.http.get<Account[]>(this.url("/api/accounts"), { params }));
  }

  getAccount(id: string): Promise<Account> {
    return firstValueFrom(
      this.http.get<Account>(this.url(`/api/accounts/${encodeURIComponent(id)}`)),
    );
  }

  createAccount(account: NewAccount): Promise<Account> {
    return firstValueFrom(this.http.post<Account>(this.url("/api/accounts"), account));
  }

  updateAccount(id: string, patch: AccountPatch): Promise<Account> {
    return firstValueFrom(
      this.http.patch<Account>(this.url(`/api/accounts/${encodeURIComponent(id)}`), patch),
    );
  }

  deleteAccount(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(this.url(`/api/accounts/${encodeURIComponent(id)}`)),
    );
  }

  async putCredentials(
    id: string,
    document: CredentialDocument,
  ): Promise<CredentialsStored & { created: boolean }> {
    const response = await firstValueFrom(
      this.http.put<CredentialsStored>(
        this.url(`/api/accounts/${encodeURIComponent(id)}/credentials`),
        document,
        { observe: "response" },
      ),
    );
    return { ...response.body!, created: response.status === 201 };
  }

  testCredentials(id: string): Promise<CredentialsTestResult> {
    return firstValueFrom(
      this.http.post<CredentialsTestResult>(
        this.url(`/api/accounts/${encodeURIComponent(id)}/credentials/test`),
        null,
      ),
    );
  }

  deleteCredentials(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(this.url(`/api/accounts/${encodeURIComponent(id)}/credentials`)),
    );
  }
}
