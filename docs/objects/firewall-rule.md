# FirewallRule

**Quark alias:** —

## Purpose

One allow or deny statement in a [FirewallPolicy](firewall-policy.md).
Sources and destinations can be quark-core objects (e.g. a Network or Site), so a rule follows the object when its CIDRs change.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `policy` | ref FirewallPolicy | Parent policy. |
| `priority` | int | Lower number is evaluated first. |
| `action` | enum (`allow`, `deny`) | What to do on match. |
| `direction` | enum (`inbound`, `outbound`) | `subnet` and `interface` scopes only. |
| `source` | CIDR list or ref list | Network, Subnet, Site or CIDRs. |
| `destination` | CIDR list or ref list | Same as `source`. |
| `protocol` | enum (`tcp`, `udp`, `icmp`, `any`) | IP protocol. |
| `ports` | port or range list | Destination ports. Empty for `icmp` and `any`. |
| `expiresAt` | timestamp | Optional. Temporary access is removed automatically. |
| `request` | ref FirewallRequest | Request that created or last changed the rule. |
| `description` | string | Why the rule exists. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [FirewallPolicy](firewall-policy.md) | 0..* : 1 | Parent. |
| [FirewallRequest](firewall-request.md) | 1..* : 1 | Origin (latest). Full history is kept on the requests. |
| [Network](network.md) / [Subnet](subnet.md) / [Site](site.md) | 0..* : 0..* | Referenced as source or destination. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | NSG security rule (priority 100–4096, `subnet` or `interface`) / Azure Firewall network rule | References are resolved to CIDRs at apply time. |
| AWS | Network ACL rule (rule number 1–32766) / security group rule (`interface`) / Network Firewall rule | Network ACLs are stateless, so quark-core generates the matching return rule. Security groups accept only `allow` rules and don't use priorities. |
| On-prem | ACL entry / firewall rule | Export only. |

## Lifecycle

- Created, changed and removed only through a [FirewallRequest](firewall-request.md).
- If a referenced object's CIDRs change, quark-core re-resolves the rule and applies the update without a new request. The referenced intent is unchanged.
- At `expiresAt`, quark-core removes the rule and marks the request `expired`.
