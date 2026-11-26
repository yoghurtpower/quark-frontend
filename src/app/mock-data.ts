export type ResourceStatus = "active" | "planned" | "drifted";
export type View =
  | "Overview"
  | "Networks"
  | "Connectivity"
  | "Address pools"
  | "Firewall requests"
  | "Private DNS"
  | "Accounts"
  | "Activity";

export interface Network {
  id: string;
  name: string;
  fabric: string;
  account: string;
  provider: "azure" | "aws";
  region: string;
  cidrs: string[];
  addressPool: string;
  role: "workload" | "shared" | "hub";
  egress: "none" | "firewall" | "nat";
  status: ResourceStatus;
  subnets: number;
  tags: Record<string, string>;
  providerRefs: string[];
}

export interface Resource {
  name: string;
  kind: string;
  detail: string;
  location: string;
  status: string;
}

export const initialNetworks: Network[] = [
  {
    id: "net-001",
    name: "production-eu",
    fabric: "fabric-production",
    account: "Azure Production",
    provider: "azure",
    region: "West Europe",
    cidrs: ["10.20.0.0/16"],
    addressPool: "pool-europe",
    role: "workload",
    egress: "firewall",
    status: "active",
    subnets: 4,
    tags: { environment: "production", team: "platform" },
    providerRefs: ["/subscriptions/mock-production/networks/production-eu"],
  },
  {
    id: "net-002",
    name: "shared-services-eu",
    fabric: "fabric-production",
    account: "Azure Production",
    provider: "azure",
    region: "West Europe",
    cidrs: ["10.21.0.0/16"],
    addressPool: "pool-europe",
    role: "shared",
    egress: "firewall",
    status: "active",
    subnets: 3,
    tags: { environment: "production", team: "platform" },
    providerRefs: [
      "/subscriptions/mock-production/networks/shared-services-eu",
    ],
  },
  {
    id: "net-003",
    name: "production-us",
    fabric: "fabric-production",
    account: "AWS Production",
    provider: "aws",
    region: "US East (N. Virginia)",
    cidrs: ["10.40.0.0/16"],
    addressPool: "pool-americas",
    role: "workload",
    egress: "nat",
    status: "drifted",
    subnets: 3,
    tags: { environment: "production", team: "platform" },
    providerRefs: ["arn:aws:ec2:us-east-1:000000000000:vpc/mock-production-us"],
  },
  {
    id: "net-004",
    name: "data-services-us",
    fabric: "fabric-production",
    account: "AWS Production",
    provider: "aws",
    region: "US East (N. Virginia)",
    cidrs: ["10.41.0.0/16"],
    addressPool: "pool-americas",
    role: "workload",
    egress: "none",
    status: "active",
    subnets: 2,
    tags: { environment: "production", team: "data" },
    providerRefs: [
      "arn:aws:ec2:us-east-1:000000000000:vpc/mock-data-services-us",
    ],
  },
  {
    id: "net-005",
    name: "recovery-eu",
    fabric: "fabric-production",
    account: "Azure Production",
    provider: "azure",
    region: "North Europe",
    cidrs: ["10.22.0.0/16"],
    addressPool: "pool-europe",
    role: "workload",
    egress: "none",
    status: "planned",
    subnets: 0,
    tags: { environment: "production", team: "platform" },
    providerRefs: [],
  },
  {
    id: "net-006",
    name: "development-eu",
    fabric: "fabric-development",
    account: "Azure Development",
    provider: "azure",
    region: "West Europe",
    cidrs: ["10.80.0.0/16"],
    addressPool: "pool-development",
    role: "workload",
    egress: "nat",
    status: "active",
    subnets: 2,
    tags: { environment: "development" },
    providerRefs: ["/subscriptions/mock-development/networks/development-eu"],
  },
];

export const inventory: Record<string, Resource[]> = {
  Connectivity: [
    {
      name: "europe-hub",
      kind: "Hub",
      detail: "2 network attachments",
      location: "West Europe",
      status: "active",
    },
    {
      name: "americas-hub",
      kind: "Hub",
      detail: "2 network attachments",
      location: "US East (N. Virginia)",
      status: "active",
    },
    {
      name: "production-eu-to-hub",
      kind: "Attachment",
      detail: "production-eu / europe-hub",
      location: "West Europe",
      status: "active",
    },
    {
      name: "shared-services-to-hub",
      kind: "Attachment",
      detail: "shared-services-eu / europe-hub",
      location: "West Europe",
      status: "active",
    },
    {
      name: "production-us-to-hub",
      kind: "Attachment",
      detail: "production-us / americas-hub",
      location: "US East (N. Virginia)",
      status: "active",
    },
    {
      name: "data-services-to-hub",
      kind: "Attachment",
      detail: "data-services-us / americas-hub",
      location: "US East (N. Virginia)",
      status: "active",
    },
    {
      name: "europe-vpn",
      kind: "Gateway",
      detail: "vpn / europe-hub",
      location: "West Europe",
      status: "active",
    },
    {
      name: "americas-vpn",
      kind: "Gateway",
      detail: "vpn / americas-hub",
      location: "US East (N. Virginia)",
      status: "active",
    },
    {
      name: "europe-to-americas",
      kind: "Tunnel",
      detail: "europe-vpn / americas-vpn / bgp",
      location: "Cross-region",
      status: "active",
    },
    {
      name: "london-office",
      kind: "Site",
      detail: "10.60.0.0/16",
      location: "London, United Kingdom",
      status: "active",
    },
  ],
  "Address pools": [
    {
      name: "europe-pool",
      kind: "AddressPool",
      detail: "10.20.0.0/14",
      location: "3 of 4 /16 blocks allocated",
      status: "active",
    },
    {
      name: "americas-pool",
      kind: "AddressPool",
      detail: "10.40.0.0/14",
      location: "2 of 4 /16 blocks allocated",
      status: "active",
    },
    {
      name: "sites-pool",
      kind: "AddressPool",
      detail: "10.60.0.0/14",
      location: "1 of 4 /16 blocks allocated",
      status: "active",
    },
  ],
  "Private DNS": [
    {
      name: "internal.meshquark.net",
      kind: "DnsZone",
      detail: "12 records / 4 linked networks",
      location: "Fabric-wide",
      status: "active",
    },
    {
      name: "services.meshquark.net",
      kind: "DnsZone",
      detail: "8 records / 2 linked networks",
      location: "Fabric-wide",
      status: "active",
    },
    {
      name: "europe-resolver",
      kind: "DnsResolver",
      detail: "shared-services-eu / 2 endpoints",
      location: "West Europe",
      status: "active",
    },
    {
      name: "office.meshquark.net",
      kind: "DnsForwardingRule",
      detail: "Forward to london-office",
      location: "europe-resolver",
      status: "active",
    },
  ],
  Accounts: [
    {
      name: "Azure Production",
      kind: "Account",
      detail: "azure",
      location: "3 networks / 1 hub",
      status: "active",
    },
    {
      name: "AWS Production",
      kind: "Account",
      detail: "aws",
      location: "2 networks / 1 hub",
      status: "active",
    },
    {
      name: "London Operations",
      kind: "Account",
      detail: "onprem",
      location: "1 site",
      status: "active",
    },
  ],
};

export const initialRequests: Resource[] = [
  {
    name: "Allow monitoring to shared services",
    kind: "FR-024",
    detail: "Elena Petrova / central-europe",
    location: "TCP 443 / add rule",
    status: "pendingApproval",
  },
  {
    name: "Connect data replication",
    kind: "FR-023",
    detail: "James Chen / central-americas",
    location: "TCP 5432 / add rule",
    status: "pendingApproval",
  },
  {
    name: "Retire legacy office access",
    kind: "FR-022",
    detail: "Alex Morgan / central-europe",
    location: "TCP 22 / remove rule",
    status: "applied",
  },
];

export function cidrRange(value: string): [number, number] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(
    value,
  );
  if (!match) return null;
  const octets = match.slice(1, 5).map(Number);
  const prefix = Number(match[5]);
  if (octets.some((octet) => octet > 255) || prefix > 32) return null;
  const address = octets.reduce((total, octet) => total * 256 + octet, 0);
  const size = 2 ** (32 - prefix);
  if (address % size !== 0) return null;
  return [address, address + size - 1];
}
