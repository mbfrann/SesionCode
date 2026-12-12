import React from "react";
import { Text } from "ink";
import { theme } from "./theme.js";
import type { Message, Part } from "../store.js";

/** Cada fila es exactamente una línea de pantalla, para poder hacer scroll por líneas. */
export interface Row {
  key: string;
  node: React.ReactNode;
}

export function wrap(text: string, w: number): string[] {
  const out: string[] = [];
  const width = Math.max(4, w);
  for (const raw of text.split("\n")) {
    if (raw.length <= width) {
      out.push(raw);
      continue;
    }
    let line = "";
    for (const word of raw.split(" ")) {
      let wd = word;
      while (wd.length > width) {
        if (line) (out.push(line), (line = ""));
        out.push(wd.slice(0, width));
        wd = wd.slice(width);
      }
      if (!line) line = wd;
      else if (line.length + 1 + wd.length <= width) line += " " + wd;
      else (out.push(line), (line = wd));
    }
    out.push(line);
  }
  return out;
}

const ICONS: Record<string, string> = {
  Bash: "$", Read: "→", Write: "←", Edit: "←", MultiEdit: "←", Glob: "✱", Grep: "✱",
  WebFetch: "%", WebSearch: "◈", Task: "◉", TodoWrite: "☐",
};

function summarize(name: string, input: Record<string, any> = {}): string {
  const rel = (p?: string) => (p ? p.replace(process.cwd() + "/", "") : "");
  switch (name) {
    case "Bash": return String(input.command ?? input.description ?? "").replace(/\n/g, " ");
    case "Read": case "Write": case "Edit": case "MultiEdit": return rel(input.file_path);
    case "Glob": case "Grep": return `${input.pattern ?? ""}${input.path ? "  " + rel(input.path) : ""}`;
    case "WebFetch": return input.url ?? "";
    case "WebSearch": return input.query ?? "";
    default: return String(input.description ?? input.prompt ?? "").replace(/\n/g, " ");
  }
}

function partRows(p: Part, w: number, k: string): Row[] {
  if (p.kind === "text") return wrap(p.text, w - 2).map((l, i) => ({ key: `${k}.${i}`, node: <Text>  {l}</Text> }));
  if (p.kind === "thinking") {
    const last = p.text.trim().split("\n").slice(-1)[0] ?? "";
    return [{ key: k, node: <Text color={theme.muted} italic wrap="truncate-end">  ✻ {last}</Text> }];
  }
  const color = p.isError ? theme.error : p.done ? theme.muted : theme.warning;
  const rows: Row[] = [
    {
      key: k,
      node: (
        <Text color={color} wrap="truncate-end">
          {"  "}{ICONS[p.name] ?? "⚙"} <Text bold>{p.name}</Text>{" "}
          <Text color={theme.muted}>{summarize(p.name, p.input)}</Text>
          {!p.done && <Text color={theme.warning}> …</Text>}
        </Text>
      ),
    },
  ];
  if ((p.name === "Edit" || p.name === "MultiEdit") && p.input) {
    const add = (s: string, sign: "-" | "+") =>
      s ? s.split("\n").slice(0, 6).forEach((l, i) =>
        rows.push({
          key: `${k}.${sign}${i}`,
          node: <Text color={sign === "+" ? theme.success : theme.error} wrap="truncate-end">     {sign} {l}</Text>,
        })) : null;
    add(String(p.input.old_string ?? ""), "-");
    add(String(p.input.new_string ?? ""), "+");
  }
  if (p.name === "Bash" && p.output)
    p.output.trim().split("\n").slice(0, 8).forEach((l, i) =>
      rows.push({
        key: `${k}.o${i}`,
        node: <Text color={p.isError ? theme.error : theme.muted} wrap="truncate-end">     {l}</Text>,
      }));
  return rows;
}

export function buildRows(msgs: Message[], width: number): Row[] {
  const rows: Row[] = [];
  msgs.forEach((m, mi) => {
    rows.push({ key: `m${mi}.gap`, node: <Text> </Text> });
    if (m.role === "user") {
      const txt = m.parts.map((p) => (p.kind === "text" ? p.text : "")).join("");
      wrap(txt, width - 3).forEach((l, i) =>
        rows.push({
          key: `m${mi}.u${i}`,
          node: (
            <Text>
              <Text color={theme.secondary}>┃</Text> {l}
            </Text>
          ),
        }));
      return;
    }
    m.parts.forEach((p, pi) => rows.push(...partRows(p, width, `m${mi}.p${pi}`)));
    if (m.model)
      rows.push({
        key: `m${mi}.f`,
        node: (
          <Text color={theme.dim}>
            {"  "}▣ {m.agent === "plan" ? "Plan" : "Build"} · {m.model}
            {m.costUsd != null ? ` · $${m.costUsd.toFixed(3)}` : ""}
          </Text>
        ),
      });
  });
  return rows;
}
