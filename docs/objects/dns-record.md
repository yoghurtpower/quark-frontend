# DnsRecord

**Quark alias:** —

## Purpose

One record set in a [DnsZone](dns-zone.md): a name, a type and its values.
Records change more often than any other DNS object, and usually in batches. That is why each record is its own object.

## Key attributes

Plus the [common attributes](../domain-model.md#common-attributes). For records, `name` is relative to the zone (`@` means the zone apex). It only needs to be unique per `type`, not on its own.

| Name | Type | Meaning |
|---|---|---|
| `zone` | ref DnsZone | Parent zone. |
| `type` | enum (`A`, `AAAA`, `CNAME`, `MX`, `PTR`, `SRV`, `TXT`) | Record type. |
| `ttl` | int | Time to live in seconds. |
| `values` | string list | Record data, such as IP addresses or a target name. |
| `origin` | enum (`static`, `registered`, `system`) | `static`: managed in quark-core. `registered`: written by provider automation for workloads, e.g. auto-registration or private endpoint DNS integration. `system`: SOA and NS. `registered` and `system` records are read-only. |

## Relationships

| Related object | Cardinality | Meaning |
|---|---|---|
| [DnsZone](dns-zone.md) | 0..* : 1 | Parent. |

## Provider mapping

| Provider | Equivalent | Notes |
|---|---|---|
| Azure | Private DNS record set | Supports all `type` values. |
| AWS | Route 53 record in a private hosted zone | Supports all `type` values, plus more types that quark-core doesn't use. |
| On-prem | DNS record | Not managed. |

## Automation

Records will be created and changed by scripts and pipelines. The API must support:

- bulk create, update and delete in one call, with a result for each record;
- idempotent upsert keyed by `zone` + `name` + `type`;
- a dry run that validates the whole batch before anything is applied.

The scripting itself is not designed yet.

## Lifecycle

- Admins and automation create, change and delete `static` records directly. DNS records don't need a request flow.
- Checked before apply: a `CNAME` can't share its name with another record.
- A `static` record changed at the provider is flagged as drift. `registered` and `system` records are never drift.
