# DnsZone

**Quark alias:** —

## Purpose

A private DNS zone, e.g. `azure.corp.example`. Its records resolve only inside the [Networks](network.md) the zone is linked to.
Each DnsZone maps to one zone at one provider. To resolve names from another provider or from on-prem, use [DnsForwardingRules](dns-forwarding-rule.md).

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `account` | ref Account | Account that holds the zone. It also sets the provider. |
| `domain` | string | DNS name of the zone. |
| `links` | list of {`network`, `autoRegister`} | Networks that can resolve this zone. They must use the same provider as the zone. `autoRegister` lets the provider add records for workloads in that Network (Azure only). |
| `records` | ref DnsRecord list | Records in the zone. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Fabric](fabric.md) | 0..* : 1 | Owning Fabric. |
| [Account](account.md) | 0..* : 1 | Where the zone lives. |
| [DnsRecord](dns-record.md) | 1 : 0..* | Contents. |
| [Network](network.md) | 0..* : 0..* | Linked networks. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Private DNS zone + virtual network links | Global resource. One link per zone and VNet. A VNet can have only one zone with auto-registration. |
| AWS | Route 53 private hosted zone + VPC associations | Global resource. Linked VPCs need DNS support and DNS hostnames turned on, which quark-core does. A VPC in another account needs an association authorization, which quark-core creates when it manages both accounts. AWS has no auto-registration. |
| On-prem | Internal DNS zone | Not managed. Reached through forwarding. |

Public DNS zones are out of scope (see [open questions](../overview.md#open-questions)).

## Lifecycle

- Create: a Network can't link two zones with the same `domain`.
- Link or unlink: this changes what the Network resolves right away, so it appears in the change plan.
- Records the provider creates (auto-registration, SOA, NS) are read-only. See [DnsRecord](dns-record.md).
- Delete: only when the zone has no links and no `static` records left. quark-core lists the blockers.
- Import: an existing zone is adopted together with its records and links.
