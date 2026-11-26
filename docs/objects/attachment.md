# Attachment

**Quark alias:** —

## Purpose

Connects one [Network](network.md) to one [Hub](hub.md) and decides which hub route table the network uses.
Unlike [Peering](peering.md), traffic through an Attachment can transit the Hub to reach other networks and sites.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `network` | ref Network | The attached network. |
| `hub` | ref Hub | The hub it attaches to. |
| `associatedRouteTable` | ref RouteTable | Hub route table used for traffic *from* this network (exactly 1). |
| `propagateTo` | ref RouteTable list | Hub route tables that learn this network's CIDRs. |
| `subnets` | ref Subnet list | AWS only. One subnet per zone that the hub uses. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 0..* : 1 | Azure: a network can have at most 1 Attachment. |
| [Hub](hub.md) | 0..* : 1 | — |
| [RouteTable](route-table.md) | 0..* : 1 associated, 0..* propagated | Routing behaviour in the hub. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Hub virtual network connection | Associates with one hub route table and propagates to one or more. |
| AWS | Transit gateway VPC attachment | Associates with one transit gateway route table and propagates to one or more. Needs one subnet per AZ. |
| On-prem | — | — |

Gateways and Circuits that terminate in a Hub don't need an Attachment. quark-core creates the provider-side attachment for them (e.g. a transit gateway VPN or Direct Connect gateway attachment).

Egress and inspection: quark-core sets the default-route behaviour of each Attachment from its Network's [egress](network.md#egress).

- Azure: the *propagate default route* setting on the hub virtual network connection.
- AWS: a 0.0.0.0/0 route in the associated hub RouteTable. Attachments that share that table therefore share one egress.
- AWS: the Attachment of a Network that hosts a [Firewall](firewall.md) uses appliance mode, so both directions of a flow go through the same zone.

## Lifecycle

- Create: the Network's CIDRs must not overlap anything already reachable through the Hub.
- Changing `associatedRouteTable` re-segments the network immediately, so it is shown as a high-impact change.
- Delete: quark-core lists the Routes that point to the hub from this network.
