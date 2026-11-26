# Network

**Quark alias:** Quark. The basic building block that everything else connects.

## Purpose

An isolated private IP network in one Account and one Region. Subnets, gateways and route tables live inside it.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `account` | ref Account | Where it is deployed. |
| `region` | ref Region | Where it is located. |
| `cidrs` | CIDR list | The network's address ranges (its "address space"). One or more. |
| `addressPool` | ref AddressPool | Pool the CIDRs are allocated from. |
| `role` | enum (`workload`, `shared`, `hub`) | `hub` marks a self-managed hub network that others peer with. Only `hub` and `shared` Networks can host a [Firewall](firewall.md). |
| `egress` | Egress | How internet traffic leaves the network. See [Egress](#egress). Default `none`. |
| `inspection` | ref Firewall | Firewall that inspects traffic between this Network and other Networks and Sites (0..1). Networks attached to a Hub follow `Hub.inspection` instead. |

## Egress

Egress controls how internet traffic (0.0.0.0/0) leaves the network. It is set once per Network, and a [Subnet](subnet.md) can override it.
quark-core generates the default routes (marked `generatedBy`) and the helper resources. Helper resources are listed in `providerRefs`.
`Egress` is a value with two fields, `mode` and `via`. It is not an object.

| `mode` | Traffic leaves... | `via` | Azure | AWS |
|---|---|---|---|---|
| `direct` | straight to the internet. Workloads need their own public IPs, which app teams own. | — | The system route 0.0.0.0/0 → Internet stays. Subnets stay private (no default outbound access). | Internet gateway, plus 0.0.0.0/0 → internet gateway |
| `nat` | through provider NAT with shared public IPs. Outbound only. | — | NAT gateway with public IPs on each subnet | NAT gateways in `nat` subnets, an internet gateway, and 0.0.0.0/0 → NAT gateway |
| `firewall` | through a central [Firewall](firewall.md). | Firewall | In a Hub: the default route from the hub Firewall is propagated to the Attachment. Peered `hub` Network: 0.0.0.0/0 → the Firewall's private IP. | Same Network: 0.0.0.0/0 → firewall endpoint. In a Hub: 0.0.0.0/0 → transit gateway, and the hub RouteTable sends it on to the Firewall. |
| `onprem` | to on-prem through a [Gateway](gateway.md), and out to the internet from there (forced tunneling). | Gateway (`vpn` or `private`) | VPN: 0.0.0.0/0 → gateway, or a default route learned over BGP. ExpressRoute: only a default route the Site advertises over BGP. | 0.0.0.0/0 → virtual private gateway. In a Hub: a transit gateway route to the VPN or Direct Connect attachment. |
| `none` | nowhere. No internet access. | — | 0.0.0.0/0 → drop. This also blocks Azure service public IPs. | No internet gateway, no NAT, no default route |
| `custom` | wherever the admin's static Routes send it. quark-core generates nothing. Used for imports that match no other mode. | — | — | — |

Rules:

- A new Network starts with `none`. An imported Network gets the mode that matches its routes, or `custom` if none matches.
- `via` must be reachable: in the same Network, through the Network's Hub, or (Azure only) over a Peering. AWS VPC peering can't carry traffic to another VPC's internet gateway, NAT or VPN.
- Azure doesn't pass 0.0.0.0/0 between hubs. A Network can use `firewall` egress only through a Firewall in its own Hub.
- quark-core never puts a 0.0.0.0/0 user route on an Azure `gateway` subnet.

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Subnet](subnet.md) | 1 : 0..* | Subdivisions of `cidrs`. |
| [RouteTable](route-table.md) | 1 : 0..* | Route tables owned by the network. |
| [Gateway](gateway.md) | 1 : 0..* | VPN or private gateways hosted here. |
| [Firewall](firewall.md) (hosted) | 1 : 0..* | Firewalls hosted here. Only for `role: hub` or `shared`. |
| [Peering](peering.md) | 0..* : 0..* | Direct links to other Networks. |
| [Attachment](attachment.md) | 1 : 0..* | Links to Hubs. Azure allows at most one. |
| [Firewall](firewall.md) (`inspection`) | 0..* : 0..1 | Firewall that inspects this network's traffic. |
| [Firewall](firewall.md) / [Gateway](gateway.md) (`egress.via`) | 0..* : 0..1 | Where internet traffic leaves in `firewall` or `onprem` mode. |
| [DnsResolver](dns-resolver.md) (hosted) | 1 : 0..1 | DNS endpoints hosted here. |
| [DnsResolver](dns-resolver.md) (served by) | 0..* : 0..1 | Resolver whose forwarding rules this network uses. |
| [DnsZone](dns-zone.md) | 0..* : 0..* | Private zones linked to this network. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Virtual network (VNet) | `cidrs` = VNet address space. |
| AWS | VPC | `cidrs` = primary + secondary CIDR blocks. |
| On-prem | VLAN / VRF | Not managed. On-prem ranges are modelled as `Site.prefixes`. |

## Lifecycle

- Create: allocate CIDRs from the pool, then create the network at the provider.
- Grow: add a CIDR. Shrinking is allowed only if no Subnet uses the range.
- Changing `egress` or `inspection` rewrites the generated routes. quark-core shows it as a high-impact change.
- Delete: only when it has no Subnets in use, Gateways, Firewalls, DnsResolver, Peerings, Attachments or zone links. quark-core lists the blockers.
- Import: an existing provider network is adopted and its CIDRs are registered in a pool. An overlap is reported as a conflict.
