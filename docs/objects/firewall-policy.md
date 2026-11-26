# FirewallPolicy

**Quark alias:** Confinement. Like quarks stay confined inside hadrons, traffic stays inside the boundaries the policy allows.

## Purpose

An ordered set of [FirewallRules](firewall-rule.md) enforced in one place: at a **subnet** edge, **centrally** by a [Firewall](firewall.md), or on the **interfaces** of a component that quark-core deploys.
Each policy has an owner who approves [FirewallRequests](firewall-request.md) against it.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `scope` | enum (`subnet`, `central`, `interface`) | Where it is enforced. |
| `targets` | ref list | `subnet`: Subnets. `central`: Firewalls that enforce it (derived from `Firewall.policy`). `interface`: `appliance` Firewalls and DnsResolvers. |
| `defaultAction` | enum (`allow`, `deny`) | What happens when no rule matches. |
| `stateful` | bool | Derived from the provider. False means return traffic needs its own rule. |
| `owner` | string | Approver group for requests. |
| `rules` | ref FirewallRule list | Rules, ordered by priority. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [FirewallRule](firewall-rule.md) | 1 : 0..* | Contents. |
| [Subnet](subnet.md) | 0..1 : 0..* | `subnet` scope targets. |
| [Firewall](firewall.md) | 1 : 0..* | `central` scope: Firewalls that enforce it. |
| [Firewall](firewall.md) (`appliance`) / [DnsResolver](dns-resolver.md) | 0..1 : 0..* | `interface` scope targets. |
| [FirewallRequest](firewall-request.md) | 1..* : 0..* | Requests that change this policy. |

Networks and Hubs don't reference a policy directly. They name the [Firewall](firewall.md) that inspects them, and that Firewall enforces the `central` policy. *Changed 2026-11-25.* Before, Network and Hub referenced a `central` policy directly.

## Provider mapping

| Scope | Azure | AWS | On-prem |
|---|---|---|---|
| `subnet` | Network security group (stateful) | Network ACL (stateless) | Router ACL (export only) |
| `central` | Azure Firewall Policy, or the rule set of a third-party appliance | AWS Network Firewall policy, or the rule set of a third-party appliance | Firewall appliance policy (export only) |
| `interface` | NSG on the appliance's network interfaces | Security group on the appliance's or resolver endpoint's network interfaces. Allow rules only. | — |

Provider default rules (e.g. NSG defaults) are shown read-only below the managed rules.

### Where policies can't be applied

| Component | Reason |
|---|---|
| Workload NICs and instances | Out of scope. App teams own these rules. quark-core doesn't manage them and doesn't flag them as drift. |
| Azure `GatewaySubnet` and cloud Gateways | Azure doesn't support NSGs on `GatewaySubnet`. AWS virtual private gateways and transit gateways have no security group setting. |
| `managed` Firewalls | Azure disables subnet NSGs on `AzureFirewallSubnet`. AWS Network Firewall is controlled only by its own policy. |
| Azure DnsResolver | Its endpoints have no network interfaces that can take a policy. |

Open question: should `subnet` policies on `workload` subnets belong to quark-core or to app teams? See [open questions](../overview.md#open-questions).

## Lifecycle

- Created by admins. Rules are only added, changed or removed through approved [FirewallRequests](firewall-request.md).
- Rules added directly at the provider to a policy that quark-core manages are flagged as drift. The admin can adopt them through a request or remove them.
- NSGs and security groups that quark-core didn't create, and that aren't on its own components, are ignored. They are not imported and not flagged.
- Delete: only when it has no targets.
