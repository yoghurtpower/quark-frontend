# AddressPool

**Quark alias:** Pauli. Like the exclusion principle, no two allocations may occupy the same addresses.

## Purpose

The IP plan. An AddressPool is a block of CIDR ranges from which Networks, Hubs and Sites get their addresses.
Pools nest (e.g. *corp → azure-weu → prod*), so the plan mirrors how the organisation thinks about its network.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `cidrs` | CIDR list | Ranges owned by this pool. |
| `parent` | ref AddressPool | Parent pool. Empty for a root pool. |
| `reserved` | CIDR list | Ranges that must never be allocated. |
| `allocations` | list of {CIDR, ref} | Who uses which range: Network, Hub or Site. Read-only, derived. |
| `utilisation` | percent | Share of the pool already allocated. Read-only. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Fabric](fabric.md) | 1..* : 1 | Pools belong to one Fabric. |
| AddressPool (child) | 0..1 : 0..* | A pool can be split into child pools. |
| [Network](network.md), [Hub](hub.md) | 1 : 0..* | Get CIDRs allocated from the pool. |
| [Site](site.md) | 1 : 0..* | On-prem prefixes are registered as static allocations. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Virtual Network Manager IPAM pool | Root and child pools, up to seven levels. Static CIDR allocations are supported. |
| AWS | VPC IPAM pool | Pools live inside an IPAM scope and can nest. |
| On-prem | IPAM / DDI ranges or a spreadsheet | Imported, and kept as the source of truth for on-prem ranges. |

## Lifecycle

- Created with the Fabric. Child pools are added as the estate grows.
- A pool can't shrink below its current allocations.
- Deleting a Network releases its CIDRs back to the pool.
- quark-core is the source of truth. Provider IPAM pools, if used, are kept in sync.
