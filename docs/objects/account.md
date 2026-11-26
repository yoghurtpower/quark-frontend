# Account

**Quark alias:** — (its `provider` value is the *flavor*, see [Quark naming](../glossary.md#quark-naming))

## Purpose

A provider account that holds network resources. It is the boundary for credentials, quotas and blast radius.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes) (`fabric` is not set, because an Account can serve many Fabrics).

| Name | Type | Meaning |
|---|---|---|
| `provider` | enum (`azure`, `aws`, `onprem`) | Which provider this account belongs to (its flavor). |
| `externalId` | string | Native ID: subscription ID or AWS account ID. |
| `credentialRef` | secretRef | Reference to credentials in the secret store. Never stored inline. |
| `owner` | string | Team accountable for the account. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [Network](network.md) | 1 : 0..* | Networks created in this account. |
| [Hub](hub.md) | 1 : 0..* | Hubs created in this account. |
| [Circuit](circuit.md) | 1 : 0..* | Circuits whose cloud resource lives in this account. |
| [DnsZone](dns-zone.md) | 1 : 0..* | Private DNS zones created in this account. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Subscription | quark-core places resources in resource groups by convention. |
| AWS | AWS account | Cross-account links (peering, attachments) need acceptance or sharing. |
| On-prem | Owning organisation / admin domain | Logical only. No API. |

## Lifecycle

- Accounts are **registered**, not created. Account vending is out of scope.
- An Account can be deregistered only when no quark-core objects use it.
- Rotating credentials changes `credentialRef` only. The model is unaffected.
