# Domain model

All quark-core objects, how they relate, and why the model is shaped this way.
Provider names are in the [glossary](glossary.md) only.

## Objects

| Group | Object | Quark alias | Purpose |
|---|---|---|---|
| Placement | [Account](objects/account.md) | — | A provider account that holds resources (its `provider` is the *flavor*). |
| Placement | [Region](objects/region.md) | — | A provider location. Read-only catalog. |
| Planning | [Fabric](objects/fabric.md) | Hadron | A named set of connected networks that share one non-overlapping IP space. |
| Planning | [AddressPool](objects/address-pool.md) | Pauli | A block of IP ranges from which networks get their addresses. |
| Structure | [Network](objects/network.md) | Quark | An isolated private IP network in one account and region. |
| Structure | [Subnet](objects/subnet.md) | — | A slice of a network's address range where workloads, gateways, firewalls or DNS endpoints live. |
| Connectivity | [Peering](objects/peering.md) | Gluon | A direct, non-transitive link between two networks (or two hubs) of the same provider. |
| Connectivity | [Hub](objects/hub.md) | Vertex | A provider-managed transit router that many networks attach to. |
| Connectivity | [Attachment](objects/attachment.md) | — | Connects one network to one hub. |
| Connectivity | [Gateway](objects/gateway.md) | W boson | An edge that terminates tunnels or circuits. |
| Connectivity | [Tunnel](objects/tunnel.md) | Meson | One encrypted IPsec tunnel between two gateways. |
| Connectivity | [Site](objects/site.md) | — | An on-prem location such as a data center or branch. |
| Connectivity | [Circuit](objects/circuit.md) | Beamline | A dedicated private line between a site and a cloud. |
| Routing | [RouteTable](objects/route-table.md) | — | A named set of routes applied to subnets or hub attachments. |
| Routing | [Route](objects/route.md) | — | One destination prefix and where to send it. |
| Security | [Firewall](objects/firewall.md) | Collimator | An optional central firewall in a Hub or `hub`/`shared` Network. It enforces a `central` policy. |
| Security | [FirewallPolicy](objects/firewall-policy.md) | Confinement | An ordered set of firewall rules enforced at a subnet, by a Firewall, or on a deployed component's interfaces. |
| Security | [FirewallRule](objects/firewall-rule.md) | — | One allow or deny statement. |
| Security | [FirewallRequest](objects/firewall-request.md) | — | A tracked, approved change to firewall rules. |
| DNS | [DnsZone](objects/dns-zone.md) | — | A private DNS zone, linked to the networks that resolve it. |
| DNS | [DnsRecord](objects/dns-record.md) | — | One record set in a zone. |
| DNS | [DnsResolver](objects/dns-resolver.md) | — | Inbound and outbound DNS endpoints in one network. |
| DNS | [DnsForwardingRule](objects/dns-forwarding-rule.md) | — | Forwards queries for one domain to on-prem or another resolver. |

[Internet egress](objects/network.md#egress) is not an object. It is the `egress` attribute on Network, with an optional override on Subnet.

## Common attributes

Every managed object has these. Object pages list only the extra attributes.

| Name | Type | Meaning |
|---|---|---|
| `id` | string | Stable quark-core identifier. |
| `name` | string | Human-readable name, unique within its parent. |
| `fabric` | ref Fabric | The Fabric it belongs to. Not set on Account and Region. |
| `tags` | map | Free-form labels such as owner, environment or cost center. |
| `status` | enum | Lifecycle state (see below). |
| `providerRefs` | string list | Native provider IDs that realise this object. Read-only. |

### Common lifecycle states

| State | Meaning |
|---|---|
| `planned` | In the model, not yet applied. |
| `provisioning` | Being created at the provider. |
| `active` | Exists and matches the model. |
| `updating` | A change is being applied. |
| `drifted` | The provider differs from the model because of an outside change. |
| `failed` | The last apply failed. See the object's events. |
| `deleting` | Being removed. |

Imported resources start as `active` or `drifted`, never `planned`.

## Containment

What owns what. Deleting a parent requires its children to be removed first.

Networks, hubs and sites:

```mermaid
flowchart TD
  F["Fabric"] --> AP["AddressPool"]
  F --> N["Network"]
  F --> H["Hub"]
  F --> S["Site"]
  N --> SN["Subnet"]
  N --> NRT["RouteTable"]
  N --> NG["Gateway, Firewall"]
  H --> HRT["RouteTable"]
  H --> HG["Gateway, Firewall"]
  S --> SG["Gateway"]
  NRT --> R1["Route"]
  HRT --> R2["Route"]
```

Security and DNS:

```mermaid
flowchart TD
  F["Fabric"] --> FP["FirewallPolicy"]
  FP --> FR["FirewallRule"]
  F --> Z["DnsZone"]
  Z --> DR["DnsRecord"]
  F --> N["Network"]
  N --> RS["DnsResolver"]
  RS --> FWR["DnsForwardingRule"]
```

Links ([Peering](objects/peering.md), [Attachment](objects/attachment.md), [Tunnel](objects/tunnel.md), [Circuit](objects/circuit.md)) and [FirewallRequest](objects/firewall-request.md) belong directly to the Fabric. [Account](objects/account.md) and [Region](objects/region.md) are shared references, not owned.

## What connects what

```mermaid
flowchart LR
  N1["Network"] ---|"Peering"| N2["Network"]
  N3["Network"] ---|"Attachment"| H1{{"Hub"}}
  H1 ---|"Peering"| H2{{"Hub"}}
  G1["Gateway (vpn)"] ---|"Tunnel"| G2["Gateway (vpn)"]
  S1["Site"] ===|"Circuit"| G3["Gateway (private)"]
```

## Class diagrams

The model is split into five diagrams to stay readable.

### 1. Planning and structure

```mermaid
classDiagram
  direction LR
  class Fabric {
    owner: string
  }
  class AddressPool {
    cidrs: CIDR list
    parent: ref AddressPool
  }
  class Account {
    provider: enum
    externalId: string
  }
  class Region {
    code: string
    zones: string list
  }
  class Network {
    cidrs: CIDR list
    role: enum
    egress: Egress
  }
  class Subnet {
    cidr: CIDR
    zone: string
    purpose: enum
    egress: Egress
  }
  class Hub {
    cidr: CIDR
    asn: int
  }
  class Peering {
    gatewayTransit: bool
  }
  class Attachment {
    subnets: ref list
  }
  Fabric "1" *-- "1..*" AddressPool : plans with
  Fabric "1" *-- "0..*" Network : contains
  Fabric "1" *-- "0..*" Hub : contains
  AddressPool "0..1" o-- "0..*" AddressPool : parent of
  AddressPool "1" --> "0..*" Network : allocates to
  Account "1" --> "0..*" Network : hosts
  Account "1" --> "0..*" Hub : hosts
  Region "1" --> "0..*" Network : locates
  Region "1" --> "0..*" Hub : locates
  Network "1" *-- "0..*" Subnet : contains
  Peering "0..*" --> "2" Network : joins
  Attachment "0..*" --> "1" Network : connects
  Attachment "0..*" --> "1" Hub : connects to
  note for Peering "Joins 2 Networks or 2 Hubs of the same provider"
```

### 2. Edge connectivity

```mermaid
classDiagram
  direction LR
  class Site {
    location: string
    prefixes: CIDR list
    asn: int
    dnsServers: IP list
  }
  class Gateway {
    kind: enum
    asn: int
    redundancy: enum
  }
  class Tunnel {
    routing: enum
    insideCidr: CIDR
  }
  class Circuit {
    bandwidth: string
    location: string
    vlan: int
  }
  Fabric "1" *-- "0..*" Site : contains
  Network "1" *-- "0..*" Gateway : hosts
  Hub "1" *-- "0..*" Gateway : hosts
  Site "1" *-- "0..*" Gateway : hosts
  Tunnel "0..*" --> "2" Gateway : between
  Circuit "0..*" --> "1" Site : from
  Circuit "0..*" --> "1..*" Gateway : to
  Account "1" --> "0..*" Circuit : owns
  note for Gateway "Exactly one host: Network, Hub or Site"
```

### 3. Routing and egress

```mermaid
classDiagram
  direction LR
  class RouteTable {
    propagation: bool
  }
  class Route {
    destination: CIDR
    nextHopType: enum
    origin: enum
    generatedBy: ref
  }
  class Egress {
    <<value>>
    mode: enum
    via: ref
  }
  class Network {
    egress: Egress
    inspection: ref Firewall
  }
  class Subnet {
    egress: Egress
  }
  class Hub {
    inspection: ref Firewall
  }
  Network "1" *-- "0..*" RouteTable : owns
  Hub "1" *-- "1..*" RouteTable : owns
  RouteTable "1" *-- "0..*" Route : contains
  Subnet "0..*" --> "0..1" RouteTable : uses
  Attachment "0..*" --> "1" RouteTable : associated with
  Network ..> Egress : egress
  Subnet ..> Egress : override
  Egress --> Firewall : via, mode firewall
  Egress --> Gateway : via, mode onprem
  Network "0..*" --> "0..1" Firewall : inspected by
  Hub "0..*" --> "0..1" Firewall : inspected by
  Route "0..*" --> "0..1" Firewall : next hop
  note for Egress "mode: direct, nat, firewall, onprem, none, custom"
```

### 4. Security

```mermaid
classDiagram
  direction LR
  class Firewall {
    kind: enum
    size: string
    egress: Egress
  }
  class FirewallPolicy {
    scope: enum
    defaultAction: enum
  }
  class FirewallRule {
    priority: int
    action: enum
  }
  class FirewallRequest {
    status: enum
    expiresAt: timestamp
  }
  Hub "1" *-- "0..*" Firewall : hosts
  Network "1" *-- "0..*" Firewall : hosts
  Firewall "0..*" --> "1" FirewallPolicy : enforces central
  Firewall "0..*" --> "0..1" FirewallPolicy : interface policy
  DnsResolver "0..*" --> "0..1" FirewallPolicy : interface policy
  Subnet "0..*" --> "0..1" FirewallPolicy : protected by
  FirewallPolicy "1" *-- "0..*" FirewallRule : contains
  FirewallRequest "0..*" --> "1..*" FirewallPolicy : targets
  FirewallRequest "1" --> "1..*" FirewallRule : changes
  note for Firewall "Exactly one host. A host Network has role hub or shared"
  note for FirewallPolicy "scope: subnet, central, interface"
```

### 5. DNS

```mermaid
classDiagram
  direction LR
  class DnsZone {
    domain: string
    links: ref Network list
  }
  class DnsRecord {
    type: enum
    ttl: int
    values: string list
    origin: enum
  }
  class DnsResolver {
    inbound: endpoint
    outbound: endpoint
    servedNetworks: ref list
  }
  class DnsForwardingRule {
    domain: string
    targets: list
    enabled: bool
  }
  class Site {
    dnsServers: IP list
  }
  Fabric "1" *-- "0..*" DnsZone : contains
  Account "1" --> "0..*" DnsZone : hosts
  DnsZone "1" *-- "0..*" DnsRecord : contains
  DnsZone "0..*" --> "0..*" Network : linked to
  Network "1" *-- "0..1" DnsResolver : hosts
  DnsResolver "0..1" --> "1..*" Subnet : endpoints in
  DnsResolver "0..1" --> "0..*" Network : serves
  DnsResolver "1" *-- "0..*" DnsForwardingRule : contains
  DnsForwardingRule "0..*" --> "0..*" Site : forwards to
  DnsForwardingRule "0..*" --> "0..*" DnsResolver : forwards to
```

## Relationships

| From | Relationship | To | Cardinality (from : to) |
|---|---|---|---|
| Fabric | contains | AddressPool | 1 : 1..* |
| Fabric | contains | Network, Hub, Site, FirewallPolicy, DnsZone | 1 : 0..* |
| Fabric | contains | Peering, Attachment, Tunnel, Circuit, FirewallRequest | 1 : 0..* |
| AddressPool | is parent of | AddressPool | 0..1 : 0..* |
| AddressPool | allocates to | Network, Hub, Site | 1 : 0..* |
| Account | hosts | Network, Hub, Circuit, DnsZone | 1 : 0..* |
| Region | locates | Network, Hub | 1 : 0..* |
| Network | contains | Subnet | 1 : 0..* |
| Network | owns | RouteTable | 1 : 0..* |
| Network / Hub / Site | hosts | Gateway | 1 : 0..* (each Gateway has exactly 1 host) |
| Network (`hub`/`shared`) / Hub | hosts | Firewall | 1 : 0..* (each Firewall has exactly 1 host) |
| Network | hosts | DnsResolver | 1 : 0..1 |
| Peering | joins | Network or Hub | 0..* : 2 (same kind, same provider) |
| Attachment | connects | Network to Hub | 0..* : 1 each side |
| Attachment | is associated with | RouteTable (of its Hub) | 0..* : 1 |
| Attachment | propagates to | RouteTable (of its Hub) | 0..* : 0..* |
| Tunnel | runs between | Gateway (kind `vpn`) | 0..* : 2 |
| Circuit | starts at | Site | 0..* : 1 |
| Circuit | ends at | Gateway (kind `private`) | 0..* : 1..* |
| Hub | owns | RouteTable | 1 : 1..* |
| RouteTable | contains | Route | 1 : 0..* |
| Route | has next hop | Peering, Attachment, Gateway, Hub or Firewall | 0..* : 0..1 |
| Subnet | uses | RouteTable | 0..* : 0..1 |
| Network / Subnet | egresses via | Firewall or Gateway (`egress.via`) | 0..* : 0..1 |
| Subnet | is protected by | FirewallPolicy (scope `subnet`) | 0..* : 0..1 |
| Network / Hub | is inspected by | Firewall (`inspection`) | 0..* : 0..1 |
| Firewall | enforces | FirewallPolicy (scope `central`) | 0..* : 1 |
| Firewall (`appliance`) / DnsResolver | is protected by | FirewallPolicy (scope `interface`) | 0..* : 0..1 |
| FirewallPolicy | contains | FirewallRule | 1 : 0..* (ordered) |
| FirewallRequest | changes | FirewallRule | 1 : 1..* |
| FirewallRequest | targets | FirewallPolicy | 0..* : 1..* |
| DnsZone | contains | DnsRecord | 1 : 0..* |
| DnsZone | is linked to | Network | 0..* : 0..* |
| DnsResolver | has endpoints in | Subnet (purpose `dns`) | 0..1 : 1..* |
| DnsResolver | serves | Network | 0..1 : 0..* |
| DnsResolver | contains | DnsForwardingRule | 1 : 0..* |
| DnsForwardingRule | forwards to | Site or DnsResolver | 0..* : 0..* |

## Modelling decisions

| Decision | Why |
|---|---|
| **Address space merged into Network** as `cidrs`. The IP plan is a separate **AddressPool**. | Each network only needs its ranges. The *plan* spans clouds and on-prem, so it lives above networks. |
| **"Connection" is split** into Tunnel, Circuit and Attachment. No object is called "Connection". | Azure and AWS both use "connection" for different things. Three explicit link types are easier to reason about. |
| **Hub is its own object**, separate from Network. | It is a managed transit router with its own route tables. A self-managed hub network is a Network with `role: hub` plus Peerings. |
| **Peering covers Hub–Hub** as well as Network–Network. | Both are direct, same-provider links between two peers. |
| **One Gateway object** for VPN, private-circuit and on-prem edges (`kind` + host). | The same shape works everywhere. Provider helper objects (stand-ins for the remote side) are generated, not modelled. |
| **Tunnel = one IPsec tunnel.** | Providers group tunnels differently. AWS groups 2 per VPN connection. Azure uses 1 connection per remote endpoint. The single tunnel is the only unit that matches both. |
| **Route split from RouteTable**, **FirewallRule split from FirewallPolicy**. | Admins change single routes and rules. A rule must keep its origin request and expiry. |
| **Region is a read-only object.** Availability zone is an attribute (`Subnet.zone`). | Regions come from providers, and zones matter only for placement. |
| **Provider is an enum on Account**, not an object. | It is a fixed kind, not something admins manage. |
| **Internet egress is an attribute** (`egress` on Network, override on Subnet), not an object or a Gateway kind. | Admins choose *how* traffic leaves, not which helper objects exist. One setting per Network covers most cases. quark-core generates the default routes and NAT/internet gateways. |
| **Firewall is an optional object.** Inspection references the Firewall, not the policy. *Changed 2026-11-25.* | Routes need a concrete next hop, and one policy can be shared by several Firewalls. A Fabric without a Firewall stays valid. |
| **No Segment object.** | Separate Hubs plus hub RouteTables already isolate traffic. |
| **DNS is 4 objects:** DnsZone, DnsRecord, DnsResolver, DnsForwardingRule. Zone links and resolver endpoints are attributes. The Azure forwarding ruleset is folded into DnsResolver. | Records and rules change often and in bulk, so each is its own object. Links and endpoints have no life of their own. |
| **`interface` scope only for components quark-core deploys** (`appliance` Firewalls, DnsResolvers). | Workload NIC/instance rules belong to app teams and are out of scope. |

## Invariants (checked before apply)

1. No two CIDRs overlap inside a Fabric. This covers Networks, Hubs and Site prefixes.
2. A Subnet's CIDR lies inside its Network's `cidrs`.
3. Peering endpoints are the same kind and provider, and their address ranges don't overlap.
4. A Tunnel joins two `vpn` Gateways. With BGP, the two ASNs differ.
5. A Circuit's cloud-side Gateways are `private` kind and match the Circuit's provider.
6. Each Attachment is associated with exactly one RouteTable of its Hub.
7. Every static Route's next hop exists and is reachable from the RouteTable's host.
8. Firewall rules of every scope (`subnet`, `central`, `interface`) change only through a FirewallRequest in state `approved`.
9. A Firewall's host Network has role `hub` or `shared`. Every `inspection` and `egress.via` target is reachable from the Network or Subnet that uses it.
10. No generated 0.0.0.0/0 route and no subnet policy on Azure `gateway` subnets. No subnet policy on the subnets of a `managed` Azure Firewall.
11. Subnets that share a RouteTable, and AWS Attachments that share a hub RouteTable, have the same effective egress.
12. An Azure Hub with `inspection` has only its default RouteTable.
13. `interface` policies target only `appliance` Firewalls and DnsResolvers. On AWS they contain only `allow` rules.
14. DNS: a Network doesn't link two zones with the same domain. Served Networks have the resolver's provider and Region. Forwarding has no loops.
