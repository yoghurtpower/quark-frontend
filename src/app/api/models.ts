export type Provider = "azure" | "aws" | "onprem";

export interface Me {
  id: string;
  name: string;
  displayName: string;
  email: string;
  tenantId: string;
}

export interface Account {
  id: string;
  name: string;
  provider: Provider;
  externalId?: string;
  credentialRef?: string;
  owner?: string;
  tags?: Record<string, string>;
  status: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface NewAccount {
  name: string;
  provider: Provider;
  externalId?: string;
  owner?: string;
  tags?: Record<string, string>;
}

export interface AccountPatch {
  name?: string;
  owner?: string;
  tags?: Record<string, string>;
}

export type AzureCredentialType =
  | "client_secret"
  | "client_certificate"
  | "managed_identity"
  | "workload_identity";

export type AwsCredentialType =
  | "static"
  | "assume_role"
  | "web_identity"
  | "ec2_instance_role";

export interface CredentialDocument {
  types: string[];
  [field: string]: string | string[];
}

export interface CredentialsStored {
  credentialRef: string;
  types: string[];
}

export interface CredentialsTestResult {
  ok: boolean;
  error?: string;
}

export type TicketType = "task" | "changeRequest";

export type TicketStatus =
  | "open"
  | "pendingApproval"
  | "approved"
  | "rejected"
  | "inProgress"
  | "resolved"
  | "closed"
  | "withdrawn";

export type TicketPriority = "low" | "medium" | "high" | "critical";

export type Decision = "approve" | "deny";

export interface TicketDetails {
  dueAt?: string;
  justification?: string;
  rollbackPlan?: string;
  plannedAt?: string;
}

export interface TicketComment {
  id: number;
  author: string;
  body: string;
  createdAt: string;
}

export interface TicketApproval {
  approver: string;
  decision: Decision;
  reason?: string;
  time: string;
}

export interface Ticket {
  id: string;
  type: TicketType;
  title: string;
  description?: string;
  requester: string;
  assignee?: string;
  priority: TicketPriority;
  status: TicketStatus;
  fabric?: string;
  tags?: Record<string, string>;
  details?: TicketDetails;
  approvers?: string[];
  approvals?: TicketApproval[];
  comments?: TicketComment[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface NewTicket {
  type: TicketType;
  title: string;
  description?: string;
  priority?: TicketPriority;
  fabric?: string;
  tags?: Record<string, string>;
  assignee?: string;
  approvers?: string[];
  details?: TicketDetails;
}

export interface TicketPatch {
  title?: string;
  description?: string;
  priority?: TicketPriority;
  tags?: Record<string, string>;
}

export interface TicketFilter {
  type?: string;
  status?: string;
  requester?: string;
  assignee?: string;
  fabric?: string;
}
