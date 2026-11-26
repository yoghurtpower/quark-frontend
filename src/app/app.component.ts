import {
  Component,
  computed,
  HostListener,
  inject,
  signal,
} from "@angular/core";
import { ThemeService } from "./theme.service";
import { FormsModule } from "@angular/forms";
import { A11yModule } from "@angular/cdk/a11y";
import { IconComponent, iconProviders, icons } from "./icon.component";
import { EnvironmentDiagramComponent } from "./environment-diagram.component";
import {
  cidrRange,
  initialNetworks,
  initialRequests,
  inventory,
  Network,
  Resource,
  View,
} from "./mock-data";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [
    FormsModule,
    A11yModule,
    IconComponent,
    EnvironmentDiagramComponent,
  ],
  providers: [iconProviders],
  templateUrl: "./app.component.html",
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  readonly icons = icons;
  readonly navGroups = [
    {
      label: "WORKSPACE",
      items: [
        { name: "Overview", icon: icons.LayoutDashboard },
        { name: "Networks", icon: icons.NetworkIcon },
        { name: "Connectivity", icon: icons.GitBranch },
        { name: "Address pools", icon: icons.Layers },
      ],
    },
    {
      label: "GOVERNANCE",
      items: [
        { name: "Firewall requests", icon: icons.ShieldCheck },
        { name: "Private DNS", icon: icons.Globe2 },
      ],
    },
    {
      label: "ORGANIZATION",
      items: [
        { name: "Accounts", icon: icons.Boxes },
        { name: "Activity", icon: icons.Activity },
      ],
    },
  ];
  readonly view = signal<View>("Overview");
  readonly fabric = signal("production");
  readonly networks = signal<Network[]>(initialNetworks);
  readonly requests = signal<Resource[]>(initialRequests);
  readonly search = signal("");
  readonly statusFilter = signal("all");
  readonly providerFilter = signal("all");
  readonly mobileNav = signal(false);
  readonly profileOpen = signal(false);
  readonly notificationsOpen = signal(false);
  readonly filtersOpen = signal(false);
  readonly createOpen = signal(false);
  readonly selectedNetwork = signal<Network | null>(null);
  readonly selectedResource = signal<Resource | null>(null);
  readonly toast = signal("");
  readonly formError = signal("");
  readonly events = signal([
    {
      name: "Drift detected on production-us",
      detail: "A route was changed outside MeshQuark.",
      time: "12 min ago",
      type: "warning",
    },
    {
      name: "Firewall request submitted",
      detail: "Elena Petrova submitted FR-024 for approval.",
      time: "38 min ago",
      type: "request",
    },
    {
      name: "Network synchronized",
      detail: "shared-services-eu is up to date.",
      time: "1 hour ago",
      type: "success",
    },
    {
      name: "DNS records updated",
      detail: "3 records updated in internal.meshquark.net.",
      time: "2 hours ago",
      type: "success",
    },
  ]);
  draft = {
    name: "",
    cidr: "",
    provider: "azure",
    region: "West Europe",
    role: "workload",
  };
  private toastTimeout?: ReturnType<typeof setTimeout>;

  readonly fabricNetworks = computed(() =>
    this.networks().filter(
      (network) => network.fabric === `fabric-${this.fabric()}`,
    ),
  );
  readonly filteredNetworks = computed(() =>
    this.fabricNetworks().filter(
      (network) =>
        `${network.name} ${network.cidrs.join(" ")} ${network.account} ${network.region} ${network.role}`
          .toLowerCase()
          .includes(this.search().toLowerCase()) &&
        (this.statusFilter() === "all" ||
          network.status === this.statusFilter()) &&
        (this.providerFilter() === "all" ||
          network.provider === this.providerFilter()),
    ),
  );
  readonly driftCount = computed(
    () =>
      this.fabricNetworks().filter((network) => network.status === "drifted")
        .length,
  );
  readonly activeCount = computed(
    () =>
      this.fabricNetworks().filter((network) => network.status === "active")
        .length,
  );
  readonly allocatedBlocks = computed(() =>
    this.fabricNetworks().reduce(
      (total, network) =>
        total +
        network.cidrs.reduce((count, cidr) => {
          const range = cidrRange(cidr)!;
          return count + (range[1] - range[0] + 1) / 65536;
        }, 0),
      this.fabric() === "production" ? 1 : 0,
    ),
  );
  readonly allocationPercent = computed(
    () =>
      (this.allocatedBlocks() / (this.fabric() === "production" ? 12 : 4)) *
      100,
  );
  readonly europeCount = computed(
    () =>
      this.fabricNetworks().filter(
        (network) => network.addressPool === "pool-europe",
      ).length,
  );
  readonly americasCount = computed(
    () =>
      this.fabricNetworks().filter(
        (network) => network.addressPool === "pool-americas",
      ).length,
  );
  readonly pendingRequests = computed(() =>
    this.fabric() === "production"
      ? this.requests().filter(
          (request) => request.status === "pendingApproval",
        ).length
      : 0,
  );
  readonly visibleEvents = computed(() =>
    this.fabric() === "production" ? this.events() : [],
  );
  readonly fabricInventory = computed<Record<string, Resource[]>>(() => {
    if (this.fabric() !== "production") {
      const development: Record<string, Resource[]> = {
        "Address pools": [
          {
            name: "development-pool",
            kind: "AddressPool",
            detail: "10.80.0.0/14",
            location: `${this.fabricNetworks().length} of 4 /16 blocks allocated`,
            status: "active",
          },
        ],
        Accounts: [
          {
            name: "Azure Development",
            kind: "Account",
            detail: "azure",
            location: `${this.fabricNetworks().length} networks`,
            status: "active",
          },
        ],
      };
      return development;
    }
    return {
      ...inventory,
      "Firewall requests": this.requests(),
      "Address pools": inventory["Address pools"].map((row) => ({
        ...row,
        location: `${row.name === "europe-pool" ? this.europeCount() : row.name === "americas-pool" ? this.americasCount() : 1} network/site allocations`,
      })),
      Accounts: inventory["Accounts"].map((row) => ({
        ...row,
        location:
          row.detail === "onprem"
            ? "1 site"
            : `${this.fabricNetworks().filter((network) => network.account === row.name).length} networks / 1 hub`,
      })),
    };
  });
  readonly resources = computed(() =>
    this.filterResources(this.fabricInventory()[this.view()] ?? []),
  );
  readonly description = computed(
    () =>
      ({
        Overview: "Your networks, connections, and changes. In one place.",
        Networks: "Manage private networks across accounts and regions.",
        Connectivity: "Hubs, attachments, gateways, tunnels, and sites.",
        "Address pools": "One Fabric. One non-overlapping IP space.",
        "Firewall requests":
          "Review and approve tracked firewall rule changes.",
        "Private DNS": "Private zones, resolvers, and forwarding rules.",
        Accounts: "Provider accounts connected to your organization.",
        Activity: "A timeline of changes across your Fabric.",
      })[this.view()],
  );

  navigate(name: string): void {
    this.view.set(name as View);
    this.search.set("");
    this.statusFilter.set("all");
    this.providerFilter.set("all");
    this.filtersOpen.set(false);
    this.mobileNav.set(false);
    this.selectedNetwork.set(null);
    this.selectedResource.set(null);
  }

  switchFabric(value: string): void {
    this.fabric.set(value);
    this.search.set("");
    this.selectedNetwork.set(null);
    this.selectedResource.set(null);
    this.notificationsOpen.set(false);
  }

  label(status: string): string {
    return (
      {
        pendingApproval: "Pending approval",
        active: "Active",
        planned: "Planned",
        drifted: "Drifted",
        applied: "Applied",
        approved: "Approved",
        rejected: "Rejected",
      }[status] ?? status
    );
  }

  openCreate(): void {
    this.draft = {
      name: "",
      cidr: "",
      provider: "azure",
      region: "West Europe",
      role: "workload",
    };
    this.formError.set("");
    this.createOpen.set(true);
  }

  providerChanged(): void {
    this.draft.region =
      this.draft.provider === "azure" ? "West Europe" : "US East (N. Virginia)";
  }

  createNetwork(): void {
    const name = this.draft.name.trim();
    const cidr = this.draft.cidr.trim();
    if (!/^[a-z][a-z0-9-]{2,47}$/.test(name)) {
      this.formError.set(
        "Use 3-48 lowercase letters, numbers, or hyphens. Start with a letter.",
      );
      return;
    }
    if (this.fabricNetworks().some((network) => network.name === name)) {
      this.formError.set(
        "A network with this name already exists in this Fabric.",
      );
      return;
    }
    const range = cidrRange(cidr);
    if (!range) {
      this.formError.set(
        "Enter an aligned IPv4 CIDR, for example 10.23.0.0/16.",
      );
      return;
    }
    const poolCidr =
      this.fabric() === "development"
        ? "10.80.0.0/14"
        : this.draft.provider === "azure"
          ? "10.20.0.0/14"
          : "10.40.0.0/14";
    const pool = cidrRange(poolCidr)!;
    if (range[0] < pool[0] || range[1] > pool[1]) {
      this.formError.set(
        `Address range must be inside the selected address pool (${poolCidr}).`,
      );
      return;
    }
    const reservedRanges =
      this.fabric() === "production" ? ["10.60.0.0/16"] : [];
    const usedRanges = [
      ...this.fabricNetworks().flatMap((network) => network.cidrs),
      ...reservedRanges,
    ];
    if (
      usedRanges.some((value) => {
        const used = cidrRange(value)!;
        return range[0] <= used[1] && range[1] >= used[0];
      })
    ) {
      this.formError.set(
        "This address range overlaps an existing allocation in the Fabric.",
      );
      return;
    }
    const provider = this.draft.provider as "azure" | "aws";
    this.networks.update((networks) => [
      ...networks,
      {
        id: `net-${Date.now()}`,
        name,
        cidrs: [cidr],
        fabric: `fabric-${this.fabric()}`,
        account: `${provider === "azure" ? "Azure" : "AWS"} ${this.fabric() === "production" ? "Production" : "Development"}`,
        provider,
        region: this.draft.region,
        addressPool:
          this.fabric() === "development"
            ? "pool-development"
            : provider === "azure"
              ? "pool-europe"
              : "pool-americas",
        role: this.draft.role as Network["role"],
        egress: "none",
        status: "planned",
        subnets: 0,
        tags: { environment: this.fabric() },
        providerRefs: [],
      },
    ]);
    if (this.fabric() === "production")
      this.events.update((events) => [
        {
          name: `Network planned: ${name}`,
          detail: `${cidr} allocated. Egress is none.`,
          time: "Just now",
          type: "success",
        },
        ...events,
      ]);
    this.createOpen.set(false);
    this.navigate("Networks");
    this.notify(
      `${name} added to the change plan. No provider changes applied.`,
    );
  }

  decide(request: Resource, decision: "approved" | "rejected"): void {
    this.requests.update((requests) =>
      requests.map((item) =>
        item.kind === request.kind ? { ...item, status: decision } : item,
      ),
    );
    this.selectedResource.set(null);
    this.events.update((events) => [
      {
        name: `${request.kind} ${decision}`,
        detail:
          decision === "approved"
            ? "Approved by policy owner Alex Morgan. No rules applied in this mock."
            : "Rejected by policy owner Alex Morgan. No rules changed.",
        time: "Just now",
        type: "request",
      },
      ...events,
    ]);
    this.notify(
      decision === "approved"
        ? `${request.kind} approved. No rules applied in this mock.`
        : `${request.kind} rejected.`,
    );
  }

  exportInventory(): void {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            fabric: `fabric-${this.fabric()}`,
            networks: this.fabricNetworks(),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `meshquark-${this.fabric()}-networks.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    this.notify("Network inventory exported.");
  }

  openTopologyNetwork(name: string): void {
    this.selectedNetwork.set(
      this.networks().find((network) => network.name === name) ?? null,
    );
  }

  notify(message: string): void {
    clearTimeout(this.toastTimeout);
    this.toast.set(message);
    this.toastTimeout = setTimeout(() => this.toast.set(""), 6500);
  }

  @HostListener("document:keydown.escape")
  closeOverlays(): void {
    this.createOpen.set(false);
    this.selectedNetwork.set(null);
    this.selectedResource.set(null);
    this.profileOpen.set(false);
    this.notificationsOpen.set(false);
    this.mobileNav.set(false);
  }

  private filterResources(resources: Resource[]): Resource[] {
    return resources.filter(
      (resource) =>
        `${resource.name} ${resource.kind} ${resource.detail} ${resource.location}`
          .toLowerCase()
          .includes(this.search().toLowerCase()) &&
        (this.statusFilter() === "all" ||
          resource.status === this.statusFilter()),
    );
  }
}
