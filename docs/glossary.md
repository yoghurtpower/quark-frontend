# Glossary

One row per object. Provider terms appear only here, on the object pages' mapping sections, and in [topologies](topologies.md).

| Neutral name | Azure | AWS | On-prem | Quark alias |
|---|---|---|---|---|
| [Account](objects/account.md) | Subscription | AWS account | Owning organisation or admin domain (logical) | — |
| [Region](objects/region.md) | Region (+ availability zones) | Region (+ Availability Zones) | — (uses `Site.location`) | — |
| [Fabric](objects/fabric.md) | No single equivalent. Closest: Virtual Network Manager network group | No single equivalent. Closest: IPAM private scope | Enterprise WAN / routing domain | Hadron |
| [AddressPool](objects/address-pool.md) | Virtual Network Manager IPAM pool | VPC IPAM pool | IPAM/DDI ranges | Pauli |
| [Network](objects/network.md) | Virtual network (VNet) | VPC | VLAN / VRF (not managed, see Site) | Quark |
| [Subnet](objects/subnet.md) | Subnet (regional) | Subnet (one Availability Zone) | VLAN subnet (not managed) | — |
| [Peering](objects/peering.md) | Virtual network peering. Hub–Hub: built in between hubs of one Virtual WAN | VPC peering connection. Hub–Hub: transit gateway peering attachment | — | Gluon |
| [Hub](objects/hub.md) | Virtual WAN virtual hub | Transit gateway | Core / WAN router (not managed) | Vertex |
| [Attachment](objects/attachment.md) | Hub virtual network connection | Transit gateway VPC attachment | — | — |
| [Gateway](objects/gateway.md) | VPN gateway, ExpressRoute gateway (VNet or hub). Remote stand-in: local network gateway / VPN site | Virtual private gateway, transit gateway VPN attachment, Direct Connect gateway. Remote stand-in: customer gateway | VPN device / edge router | W boson |
| [Tunnel](objects/tunnel.md) | Site-to-site (IPsec) connection, one per remote endpoint | One tunnel of a Site-to-Site VPN connection (2 per connection) | IPsec tunnel on the device | Meson |
| [Site](objects/site.md) | — (seen as local network gateway / VPN site) | — (seen as customer gateway) | Data center, branch, colo | — |
| [Circuit](objects/circuit.md) | ExpressRoute circuit (private peering) + connection | Direct Connect connection + private or transit virtual interface | Carrier circuit / cross-connect | Beamline |
| [RouteTable](objects/route-table.md) | Route table (UDR) / virtual hub route table | VPC route table / transit gateway route table | Router RIB / VRF table | — |
| [Route](objects/route.md) | User-defined route / hub static route | Route / transit gateway route | Static or BGP route | — |
| [FirewallPolicy](objects/firewall-policy.md) | NSG (subnet or interface) / Azure Firewall Policy (central) | Network ACL (subnet) / security group (interface) / Network Firewall policy (central) | Firewall appliance policy / ACL | Confinement |
| [FirewallRule](objects/firewall-rule.md) | NSG security rule / Azure Firewall rule | Network ACL rule / security group rule / Network Firewall rule | Firewall rule / ACL entry | — |
| [FirewallRequest](objects/firewall-request.md) | — (no native equivalent) | — (no native equivalent) | Change ticket | — |
| [Firewall](objects/firewall.md) | Azure Firewall (VNet or secured hub) / network virtual appliance | Network Firewall / third-party appliances behind a Gateway Load Balancer | Firewall appliance (not managed) | Collimator |
| [DnsZone](objects/dns-zone.md) | Private DNS zone + virtual network links | Route 53 private hosted zone + VPC associations | Internal DNS zone (not managed) | — |
| [DnsRecord](objects/dns-record.md) | Private DNS record set | Route 53 record | DNS record (not managed) | — |
| [DnsResolver](objects/dns-resolver.md) | DNS Private Resolver + inbound/outbound endpoints | Route 53 Resolver inbound/outbound endpoints | DNS server (`Site.dnsServers`) | — |
| [DnsForwardingRule](objects/dns-forwarding-rule.md) | Rule in a DNS forwarding ruleset (+ ruleset VNet links) | Route 53 Resolver forwarding rule (+ VPC associations) | Conditional forwarder | — |

[Egress](objects/network.md#egress) is an attribute, not an object. Its provider helpers (NAT gateway, internet gateway, default routes) are listed on the Network page.

## Quark naming

**Rule:** neutral names are always primary. A quark alias is an optional nickname, written next to the neutral name, e.g. *Peering (Gluon)*. Aliases never appear alone in APIs, diagrams or docs.

Aliases are only given where the physics fits. The `provider` value of an Account (`azure`, `aws`, `onprem`) is called its **flavor**.

| Alias | Used for | Physics fact | Why it fits |
|---|---|---|---|
| Flavor | `Account.provider` | Quarks come in six flavors: up, down, charm, strange, top, bottom. | A provider is the "kind" of a network. The count differs, the idea is the same. |
| Quark | [Network](objects/network.md) | Quarks are elementary particles that combine into larger particles. | A network is the basic unit that everything else connects. |
| Hadron | [Fabric](objects/fabric.md) | A hadron is a composite particle made of quarks bound by the strong force (e.g. proton = uud). | A Fabric is a bound group of networks. |
| Gluon | [Peering](objects/peering.md) | Gluons carry the strong force that binds quarks together. | Peering is the direct bond between two networks. |
| Vertex | [Hub](objects/hub.md) | In a Feynman diagram, a vertex is the point where particle lines meet and interact. | A hub is where many network links meet. |
| W boson | [Gateway](objects/gateway.md) | The W boson carries the weak force, the only interaction that can change a quark's flavor. | A gateway is where traffic leaves one provider (flavor) for another. |
| Meson | [Tunnel](objects/tunnel.md) | A meson is a hadron made of exactly one quark and one antiquark. | A tunnel binds exactly two endpoints. |
| Beamline | [Circuit](objects/circuit.md) | A beamline is the dedicated vacuum pipe and magnets that carry a particle beam to an experiment. | A circuit is a dedicated private path, not the shared internet. |
| Confinement | [FirewallPolicy](objects/firewall-policy.md) | Color confinement: quarks are never observed in isolation and stay bound inside hadrons. | A policy keeps traffic inside allowed boundaries. |
| Collimator | [Firewall](objects/firewall.md) | In a particle accelerator, collimators absorb particles that stray from the allowed beam path and let the beam pass. | A firewall passes allowed traffic and stops the rest. |
| Pauli | [AddressPool](objects/address-pool.md) | Pauli exclusion principle: two identical fermions (quarks are fermions) cannot occupy the same quantum state. | No two allocations in a Fabric may share the same addresses. |

**No alias on purpose:** Subnet (quarks have no known internal structure, so "part of a quark" would be wrong physics), and Account, Region, Attachment, Site, RouteTable, Route, FirewallRule, FirewallRequest, DnsZone, DnsRecord, DnsResolver, DnsForwardingRule (no analogy that is both accurate and helpful).
