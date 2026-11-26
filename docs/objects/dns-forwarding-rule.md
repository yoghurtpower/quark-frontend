# DnsForwardingRule

**Quark alias:** —

## Purpose

A rule that says "send DNS queries for *domain* to these servers". It belongs to a [DnsResolver](dns-resolver.md), and its queries leave through that resolver's outbound endpoint.
The rule applies in every Network the resolver serves. When several rules match a name, the longest matching domain wins.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `resolver` | ref DnsResolver | Parent. |
| `domain` | string | Domain to forward, e.g. `corp.example`. |
| `targets` | list of IP:port, ref Site or ref DnsResolver | Where queries go. A Site target means its `dnsServers`. A DnsResolver target means its inbound IPs. The port defaults to 53. |
| `enabled` | bool | A disabled rule is kept but not applied. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [DnsResolver](dns-resolver.md) (parent) | 0..* : 1 | Owner. Its `servedNetworks` use the rule. |
| [Site](site.md) | 0..* : 0..* | Target. |
| [DnsResolver](dns-resolver.md) (target) | 0..* : 0..* | Target. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Rule in the resolver's DNS forwarding ruleset | Up to 6 targets. `enabled` maps to the rule state. Azure DNS (168.63.129.16) can't be a target. |
| AWS | Route 53 Resolver forwarding rule, associated with each served VPC | One domain per rule. To disable a rule, quark-core removes its VPC associations. A rule also catches all subdomains, and it wins over a private hosted zone of the same name. quark-core therefore adds a system rule for each DnsZone linked to a served Network whose domain is below a forwarded domain, so that zone stays local. |
| On-prem | Conditional forwarder | Export only. |

## Automation

Same as [DnsRecord](dns-record.md#automation): bulk operations, idempotent upsert keyed by `resolver` + `domain`, and a dry run. The scripting itself is not designed yet.

## Lifecycle

- Checked before apply: no loops. A rule can't target the inbound IPs of a DnsResolver whose host Network is served by the rule's own resolver. Two resolvers also can't forward the same domain to each other.
- Warning: a rule with the same `domain` as a DnsZone linked to a served Network hides that zone on AWS.
- A change to `targets` takes effect at once in all served Networks.
- When a Site's `dnsServers` change, rules that target that Site pick up the new servers.
