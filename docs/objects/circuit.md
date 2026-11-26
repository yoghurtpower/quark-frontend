# Circuit

**Quark alias:** Beamline. Like a beamline is a dedicated path that carries a beam to the experiment, a circuit is a dedicated private path, not the shared internet.

## Purpose

A dedicated private line from an on-prem [Site](site.md) into one cloud. It ends at one or more cloud-side `private` [Gateways](gateway.md).
It gives predictable bandwidth and latency. A [Tunnel](tunnel.md) is the usual backup.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `account` | ref Account | Cloud account that owns the circuit resource. |
| `site` | ref Site | On-prem end. |
| `gateways` | ref Gateway list | Cloud-side `private` Gateways it connects to (1..*). |
| `location` | string | Provider meet-me location (peering location / Direct Connect location). |
| `carrier` | string | Connectivity provider. Empty for a direct port. |
| `delivery` | enum (`direct`, `partner`) | Own port at the location, or delivered through a carrier. |
| `bandwidth` | string | E.g. `1Gbps`, `10Gbps`. |
| `vlan` | int | VLAN ID for the private peering / virtual interface. |
| `peerAsn` | int | BGP AS number on the on-prem side. |
| `peeringCidrs` | CIDR list | BGP link addresses. |
| `bgpKeyRef` | secretRef | BGP MD5 key reference. |
| `handover` | string | Read-only. Value the carrier needs: Azure service key or AWS LOA-CFA. |
| `redundancy` | enum (`single`, `dual`) | `dual` = two physical paths. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Site](site.md) | 0..* : 1 | On-prem end. |
| [Gateway](gateway.md) | 0..* : 1..* | Cloud-side ends (`private` kind). |
| [Account](account.md) | 0..* : 1 | Owning cloud account. |
| [Route](route.md) | 1 : 0..* | Routes learned over the circuit. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | ExpressRoute circuit (private peering) + connections to ExpressRoute gateways | `direct` = ExpressRoute Direct. `partner` = provider circuit. Every circuit has a primary and a secondary link. |
| AWS | Direct Connect connection + private virtual interface (to a virtual private gateway or Direct Connect gateway) or transit virtual interface (to a Direct Connect gateway associated with a transit gateway) | `direct` = dedicated connection. `partner` = hosted connection. Redundancy needs two connections. |
| On-prem | Carrier circuit / cross-connect on the edge router | Router config is exported. |

## Lifecycle

- `planned` → order: the provider resource is created, and `handover` is shown for the carrier.
- `provisioning` can take weeks (carrier lead time). quark-core tracks it until BGP is up.
- `active` once BGP is established and routes are learned.
- Delete: disconnect the Gateways first. The provider may keep billing until the carrier releases the port.
