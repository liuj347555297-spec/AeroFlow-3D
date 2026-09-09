import { SceneManager } from "../scene/SceneManager.js";
import { appState } from "./state.js";
import { bodyColors } from "../data/colors.js";
import { wheels } from "../data/wheels.js";
import { viewpoints } from "../data/viewpoints.js";
import { knowledgeItems } from "../data/knowledge.js";
import { zhCN } from "../i18n/zh-CN.js";
import { roadTire } from "../data/tires.js";
import { tireDimensions, dynamicPressure } from "../physics/vehicle.js";
import { drawContactMap } from "./contactMap.js";
import {
  createElement,
  Wind,
  Car,
  BookOpen,
  Pause,
  Play,
  RotateCcw,
  Upload,
  Rotate3d,
  FlipVertical,
  ArrowRight,
  Gauge,
  CircleDot,
} from "lucide";

const icon = (node) =>
  createElement(node, { width: 18, height: 18, "aria-hidden": "true" })
    .outerHTML;

export class AppController {
  constructor(root) {
    this.root = root;
    this.state = { ...appState };
    this.t = zhCN;
    this.uploadVersion = 0;
    this.fieldStatus = "building";
    this.uploadState = {
      status: "idle",
      message: this.t.upload.idle,
      summary: null,
    };
    this.events = new AbortController();
  }

  init() {
    this.renderShell();
    this.bindEvents();
    try {
      this.sceneManager = new SceneManager(
        this.$("[data-scene]"),
        (status, field) => {
          this.fieldStatus = status;
          this.$("[data-field-status]").textContent = this.t.field[status];
          this.$("[data-field-status]").dataset.status = status;
          this.$("[data-field-detail]").textContent = field
            ? this.t.field.detail(field)
            : "";
          this.$("[data-action='retry-field']").hidden = status !== "error";
        },
        (loads, custom) => this.updatePhysicsUI(loads, custom),
      );
      this.sceneManager.init(this.state);
      this.sceneManager.start();
    } catch (error) {
      console.error("[AutoWind] Initialization failed", error);
      this.$("[data-scene-error]").hidden = false;
      this.$("[data-scene-error]").textContent = this.t.errors.webgl;
      this.sceneManager?.dispose();
      this.sceneManager = null;
    }
    this.updateUI();
  }

  $(selector) {
    return this.root.querySelector(selector);
  }

  renderShell() {
    const t = this.t;
    this.root.innerHTML = `
      <main class="app-shell">
        <header class="topbar">
          <div class="brand">${icon(Wind)}<div><strong>AutoWind</strong><span>${t.app.demoName}</span></div></div>
          <nav class="mode-tabs" aria-label="${t.app.modeLabel}">
            <button data-mode="showcase">${icon(Wind)}${t.app.tabs.showcase}</button>
            <button data-mode="customize">${icon(Car)}${t.app.tabs.customize}</button>
            <button data-mode="tires">${icon(CircleDot)}${t.app.tabs.tires}</button>
            <button data-mode="learn">${icon(BookOpen)}${t.app.tabs.learn}</button>
          </nav>
          <span class="version">LAB / 02</span>
        </header>
        <section class="stage" aria-label="${t.app.sceneLabel}">
          <div class="scene-wrap" data-scene><p class="scene-error" data-scene-error hidden></p></div>
          <div class="scene-caption"><span class="eyebrow">${t.app.specimen}</span><h1 data-model-name>${t.app.defaultModel}</h1><span data-model-type>${t.app.staticModel}</span></div>
          <div class="flow-direction">${icon(ArrowRight)}<span>${t.showcase.direction}</span></div>
          <div class="viewport-toolbar">
            <div class="view-buttons" aria-label="${t.app.viewLabel}">
              ${viewpoints.map((v) => `<button data-view="${v.id}">${t.viewpoints[v.id]}</button>`).join("")}
            </div>
            <button class="icon-button" data-action="pause" title="${t.showcase.pause}" aria-label="${t.showcase.pause}">${icon(Pause)}</button>
            <button class="icon-button" data-action="reset-particles" title="${t.showcase.resetParticles}" aria-label="${t.showcase.resetParticles}">${icon(RotateCcw)}</button>
          </div>
          <div class="legend" data-legend><span data-legend-title></span><div class="color-ramp"></div><div class="legend-ticks" data-legend-ticks></div></div>
        </section>
        <aside class="inspector">
          <section data-panel="showcase">
            <div class="panel-head"><p>${t.showcase.eyebrow}</p><h2>${t.showcase.title}</h2></div>
            <div class="field-status"><span class="status-dot"></span><span data-field-status role="status">${t.field.building}</span><button class="icon-button" data-action="retry-field" title="${t.field.retry}" aria-label="${t.field.retry}" hidden>${icon(RotateCcw)}</button></div>
            <div class="control-row">
              <label class="switch"><input data-action="wind-toggle" type="checkbox" checked><span>${t.showcase.windToggle}</span></label>
              <label class="switch"><input data-action="rotate-toggle" type="checkbox"><span>${t.showcase.rotateToggle}</span></label>
            </div>
            <label class="slider-row"><span>${t.showcase.windSpeed}</span><output data-wind-output></output><input data-action="wind-speed" type="range" min="0" max="60" value="30" step="1"></label>
            <label class="slider-row"><span>${t.showcase.density}</span><output data-density-output></output><input data-action="density" type="range" min="2000" max="24000" value="12000" step="1000"></label>
            <div class="section-label">${t.showcase.colorMode}</div>
            <div class="segmented">
              <button data-color-mode="speed">${t.showcase.speedMode}</button>
              <button data-color-mode="pressure">${t.showcase.pressureMode}</button>
              <button data-color-mode="vertical">${t.showcase.verticalMode}</button>
              <button data-color-mode="axial">${t.showcase.axialMode}</button>
            </div>
            <dl class="metrics">
              <div><dt>${t.showcase.dynamicPressure}</dt><dd data-dynamic-pressure></dd></div>
              <div><dt>${t.showcase.airDensity}</dt><dd>1.225 kg/m³</dd></div>
              <div><dt>${t.showcase.solver}</dt><dd>${t.showcase.solverValue}</dd></div>
            </dl>
            <div class="section-label">${t.showcase.forceTitle}</div>
            <label class="switch"><input type="checkbox" data-action="force-visible"><span>${t.showcase.forceVisible}</span></label>
            <dl class="metrics force-metrics">
              <div><dt>${t.showcase.verticalForce}</dt><dd data-vertical-force></dd></div>
              <div><dt>${t.showcase.axialForce}</dt><dd data-axial-force></dd></div>
            </dl>
            <p class="force-caption" data-force-caption></p>
            <p class="method-note">${t.showcase.methodNote}</p>
            <small class="field-detail" data-field-detail></small>
          </section>
          <section data-panel="customize" hidden>
            <div class="panel-head"><p>${t.customize.eyebrow}</p><h2>${t.customize.title}</h2></div>
            <div class="model-upload" data-upload-zone>
              ${icon(Upload)}<strong>${t.customize.uploadTitle}</strong>
              <p>${t.customize.uploadReason}</p>
              <input data-action="model-upload" type="file" accept=".glb,.gltf">
              <button class="primary-button" data-action="choose-model">${icon(Upload)}${t.customize.chooseFile}</button>
            </div>
            <div class="upload-status" data-upload-status role="status" aria-live="polite"></div>
            <div class="model-actions">
              <button data-action="reset-model">${icon(RotateCcw)}${t.customize.resetModel}</button>
              <button class="icon-button" data-action="yaw-model" title="${t.customize.yaw}" aria-label="${t.customize.yaw}">${icon(Rotate3d)}</button>
              <button class="icon-button" data-action="pitch-model" title="${t.customize.pitch}" aria-label="${t.customize.pitch}">${icon(FlipVertical)}</button>
            </div>
            <p class="method-note" data-custom-note hidden>${t.customize.customNote}</p>
            <fieldset data-customization>
              <legend>${t.customize.defaultOptions}</legend>
              <div class="section-label">${t.customize.bodyColor}</div>
              <div class="swatches">${bodyColors.map((c) => `<button data-color="${c.id}" title="${t.colors[c.id]}" aria-label="${t.colors[c.id]}"><span style="background:${c.color}"></span></button>`).join("")}</div>
              <div class="section-label">${t.customize.wheelStyle}</div>
              <div class="wheel-list">${wheels.map((w) => `<button data-wheel="${w.id}">${t.wheels[w.id].name}</button>`).join("")}</div>
              <p class="method-note" data-wheel-tone></p>
            </fieldset>
          </section>
          <section data-panel="tires" hidden>
            <div class="panel-head"><p>${t.tires.eyebrow}</p><h2>${t.tires.title}</h2></div>
            <div class="tire-spec"><strong>${roadTire.brand} ${roadTire.model}</strong><span>${roadTire.designation}</span><small>${t.tires.dimensions(tireDimensions())}</small><a href="${roadTire.source}" target="_blank" rel="noreferrer">${t.tires.source}</a></div>
            <p class="method-note" data-tire-unavailable hidden>${t.tires.unavailable}</p>
            <fieldset data-tire-controls>
              <legend>${t.tires.conditions}</legend>
              <label class="slider-row"><span>${t.tires.mass}</span><output data-mass-output></output><input data-action="vehicle-mass" type="range" min="1000" max="3000" step="50" value="1800"></label>
              <label class="slider-row"><span>${t.tires.frontWeight}</span><output data-front-output></output><input data-action="front-weight" type="range" min="35" max="65" step="1" value="50"></label>
              <label class="slider-row"><span>${t.tires.pressure}</span><output data-pressure-output></output><input data-action="tire-pressure" type="range" min="180" max="350" step="10" value="250"></label>
              <div class="contact-toggles">
                <label class="switch"><input data-action="contact-visible" type="checkbox" checked><span>${t.tires.contactVisible}</span></label>
                <label class="switch"><input data-action="aero-coupling" type="checkbox"><span>${t.tires.coupling}</span></label>
              </div>
            </fieldset>
            <p class="load-warning" data-load-warning role="status"></p>
            <div class="contact-grid" data-contact-grid>
              ${[0, 2, 1, 3].map((i) => `<figure><figcaption>${t.tires.positions[i]}</figcaption><canvas data-contact-map="${i}" width="144" height="162" aria-label="${t.tires.mapLabel(t.tires.positions[i])}" role="img"></canvas><strong data-wheel-load="${i}"></strong><small data-wheel-area="${i}"></small></figure>`).join("")}
            </div>
            <div class="contact-legend"><span>${t.tires.contactLegend}</span><div></div><span>0</span><span>800 kPa</span></div>
            <dl class="metrics"><div><dt>${t.tires.totalNormal}</dt><dd data-total-normal></dd></div><div><dt>${t.tires.rpm}</dt><dd data-wheel-rpm></dd></div></dl>
            <p class="method-note">${t.tires.note}</p>
            <a class="reference-link" href="${roadTire.loadSource}" target="_blank" rel="noreferrer">${t.tires.loadSource}</a>
          </section>
          <section data-panel="learn" hidden>
            <div class="panel-head"><p>${t.learn.eyebrow}</p><h2>${t.learn.title}</h2></div>
            <div class="knowledge-list">${knowledgeItems.map((k) => `<article><h3>${t.knowledge[k.id].title}</h3><p>${t.knowledge[k.id].body}</p></article>`).join("")}</div>
            <a class="reference-link" href="https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/bernoullis-equation/" target="_blank" rel="noreferrer">${t.learn.reference}${icon(ArrowRight)}</a>
            <p class="method-note">${t.learn.compliance}</p>
          </section>
        </aside>
        <footer class="statusbar"><span>${icon(Gauge)}<span data-run-state></span></span><span>${t.app.localOnly}</span></footer>
      </main>`;
  }

  bindEvents() {
    const options = { signal: this.events.signal };
    this.root.addEventListener(
      "click",
      (event) => {
        const b = event.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.mode)
          this.setState(
            b.dataset.mode === "tires"
              ? { mode: "tires", viewpoint: "wheel", autoRotate: false }
              : { mode: b.dataset.mode },
          );
        if (b.dataset.view)
          this.setState({ viewpoint: b.dataset.view, autoRotate: false });
        if (b.dataset.color) this.setState({ bodyColor: b.dataset.color });
        if (b.dataset.wheel) this.setState({ wheelId: b.dataset.wheel });
        if (b.dataset.colorMode)
          this.setState({ colorMode: b.dataset.colorMode });
        const action = b.dataset.action;
        if (action === "pause") this.setState({ paused: !this.state.paused });
        if (action === "reset-particles") this.sceneManager?.windTunnel.reset();
        if (action === "retry-field") this.sceneManager?.rebuildField();
        if (action === "choose-model")
          this.$("[data-action='model-upload']").click();
        if (action === "yaw-model" || action === "pitch-model")
          this.sceneManager?.rotateModel(action === "yaw-model" ? "y" : "x");
        if (action === "reset-model") {
          this.uploadVersion++;
          this.sceneManager?.resetDefaultModel(
            this.state.bodyColor,
            this.state.wheelId,
          );
          this.uploadState = {
            status: "idle",
            message: this.t.upload.reset,
            summary: null,
          };
          this.modelSummary = null;
          this.updateUI();
        }
      },
      options,
    );
    this.$("[data-action='wind-toggle']").addEventListener(
      "change",
      (e) => this.setState({ windEnabled: e.target.checked }),
      options,
    );
    this.$("[data-action='rotate-toggle']").addEventListener(
      "change",
      (e) => this.setState({ autoRotate: e.target.checked }),
      options,
    );
    this.$("[data-action='wind-speed']").addEventListener(
      "input",
      (e) => this.setState({ windSpeed: Number(e.target.value) }),
      options,
    );
    this.$("[data-action='density']").addEventListener(
      "input",
      (e) => this.setState({ particleCount: Number(e.target.value) }),
      options,
    );
    for (const [action, key] of [
      ["vehicle-mass", "vehicleMass"],
      ["front-weight", "frontWeight"],
      ["tire-pressure", "tirePressure"],
    ]) {
      this.$(`[data-action='${action}']`).addEventListener(
        "input",
        (e) => this.setState({ [key]: Number(e.target.value) }),
        options,
      );
    }
    for (const [action, key] of [
      ["contact-visible", "contactVisible"],
      ["aero-coupling", "aeroCoupling"],
      ["force-visible", "forceVisible"],
    ]) {
      this.$(`[data-action='${action}']`).addEventListener(
        "change",
        (e) => this.setState({ [key]: e.target.checked }),
        options,
      );
    }
    this.$("[data-action='model-upload']").addEventListener(
      "change",
      (e) => {
        this.handleModelFile(e.target.files[0]);
        e.target.value = "";
      },
      options,
    );
    const zone = this.$("[data-upload-zone]");
    zone.addEventListener(
      "dragover",
      (e) => {
        e.preventDefault();
        zone.classList.add("dragging");
      },
      options,
    );
    zone.addEventListener(
      "dragleave",
      (e) => {
        if (!zone.contains(e.relatedTarget)) zone.classList.remove("dragging");
      },
      options,
    );
    zone.addEventListener(
      "drop",
      (e) => {
        e.preventDefault();
        zone.classList.remove("dragging");
        this.handleModelFile(e.dataTransfer.files[0]);
      },
      options,
    );
  }

  setState(patch) {
    this.state = { ...this.state, ...patch };
    this.sceneManager?.updateState(patch);
    this.updateUI();
  }

  updateUI() {
    for (const [attribute, selected] of [
      ["mode", this.state.mode],
      ["view", this.state.viewpoint],
      ["color", this.state.bodyColor],
      ["wheel", this.state.wheelId],
      ["color-mode", this.state.colorMode],
    ]) {
      this.root.querySelectorAll(`[data-${attribute}]`).forEach((b) => {
        const active = b.getAttribute(`data-${attribute}`) === selected;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
    }
    this.root.querySelectorAll("[data-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.panel !== this.state.mode;
    });
    this.$("[data-wind-output]").textContent =
      `${(this.state.windSpeed * 3.6).toFixed(0)} km/h`;
    this.$("[data-density-output]").textContent =
      this.state.particleCount.toLocaleString("zh-CN");
    this.$("[data-action='density']").value = this.state.particleCount;
    this.$("[data-action='wind-speed']").value = this.state.windSpeed;
    this.$("[data-action='wind-toggle']").checked = this.state.windEnabled;
    this.$("[data-action='rotate-toggle']").checked = this.state.autoRotate;
    const pause = this.$("[data-action='pause']");
    pause.innerHTML = icon(this.state.paused ? Play : Pause);
    pause.title = this.state.paused
      ? this.t.showcase.resume
      : this.t.showcase.pause;
    pause.setAttribute("aria-label", pause.title);
    pause.setAttribute("aria-pressed", String(this.state.paused));
    this.$("[data-run-state]").textContent = this.state.paused
      ? this.t.showcase.paused
      : this.state.windSpeed === 0
        ? this.t.showcase.stopped
        : this.t.showcase.running;
    this.$("[data-dynamic-pressure]").textContent =
      `${dynamicPressure(this.state.windSpeed).toFixed(1)} Pa`;
    const mode = this.state.colorMode;
    this.$("[data-legend-title]").textContent =
      this.t.showcase[`${mode}Legend`];
    this.$("[data-legend]").dataset.mode = mode;
    this.$("[data-legend-ticks]").innerHTML = this.t.showcase.legendTicks[mode]
      .map((text) => `<span>${text}</span>`)
      .join("");
    this.$("[data-legend]").hidden = !this.state.windEnabled;
    const custom = Boolean(this.sceneManager?.modelManager.isCustomModel);
    this.$("[data-tire-controls]").disabled = custom || !this.sceneManager;
    this.$("[data-tire-unavailable]").hidden = !custom;
    this.$("[data-contact-grid]").hidden = custom;
    this.$("[data-mass-output]").textContent = `${this.state.vehicleMass} kg`;
    this.$("[data-front-output]").textContent = `${this.state.frontWeight}%`;
    this.$("[data-pressure-output]").textContent =
      `${this.state.tirePressure} kPa`;
    for (const [action, key] of [
      ["contact-visible", "contactVisible"],
      ["aero-coupling", "aeroCoupling"],
      ["force-visible", "forceVisible"],
    ])
      this.$(`[data-action='${action}']`).checked = this.state[key];
    this.$("[data-customization]").disabled = custom || !this.sceneManager;
    this.$("[data-custom-note]").hidden = !custom;
    this.$("[data-action='yaw-model']").disabled = !custom;
    this.$("[data-action='pitch-model']").disabled = !custom;
    this.$("[data-model-name]").textContent =
      this.modelSummary?.name ?? this.t.app.defaultModel;
    this.$("[data-model-type]").textContent = custom
      ? this.t.app.uploadedModel
      : this.t.app.staticModel;
    this.$("[data-wheel-tone]").textContent =
      this.t.wheels[this.state.wheelId].tone;
    this.updateUploadUI();
  }

  updatePhysicsUI(loads, custom) {
    this.loads = loads;
    const t = this.t;
    const available = loads.available && !custom;
    this.$("[data-vertical-force]").textContent = available
      ? t.showcase.forceValue(loads.force[1], "vertical")
      : t.showcase.pending;
    this.$("[data-axial-force]").textContent = available
      ? t.showcase.forceValue(loads.force[0], "axial")
      : t.showcase.pending;
    this.$("[data-force-caption]").textContent = custom
      ? t.tires.unavailable
      : t.showcase.forceNote;
    this.$("[data-total-normal]").textContent = custom
      ? t.showcase.pending
      : `${(loads.totalNormal / 1000).toFixed(2)} kN`;
    const patch = loads.patches[0];
    const radius = tireDimensions().radiusM - patch.deflectionM;
    this.$("[data-wheel-rpm]").textContent =
      custom || !patch.valid
        ? t.showcase.pending
        : `${(((this.state.windSpeed / radius) * 60) / (2 * Math.PI)).toFixed(0)} rpm`;
    this.$("[data-load-warning]").textContent = custom
      ? ""
      : loads.lifted
        ? t.tires.lifted
        : loads.patches.some((p) => !p.valid)
          ? t.tires.outOfRange
          : loads.exceedsRated
            ? t.tires.overload
            : this.state.aeroCoupling && !available
              ? t.tires.pendingCoupling
              : "";
    loads.patches.forEach((p, i) => {
      drawContactMap(this.$(`[data-contact-map='${i}']`), p);
      this.$(`[data-wheel-load='${i}']`).textContent =
        `${(p.normalN / 1000).toFixed(2)} kN`;
      this.$(`[data-wheel-area='${i}']`).textContent =
        `${(p.areaM2 * 10000).toFixed(0)} cm²`;
    });
  }

  async handleModelFile(file) {
    if (!file || !this.sceneManager) return;
    const version = ++this.uploadVersion;
    this.setState({ mode: "customize", viewpoint: "overview" });
    this.uploadState = {
      status: "loading",
      message: this.t.upload.loading(file.name),
      summary: null,
    };
    this.updateUploadUI();
    try {
      const summary = await this.sceneManager.loadGLBFile(file);
      if (!summary || version !== this.uploadVersion) return;
      this.modelSummary = summary;
      this.uploadState = {
        status: "success",
        message: this.t.upload.success,
        summary,
      };
    } catch (error) {
      if (version !== this.uploadVersion) return;
      console.error("[AutoWind] Upload failed", error);
      this.uploadState = {
        status: "error",
        message: this.t.errors[error.message] ?? this.t.upload.failure,
        summary: null,
      };
    }
    this.updateUI();
  }

  updateUploadUI() {
    const status = this.$("[data-upload-status]");
    status.dataset.status = this.uploadState.status;
    status.textContent = this.uploadState.message;
    if (this.uploadState.summary) {
      const detail = document.createElement("small");
      detail.textContent = this.t.upload.detail(this.uploadState.summary);
      status.append(detail);
    }
  }

  dispose() {
    this.uploadVersion++;
    this.events.abort();
    this.sceneManager?.dispose();
  }
}
