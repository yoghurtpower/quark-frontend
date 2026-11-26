# Firewall

**Quark alias:** Collimator. An accelerator's collimators absorb particles that leave the allowed path and let the beam through. A firewall does the same with traffic.

## Purpose

An optional central inspection point, hosted in a [Hub](hub.md) or in a [Network](network.md) with `role: hub` or `shared`.
It enforces one [FirewallPolicy](firewall-policy.md) with scope `central`. Two kinds of traffic go through it:

- private traffic of Networks and Hubs that name it in their `inspection` attribute;
- internet traffic of Networks and Subnets whose [egress](network.md#egress) mode is `firewall`.

A Fabric with no Firewall is still valid. In that case `subnet` and `interface` policies still apply, and egress uses the other modes.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `kind` | enum (`managed`, `appliance`) | `managed` is the provider's firewall service. `appliance` is a third-party firewall that quark-core deploys. |
| `host` | ref Hub or Network | Where the Firewall runs. Exactly one host. A host Network must have `role: hub` or `shared`. |
| `policy` | ref FirewallPolicy | The `central` policy it enforces. Exactly one. |
| `egress` | Egress | How the Firewall itself reaches the internet. Uses the [egress](network.md#egress) modes except `firewall`. Default `direct`. |
| `subnets` | ref Subnet list | Only when hosted in a Network: the `firewall` subnets the Firewall uses. |
| `size` | string | Capacity tier. Mapped to a provider SKU or instance size. |
| `vendor` | string | `appliance` only. Make and product. |
| `interfacePolicy` | ref FirewallPolicy | `appliance` only. Optional (0..1) `interface`-scope policy on the appliance's network interfaces. |
| `privateIps` | IP list | Read-only. Addresses used as a route next hop. |
| `publicIps` | IP list | Read-only. Internet-facing addresses, if it has any. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Hub](hub.md) / [Network](network.md) | 0..* : 1 | Host. |
| [FirewallPolicy](firewall-policy.md) (`central`) | 0..* : 1 | Policy it enforces. Several Firewalls can share one policy. |
| [FirewallPolicy](firewall-policy.md) (`interface`) | 0..* : 0..1 | `appliance` only. Protects the appliance's interfaces. |
| [Network](network.md) / [Hub](hub.md) | 0..1 : 0..* | Networks and Hubs it inspects (their `inspection` attribute). |
| [Network](network.md) / [Subnet](subnet.md) | 0..1 : 0..* | Networks and Subnets that send their internet traffic through it (`egress.via`). |
| [Subnet](subnet.md) | 0..1 : 0..* | `firewall` subnets it uses. Only when hosted in a Network. |
| [Route](route.md) | 1 : 0..* | Routes with `nextHopType: firewall`. |

## Provider mapping

| Host | `kind` | Azure | AWS |
|---|---|---|---|
| Hub | `managed` | Azure Firewall in a secured virtual hub. Routing intent steers traffic to it. | Network Firewall attached to the transit gateway |
| Hub | `appliance` | Network virtual appliance in the virtual hub (partner firewall or SaaS) | Not supported. Host the appliance in a `shared` Network attached to the Hub. |
| Network | `managed` | Azure Firewall in `AzureFirewallSubnet` (/26) | Network Firewall with an endpoint per zone in `firewall` subnets |
| Network | `appliance` | Appliance VMs behind an internal load balancer in `firewall` subnets | Appliances behind a Gateway Load Balancer, with Gateway Load Balancer endpoints in `firewall` subnets |
| On-prem | — | Firewall appliance. Not managed. Its rules are exported (see [FirewallPolicy](firewall-policy.md)). | same |

Notes:

- `managed` Firewalls can't have an `interfacePolicy`. Azure disables subnet NSGs on `AzureFirewallSubnet`, and an AWS Network Firewall is controlled only by its firewall policy.
- On Azure, quark-core uses routing intent for a Firewall hosted in a Hub. Routing intent allows only the hub's default RouteTable. Each hub has one next hop for internet traffic and one for private traffic.
- Azure doesn't pass 0.0.0.0/0 between hubs. A Network can use `firewall` egress only through a Firewall in its own Hub.
- On AWS, a transit gateway–attached firewall has no internet path of its own, so its `egress` can only be `onprem`, `none` or `custom`. For internet egress through a firewall, host it in a `shared` Network attached to the Hub (see [topology 4](../topologies.md#4-central-egress-through-a-hub-firewall)).
- `appliance` rules are pushed through a vendor adapter where one exists. Otherwise they are exported, like on-prem config.

## Lifecycle

- Create: when the host is a Network, quark-core creates the `firewall` subnets first. On Azure, a Firewall in a Hub turns it into a secured hub.
- Using a Firewall: set it as a Network's or Hub's `inspection`, or as `egress.via`. quark-core generates the routes (`nextHopType: firewall`).
- Changing `policy` swaps the whole rule set at once, so it is shown as a high-impact change. Changes to individual rules go through [FirewallRequests](firewall-request.md).
- Delete: only when no Network, Hub or Subnet still uses it for `inspection` or `egress`. quark-core lists those dependents.
- Import: an existing provider firewall is adopted together with its policy. An imported appliance gets kind `appliance`, and `vendor` is entered by hand.
