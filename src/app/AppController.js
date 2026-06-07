import { SceneManager } from "../scene/SceneManager.js";
import { appState } from "./state.js";
import { bodyColors } from "../data/colors.js";
import { wheels } from "../data/wheels.js";
import { viewpoints } from "../data/viewpoints.js";
import { knowledgeItems } from "../data/knowledge.js";

export class AppController {
  constructor(root) {
    this.root = root;
    this.state = { ...appState };
    this.sceneManager = null;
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
        <section class="stage" aria-label="AutoWind 3D风洞展示">
          <div class="scene-wrap" data-scene></div>
          <div class="topbar">
            <div class="brand">
              <span class="brand-mark"></span>
              <div>
                <strong>AutoWind</strong>
                <span>3D 风洞可视化 Demo</span>
              </div>
            </div>
            <nav class="mode-tabs" aria-label="页面模式">
              <button data-mode="showcase" type="button">风洞</button>
              <button data-mode="customize" type="button">换装</button>
              <button data-mode="learn" type="button">科普</button>
            </nav>
          </div>

          <aside class="control-dock" data-panel="showcase">
            <div class="panel-head">
              <p>Wind Tunnel</p>
              <h1>通用概念车空气流线展示</h1>
            </div>
            <div class="control-row">
              <label class="switch">
                <input data-action="wind-toggle" type="checkbox" checked />
                <span></span>
                风洞
              </label>
              <label class="switch">
                <input data-action="rotate-toggle" type="checkbox" />
                <span></span>
                自动旋转
              </label>
            </div>
            <label class="slider-row">
              <span>风速</span>
              <input data-action="wind-speed" type="range" min="0.4" max="2.2" value="1.15" step="0.05" />
              <output data-wind-output>1.15x</output>
            </label>
            <div class="view-buttons" data-viewpoints></div>
            <div class="metric-card">
              <div>
                <span>尾流扰动</span>
                <strong data-wake-score>中等</strong>
              </div>
              <div>
                <span>当前轮毂</span>
                <strong data-current-wheel>低风阻</strong>
              </div>
            </div>
          </aside>

          <aside class="control-dock compact" data-panel="customize">
            <div class="panel-head">
              <p>Customization</p>
              <h2>轮毂与车色</h2>
            </div>
            <div class="section-label">车身颜色</div>
            <div class="swatches" data-colors></div>
            <div class="section-label">轮毂样式</div>
            <div class="wheel-list" data-wheels></div>
            <div class="wheel-card">
              <div class="wheel-title">
                <strong data-wheel-name></strong>
                <button data-action="focus-wheel" type="button">查看轮毂</button>
              </div>
              <p data-wheel-tone></p>
              <div class="score-grid">
                <span>散热 <b data-score="cooling"></b></span>
                <span>静音 <b data-score="noise"></b></span>
                <span>效率 <b data-score="efficiency"></b></span>
              </div>
            </div>
          </aside>

          <aside class="learn-drawer" data-panel="learn">
            <div class="panel-head">
              <p>Knowledge</p>
              <h2>空气动力学基础</h2>
            </div>
            <div class="knowledge-list" data-knowledge></div>
            <p class="compliance">
              本项目为个人非商用 3D 技术 Demo，所有模型均为通用概念造型，不代表任何汽车品牌或真实车型。内容仅为空气动力学科普，不构成购买建议。
            </p>
          </aside>

          <div class="hud">
            <span class="hud-dot"></span>
            <span data-hud-text>蓝色顺流 / 红色尾流</span>
          </div>
        </section>
      </main>
    `;

    this.root.querySelector("[data-viewpoints]").innerHTML = viewpoints
      .map((view) => `<button data-view="${view.id}" type="button">${view.label}</button>`)
      .join("");

    this.root.querySelector("[data-colors]").innerHTML = bodyColors
      .map(
        (item) => `
          <button data-color="${item.id}" type="button" title="${item.label}">
            <span style="background:${item.color}"></span>
          </button>
        `,
      )
      .join("");

    this.root.querySelector("[data-wheels]").innerHTML = wheels
      .map(
        (wheel) => `
          <button data-wheel="${wheel.id}" type="button">
            <span>${wheel.name}</span>
            <small>${wheel.tone}</small>
          </button>
        `,
      )
      .join("");

    this.root.querySelector("[data-knowledge]").innerHTML = knowledgeItems
      .map(
        (item) => `
          <article>
            <h3>${item.title}</h3>
            <p>${item.body}</p>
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
    this.root.querySelector("[data-current-wheel]").textContent = wheel.name;
    this.root.querySelector("[data-wheel-name]").textContent = wheel.name;
    this.root.querySelector("[data-wheel-tone]").textContent = wheel.tone;
    this.root.querySelector("[data-score='cooling']").textContent = "●".repeat(wheel.cooling);
    this.root.querySelector("[data-score='noise']").textContent = "●".repeat(wheel.noise);
    this.root.querySelector("[data-score='efficiency']").textContent = "●".repeat(wheel.efficiency);
    this.root.querySelector("[data-wake-score]").textContent = this.state.windSpeed > 1.6 ? "强" : this.state.windSpeed < 0.8 ? "轻" : "中等";
    this.root.querySelector("[data-hud-text]").textContent = this.state.windEnabled
      ? "蓝色顺流 / 红色尾流"
      : "风洞已关闭";
  }
}
