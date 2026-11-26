# Subnet

**Quark alias:** — (quarks have no known internal structure, so no physics analogy fits)

## Purpose

A slice of a Network's address range. Workloads, gateways, firewalls, DNS endpoints, NAT and hub attachments are placed in subnets.
Route tables and subnet-level firewall policies are applied here.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `network` | ref Network | Parent network. |
| `cidr` | CIDR | Range inside the network's `cidrs`. |
| `zone` | string | Availability zone. Required on AWS, empty on Azure. |
| `purpose` | enum (`workload`, `gateway`, `firewall`, `attachment`, `dns`, `nat`) | What the subnet is for. quark-core applies provider naming and sizing rules (see below). |
| `routeTable` | ref RouteTable | Route table in use (0..1). |
| `firewallPolicy` | ref FirewallPolicy | Policy with `subnet` scope (0..1). Not allowed on Azure `gateway` subnets or on subnets of a `managed` Firewall. |
| `egress` | Egress | Optional override of the Network's [egress](network.md#egress). Empty means inherit. Not allowed on `gateway`, `firewall` and `nat` subnets. |

### Purposes

| `purpose` | Holds | Azure | AWS |
|---|---|---|---|
| `workload` | App resources | Subnet | Subnet |
| `gateway` | Cloud [Gateways](gateway.md) | Must be named `GatewaySubnet`. No NSG, no 0.0.0.0/0 user route. | Not used. AWS gateways don't sit in a subnet. |
| `firewall` | [Firewall](firewall.md) interfaces or endpoints. They use the Firewall's own egress. | `AzureFirewallSubnet` (/26, no NSG) for a `managed` Firewall. Any name for appliances. | One per zone, for firewall or Gateway Load Balancer endpoints |
| `attachment` | Hub [Attachment](attachment.md) interfaces | Not used | One per zone, for transit gateway attachments |
| `dns` | [DnsResolver](dns-resolver.md) endpoints | Delegated to DNS Private Resolver. /28 to /24, one endpoint per subnet, nothing else. | Resolver endpoint IPs, one subnet per zone |
| `nat` | NAT for `nat` egress | Not used. A NAT gateway is attached to the subnets it serves. | Public subnet with NAT gateways. 0.0.0.0/0 → internet gateway. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 0..* : 1 | Owning network. |
| [RouteTable](route-table.md) | 0..* : 0..1 | Routing for traffic leaving the subnet. |
| [FirewallPolicy](firewall-policy.md) | 0..* : 0..1 | Filtering at the subnet edge. |
| [Attachment](attachment.md) | 0..* : 0..* | AWS hub attachments use one subnet per zone. |
| [Firewall](firewall.md) | 0..* : 0..1 | `firewall` subnets used by a Firewall hosted in the Network. |
| [DnsResolver](dns-resolver.md) | 1..* : 0..1 | `dns` subnets used by resolver endpoints. |
| [Firewall](firewall.md) / [Gateway](gateway.md) (`egress.via`) | 0..* : 0..1 | Only when `egress` is overridden. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Subnet | Regional. See [Purposes](#purposes) for naming rules. |
| AWS | Subnet | Lives in exactly one Availability Zone. |
| On-prem | VLAN subnet | Not managed. |

Both Azure and AWS reserve 5 addresses in every subnet.

## Lifecycle

- Create: the CIDR must fit inside the network and not overlap sibling subnets.
- Resize is limited. AWS can't change a subnet CIDR, and Azure only while the subnet is empty. Plan sizes up front.
- Subnets that share a RouteTable must have the same effective egress. If an override needs different routes, quark-core proposes a separate RouteTable.
- Delete: blocked while anything is deployed in it. quark-core shows what is using it.
