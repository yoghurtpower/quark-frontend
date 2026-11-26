# quark-core network docs

quark-core deploys and manages networks in Azure, AWS and on-prem, and the links between them. These docs define its cloud-agnostic object model.

## Reading order

| Step | Document | Read it for |
|---|---|---|
| 1 | [Overview](overview.md) | Purpose, scope, principles, the big picture |
| 2 | [Domain model](domain-model.md) | All objects, relationships, cardinality, class diagrams |
| 3 | [Glossary](glossary.md) | Neutral name ↔ Azure ↔ AWS ↔ on-prem ↔ quark alias |
| 4 | [Topologies](topologies.md) | Worked examples: hub-and-spoke, Azure ↔ AWS VPN, on-prem, central egress, hybrid DNS |
| 5 | Object pages (below) | Attributes, relationships, provider mapping, lifecycle |

## Object pages

| Group | Objects |
|---|---|
| Placement | [Account](objects/account.md) · [Region](objects/region.md) |
| Planning | [Fabric](objects/fabric.md) · [AddressPool](objects/address-pool.md) |
| Structure | [Network](objects/network.md) · [Subnet](objects/subnet.md) |
| Connectivity | [Peering](objects/peering.md) · [Hub](objects/hub.md) · [Attachment](objects/attachment.md) · [Gateway](objects/gateway.md) · [Tunnel](objects/tunnel.md) · [Site](objects/site.md) · [Circuit](objects/circuit.md) |
| Routing | [RouteTable](objects/route-table.md) · [Route](objects/route.md) |
| Security | [Firewall](objects/firewall.md) · [FirewallPolicy](objects/firewall-policy.md) · [FirewallRule](objects/firewall-rule.md) · [FirewallRequest](objects/firewall-request.md) |
| DNS | [DnsZone](objects/dns-zone.md) · [DnsRecord](objects/dns-record.md) · [DnsResolver](objects/dns-resolver.md) · [DnsForwardingRule](objects/dns-forwarding-rule.md) |

## Key flows

- [Firewall request lifecycle](objects/firewall-request.md#lifecycle) (sequence diagram)
- [Internet egress modes](objects/network.md#egress)
- [Decisions](overview.md#decisions) and [open questions](overview.md#open-questions)

## Conventions

- Primary names are plain, cloud-neutral English. Provider terms appear only in mapping tables and example topologies.
- Quark aliases are optional nicknames shown next to the primary name. See [Quark naming](glossary.md#quark-naming).
- Diagrams are inline Mermaid blocks.
