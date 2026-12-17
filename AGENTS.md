# MeshQuark project context

Shared context for AI agents working in any MeshQuark repository.
Copy this file unchanged to the root of each repository and edit only the **This repository** section.
The full docs live in quark-core: https://dev.azure.com/accedia/IDC%20MeshQuark/_git/quark-core?path=/docs
If this file and those docs disagree, the docs win. Update this file when they change.

## Product

MeshQuark (core service: **quark-core**) deploys and manages **networks only** in Azure, AWS and on-prem, plus the links between them.
Its users are network administrators of large networks that grow complicated over time. Clarity beats completeness.

- In scope: networks, subnets, IP planning, peering, hubs (transit routing), VPN gateways and tunnels, private circuits to on-prem, route tables and routes, internet egress, central firewalls, firewall policies/rules/requests, private DNS (zones, records, resolvers, forwarding), importing existing resources, drift detection.
- Out of scope: compute, storage, databases, identity/IAM, account or subscription creation, workload security (app-owned security groups and NSGs on NICs/instances; not flagged as drift), load balancers, CDN, WAF, billing. On-prem devices are not configured directly; quark-core only exports their config.
- DNS records and forwarding rules must stay automation/API-friendly (bulk operations); DNS scripting is planned.

## Design principles

1. **Neutral names.** Core objects never use provider terms (VNet, VPC, Transit Gateway, ExpressRoute, NSG...). Provider terms appear only in mappings and provider adapters.
2. **One Fabric, one IP space.** Addresses never overlap inside a Fabric.
3. **Links are objects.** Peering, Attachment, Tunnel and Circuit are first-class.
4. **Intent, not plumbing.** Admins say what to connect and how traffic leaves; quark-core creates provider helper objects (both sides of a peering, remote-gateway stand-ins, NAT/internet gateways and default routes for egress).
5. **Validate before apply.** Overlaps, missing routes and conflicting rules are caught before any provider call.
6. **Security changes are requests.** Firewall rules change only through an approved FirewallRequest.
7. **Adopt and detect drift.** Existing resources can be imported; outside changes are flagged as `drifted`.
8. **Secrets by reference.** Pre-shared keys and credentials live in a secret store; the model holds references only.
9. **Provider-extensible.** A new provider adds mappings, never renames objects.

## Domain model

Neutral names are primary everywhere (APIs, code, UI, diagrams). The quark alias is an optional nickname, always written next to the neutral name, e.g. *Peering (Gluon)*, never alone.

| Object | Alias | Purpose | Azure | AWS |
|---|---|---|---|---|
| Account | — | Provider account; its `provider` is the *flavor* | Subscription | AWS account |
| Region | — | Provider location (read-only catalog) | Region | Region |
| Fabric | Hadron | Group of connected networks sharing one non-overlapping IP space | — | — |
| AddressPool | Pauli | IP ranges that networks, hubs and sites are allocated from | VNet Manager IPAM pool | VPC IPAM pool |
| Network | Quark | Isolated private network in one account and region | Virtual network | VPC |
| Subnet | — | Slice of a network's address range | Subnet | Subnet (one AZ) |
| Peering | Gluon | Direct, non-transitive link between 2 networks or 2 hubs, same provider | VNet peering | VPC peering / TGW peering |
| Hub | Vertex | Provider-managed transit router | Virtual WAN hub | Transit gateway |
| Attachment | — | Connects one network to one hub | Hub VNet connection | TGW VPC attachment |
| Gateway | W boson | Edge that terminates tunnels or circuits | VPN / ExpressRoute gateway | VGW, TGW VPN attachment, DX gateway |
| Tunnel | Meson | One IPsec tunnel between two gateways | Site-to-site connection | One tunnel of a S2S VPN connection |
| Site | — | On-prem location (data center, branch) | (local network gateway / VPN site) | (customer gateway) |
| Circuit | Beamline | Dedicated private line from a site to a cloud | ExpressRoute circuit | Direct Connect + VIF |
| RouteTable | — | Named set of routes for subnets or hub attachments | Route table / hub route table | VPC / TGW route table |
| Route | — | One destination prefix and its next hop | UDR / hub static route | Route / TGW route |
| Firewall | Collimator | Optional central inspection point in a Hub or a `hub`/`shared` Network | Azure Firewall / NVA | Network Firewall / appliances behind GWLB |
| FirewallPolicy | Confinement | Ordered rules enforced at a subnet, by a Firewall, or on interfaces of quark-core components | NSG / Azure Firewall Policy | Network ACL / Network Firewall policy / security group |
| FirewallRule | — | One allow or deny statement | NSG rule / AzFW rule | NACL rule / NFW rule / SG rule |
| FirewallRequest | — | Tracked, approved change to firewall rules | — | — |
| DnsZone | — | Private DNS zone linked to the Networks that resolve it | Private DNS zone + VNet links | Route 53 private hosted zone + VPC associations |
| DnsRecord | — | One record set in a zone | Private DNS record set | Route 53 record |
| DnsResolver | — | Inbound and outbound DNS endpoints in one Network | DNS Private Resolver + endpoints | Route 53 Resolver endpoints |
| DnsForwardingRule | — | Forwards one domain to a Site or another resolver | DNS forwarding ruleset rule | Resolver forwarding rule |

**Egress** is a value type, not an object: `{mode, via}` on Network (default `none`), optionally overridden per Subnet, and on Firewall (default `direct`). `via` is a Firewall for `firewall` mode, a `vpn`/`private` Gateway for `onprem` mode.

### Key relationships

- Fabric contains AddressPools (1..*), Networks, Hubs, Sites, FirewallPolicies, DnsZones, and all links (Peering, Attachment, Tunnel, Circuit) and FirewallRequests.
- Account and Region are shared references, not owned. Network and Hub each have exactly one Account and one Region.
- Network contains Subnets and RouteTables. Hub owns 1..* RouteTables.
- A Gateway has exactly one host: Network, Hub or Site.
- Tunnel joins exactly 2 Gateways of kind `vpn`. Circuit goes from 1 Site to 1..* Gateways of kind `private`.
- Subnet uses 0..1 RouteTable and 0..1 FirewallPolicy (scope `subnet`).
- A Firewall has exactly one host (Hub, or Network with role `hub`/`shared`) and enforces exactly 1 FirewallPolicy (scope `central`). Network/Hub `inspection` references 0..1 Firewall. A Fabric without any Firewall is valid.
- FirewallPolicy scope `interface` protects only `appliance` Firewalls and DnsResolvers, never app workloads.
- DnsZone contains DnsRecords and links to 0..* Networks. A Network hosts 0..1 DnsResolver; a DnsResolver has endpoints in `dns` Subnets, serves 0..* Networks and contains DnsForwardingRules.
- Deleting a parent requires its children to be removed first.

### Common attributes and lifecycle

Every managed object has `id`, `name` (unique within parent), `fabric`, `tags`, `status`, `providerRefs` (read-only native IDs).

`status`: `planned` → `provisioning` → `active` ⇄ `updating`; also `drifted`, `failed`, `deleting`. Imported resources start as `active` or `drifted`, never `planned`.

FirewallRequest `status`: `submitted`, `validating`, `pendingApproval`, `approved`, `applying`, `applied`, `rejected`, `failed`, `expired`, `withdrawn`.

### Key enums

| Attribute | Values |
|---|---|
| `Account.provider` | `azure`, `aws`, `onprem` |
| `Network.role` | `workload`, `shared`, `hub` (self-managed hub network) |
| `Subnet.purpose` | `workload`, `gateway`, `firewall`, `attachment`, `dns`, `nat` |
| `Egress.mode` | `direct`, `nat`, `firewall`, `onprem`, `none`, `custom` (imported routing that fits no other mode) |
| `Gateway.kind` | `vpn`, `private` |
| `Firewall.kind` | `managed`, `appliance` |
| `Gateway.redundancy` | `single`, `activeActive` |
| `Circuit.redundancy` | `single`, `dual` |
| `Tunnel.routing` | `bgp`, `static` |
| `Route.nextHopType` | `local`, `peering`, `hub`, `attachment`, `gateway`, `firewall`, `appliance`, `internet`, `drop` |
| `Route.origin` | `static`, `learned`, `system` |
| `FirewallPolicy.scope` | `subnet`, `central`, `interface` |
| `FirewallPolicy.defaultAction`, `FirewallRule.action` | `allow`, `deny` |
| `DnsRecord.type` | `A`, `AAAA`, `CNAME`, `MX`, `PTR`, `SRV`, `TXT` |
| `DnsRecord.origin` | `static`, `registered`, `system` |

## Decisions

| # | Topic | Decision | Date |
|---|---|---|---|
| 1 | Workload-level rules | Out of scope and not flagged as drift. quark-core manages interface rules only for components it deploys (scope `interface`). | 2026-11-25 |
| 2 | Internet egress | Configurable `egress` on Network with Subnet override; includes forced routing through a central Firewall or on-prem. quark-core generates the default routes and helpers. | 2026-11-25 |
| 3 | Segment object | Not needed. Isolate with separate Hubs plus hub RouteTables. | 2026-11-25 |
| 4 | DNS | Private DNS in scope (DnsZone, DnsRecord, DnsResolver, DnsForwardingRule). | 2026-11-25 |
| 5 | Central firewall | Optional Firewall object; inspection and `firewall` egress reference it. | 2026-11-25 |

## Open questions

Not decided yet. Do not assume an answer; ask or flag it.

1. Who owns `subnet` policies on `workload` subnets: quark-core or app teams?
2. Is public DNS in scope?
3. Azure hub isolation: Virtual WAN hubs are fully meshed and routing intent forbids custom hub RouteTables. Isolate inspected hubs with Firewall rules or separate Fabrics?
4. Third-party VPN appliances in the cloud: Gateway with `vendor`, or Firewall of kind `appliance`?

## Rules for agents

- Use the neutral object names and enum values above in code, APIs, UI text and docs. Keep provider terms inside provider-specific code and mapping tables.
- Do not add objects, attributes or enum values that contradict this model. Propose model changes in quark-core `docs/` first.
- Never store secrets in the model, code, config or logs; use secret-store references.
- Diagrams in docs use inline Mermaid.

## This repository

<!-- Edit this section per repository. -->

- **Repo:** quark-frontend, the MeshQuark network operations frontend. Domain documentation is copied into `docs/`; canonical model changes belong in quark-core.
- **Stack:** Angular 21 standalone components and signals, TypeScript, Tailwind CSS 4, Angular CDK, and `@lucide/angular`.
- **Layout:** `src/app/` mock UI and data, `src/app/api/` backend client and sign-in, `src/app/production/` backend-connected views, `src/environments/` mock and production settings, `src/styles.css` and `src/styles-production.css` styles, `e2e/` Playwright workflows (`e2e/production/` for production mode), `docs/` domain model.
- **Build and test:** `npm ci`, `npm run build`, `npx playwright install chromium`, and `npm test`. Mock preview: `npm start` at `http://127.0.0.1:4200`. Backend-connected preview: `npm run start:production` (needs quark-core and Keycloak running; see `README.md`).
- **Mock boundary:** Mock mode (`npm start`) uses in-memory fixtures only; refresh resets changes. No real authentication, backend/provider calls, or rule application. Do not change mock behaviour when working on production mode. Preserve documented neutral domain names and lifecycle defaults.
- **Production mode:** The `production` build configuration swaps in `environment.production.ts` and mounts `src/app/production/`. It calls only endpoints quark-core serves, authenticates with OIDC (PKCE), and never shows or stores submitted credentials.
- **Custom agent:** `.github/agents/network-architect.agent.md` designs and documents the domain model in `docs/`.
