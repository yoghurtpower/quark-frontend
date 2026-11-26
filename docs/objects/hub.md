# Hub

**Quark alias:** Vertex. Like a vertex in a Feynman diagram, it is where many lines meet.

## Purpose

A provider-managed **transit router** in one region. Many Networks attach to it, and it routes between them, between regions (via Hub–Hub [Peering](peering.md)), and to on-prem (via its [Gateways](gateway.md)).
Its route tables decide who can reach whom.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `account` | ref Account | Where it is deployed. |
| `region` | ref Region | Where it is located. |
| `cidr` | CIDR | Hub address range. Required on Azure, optional on AWS. Allocated from the pool. |
| `asn` | int | BGP AS number of the hub's router. |
| `defaultRouteTable` | ref RouteTable | Table used when an Attachment doesn't name one. |
| `inspection` | ref Firewall | Firewall that inspects traffic through the hub (0..1). It must be hosted in this Hub or in a `hub`/`shared` Network attached to it. Attached Networks follow it. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Attachment](attachment.md) | 1 : 0..* | Networks connected to this hub. |
| [RouteTable](route-table.md) | 1 : 1..* | Hub route tables. |
| [Gateway](gateway.md) | 1 : 0..* | VPN and private gateways hosted in the hub. |
| [Peering](peering.md) | 0..* : 0..* | Links to other hubs. |
| [Firewall](firewall.md) (hosted) | 1 : 0..* | Firewalls hosted in the hub. |
| [Firewall](firewall.md) (`inspection`) | 0..* : 0..1 | Central inspection. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Virtual WAN virtual hub (Standard) | Microsoft-managed. Lives in a Virtual WAN. quark-core uses one Virtual WAN per Fabric. |
| AWS | Transit gateway | Regional. Terminates VPN directly. Multi-region uses transit gateway peering. |
| On-prem | Core / WAN router | Not managed. |

A self-managed hub (a provider network running your own router or firewall) is **not** a Hub. Model it as a [Network](network.md) with `role: hub` plus Peerings.

Inspection and egress:

- Azure: `inspection` uses routing intent, with the private traffic policy pointing to the Firewall. Fabric ranges outside RFC 1918 are added as private prefixes. With routing intent the hub can have only its default RouteTable.
- AWS: quark-core writes routes into the hub RouteTables. They point to the firewall attachment, or to the Attachment of the Network that hosts the Firewall. That Attachment uses appliance mode.

Isolation (no `Segment` object, see [decisions](../overview.md#decisions)): to keep environments such as prod and non-prod apart, use separate Hubs, plus hub RouteTables inside a Hub.

- AWS: transit gateways don't route to each other unless they are peered.
- Azure: hubs in one Virtual WAN are fully meshed. Keeping them apart needs hub RouteTables, and those are not available when the hub has `inspection` (see [open questions](../overview.md#open-questions)).

## Lifecycle

- Create: allocate `cidr` (Azure), then create the hub. The default route table is created automatically.
- Gateways, Firewalls and Attachments are added afterwards.
- Delete: only when no Attachments, Gateways, Firewalls or Peerings remain.
