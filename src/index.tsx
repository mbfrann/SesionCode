import React from "react";
import { render } from "ink";
import { App } from "./ui/App.js";

if (!process.stdin.isTTY) {
  console.error("SesionCode necesita una terminal interactiva.");
  process.exit(1);
}

// Pantalla alternativa, como opencode.
process.stdout.write("\x1b[?1049h\x1b[?1000h\x1b[?1006h");
const restore = () => process.stdout.write("\x1b[?1006l\x1b[?1000l\x1b[?1049l");
process.on("exit", restore);

const app = render(<App />, { exitOnCtrlC: false });
app.waitUntilExit().then(() => process.exit(0));
