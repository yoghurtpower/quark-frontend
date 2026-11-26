# FirewallRequest

**Quark alias:** —

## Purpose

A tracked change to firewall rules: who asked, why, who approved, what was applied and when it expires.
It is the only way to change a [FirewallRule](firewall-rule.md), so every rule has an audit trail.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes). For requests, `status` uses the states below, not the common states.

| Name | Type | Meaning |
|---|---|---|
| `requester` | string | Person or system asking. |
| `justification` | string | Business reason. |
| `changes` | list of {`add`, `modify`, `remove`} + rule spec | What to change. |
| `targets` | ref FirewallPolicy list | Policies affected. Resolved by quark-core from source and destination if not given. |
| `expiresAt` | timestamp | Optional. Default expiry for added rules. |
| `ticketRef` | string | Link to an external ticket. |
| `findings` | list | Validation results (errors and warnings). |
| `approvals` | list of {approver, decision, time} | One decision per target policy owner. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [FirewallPolicy](firewall-policy.md) | 0..* : 1..* | Policies changed. |
| [FirewallRule](firewall-rule.md) | 1 : 1..* | Rules added, modified or removed. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | — | No native equivalent. The result is applied as NSG, Azure Firewall or appliance rules. |
| AWS | — | No native equivalent. The result is applied as network ACL, security group, Network Firewall or appliance rules. |
| On-prem | Change ticket | `ticketRef` links to the ITSM ticket. |

## Lifecycle

```mermaid
sequenceDiagram
  actor Req as Requester
  participant QC as quark-core
  participant Val as Validator
  actor App as Approver
  participant Ad as Provider adapter
  participant API as Cloud API
  Req->>QC: Submit request with changes, justification and expiry
  QC-->>Req: status submitted
  QC->>Val: Validate request
  Note over Val: Resolve targets. Check syntax, duplicates, shadowed rules and guardrails.
  alt validation fails
    Val-->>QC: errors
    QC-->>Req: status rejected with findings
  else validation passes
    Val-->>QC: resolved targets and warnings
    QC->>App: Ask each target policy owner
    alt denied
      App-->>QC: deny with reason
      QC-->>Req: status rejected
    else approved
      App-->>QC: approve
      QC->>Ad: Apply rule changes
      Ad->>API: Create, update or delete provider rules
      API-->>Ad: result per target
      Ad-->>QC: applied or failed per target
      QC-->>Req: status applied or failed
      opt rule has expiresAt
        Note over QC,API: Later, at expiresAt
        QC->>Ad: Remove expired rules
        Ad->>API: Delete provider rules
        QC-->>Req: status expired
      end
    end
  end
```

| Status | Meaning |
|---|---|
| `submitted` | Received, not yet checked. |
| `validating` | Automated checks running. |
| `pendingApproval` | Valid. Waiting for the policy owners. |
| `approved` | All owners approved. Queued for apply. |
| `applying` | Being pushed to providers. |
| `applied` | Live on all targets. |
| `rejected` | Failed validation or was denied. See `findings` or `approvals`. |
| `failed` | Apply failed on at least one target. Per-target results are shown and the apply can be retried. |
| `expired` | Rules were removed at `expiresAt`. |
| `withdrawn` | Cancelled by the requester before apply. |

Notes:

- A request with several targets needs approval from every target's owner.
- quark-core never applies a partial approval. Either all owners approve or nothing is applied.
