# Tunnel

**Quark alias:** Meson. Like a meson binds exactly one quark and one antiquark, a tunnel binds exactly two endpoints.

## Purpose

**One** encrypted IPsec tunnel between two `vpn` [Gateways](gateway.md). It is used cloud ↔ cloud and cloud ↔ on-prem.
Redundant setups are several Tunnels. quark-core proposes the full set, e.g. 4 for Azure active-active ↔ AWS (see [topologies](../topologies.md#2-azure-to-aws-over-site-to-site-vpn)).

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes).

| Name | Type | Meaning |
|---|---|---|
| `gateways` | ref Gateway pair | The two ends. Both are `kind: vpn`. |
| `outerIps` | IP pair | Which public IP of each Gateway this tunnel uses. |
| `protocol` | enum (`ikev2`, `ikev1`) | IKE version. |
| `routing` | enum (`bgp`, `static`) | How routes are exchanged. |
| `insideCidr` | CIDR (/30) | BGP only. Link addresses inside the tunnel, e.g. `169.254.21.0/30`. |
| `staticPrefixes` | CIDR list | Static only. Remote prefixes sent into the tunnel. |
| `presharedKeyRef` | secretRef | Reference to the shared key in the secret store. |
| `ipsecPolicy` | object | Encryption, integrity, DH group and lifetimes. Empty = provider default. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Gateway](gateway.md) | 0..* : 2 | The two ends. |
| [Route](route.md) | 0..* : 0..* | Routes learned over the tunnel (BGP) or added for it (static). |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Site-to-site (IPsec) connection + local network gateway (VNet) or VPN site link (hub) | One connection per remote endpoint IP. Custom APIPA BGP addresses must be in `169.254.21.0`–`169.254.22.255`. |
| AWS | One tunnel of a Site-to-Site VPN connection + customer gateway | Every VPN connection has 2 tunnels. quark-core pairs Tunnels into connections. Inside CIDR is a /30 from `169.254.0.0/16`. |
| On-prem | IPsec tunnel on the device | Configuration is exported, not pushed. |

## Lifecycle

- Create: validated for matching IKE/IPsec settings, differing ASNs (BGP) and a free inside /30.
- Status shows per-tunnel state (`up`/`down`) and the time of the last change, next to the common lifecycle state.
- Key rotation: update the secret, then quark-core re-applies both ends.
- Delete: quark-core warns if this is the last up Tunnel between two Gateways.
