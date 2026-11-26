# Peering

**Quark alias:** Gluon. Like a gluon binds two quarks, a peering binds two networks directly.

## Purpose

A direct, private link between **two Networks** or **two Hubs** of the same provider.
Peering is **not transitive**: if A peers with B and B with C, A can't reach C. Use a [Hub](hub.md) for transit.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `endpoints` | ref pair (Network–Network or Hub–Hub) | The two peers. |
| `gatewayTransit` | bool | Azure only. Lets one side use the other side's VPN/private Gateway. |
| `crossAccount` | bool | Derived. True if the peers are in different Accounts. |
| `crossRegion` | bool | Derived. True if the peers are in different Regions. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 0..* : 2 | Network–Network peering. |
| [Hub](hub.md) | 0..* : 2 | Hub–Hub peering. |
| [Route](route.md) | 1 : 0..* | Routes that use this peering as next hop. |

## Provider mapping

| Provider | Network–Network | Hub–Hub |
|---|---|---|
| Azure | Virtual network peering (regional or global). Two peering links, one in each VNet. | Built in: hubs in the same Virtual WAN are fully meshed. quark-core records it as read-only. |
| AWS | VPC peering connection (requester / accepter). | Transit gateway peering attachment (intra- or inter-region, static routes only). |
| On-prem | — | — |

Cross-provider links use a [Tunnel](tunnel.md) or [Circuit](circuit.md), never a Peering.

## Lifecycle

- Create: both sides must not overlap. quark-core creates both Azure links, or the AWS request and its acceptance, when it manages both accounts. Otherwise the peering waits for acceptance.
- Status is `active` only when both sides are connected.
- Delete: quark-core first lists Routes and Gateway transit that depend on it.
