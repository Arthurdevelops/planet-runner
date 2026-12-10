import { GAME_CONFIG } from "@/config/game.config";
import { createPerformanceReport, PERFORMANCE_HISTORY, type PerformanceSource } from "@/core/PerformanceMonitor";
import type { Disposable } from "@/core/types";
import { el, shortcutKeycaps } from "./dom";

type Status = "good" | "fair" | "poor";

const STATUS_LABELS: Record<Status, string> = {
  good: "Fluide",
  fair: "Saccadé",
  poor: "Ça rame",
};

/** Frame rates drawn as guide lines on the graph. */
const GUIDE_FPS = [60, 30] as const;
const GRAPH_WIDTH = 264;
const GRAPH_HEIGHT = 56;

const integer = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Debug panel toggled with Cmd/Ctrl+I: frame rate, frame-time graph, CPU split, render counters and memory.
 * Unlike the gameplay widgets it polls the engine (a `PerformanceSource`), and only while open.
 */
export class PerformancePanel implements Disposable {
  private readonly root = el("section", "perf");
  private readonly fps = el("span", "perf__fps-value");
  private readonly status = el("span", "perf__status");
  private readonly graph = el("canvas", "perf__graph");
  private readonly context: CanvasRenderingContext2D;
  private readonly report = createPerformanceReport();
  private readonly values = new Map<string, HTMLElement>();
  private readonly colors: Record<Status | "guide", string>;
  private timer: number | undefined;

  constructor(
    container: HTMLElement,
    private readonly source: PerformanceSource,
    shortcut: string,
    private readonly config = GAME_CONFIG.performancePanel,
  ) {
    this.root.hidden = true;
    this.root.setAttribute("aria-label", "Performances");

    const header = el("header", "perf__header");
    header.append(el("h2", "perf__title", "Performances"), shortcutKeycaps(shortcut));

    const hero = el("div", "perf__hero");
    hero.append(this.fps, el("span", "perf__fps-unit", "IPS"), this.status);

    const dpr = window.devicePixelRatio;
    this.graph.width = GRAPH_WIDTH * dpr;
    this.graph.height = GRAPH_HEIGHT * dpr;
    this.graph.style.width = `${GRAPH_WIDTH}px`;
    this.graph.style.height = `${GRAPH_HEIGHT}px`;
    this.graph.setAttribute("aria-hidden", "true");
    this.context = this.graph.getContext("2d")!;
    this.context.scale(dpr, dpr);

    this.root.append(
      header,
      hero,
      this.graph,
      this.section("Fluidité", [
        ["frame", "Temps par image"],
        ["worst", "Pire image (1 s)"],
        ["hitches", `Gels > ${GAME_CONFIG.engine.maxDelta * 1000} ms`],
      ]),
      this.section("Processeur (par image)", [
        ["update", "Logique du jeu"],
        ["render", "Préparation du rendu"],
        ["load", "Occupation du CPU"],
      ]),
      this.section("Rendu", [
        ["gpu", "Carte graphique"],
        ["resolution", "Résolution"],
        ["calls", "Appels de dessin"],
        ["triangles", "Triangles"],
        ["objects", "Objets dans la scène"],
        ["programs", "Shaders compilés"],
        ["resources", "Géométries · textures"],
      ]),
      this.section("Mémoire", [["heap", "Tas JavaScript"]]),
    );
    container.appendChild(this.root);

    const style = getComputedStyle(this.root);
    this.colors = {
      good: style.getPropertyValue("--perf-good").trim(),
      fair: style.getPropertyValue("--perf-fair").trim(),
      poor: style.getPropertyValue("--perf-poor").trim(),
      guide: style.getPropertyValue("--perf-guide").trim(),
    };
  }

  toggle(): void {
    this.setOpen(this.timer === undefined);
  }

  dispose(): void {
    this.setOpen(false);
    this.root.remove();
  }

  private setOpen(open: boolean): void {
    this.root.hidden = !open;
    window.clearInterval(this.timer);
    this.timer = undefined;
    if (!open) return;
    this.refresh();
    this.timer = window.setInterval(this.refresh, this.config.refreshInterval * 1000);
  }

  private section(title: string, rows: [key: string, label: string][]): HTMLElement {
    const section = el("div", "perf__section");
    const list = el("dl", "perf__rows");
    for (const [key, label] of rows) {
      const value = el("dd", "perf__value");
      this.values.set(key, value);
      list.append(el("dt", "perf__label", label), value);
    }
    section.append(el("h3", "perf__section-title", title), list);
    return section;
  }

  private set(key: string, text: string): void {
    this.values.get(key)!.textContent = text;
  }

  private statusOf(fps: number): Status {
    if (fps >= this.config.goodFps) return "good";
    return fps >= this.config.poorFps ? "fair" : "poor";
  }

  private readonly refresh = (): void => {
    const r = this.report;
    this.source.readPerformance(r);

    const status = this.statusOf(r.fps);
    this.root.dataset.status = status;
    this.fps.textContent = integer.format(r.fps);
    this.status.textContent = STATUS_LABELS[status];

    this.set("frame", `${decimal.format(r.frameMs)} ms`);
    this.set("worst", `${decimal.format(r.worstFrameMs)} ms`);
    this.set("hitches", integer.format(r.hitches));

    this.set("update", `${decimal.format(r.updateMs)} ms`);
    this.set("render", `${decimal.format(r.renderMs)} ms`);
    const load = r.frameMs > 0 ? ((r.updateMs + r.renderMs) / r.frameMs) * 100 : 0;
    this.set("load", `${integer.format(load)} %`);

    this.set("gpu", r.gpu || "inconnue");
    const reduced = r.pixelRatio < r.maxPixelRatio ? ` (réduit, max ×${r.maxPixelRatio})` : "";
    this.set("resolution", `${r.width} × ${r.height} · ×${r.pixelRatio}${reduced}`);
    this.set("calls", integer.format(r.drawCalls));
    this.set("triangles", integer.format(r.triangles + r.points + r.lines));
    this.set("objects", integer.format(r.objects));
    this.set("programs", integer.format(r.programs));
    this.set("resources", `${integer.format(r.geometries)} · ${integer.format(r.textures)}`);

    this.set(
      "heap",
      r.heapUsedMb === null ? "non exposé par ce navigateur" : `${integer.format(r.heapUsedMb)} Mo / ${integer.format(r.heapLimitMb!)} Mo`,
    );

    this.drawGraph();
  };

  /** Frame-time bars, newest on the right, with guide lines at 60 and 30 frames per second. */
  private drawGraph(): void {
    const { frameHistory, historyHead, historyCount } = this.report;
    const ctx = this.context;
    const maxMs = this.config.graphMaxMs;
    const barWidth = GRAPH_WIDTH / PERFORMANCE_HISTORY;
    ctx.clearRect(0, 0, GRAPH_WIDTH, GRAPH_HEIGHT);

    const offset = PERFORMANCE_HISTORY - historyCount;
    for (let i = 0; i < historyCount; i++) {
      const ms = frameHistory[(historyHead + i) % PERFORMANCE_HISTORY];
      const height = Math.max(1, (Math.min(ms, maxMs) / maxMs) * GRAPH_HEIGHT);
      ctx.fillStyle = this.colors[this.statusOf(1000 / ms)];
      ctx.fillRect((offset + i) * barWidth, GRAPH_HEIGHT - height, barWidth, height);
    }

    ctx.strokeStyle = this.colors.guide;
    ctx.fillStyle = this.colors.guide;
    ctx.lineWidth = 1;
    ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.setLineDash([3, 3]);
    for (const fps of GUIDE_FPS) {
      const y = Math.round(GRAPH_HEIGHT - (1000 / fps / maxMs) * GRAPH_HEIGHT) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(GRAPH_WIDTH, y);
      ctx.stroke();
      ctx.fillText(`${fps} IPS`, 2, y - 1);
    }
    ctx.setLineDash([]);
  }
}
