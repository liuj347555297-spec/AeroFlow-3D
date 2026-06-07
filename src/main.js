import "./styles.css";
import { AppController } from "./app/AppController.js";

const app = new AppController(document.querySelector("#app"));
app.init();
