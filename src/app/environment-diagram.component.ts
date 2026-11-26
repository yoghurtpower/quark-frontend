import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
  untracked,
} from "@angular/core";
import { A11yModule } from "@angular/cdk/a11y";
import {
  Overlay,
  OverlayModule,
  ConnectedPosition,
} from "@angular/cdk/overlay";
import type { Core, ElementDefinition } from "cytoscape";
import { IconComponent, icons, objectIcons } from "./icon.component";
import { ThemeService } from "./theme.service";
import { Network, Resource, View } from "./mock-data";

interface DiagramObject {
  id: string;
  name: string;
  kind: string;
  status: string;
  detail: string;
  view: View;
  network?: Network;
  resource?: Resource;
}

@Component({
  selector: "app-environment-diagram",
  standalone: true,
  imports: [IconComponent, A11yModule, OverlayModule],
  template: `
    <section class="environment-section" aria-labelledby="environment-title">
      <div class="section-heading environment-heading">
        <div>
          <h2 id="environment-title">
            Environment map <span class="subtle-label">{{ fabric() }}</span>
          </h2>
          <p>{{ objects().length }} objects across your Fabric</p>
        </div>
        <div class="environment-tools">
          <button
            class="icon-button"
            aria-label="Zoom out"
            title="Zoom out"
            (click)="zoom(0.8)"
          >
            <lucide-icon [img]="icons.Minus" [size]="16" />
          </button>
          <span class="zoom-label">{{ zoomPercent() }}%</span>
          <button
            class="icon-button"
            aria-label="Zoom in"
            title="Zoom in"
            (click)="zoom(1.25)"
          >
            <lucide-icon [img]="icons.Plus" [size]="16" />
          </button>
          <button
            class="icon-button"
            (click)="reset()"
            title="Fit all objects"
            aria-label="Fit view"
          >
            <lucide-icon [img]="icons.Maximize2" [size]="16" />
          </button>
        </div>
      </div>
      <div
        class="environment-canvas"
        #canvas
        role="img"
        [attr.aria-label]="'Interactive environment map for ' + fabric()"
      ></div>
      <div class="environment-footer">
        <span
          ><i class="tiny-dot green"></i>Active
          <i class="tiny-dot amber"></i>Drifted
          <i class="tiny-dot planned-dot"></i>Planned</span
        ><span
          >{{ networks().length }} networks /
          {{ objects().length }} objects</span
        >
      </div>
      <div class="diagram-type-legend" aria-label="Object types">
        @for (kind of objectKinds(); track kind) {
          <span
            ><lucide-icon [img]="objectIcon(kind).name" [size]="15" />{{
              kind
            }}</span
          >
        }
      </div>
      <details class="diagram-object-list">
        <summary>
          Browse objects <span>{{ objects().length }}</span>
        </summary>
        <div class="diagram-object-buttons">
          @for (object of objects(); track object.id) {
            <button
              class="diagram-object-button"
              [attr.aria-label]="'Actions for ' + object.name"
              (click)="openFromList(object, $event)"
            >
              <lucide-icon
                [img]="objectIcon(object.kind).name"
                [size]="17"
              /><span>{{ object.name }}</span
              ><small>{{ object.kind }}</small
              ><lucide-icon [img]="icons.ChevronRight" [size]="14" />
            </button>
          }
        </div>
      </details>
    </section>
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="menuPosition()"
      [cdkConnectedOverlayOpen]="selected() !== null"
      [cdkConnectedOverlayHasBackdrop]="true"
      cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
      [cdkConnectedOverlayPositions]="menuPositions"
      [cdkConnectedOverlayPush]="true"
      [cdkConnectedOverlayFlexibleDimensions]="false"
      [cdkConnectedOverlayViewportMargin]="14"
      [cdkConnectedOverlayScrollStrategy]="popupScrollStrategy"
      (backdropClick)="closeMenu()"
      (overlayKeydown)="onMenuKey($event)"
      (detach)="closeMenu()"
    >
      @if (selected(); as object) {
        <section
          class="diagram-object-menu"
          role="dialog"
          [attr.aria-label]="object.name + ' actions'"
          cdkTrapFocus
          [cdkTrapFocusAutoCapture]="true"
        >
          <div class="diagram-menu-title">
            <span class="diagram-menu-kind"
              ><lucide-icon
                [img]="objectIcon(object.kind).name"
                [size]="20"
              />{{ object.kind }}</span
            ><button
              class="icon-button"
              aria-label="Close object actions"
              (click)="closeMenu()"
            >
              <lucide-icon [img]="icons.X" [size]="15" />
            </button>
          </div>
          <strong>{{ object.name }}</strong>
          <p>{{ object.detail }}</p>
          <span [class]="'status ' + object.status"
            ><i></i>{{ statusLabel(object.status) }}</span
          >
          <div class="diagram-menu-actions">
            <button (click)="showDetails(object)">
              <lucide-icon [img]="icons.Boxes" [size]="16" />View
              details<lucide-icon
                [img]="icons.ArrowUpRight"
                [size]="14"
              /></button
            ><button (click)="highlight(object)">
              <lucide-icon [img]="icons.GitBranch" [size]="16" />Highlight
              relationships</button
            ><button (click)="openList(object)">
              <lucide-icon [img]="icons.ArrowRight" [size]="16" />Open
              {{ object.view.toLowerCase() }}
            </button>
            @if (object.network?.status === "drifted") {
              <button (click)="showDetails(object)">
                <lucide-icon
                  [img]="icons.SlidersHorizontal"
                  [size]="16"
                />Review drift
              </button>
            }
          </div>
        </section>
      }
    </ng-template>
  `,
})
export class EnvironmentDiagramComponent implements AfterViewInit, OnDestroy {
  readonly theme = inject(ThemeService);
  readonly fabric = input.required<string>();
  readonly networks = input.required<Network[]>();
  readonly inventory = input.required<Record<string, Resource[]>>();
  readonly networkDetails = output<Network>();
  readonly resourceDetails = output<Resource>();
  readonly navigateTo = output<View>();
  readonly icons = icons;
  readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>("canvas");
  readonly selected = signal<DiagramObject | null>(null);
  readonly menuPosition = signal({ x: 0, y: 0 });
  readonly zoomPercent = signal(100);
  readonly popupScrollStrategy = inject(Overlay).scrollStrategies.block();
  readonly menuPositions: ConnectedPosition[] = [
    {
      originX: "start",
      originY: "center",
      overlayX: "start",
      overlayY: "top",
      offsetX: 12,
    },
    {
      originX: "start",
      originY: "center",
      overlayX: "end",
      overlayY: "top",
      offsetX: -12,
    },
  ];
  private graph?: Core;
  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  readonly objects = computed<DiagramObject[]>(() => [
    ...this.networks().map((network) => ({
      id: network.id,
      name: network.name,
      kind: "Network",
      status: network.status,
      detail: `${network.cidrs.join(", ")} / ${network.subnets} subnets`,
      view: "Networks" as View,
      network,
    })),
    ...Object.entries(this.inventory()).flatMap(([view, resources]) =>
      resources.map((resource) => ({
        id: `${view}:${resource.name}`,
        name: resource.name,
        kind: resource.kind.startsWith("FR-")
          ? "FirewallRequest"
          : resource.kind,
        status: resource.status,
        detail: resource.detail,
        view: view as View,
        resource,
      })),
    ),
  ]);
  readonly objectKinds = computed(() => [
    ...new Set(this.objects().map((object) => object.kind)),
  ]);

  constructor() {
    effect(() => {
      const objects = this.objects();
      this.fabric();
      if (this.graph) untracked(() => this.render(objects));
    });
    effect(() => {
      this.theme.isDark();
      if (this.graph) this.applyGraphTheme();
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const cytoscape = (await import("cytoscape")).default;
    if (this.destroyed) return;
    this.graph = cytoscape({
      container: this.canvas().nativeElement,
      minZoom: 0.15,
      maxZoom: 2,
      style: [
        {
          selector: "node",
          style: {
            shape: "round-rectangle",
            width: 174,
            height: 64,
            "background-color": "#ffffff",
            "border-width": 1,
            "border-color": "#cbdcd2",
            label: "data(label)",
            "text-wrap": "wrap",
            "text-max-width": "158px",
            "font-family": "DM Sans, sans-serif",
            "font-size": 11,
            "text-valign": "center",
            color: "#345545",
            "text-outline-width": 0,
          },
        },
        {
          selector: 'node[kind = "Hub"]',
          style: {
            "background-color": "#e4f2e9",
            "border-color": "#79ad90",
            "border-width": 2,
          },
        },
        {
          selector: 'node[kind = "Gateway"]',
          style: { "background-color": "#edf5fa", "border-color": "#abc8db" },
        },
        {
          selector: 'node[kind = "Site"]',
          style: { "background-color": "#f4f0e9", "border-color": "#d2c4ac" },
        },
        {
          selector: 'node[status = "drifted"]',
          style: {
            "border-color": "#c79a40",
            "border-width": 2,
            "background-color": "#fffbef",
          },
        },
        {
          selector: 'node[status = "planned"]',
          style: {
            "border-style": "dashed",
            "border-color": "#8aa9c3",
            "background-color": "#f3f7fb",
          },
        },
        {
          selector: "edge",
          style: {
            width: 1.4,
            "line-color": "#b3cbbb",
            "target-arrow-color": "#b3cbbb",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            label: "data(label)",
            "font-size": 9,
            color: "#7b9485",
            "text-background-color": "#f8fbf9",
            "text-background-opacity": 1,
            "text-background-padding": "3px",
            "text-rotation": "autorotate",
          },
        },
        {
          selector: 'edge[kind = "Tunnel"]',
          style: {
            "line-style": "dashed",
            "line-color": "#4e9a80",
            "target-arrow-shape": "none",
          },
        },
        { selector: ".dimmed", style: { opacity: 0.16 } },
        {
          selector: ".highlighted",
          style: { "border-color": "#147d64", "border-width": 3 },
        },
      ],
    });
    this.graph.on("tap", "node, edge", (event) => {
      const object = this.objects().find(
        (item) => item.id === event.target.id(),
      );
      if (!object) return;
      const point = event.renderedPosition ?? event.target.renderedMidpoint();
      const bounds = this.canvas().nativeElement.getBoundingClientRect();
      this.openMenu(object, bounds.left + point.x, bounds.top + point.y);
    });
    this.graph.on("zoom", () =>
      this.zoomPercent.set(Math.round((this.graph?.zoom() ?? 1) * 100)),
    );
    this.graph.on("tap", (event) => {
      if (event.target === this.graph) this.clearHighlight();
    });
    this.resizeObserver = new ResizeObserver(() => {
      this.graph?.resize();
      this.graph?.fit(undefined, 35);
    });
    this.resizeObserver.observe(this.canvas().nativeElement);
    this.render(this.objects());
    this.applyGraphTheme();
  }

  objectIcon(kind: string) {
    return objectIcons[kind as keyof typeof objectIcons] ?? objectIcons.Network;
  }

  private iconImage(kind: string): string {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [name, value] of Object.entries({
      width: "24",
      height: "24",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: this.theme.isDark() ? "#71d8d1" : "#237d96",
      "stroke-width": "1.7",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }))
      svg.setAttribute(name, value);
    for (const [tag, attributes] of this.objectIcon(kind).data.node) {
      const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        tag,
      );
      for (const [name, value] of Object.entries(attributes))
        element.setAttribute(name, String(value));
      svg.appendChild(element);
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  }

  private applyGraphTheme(): void {
    if (!this.graph) return;
    const styles = getComputedStyle(document.documentElement);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    const dark = this.theme.isDark();
    this.graph
      .style()
      .selector("node")
      .style({
        width: 194,
        height: 74,
        "background-color": color("--surface-raised"),
        "border-color": color("--border"),
        color: color("--ink"),
        "font-size": 12,
        "text-max-width": "135px",
        "text-margin-x": 17,
        "background-image": "data(icon)",
        "background-width": "24px",
        "background-height": "24px",
        "background-position-x": "13px",
        "background-position-y": "50%",
        "background-fit": "none",
      })
      .selector('node[kind = "Hub"]')
      .style({
        shape: "hexagon",
        "background-color": dark ? "#16504f" : "#c2e8e2",
        "border-color": dark ? "#3caeaa" : "#5caaa8",
      })
      .selector('node[kind = "Gateway"]')
      .style({
        "background-color": dark ? "#183f57" : "#cde4f2",
        "border-color": dark ? "#4281a0" : "#7dacc8",
      })
      .selector('node[kind = "AddressPool"]')
      .style({
        shape: "barrel",
        "background-color": dark ? "#183f49" : "#d2e8ed",
      })
      .selector('node[kind = "Site"]')
      .style({
        "background-color": dark ? "#243f42" : "#deebe7",
        "border-color": color("--border"),
      })
      .selector('node[status = "drifted"]')
      .style({
        "background-color": dark ? "#453d26" : "#f6ecd2",
        "border-color": "#c79a40",
      })
      .selector('node[status = "planned"]')
      .style({
        "background-color": dark ? "#203b50" : "#dce9f4",
        "border-color": "#709abd",
      })
      .selector("edge")
      .style({
        "line-color": color("--graph-line"),
        "target-arrow-color": color("--graph-line"),
        color: color("--muted"),
        "text-background-color": color("--canvas"),
      })
      .selector('edge[kind = "Tunnel"]')
      .style({ "line-color": color("--green") })
      .selector(".highlighted")
      .style({ "border-color": color("--green") })
      .update();
    this.graph.nodes().forEach((node) => {
      node.data("icon", this.iconImage(node.data("kind")));
    });
  }

  private render(objects: DiagramObject[]): void {
    if (!this.graph) return;
    this.closeMenu();
    const nodes = objects.filter(
      (object) => object.kind !== "Attachment" && object.kind !== "Tunnel",
    );
    const elements: ElementDefinition[] = nodes.map((object) => {
      const siblings = nodes.filter((item) => item.kind === object.kind);
      const index = siblings.indexOf(object);
      const origins: Record<
        string,
        { x: number; y: number; dx: number; dy: number }
      > = {
        Account: { x: 100, y: 80, dx: 0, dy: 110 },
        AddressPool: { x: 100, y: 480, dx: 0, dy: 110 },
        Network: { x: 360, y: 80, dx: 0, dy: 110 },
        Hub: { x: 610, y: 140, dx: 0, dy: 220 },
        Gateway: { x: 850, y: 140, dx: 0, dy: 220 },
        Site: { x: 850, y: 620, dx: 0, dy: 110 },
        DnsZone: { x: 1090, y: 80, dx: 0, dy: 110 },
        DnsResolver: { x: 1090, y: 350, dx: 0, dy: 110 },
        DnsForwardingRule: { x: 1090, y: 490, dx: 0, dy: 110 },
        FirewallRequest: {
          x: 360,
          y: Math.max(790, this.networks().length * 110 + 80),
          dx: 245,
          dy: 0,
        },
      };
      const origin = origins[object.kind] ?? {
        x: 1090,
        y: 620,
        dx: 0,
        dy: 110,
      };
      return {
        data: {
          id: object.id,
          kind: object.kind,
          status: object.status,
          label: `${object.name}\n${object.kind}`,
          icon: this.iconImage(object.kind),
        },
        position: {
          x: origin.x + index * origin.dx,
          y: origin.y + index * origin.dy,
        },
      };
    });
    const find = (name: string, kind: string) =>
      nodes.find((object) => object.name === name && object.kind === kind);
    const link = (
      source: DiagramObject | undefined,
      target: DiagramObject | undefined,
      label: string,
      id?: string,
      kind?: string,
    ) => {
      if (source && target)
        elements.push({
          data: {
            id: id ?? `link:${source.id}:${target.id}:${label}`,
            source: source.id,
            target: target.id,
            label,
            kind: kind ?? label,
          },
        });
    };
    for (const network of this.networks()) {
      link(
        find(network.account, "Account"),
        find(network.name, "Network"),
        "Account",
      );
      const pool =
        network.addressPool === "pool-europe"
          ? "europe-pool"
          : network.addressPool === "pool-americas"
            ? "americas-pool"
            : "development-pool";
      link(
        find(pool, "AddressPool"),
        find(network.name, "Network"),
        "Allocation",
      );
    }
    for (const object of objects) {
      if (object.kind === "Attachment" || object.kind === "Tunnel") {
        const [source, target] = object.detail.split(" / ");
        link(
          find(source, object.kind === "Attachment" ? "Network" : "Gateway"),
          find(target, object.kind === "Attachment" ? "Hub" : "Gateway"),
          object.kind,
          object.id,
          object.kind,
        );
      }
      if (object.kind === "Gateway" || object.kind === "DnsResolver") {
        const host =
          object.kind === "Gateway"
            ? object.detail.split(" / ")[1]
            : object.detail.split(" / ")[0];
        link(
          find(host, object.kind === "Gateway" ? "Hub" : "Network"),
          object,
          "Hosts",
        );
      }
    }
    link(
      find("sites-pool", "AddressPool"),
      find("london-office", "Site"),
      "Allocation",
    );
    link(
      find("europe-resolver", "DnsResolver"),
      find("office.meshquark.net", "DnsForwardingRule"),
      "Contains",
    );
    link(
      find("office.meshquark.net", "DnsForwardingRule"),
      find("london-office", "Site"),
      "Forwards to",
    );
    this.graph.elements().remove();
    this.graph.add(elements);
    this.graph.layout({ name: "preset", fit: true, padding: 35 }).run();
  }

  private openMenu(object: DiagramObject, x: number, y: number): void {
    this.menuPosition.set({ x, y });
    this.selected.set(object);
  }

  openFromList(object: DiagramObject, event: MouseEvent): void {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.openMenu(object, bounds.left, bounds.bottom);
  }

  closeMenu(): void {
    this.selected.set(null);
  }
  onMenuKey(event: KeyboardEvent): void {
    if (event.key === "Escape") this.closeMenu();
  }
  showDetails(object: DiagramObject): void {
    this.closeMenu();
    if (object.network) this.networkDetails.emit(object.network);
    else if (object.resource) this.resourceDetails.emit(object.resource);
  }
  openList(object: DiagramObject): void {
    this.closeMenu();
    this.navigateTo.emit(object.view);
  }
  highlight(object: DiagramObject): void {
    this.closeMenu();
    const element = this.graph?.getElementById(object.id);
    if (!element) return;
    this.graph?.elements().addClass("dimmed").removeClass("highlighted");
    element.closedNeighborhood().removeClass("dimmed");
    element.addClass("highlighted");
    this.graph?.fit(element.closedNeighborhood(), 70);
  }
  private clearHighlight(): void {
    this.graph?.elements().removeClass("dimmed highlighted");
  }
  reset(): void {
    this.closeMenu();
    this.clearHighlight();
    this.graph?.fit(undefined, 35);
  }
  zoom(factor: number): void {
    if (!this.graph) return;
    this.graph.zoom({
      level: this.graph.zoom() * factor,
      renderedPosition: {
        x: this.graph.width() / 2,
        y: this.graph.height() / 2,
      },
    });
  }
  statusLabel(status: string): string {
    return (
      ({ pendingApproval: "Pending approval" } as Record<string, string>)[
        status
      ] ?? status.charAt(0).toUpperCase() + status.slice(1)
    );
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.graph?.destroy();
  }
}
