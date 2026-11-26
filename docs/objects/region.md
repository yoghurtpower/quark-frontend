# Region

**Quark alias:** —

## Purpose

A provider location where networks and hubs are placed. It is a read-only catalog entry synced from each provider.

## Key attributes

Region is a reference object. Only `id` and `name` from the [common attributes](../domain-model.md#common-attributes) apply.

| Name | Type | Meaning |
|---|---|---|
| `provider` | enum (`azure`, `aws`) | Provider that offers the region. |
| `code` | string | Native region code, e.g. `westeurope`, `eu-central-1`. |
| `displayName` | string | Friendly name, e.g. "West Europe". |
| `zones` | string list | Availability zones in the region, if any. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 1 : 0..* | Networks located in this region. |
| [Hub](hub.md) | 1 : 0..* | Hubs located in this region. |

Subnets pick a zone from `zones`. Gateways, Firewalls and DnsResolvers inherit their region from their host.

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Region (+ availability zones) | Subnets span all zones of the region. |
| AWS | Region (+ Availability Zones) | Each subnet sits in exactly one AZ. |
| On-prem | — | Sites use the free-text `Site.location` instead. |

## Lifecycle

- Synced from providers. Admins don't create or delete Regions.
- When a provider retires a region, it is marked unavailable. Objects in it are flagged for migration.
