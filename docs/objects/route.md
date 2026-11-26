# Route

**Quark alias:** —

## Purpose

One entry in a [RouteTable](route-table.md): "traffic for *destination* goes to *next hop*".
Admins edit only `static` routes that quark-core didn't generate. `learned`, `system` and generated routes are shown so the effective routing is visible in one place.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `routeTable` | ref RouteTable | Parent table. |
| `destination` | CIDR | Destination prefix. |
| `nextHopType` | enum (see below) | Kind of next hop. |
| `nextHop` | ref or IP | Peering, Attachment, Gateway, Hub, Firewall, or appliance IP. Empty for `local`, `internet` and `drop`. |
| `origin` | enum (`static`, `learned`, `system`) | Who created it: an admin, BGP/propagation, or the provider. |
| `learnedFrom` | ref | For `learned` routes: the Tunnel, Circuit, Attachment or Peering it came from. |
| `generatedBy` | ref | Read-only. Set when the route exists because of an `egress` or `inspection` setting on a Network, Subnet, Hub or Firewall. To change the route, change that setting. |

## Next-hop types

| `nextHopType` | Meaning | Azure | AWS |
|---|---|---|---|
| `local` | Inside the same Network | System route (virtual network) | `local` route |
| `peering` | Over a [Peering](peering.md) | System route (VNet peering). Not set by users. | VPC peering connection target |
| `hub` | To the Network's [Hub](hub.md) | Learned from the virtual hub | Transit gateway target |
| `attachment` | Hub tables only: to an [Attachment](attachment.md) | Hub virtual network connection | Transit gateway attachment |
| `gateway` | To a [Gateway](gateway.md) | Virtual network gateway | Virtual private gateway target |
| `firewall` | To a [Firewall](firewall.md). quark-core resolves the address and follows the Firewall when it changes. | Virtual appliance (the Firewall's private IP). In a virtual hub, the routing intent next hop. | Firewall endpoint or Gateway Load Balancer endpoint target. In transit gateway tables: the firewall attachment or the Attachment of the Firewall's host Network. |
| `appliance` | To a router or appliance IP that isn't modelled as a Firewall | Virtual appliance | Network interface target |
| `internet` | Provider internet egress | Internet | Internet gateway or NAT gateway target (from `egress`) |
| `drop` | Discard | None | Transit gateway blackhole route (VPC tables have no explicit drop) |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [RouteTable](route-table.md) | 0..* : 1 | Parent. |
| Next hop ([Peering](peering.md), [Attachment](attachment.md), [Gateway](gateway.md), [Hub](hub.md), [Firewall](firewall.md)) | 0..* : 0..1 | Where traffic goes. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | User-defined route / virtual hub static route | Peering routes are system routes and can't be created by users. |
| AWS | Route / transit gateway route | Transit gateway peering routes must be static. |
| On-prem | Static or BGP route | Read-only, learned over Tunnels and Circuits. |

## Lifecycle

- Only `static` routes without `generatedBy` can be created, changed or deleted directly.
- Before apply, quark-core checks that the next hop exists and that the route doesn't shadow a more important one.
- If a next hop is deleted, dependent routes are listed first. On AWS they would otherwise turn into blackholes.
