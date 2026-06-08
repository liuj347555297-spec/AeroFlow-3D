import { SceneManager } from "../scene/SceneManager.js";
import { appState } from "./state.js";
import { bodyColors } from "../data/colors.js";
import { wheels } from "../data/wheels.js";
import { viewpoints } from "../data/viewpoints.js";
import { knowledgeItems } from "../data/knowledge.js";
import { zhCN } from "../i18n/zh-CN.js";

export class AppController {
  constructor(root) {
    this.root = root;
    this.state = { ...appState };
    this.sceneManager = null;
    this.t = zhCN;
    this.uploadState = {
      status: "idle",
      message: this.t.upload.idle,
      summary: null,
    };
  }

  init() {
    this.renderShell();
    this.sceneManager = new SceneManager(this.root.querySelector("[data-scene]"));
    this.sceneManager.init(this.state);
    this.sceneManager.start();
    this.bindEvents();
    this.updateUI();
  }

  renderShell() {
    this.root.innerHTML = `
      <main class="app-shell">
        <section class="stage" aria-label="${this.t.app.sceneLabel}">
          <div class="scene-wrap" data-scene></div>
          <div class="topbar">
            <div class="brand">
              <span class="brand-mark"></span>
              <div>
                <strong>AutoWind</strong>
                <span>${this.t.app.demoName}</span>
              </div>
            </div>
            <nav class="mode-tabs" aria-label="${this.t.app.modeLabel}">
              <button data-mode="showcase" type="button">${this.t.app.tabs.showcase}</button>
              <button data-mode="customize" type="button">${this.t.app.tabs.customize}</button>
              <button data-mode="learn" type="button">${this.t.app.tabs.learn}</button>
            </nav>
          </div>

          <aside class="control-dock" data-panel="showcase">
            <div class="panel-head">
              <p>${this.t.showcase.eyebrow}</p>
              <h1>${this.t.showcase.title}</h1>
            </div>
            <div class="control-row">
              <label class="switch">
                <input data-action="wind-toggle" type="checkbox" checked />
                <span></span>
                ${this.t.showcase.windToggle}
              </label>
              <label class="switch">
                <input data-action="rotate-toggle" type="checkbox" />
                <span></span>
                ${this.t.showcase.rotateToggle}
              </label>
            </div>
            <label class="slider-row">
              <span>${this.t.showcase.windSpeed}</span>
              <input data-action="wind-speed" type="range" min="0.4" max="2.2" value="1.15" step="0.05" />
              <output data-wind-output>1.15x</output>
            </label>
            <div class="view-buttons" data-viewpoints></div>
            <div class="metric-card">
              <div>
                <span>${this.t.showcase.wakeMetric}</span>
                <strong data-wake-score>${this.t.showcase.wake.medium}</strong>
              </div>
              <div>
                <span>${this.t.showcase.currentWheel}</span>
                <strong data-current-wheel>${this.getWheelText("aero").name}</strong>
              </div>
            </div>
          </aside>

          <aside class="control-dock compact" data-panel="customize">
            <div class="panel-head">
              <p>${this.t.customize.eyebrow}</p>
              <h2>${this.t.customize.title}</h2>
            </div>
            <div class="section-label">${this.t.customize.uploadLabel}</div>
            <div class="model-upload" data-upload-zone>
              <input data-action="model-upload" type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" />
              <div>
                <strong>${this.t.customize.uploadTitle}</strong>
                <p>${this.t.customize.uploadReason}</p>
              </div>
              <button data-action="choose-model" type="button">${this.t.customize.chooseFile}</button>
            </div>
            <div class="upload-status" data-upload-status></div>
            <button class="reset-model" data-action="reset-model" type="button">${this.t.customize.resetModel}</button>
            <div class="section-label">${this.t.customize.bodyColor}</div>
            <div class="swatches" data-colors></div>
            <div class="section-label">${this.t.customize.wheelStyle}</div>
            <div class="wheel-list" data-wheels></div>
            <div class="wheel-card">
              <div class="wheel-title">
                <strong data-wheel-name></strong>
                <button data-action="focus-wheel" type="button">${this.t.customize.focusWheel}</button>
              </div>
              <p data-wheel-tone></p>
              <div class="score-grid">
                <span>${this.t.customize.cooling} <b data-score="cooling"></b></span>
                <span>${this.t.customize.noise} <b data-score="noise"></b></span>
                <span>${this.t.customize.efficiency} <b data-score="efficiency"></b></span>
              </div>
            </div>
          </aside>

          <aside class="learn-drawer" data-panel="learn">
            <div class="panel-head">
              <p>${this.t.learn.eyebrow}</p>
              <h2>${this.t.learn.title}</h2>
            </div>
            <div class="knowledge-list" data-knowledge></div>
            <p class="compliance">
              ${this.t.learn.compliance}
            </p>
          </aside>

          <div class="hud">
            <span class="hud-dot"></span>
            <span data-hud-text>${this.t.showcase.hudOn}</span>
          </div>
        </section>
      </main>
    `;

    this.root.querySelector("[data-viewpoints]").innerHTML = viewpoints
      .map((view) => `<button data-view="${view.id}" type="button">${this.t.viewpoints[view.id]}</button>`)
      .join("");

    this.root.querySelector("[data-colors]").innerHTML = bodyColors
      .map(
        (item) => `
          <button data-color="${item.id}" type="button" title="${this.t.colors[item.id]}">
            <span style="background:${item.color}"></span>
          </button>
        `,
      )
      .join("");

    this.root.querySelector("[data-wheels]").innerHTML = wheels
      .map(
        (wheel) => `
          <button data-wheel="${wheel.id}" type="button">
            <span>${this.getWheelText(wheel.id).name}</span>
            <small>${this.getWheelText(wheel.id).tone}</small>
          </button>
        `,
      )
      .join("");

    this.root.querySelector("[data-knowledge]").innerHTML = knowledgeItems
      .map(
        (item) => `
          <article>
            <h3>${this.getKnowledgeText(item.id).title}</h3>
            <p>${this.getKnowledgeText(item.id).body}</p>
          </article>
        `,
      )
      .join("");
  }

  bindEvents() {
    this.root.addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target) return;

      if (target.dataset.mode) {
        this.setState({ mode: target.dataset.mode });
      }
      if (target.dataset.view) {
        this.setState({ viewpoint: target.dataset.view });
      }
      if (target.dataset.color) {
        this.setState({ bodyColor: target.dataset.color });
      }
      if (target.dataset.wheel) {
        this.setState({ wheelId: target.dataset.wheel });
      }
      if (target.dataset.action === "focus-wheel") {
        this.setState({ viewpoint: "wheel", mode: "customize" });
      }
      if (target.dataset.action === "choose-model") {
        this.root.querySelector("[data-action='model-upload']").click();
      }
      if (target.dataset.action === "reset-model") {
        this.sceneManager?.resetDefaultModel(this.state.bodyColor, this.state.wheelId);
        this.setUploadState({
          status: "idle",
          message: this.t.upload.reset,
          summary: null,
        });
      }
    });

    this.root.querySelector("[data-action='wind-toggle']").addEventListener("change", (event) => {
      this.setState({ windEnabled: event.target.checked });
    });

    this.root.querySelector("[data-action='rotate-toggle']").addEventListener("change", (event) => {
      this.setState({ autoRotate: event.target.checked });
    });

    this.root.querySelector("[data-action='wind-speed']").addEventListener("input", (event) => {
      this.setState({ windSpeed: Number(event.target.value) });
    });

    const fileInput = this.root.querySelector("[data-action='model-upload']");
    const uploadZone = this.root.querySelector("[data-upload-zone]");

    fileInput.addEventListener("change", (event) => {
      const [file] = event.target.files;
      this.handleModelFile(file);
      event.target.value = "";
    });

    uploadZone.addEventListener("dragover", (event) => {
      event.preventDefault();
      uploadZone.classList.add("dragging");
    });

    uploadZone.addEventListener("dragleave", () => {
      uploadZone.classList.remove("dragging");
    });

    uploadZone.addEventListener("drop", (event) => {
      event.preventDefault();
      uploadZone.classList.remove("dragging");
      const [file] = event.dataTransfer.files;
      this.handleModelFile(file);
    });
  }

  setState(patch) {
    this.state = { ...this.state, ...patch };
    this.sceneManager?.updateState(patch);
    this.updateUI();
  }

  updateUI() {
    this.root.querySelectorAll("[data-mode]").forEach((button) => {
      button.classList.toggle("active", button.dataset.mode === this.state.mode);
    });

    this.root.querySelectorAll("[data-panel]").forEach((panel) => {
      panel.classList.toggle("visible", panel.dataset.panel === this.state.mode);
    });

    this.root.querySelectorAll("[data-view]").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === this.state.viewpoint);
    });

    this.root.querySelectorAll("[data-color]").forEach((button) => {
      button.classList.toggle("active", button.dataset.color === this.state.bodyColor);
    });

    this.root.querySelectorAll("[data-wheel]").forEach((button) => {
      button.classList.toggle("active", button.dataset.wheel === this.state.wheelId);
    });

    this.root.querySelector("[data-wind-output]").textContent = `${this.state.windSpeed.toFixed(2)}x`;
    this.root.querySelector("[data-action='wind-speed']").value = this.state.windSpeed;
    this.root.querySelector("[data-action='wind-toggle']").checked = this.state.windEnabled;
    this.root.querySelector("[data-action='rotate-toggle']").checked = this.state.autoRotate;

    const wheel = wheels.find((item) => item.id === this.state.wheelId) ?? wheels[0];
    const wheelText = this.getWheelText(wheel.id);
    this.root.querySelector("[data-current-wheel]").textContent = wheelText.name;
    this.root.querySelector("[data-wheel-name]").textContent = wheelText.name;
    this.root.querySelector("[data-wheel-tone]").textContent = wheelText.tone;
    this.root.querySelector("[data-score='cooling']").textContent = "●".repeat(wheel.cooling);
    this.root.querySelector("[data-score='noise']").textContent = "●".repeat(wheel.noise);
    this.root.querySelector("[data-score='efficiency']").textContent = "●".repeat(wheel.efficiency);
    this.root.querySelector("[data-wake-score]").textContent =
      this.state.windSpeed > 1.6 ? this.t.showcase.wake.strong : this.state.windSpeed < 0.8 ? this.t.showcase.wake.light : this.t.showcase.wake.medium;
    this.root.querySelector("[data-hud-text]").textContent = this.state.windEnabled
      ? this.t.showcase.hudOn
      : this.t.showcase.hudOff;
    this.updateUploadUI();
  }

  async handleModelFile(file) {
    if (!file) {
      return;
    }

    this.setState({ mode: "customize", viewpoint: "overview" });
    this.setUploadState({
      status: "loading",
      message: this.t.upload.loading(file.name),
      summary: null,
    });

    try {
      const summary = await this.sceneManager.loadGLBFile(file);
      this.setUploadState({
        status: "success",
        message: this.t.upload.success,
        summary,
      });
    } catch (error) {
      this.setUploadState({
        status: "error",
        message: this.getErrorMessage(error),
        summary: null,
      });
    }
  }

  setUploadState(patch) {
    this.uploadState = { ...this.uploadState, ...patch };
    this.updateUploadUI();
  }

  updateUploadUI() {
    const status = this.root.querySelector("[data-upload-status]");
    if (!status) {
      return;
    }

    status.dataset.status = this.uploadState.status;
    if (this.uploadState.summary) {
      const { name, sizeMb, meshCount, triangleCount } = this.uploadState.summary;
      const title = document.createElement("strong");
      const message = document.createElement("span");
      const detail = document.createElement("small");

      title.textContent = name;
      message.textContent = this.uploadState.message;
      detail.textContent = this.t.upload.detail({ sizeMb, meshCount, triangleCount });
      status.replaceChildren(title, message, detail);
      return;
    }

    const message = document.createElement("span");
    message.textContent = this.uploadState.message;
    status.replaceChildren(message);
  }

  getWheelText(id) {
    return this.t.wheels[id] ?? this.t.wheels.aero;
  }

  getKnowledgeText(id) {
    return this.t.knowledge[id] ?? this.t.knowledge.flowSeparation;
  }

  getErrorMessage(error) {
    if (error?.message && this.t.errors[error.message]) {
      return this.t.errors[error.message];
    }
    return error?.message || this.t.upload.failure;
  }
}
