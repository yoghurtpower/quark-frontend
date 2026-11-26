# Example topologies

Worked examples. Nodes show the neutral object first, then the provider resource it maps to.

## 1. Hub-and-spoke in one cloud

Shown for Azure. AWS is the same shape (see the table below the diagram).

```mermaid
flowchart TB
  subgraph fab["Fabric: corp · Account: sub-connectivity · westeurope"]
    hub{{"Hub: hub-weu<br/>virtual hub · 10.0.0.0/23"}}
    rt["RouteTable: rt-spokes<br/>hub route table"]
    fw["Firewall: fw-weu<br/>Azure Firewall · optional"]
    gw["Gateway: gw-weu-vpn<br/>hub VPN gateway"]
    n1["Network: app-prod<br/>VNet 10.10.0.0/16"]
    n2["Network: app-test<br/>VNet 10.11.0.0/16"]
    n3["Network: shared<br/>VNet 10.12.0.0/16"]
  end
  site["Site: dc-vienna<br/>172.16.0.0/16"]
  n1 ---|"Attachment"| hub
  n2 ---|"Attachment"| hub
  n3 ---|"Attachment"| hub
  hub --- rt
  hub --- fw
  hub --- gw
  gw ---|"Tunnel x2"| site
```

| Object | Azure | AWS |
|---|---|---|
| Hub | Virtual WAN virtual hub | Transit gateway |
| Attachment | Hub virtual network connection | Transit gateway VPC attachment |
| RouteTable | Virtual hub route table | Transit gateway route table |
| Firewall (`managed`, in the Hub) | Azure Firewall in a secured hub, with policy `fp-central` | Network Firewall attached to the transit gateway, with policy `fp-central` |
| Gateway (vpn) | Hub VPN gateway | Transit gateway VPN attachment |

Notes:

- Spokes don't peer with each other. All spoke-to-spoke traffic goes through the Hub.
- The Firewall is optional. With `Hub.inspection: fw-weu`, it inspects spoke-to-spoke and spoke-to-on-prem traffic using its `central` policy `fp-central`. Without it, traffic is routed but not inspected centrally.
- On Azure, Hub inspection uses routing intent, which allows only the default hub RouteTable. With `fw-weu` in place, `rt-spokes` goes away. On AWS, `rt-spokes` stays and quark-core points its routes at the Firewall.
- In Azure, one Network can attach to only one Hub.

## 2. Azure to AWS over site-to-site VPN

BGP over four tunnels. The Azure Gateway is active-active (two instances). AWS builds two tunnels per VPN connection.

```mermaid
flowchart LR
  subgraph az["Azure · Account: sub-net-prod · westeurope"]
    azn["Network: az-app<br/>VNet 10.1.0.0/16"]
    subgraph azgw["Gateway: gw-az · active-active · ASN 65000"]
      i0["instance 0<br/>public IP 1"]
      i1["instance 1<br/>public IP 2"]
    end
  end
  subgraph aws["AWS · Account: 111122223333 · eu-central-1"]
    awsgw["Gateway: gw-aws<br/>virtual private gateway · ASN 64512"]
    awsn["Network: aws-app<br/>VPC 10.2.0.0/16"]
  end
  azn --- azgw
  i0 ---|"Tunnel 1 · 169.254.21.0/30"| awsgw
  i0 ---|"Tunnel 2 · 169.254.22.0/30"| awsgw
  i1 ---|"Tunnel 3 · 169.254.21.4/30"| awsgw
  i1 ---|"Tunnel 4 · 169.254.22.4/30"| awsgw
  awsgw --- awsn
```

The admin defines 2 Gateways and asks to connect them. quark-core proposes 4 Tunnels and generates the provider objects:

| Provider | Generated resources |
|---|---|
| Azure | 1 VPN gateway (active-active, BGP, custom APIPA addresses), 4 local network gateways, 4 site-to-site connections |
| AWS | 1 virtual private gateway, 2 customer gateways (one per Azure public IP), 2 Site-to-Site VPN connections (2 tunnels each) |

Checks quark-core applies:

- Each tunnel inside CIDR is a /30 in `169.254.21.0`–`169.254.22.255`. Azure reserves this APIPA range, and AWS needs a /30 from `169.254.0.0/16`.
- The two ASNs differ.
- `10.1.0.0/16` and `10.2.0.0/16` don't overlap (Fabric rule).

Source: [Microsoft Learn – BGP-enabled connection between Azure and AWS](https://learn.microsoft.com/azure/vpn-gateway/vpn-gateway-howto-aws-bgp).

## 3. On-prem over a private circuit, with VPN backup

One Site reaches both clouds. Circuits carry traffic normally, and Tunnels take over if a Circuit fails.

```mermaid
flowchart LR
  subgraph site["Site: dc-vienna · 172.16.0.0/16 · ASN 65100"]
    rtr["Gateway: dc-edge<br/>edge router"]
    vpn["Gateway: dc-vpn<br/>VPN firewall"]
  end
  subgraph az["Azure"]
    azer["Gateway: gw-weu-er<br/>hub ExpressRoute gateway"]
    azvpn["Gateway: gw-weu-vpn<br/>hub VPN gateway"]
    azhub{{"Hub: hub-weu<br/>virtual hub"}}
    azn["Network: app-prod<br/>VNet"]
  end
  subgraph aws["AWS"]
    dxgw["Gateway: gw-euc1-dx<br/>Direct Connect gateway"]
    awsvpn["Gateway: gw-euc1-vpn<br/>transit gateway VPN attachment"]
    tgw{{"Hub: hub-euc1<br/>transit gateway"}}
    awsn["Network: app-prod-aws<br/>VPC"]
  end
  rtr ===|"Circuit: er-vienna · ExpressRoute"| azer
  rtr ===|"Circuit: dx-vienna · Direct Connect transit VIF"| dxgw
  vpn -.-|"Tunnel x2 · backup"| azvpn
  vpn -.-|"Tunnel x2 · backup"| awsvpn
  azer --- azhub
  azvpn --- azhub
  azhub ---|"Attachment"| azn
  dxgw --- tgw
  awsvpn --- tgw
  tgw ---|"Attachment"| awsn
```

Why the Circuit wins over the VPN for the same prefix, by default:

| Provider | Default behaviour |
|---|---|
| Azure | Virtual hub routing preference defaults to *ExpressRoute*, so local ExpressRoute routes beat VPN routes. |
| AWS | Transit gateway route priority ranks Direct Connect gateway–propagated routes above Site-to-Site VPN–propagated routes. |

Notes:

- On-prem Gateways are records only. quark-core exports their configuration but doesn't push it to the devices.
- `172.16.0.0/16` is registered in the Fabric's AddressPool, so no cloud Network can be given an overlapping range.
- The AWS Direct Connect gateway is a global resource. Several quark-core `private` Gateways may share one.

## 4. Central egress through a hub Firewall

All spoke traffic, including internet traffic, goes through one Firewall in the Hub. Shown for Azure. The AWS shape is in the table below.

```mermaid
flowchart TB
  subgraph az["Azure · Account: sub-connectivity · westeurope"]
    hub{{"Hub: hub-weu<br/>virtual hub · inspection: fw-weu"}}
    fw["Firewall: fw-weu · managed<br/>Azure Firewall · policy fp-central<br/>egress: direct"]
    gw["Gateway: gw-weu-vpn<br/>hub VPN gateway"]
    n1["Network: app-prod<br/>VNet 10.10.0.0/16 · egress: firewall"]
    n2["Network: app-test<br/>VNet 10.11.0.0/16 · egress: firewall"]
  end
  site["Site: dc-vienna<br/>172.16.0.0/16"]
  inet(("Internet"))
  n1 ---|"Attachment"| hub
  n2 ---|"Attachment"| hub
  hub --- fw
  hub --- gw
  gw ---|"Tunnel x2"| site
  fw -->|"0.0.0.0/0"| inet
```

| Flow | Path |
|---|---|
| app-prod → internet | app-prod → hub-weu → fw-weu → internet |
| app-prod → app-test | app-prod → hub-weu → fw-weu → hub-weu → app-test |
| app-prod → dc-vienna | app-prod → hub-weu → fw-weu → hub-weu → gw-weu-vpn → Tunnel → dc-vienna |

The admin sets three things. quark-core generates the rest, and every generated route carries `generatedBy`.

| Admin sets | Azure (generated) | AWS (generated) |
|---|---|---|
| Firewall `fw-weu`, `managed` | Azure Firewall in the secured hub | Network Firewall in a `shared` Network `inspection-euc1` attached to the Hub, with endpoints in `firewall` subnets. That Attachment uses appliance mode. |
| Hub `inspection: fw-weu` | Routing intent: private traffic → fw-weu. Fabric ranges outside RFC 1918 are added as private prefixes. | Spoke hub RouteTable: 0.0.0.0/0 → the `inspection-euc1` Attachment. A second hub RouteTable for that Attachment learns the spoke and VPN routes. |
| Network `egress: firewall`, `via: fw-weu` | Routing intent: internet traffic → fw-weu. *Propagate default route* is on for each spoke connection. | Spoke route tables: 0.0.0.0/0 → transit gateway |
| Firewall `egress` | `direct`: Azure Firewall public IPs | `nat`: in `inspection-euc1`, `firewall` subnets send 0.0.0.0/0 → NAT gateway; `nat` subnets send 0.0.0.0/0 → internet gateway and spoke ranges → firewall endpoint; `attachment` subnets send 0.0.0.0/0 → firewall endpoint. |

Notes:

- Without a Firewall, choose `nat` or `direct` egress per Network instead. The Fabric stays valid.
- Azure doesn't pass 0.0.0.0/0 between hubs, so each region's Hub needs its own Firewall for `firewall` egress.
- On AWS, a Network Firewall attached directly to the transit gateway has no internet path. That is why internet egress uses a Firewall in a `shared` Network.
- Subnets can still override: e.g. a subnet in app-test with `egress: nat` gets its own NAT gateway (Azure) and its own RouteTable.

## 5. Hybrid DNS

Cloud names resolve on-prem, on-prem names resolve in both clouds, and the two clouds resolve each other. Each cloud zone is a subdomain of the on-prem domain.

```mermaid
flowchart LR
  subgraph site["Site: dc-vienna"]
    ondns["dnsServers<br/>172.16.1.10, 172.16.1.11<br/>zone corp.example"]
  end
  subgraph az["Azure · westeurope"]
    azs["Network: shared<br/>VNet 10.12.0.0/16"]
    azr["DnsResolver: dns-weu<br/>inbound 10.12.1.4"]
    azz["DnsZone: azure.corp.example<br/>Private DNS zone"]
    azn["Network: app-prod<br/>VNet"]
  end
  subgraph aws["AWS · eu-central-1"]
    awss["Network: shared-euc1<br/>VPC 10.22.0.0/16"]
    awsr["DnsResolver: dns-euc1<br/>inbound 10.22.1.10, 10.22.2.10"]
    awsz["DnsZone: aws.corp.example<br/>private hosted zone"]
    awsn["Network: app-prod-aws<br/>VPC"]
  end
  azs --- azr
  azz -.-|"link"| azs
  azr -.-|"serves"| azn
  awss --- awsr
  awsz -.-|"link"| awss
  awsz -.-|"link"| awsn
  awsr -.-|"serves"| awss
  awsr -.-|"serves"| awsn
  azr -->|"forward"| ondns
  awsr -->|"forward"| ondns
  azr <-->|"forward"| awsr
  ondns -->|"forward"| azr
  ondns -->|"forward"| awsr
```

| Where | `domain` | `targets` |
|---|---|---|
| dns-weu | `corp.example` | Site dc-vienna |
| dns-weu | `aws.corp.example` | DnsResolver dns-euc1 |
| dns-weu | `azure.corp.example` | DnsResolver dns-weu (its own inbound IP, for the spokes) |
| dns-euc1 | `corp.example` | Site dc-vienna |
| dns-euc1 | `azure.corp.example` | DnsResolver dns-weu |
| dc-vienna (config export) | `azure.corp.example`, `aws.corp.example` | Conditional forwarders to 10.12.1.4 and to 10.22.1.10, 10.22.2.10 |

Notes:

- Longest match wins. In app-prod, `x.aws.corp.example` goes to dns-euc1 and `x.corp.example` goes on-prem.
- Azure: the zone is linked only to `shared`, where the inbound endpoint answers from it. Spokes reach it through the `azure.corp.example` rule. dns-weu doesn't serve `shared`, because a rule that targets its own inbound IP would loop there.
- AWS: the zone is linked to every Network. Because the `corp.example` rule would also catch `aws.corp.example`, quark-core adds a system rule for it (see [DnsForwardingRule](objects/dns-forwarding-rule.md)).
- Inbound IPs must be reachable from dc-vienna and from the other cloud over Tunnels or Circuits (topologies 2 and 3). quark-core checks that routes exist.
- dns-euc1 needs an `interface` policy that allows TCP/UDP 53 from the Fabric and dc-vienna. dns-weu needs none.
