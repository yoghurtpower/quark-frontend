# Fabric

**Quark alias:** Hadron. Like a hadron is a bound group of quarks, a Fabric is a bound group of networks.

## Purpose

The top-level grouping: a named set of networks, hubs and sites that are (or may be) connected and therefore **share one non-overlapping IP space**.
It spans accounts, regions and providers. Use separate Fabrics for estates that must never connect, such as an isolated lab.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `description` | string | What this Fabric is for. |
| `owner` | string | Team accountable for the Fabric. |
| `addressPools` | ref AddressPool list | Root pools that make up the Fabric's IP plan. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [AddressPool](address-pool.md) | 1 : 1..* | The IP plan. |
| [Network](network.md), [Hub](hub.md), [Site](site.md) | 1 : 0..* | Members of the Fabric. |
| [Peering](peering.md), [Attachment](attachment.md), [Tunnel](tunnel.md), [Circuit](circuit.md) | 1 : 0..* | Links between members. |
| [FirewallPolicy](firewall-policy.md), [FirewallRequest](firewall-request.md) | 1 : 0..* | Security objects. [Firewalls](firewall.md) belong to their host Hub or Network. |
| [DnsZone](dns-zone.md) | 1 : 0..* | Private DNS zones. [DnsResolvers](dns-resolver.md) belong to their host Network. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | No single equivalent | Closest: a Virtual Network Manager network group. All Azure hubs of one Fabric live in one Virtual WAN, because hubs in different Virtual WANs can't talk to each other. |
| AWS | No single equivalent | Closest: an IPAM private scope, which represents the IP space of one connected network. |
| On-prem | Enterprise WAN / routing domain | — |

## Lifecycle

- Created first. Everything else is created inside a Fabric.
- Deleted only when empty.
- Merging two Fabrics requires that all their ranges don't overlap.
- Objects can't move between Fabrics. Remove the object and re-import it into the other Fabric.
