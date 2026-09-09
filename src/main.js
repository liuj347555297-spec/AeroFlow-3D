import "./styles.css";
import { AppController } from "./app/AppController.js";

const app = new AppController(document.querySelector("#app"));
app.init();

if (import.meta.env.DEV) window.__AUTOWIND__ = app;
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    app.dispose();
    delete window.__AUTOWIND__;
  });
