# DnsResolver

**Quark alias:** —

## Purpose

DNS endpoints in one [Network](network.md) that connect cloud DNS with other DNS servers:

- **Inbound endpoint:** IP addresses that on-prem or another cloud sends queries to. It answers from the [DnsZones](dns-zone.md) linked to its Network.
- **Outbound endpoint:** sends queries that match its [DnsForwardingRules](dns-forwarding-rule.md) to other DNS servers.

Networks the resolver serves use its forwarding rules. A typical setup has one resolver per region, in a `hub` or `shared` Network.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `network` | ref Network | Host network. |
| `inbound` | {`subnets`, `ips`} | Optional. Inbound endpoint: its `dns` subnets and IPs. Use static IPs, because on-prem forwarders point at them. |
| `outbound` | {`subnets`} | Optional. Outbound endpoint: its `dns` subnets. Required if the resolver has forwarding rules. |
| `servedNetworks` | ref Network list | Networks that use this resolver's forwarding rules. They must have the resolver's provider and Region. |
| `rules` | ref DnsForwardingRule list | Forwarding rules. |
| `interfacePolicy` | ref FirewallPolicy | Policy with `interface` scope (0..1). Required on AWS. Not used on Azure. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) (host) | 0..1 : 1 | Where the endpoints live. |
| [Network](network.md) (served) | 0..1 : 0..* | Networks that use its rules. |
| [Subnet](subnet.md) | 0..1 : 1..* | `dns` subnets of its endpoints. |
| [DnsForwardingRule](dns-forwarding-rule.md) | 1 : 0..* | Its rules. |
| [DnsForwardingRule](dns-forwarding-rule.md) (target) | 0..* : 0..* | Rules elsewhere that forward to its inbound IPs. |
| [FirewallPolicy](firewall-policy.md) | 0..* : 0..1 | `interface` scope. Protects the endpoints. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | DNS Private Resolver with an inbound and an outbound endpoint. Its rules go into one DNS forwarding ruleset, which is linked to the served VNets. | One resolver per VNet, in the same region. Each endpoint needs its own delegated `dns` subnet, sized /28 to /24. A ruleset holds up to 1,000 rules and can be linked to up to 500 VNets in the same region. |
| AWS | Route 53 Resolver inbound and outbound endpoints (AWS now also calls it "VPC Resolver"). Forwarding rules are associated with each served VPC. | AWS has no parent object; quark-core groups the two endpoints. Each endpoint needs at least 2 IPs, and quark-core puts them in 2 zones. A security group is required and can't be replaced after creation. Rules can be shared with other accounts through Resource Access Manager. |
| On-prem | DNS server or forwarder | Not managed. Modelled as `Site.dnsServers`. |

## Lifecycle

- Create: quark-core creates the `dns` subnets, then the endpoints. On AWS it also drafts the minimum interface rules as a [FirewallRequest](firewall-request.md): TCP/UDP 53 inbound from the Fabric and its Sites, and TCP/UDP 53 outbound to rule targets.
- AWS: changing `interfacePolicy` recreates the endpoints, so it is a high-impact change.
- Changing `servedNetworks`: on Azure, quark-core links or unlinks the ruleset. On AWS, it associates or disassociates each rule with the VPC.
- Changing inbound IPs: quark-core updates the Site config export and every rule that targets this resolver.
- Delete: only when the resolver has no rules. quark-core also lists rules and Site exports that still point to it.
