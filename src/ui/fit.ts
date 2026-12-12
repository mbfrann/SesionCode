import type { Message, Part } from "../store.js";

const wrapLines = (t: string, w: number) =>
  t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / Math.max(1, w))), 0);

function partLines(p: Part, w: number): number {
  if (p.kind === "text") return wrapLines(p.text, w);
  if (p.kind === "thinking") return 1;
  let n = 1;
  if (p.name === "Bash" && p.output) n += Math.min(8, p.output.trim().split("\n").length);
  if ((p.name === "Edit" || p.name === "MultiEdit") && p.input) {
    n += Math.min(6, String(p.input.old_string ?? "").split("\n").length) +
      Math.min(6, String(p.input.new_string ?? "").split("\n").length);
  }
  return n;
}

export function msgLines(m: Message, w: number): number {
  const body = m.parts.reduce((n, p) => n + partLines(p, w - 4), 0);
  return m.role === "user" ? body + 1 : body + 2 + (m.model ? 1 : 0);
}

/** Devuelve los mensajes que caben en `budget` líneas, priorizando lo más reciente. */
export function fitMessages(msgs: Message[], width: number, budget: number): Message[] {
  const out: Message[] = [];
  let used = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const l = msgLines(msgs[i], width);
    if (used + l <= budget) {
      out.unshift(msgs[i]);
      used += l;
      continue;
    }
    if (out.length === 0) out.unshift(tailMessage(msgs[i], width, budget));
    break;
  }
  return out;
}

/** Recorta un mensaje largo por arriba para que quepa su parte final. */
function tailMessage(m: Message, width: number, budget: number): Message {
  let left = budget - 3;
  const parts: Part[] = [];
  for (let i = m.parts.length - 1; i >= 0 && left > 0; i--) {
    const p = m.parts[i];
    const l = partLines(p, width - 4);
    if (l <= left) {
      parts.unshift(p);
      left -= l;
    } else {
      if (p.kind === "text") {
        const lines = p.text.split("\n");
        const keep: string[] = [];
        for (let j = lines.length - 1; j >= 0; j--) {
          const c = wrapLines(lines[j], width - 4);
          if (c > left) break;
          keep.unshift(lines[j]);
          left -= c;
        }
        parts.unshift({ kind: "text", text: "…\n" + keep.join("\n") });
      }
      break;
    }
  }
  return { ...m, parts };
}
