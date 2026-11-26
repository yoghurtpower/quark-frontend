# Overview

## Purpose

quark-core deploys and manages **networks only** in Azure, AWS and on-prem, plus the links between them.
Its main goal is to keep large networks understandable as they grow and get more complicated.

## Scope

| In scope | Out of scope |
|---|---|
| Networks, subnets, IP planning | Compute (VMs, containers, functions) |
| Peering, hubs (transit routing), attachments | Storage, databases |
| VPN gateways and tunnels | Identity, IAM, account/subscription creation |
| Private circuits to on-prem | Public DNS (see [open questions](#open-questions)), load balancers, CDN, WAF |
| Route tables, routes and internet egress | Workload security: NIC/instance security groups and NSGs owned by app teams (see [decisions](#decisions)) |
| Firewalls, firewall policies, rules and firewall requests | Billing and cost management |
| Private DNS: zones, records, resolvers, forwarding rules | Configuring on-prem devices directly (quark-core exports config only) |
| Import of existing resources, drift detection | |

## Design principles

| # | Principle | What it means |
|---|---|---|
| 1 | Neutral names | Core objects never use provider names. Provider terms appear only in mapping tables. |
| 2 | One Fabric, one IP space | Addresses never overlap inside a [Fabric](objects/fabric.md). |
| 3 | Links are objects | [Peering](objects/peering.md), [Attachment](objects/attachment.md), [Tunnel](objects/tunnel.md) and [Circuit](objects/circuit.md) are first-class objects, so "what is connected to X?" is a single question. |
| 4 | Intent, not plumbing | Admins say what to connect and how traffic leaves. quark-core creates provider helper objects, for example both sides of a peering, the remote-gateway stand-ins, or NAT and internet gateways for [egress](objects/network.md#egress). |
| 5 | Validate before apply | Overlaps, missing routes and conflicting rules are caught before any provider call. |
| 6 | Security changes are requests | Firewall rules change only through an approved [FirewallRequest](objects/firewall-request.md). Every rule records where it came from. |
| 7 | Adopt and detect drift | Existing provider resources can be imported. Changes made outside quark-core are flagged as drift. |
| 8 | Secrets by reference | Pre-shared keys and credentials live in a secret store. The model holds references only. |
| 9 | Provider-extensible | Adding a provider means adding mappings, not renaming objects. |

## How quark-core works

```mermaid
flowchart LR
  admin(["Network admin"]) --> api["quark-core API"]
  subgraph core["quark-core"]
    api --> model[("Domain model")]
    model --> validate["Validation<br/>overlaps, paths, rules"]
    validate --> plan["Change plan"]
    plan --> adapters["Provider adapters"]
  end
  adapters --> az["Azure"]
  adapters --> aws["AWS"]
  adapters --> onprem["On-prem<br/>config export"]
  az -.->|"state and drift"| model
  aws -.->|"state and drift"| model
```

## The model at a glance

Neutral names only. Each provider appears as an [Account](objects/account.md) of that provider (its *flavor*).

```mermaid
flowchart LR
  subgraph fabric["Fabric"]
    subgraph a1["Account (provider A)"]
      n1["Network"] ---|"Attachment"| h1{{"Hub"}}
      h1 --- g1["Gateway"]
      h1 --- fw["Firewall"]
      z1["DnsZone"] -.-|"link"| n1
    end
    subgraph a2["Account (provider B)"]
      n2["Network"] ---|"Peering"| n3["Network"]
      n2 --- g2["Gateway"]
      n3 --- r1["DnsResolver"]
    end
    subgraph s1["Site (on-prem)"]
      g3["Gateway"]
    end
    g1 ---|"Tunnel"| g2
    g3 ---|"Tunnel"| g1
    g3 ===|"Circuit"| g2
  end
  fw -->|"egress"| inet(("Internet"))
```

Next: the full [domain model](domain-model.md), then example [topologies](topologies.md).

## Decisions

| # | Question | Decision | Date |
|---|---|---|---|
| 1 | Workload-level rules (security groups, NSGs on NICs) | Out of scope, and not flagged as drift. The new `interface` scope of [FirewallPolicy](objects/firewall-policy.md) covers only components quark-core deploys: `appliance` Firewalls and DnsResolvers. `subnet` scope is unchanged. | 2026-11-25 |
| 2 | Internet egress | `egress` attribute on [Network](objects/network.md#egress), with an optional Subnet override. Modes: `direct`, `nat`, `firewall`, `onprem`, `none`, `custom`. quark-core generates the 0.0.0.0/0 routes and helper resources. No new Gateway kinds and no new object. | 2026-11-25 |
| 3 | Segment object | No Segment object. Isolate with separate [Hubs](objects/hub.md) plus hub RouteTables. | 2026-11-25 |
| 4 | DNS | Private DNS is in scope: [DnsZone](objects/dns-zone.md), [DnsRecord](objects/dns-record.md), [DnsResolver](objects/dns-resolver.md), [DnsForwardingRule](objects/dns-forwarding-rule.md). Public DNS is an open question. | 2026-11-25 |
| 5 | Central firewall | Optional [Firewall](objects/firewall.md) object (`managed` or `appliance`) in a Hub or a `hub`/`shared` Network. It enforces a `central` policy. Inspection and `firewall` egress reference it. A Fabric without a Firewall stays valid. | 2026-11-25 |

## Open questions

1. **Subnet policies on workload subnets.** Who owns `subnet` policies on `workload` subnets: quark-core or the app teams?
2. **Public DNS.** Are public zones and records in scope?
3. **Azure hub isolation.** Hubs in one Virtual WAN are fully meshed, and routing intent doesn't allow custom hub RouteTables. Isolate inspected Azure hubs with Firewall rules, or with separate Fabrics?
4. **Third-party VPN appliances in the cloud.** Model them as a Gateway with a `vendor`, or as a Firewall of kind `appliance`?
