# Gateway

**Quark alias:** W boson. Like the W boson is the only carrier that changes a quark's flavor, a gateway is where traffic leaves one provider for another.

## Purpose

An edge device that terminates [Tunnels](tunnel.md) (`kind: vpn`) or [Circuits](circuit.md) (`kind: private`).
It sits in exactly one host: a [Network](network.md), a [Hub](hub.md), or an on-prem [Site](site.md).

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `kind` | enum (`vpn`, `private`) | `vpn` = IPsec over the internet. `private` = dedicated circuit. |
| `host` | ref Network, Hub or Site | Where the gateway lives. Exactly one. |
| `redundancy` | enum (`single`, `activeActive`) | Number of active instances. `activeActive` gives two public IPs. |
| `asn` | int | BGP AS number. |
| `size` | string | Capacity tier, mapped to a provider SKU. |
| `publicIps` | IP list | Outside addresses. Read-only for cloud gateways, entered by hand for on-prem. |
| `vendor` | string | On-prem only. Device make/model, used for config export. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) / [Hub](hub.md) / [Site](site.md) | 0..* : 1 | Host. |
| [Tunnel](tunnel.md) | 2 : 0..* | Tunnels that end here (`vpn` only). |
| [Circuit](circuit.md) | 1..* : 0..* | Circuits that end here (`private` only, cloud side). |
| [Route](route.md) | 1 : 0..* | Routes that use this gateway as next hop. |
| [Network](network.md) / [Subnet](subnet.md) | 0..1 : 0..* | Networks and Subnets that send their internet traffic through it to on-prem (`egress` mode `onprem`). |

## Provider mapping

| Host | `kind` | Azure | AWS |
|---|---|---|---|
| Network | `vpn` | VPN gateway (in `GatewaySubnet`) | Virtual private gateway |
| Network | `private` | ExpressRoute gateway (in `GatewaySubnet`) | Virtual private gateway + Direct Connect gateway |
| Hub | `vpn` | Hub site-to-site VPN gateway | Transit gateway (the VPN attaches to it directly) |
| Hub | `private` | Hub ExpressRoute gateway | Direct Connect gateway associated with the transit gateway |
| Site | either | VPN device or edge router (config export only) | same |

Notes:

- On AWS, a `vpn` and a `private` Gateway in the same Network map to the same virtual private gateway.
- The AWS Direct Connect gateway is global. Several `private` Gateways may share one.
- Stand-ins for the remote side (Azure local network gateway or VPN site, AWS customer gateway) are generated from the remote Gateway. They are not modelled.
- Cloud Gateways can't have a FirewallPolicy. Azure doesn't support NSGs on `GatewaySubnet`, and AWS virtual private gateways and transit gateways have no security group setting.
- `onprem` egress (forced tunneling): an Azure VPN gateway accepts a 0.0.0.0/0 user route or a default route learned over BGP. An Azure ExpressRoute gateway accepts only a default route that the Site advertises over BGP; quark-core adds that route to the Site's config export. Azure never allows a 0.0.0.0/0 user route on `GatewaySubnet` itself. On AWS, 0.0.0.0/0 points to the virtual private gateway, or a transit gateway route points to the VPN or Direct Connect attachment.

## Lifecycle

- Create: Azure needs a `GatewaySubnet` in the Network (quark-core creates it). Cloud gateways can take a long time to provision.
- Changing `redundancy` or `size` may cause a short outage. This is shown in the change plan.
- Delete: only when no Tunnels or Circuits end here and no Network or Subnet uses it for `onprem` egress.
