# RouteTable

**Quark alias:** —

## Purpose

A named set of [Routes](route.md). It decides where traffic goes next.
In a [Network](network.md) it is applied to Subnets. In a [Hub](hub.md) it is applied to Attachments, which is how hubs segment traffic (e.g. *prod can't reach test*).

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `host` | ref Network or Hub | Owner of the table. |
| `isDefault` | bool | The provider's default table for the host. Read-only. |
| `propagation` | bool | Accept routes learned from gateways (BGP). Network tables only. Hub tables always learn from Attachments that propagate to them. |
| `associations` | ref Subnet or Attachment list | Who uses this table. Derived from `Subnet.routeTable` / `Attachment.associatedRouteTable`. |
| `routes` | ref Route list | Routes in the table. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 0..* : 1 | Network tables. |
| [Hub](hub.md) | 1..* : 1 | Hub tables. A Hub always has at least its default table. |
| [Route](route.md) | 1 : 0..* | Contents. |
| [Subnet](subnet.md) | 0..1 : 0..* | Subnets that use the table. |
| [Attachment](attachment.md) | 1 : 0..* associated, 0..* : 0..* propagated | Hub segmentation. |

## Provider mapping

| Host | Azure | AWS |
|---|---|---|
| Network | Route table (user-defined routes). `propagation` = "propagate gateway routes". | VPC route table. `isDefault` = main route table. `propagation` = route propagation from the virtual private gateway. |
| Hub | Virtual hub route table (`defaultRouteTable` is built in) | Transit gateway route table (default association / propagation table) |
| On-prem | Router RIB / VRF table | Not managed. |

## Lifecycle

- Created empty, apart from system routes the provider adds.
- quark-core writes generated routes from `egress` and `inspection` settings into the tables in use. Those routes carry `generatedBy`.
- On Azure, a Hub with `inspection` uses only its default table, because routing intent doesn't allow custom hub route tables.
- Default tables are created with their host and can't be deleted.
- Delete: only when nothing is associated with the table.
- Learned and system routes are refreshed from the provider and shown read-only.
