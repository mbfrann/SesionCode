import React, { useEffect, useState } from "react";
import { Box, Text, useInput } from "ink";
import { theme, COMMANDS } from "./theme.js";

interface Props {
  agent: "build" | "plan";
  modelLabel: string;
  busy: boolean;
  placeholder?: string;
  width?: number;
  onSubmit: (text: string) => void;
  onToggleAgent: () => void;
  onInterrupt: () => void;
  disabled?: boolean;
  narrow?: boolean;
  onCommands?: () => void;
  onHeight?: (n: number) => void;
}

/** Caja de entrada con barra de color a la izquierda, como opencode. */
export function Prompt(p: Props) {
  const [value, setValue] = useState("");
  const [cursor, setCursor] = useState(0);
  const [hist, setHist] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);
  const [sel, setSel] = useState(0);

  const accent = p.agent === "plan" ? theme.accent : theme.primary;
  const showCmds = value.startsWith("/") && !value.includes(" ");
  const matches = showCmds ? COMMANDS.filter((c) => c.name.startsWith(value)) : [];

  useInput((input, key) => {
    if (p.disabled) return;
    if (key.escape) {
      if (p.busy) p.onInterrupt();
      else if (value) setValue(""), setCursor(0);
      return;
    }
    if (key.ctrl && input === "p") return p.onCommands?.();
    if (key.tab) {
      if (matches.length && !key.shift) {
        const c = matches[Math.min(sel, matches.length - 1)].name;
        setValue(c + " ");
        setCursor(c.length + 1);
      } else p.onToggleAgent();
      return;
    }
    if (key.return) {
      if (key.shift || key.meta) {
        setValue((v) => v.slice(0, cursor) + "\n" + v.slice(cursor));
        setCursor((c) => c + 1);
        return;
      }
      let text = value.trim();
      if (matches.length && !value.includes(" ")) text = matches[Math.min(sel, matches.length - 1)].name;
      if (!text) return;
      setHist((h) => [text, ...h]);
      setHIdx(-1);
      setValue("");
      setCursor(0);
      setSel(0);
      p.onSubmit(text);
      return;
    }
    if (key.upArrow) {
      if (matches.length) return setSel((s) => Math.max(0, s - 1));
      const n = Math.min(hIdx + 1, hist.length - 1);
      if (n >= 0 && hist[n] !== undefined) (setHIdx(n), setValue(hist[n]), setCursor(hist[n].length));
      return;
    }
    if (key.downArrow) {
      if (matches.length) return setSel((s) => Math.min(matches.length - 1, s + 1));
      const n = hIdx - 1;
      setHIdx(n);
      const v = n >= 0 ? hist[n] : "";
      setValue(v);
      setCursor(v.length);
      return;
    }
    if (key.leftArrow) return setCursor((c) => Math.max(0, c - 1));
    if (key.rightArrow) return setCursor((c) => Math.min(value.length, c + 1));
    if (key.ctrl && input === "a") return setCursor(0);
    if (key.ctrl && input === "e") return setCursor(value.length);
    if (key.ctrl && input === "u") return (setValue(value.slice(cursor)), setCursor(0));
    if (key.backspace || key.delete) {
      if (cursor === 0) return;
      setValue(value.slice(0, cursor - 1) + value.slice(cursor));
      setCursor(cursor - 1);
      setSel(0);
      return;
    }
    if (key.ctrl || key.meta) return;
    if (input) {
      // Un chunk que termina en salto de línea (pegado o escritura rápida) se envía.
      const submitNow = input.length > 1 && /[\r\n]$/.test(input);
      const clean = input.replace(/\r\n?/g, "\n").replace(/\n$/, "");
      const next = value.slice(0, cursor) + clean + value.slice(cursor);
      if (submitNow && next.trim()) {
        setHist((h) => [next.trim(), ...h]);
        setHIdx(-1);
        setValue("");
        setCursor(0);
        setSel(0);
        p.onSubmit(next.trim());
        return;
      }
      setValue(next);
      setCursor(cursor + clean.length);
      setSel(0);
    }
  });

  const W = p.width ?? 75;
  const panelW = W - 1; // sin la barra
  const textW = Math.max(8, panelW - 4);
  const rowsL = layout(value, cursor, textW - 1);
  let cr = 0;
  rowsL.forEach((r, k) => {
    if (r.start <= cursor && cursor <= r.start + r.text.length) cr = k;
  });
  const bg = theme.panel;
  const agentLabel = p.agent === "plan" ? "Plan" : "Build";
  const blank = " ".repeat(panelW);
  const placeholder = p.placeholder ?? 'Pregunta lo que quieras... "¿Cuál es el stack de este proyecto?"';
  const total = 2 + rowsL.length + 2;
  useEffect(() => p.onHeight?.(total + (matches.length ? matches.length + 3 : 0)), [total, matches.length]);

  return (
    <Box flexDirection="column" width={W}>
      {matches.length > 0 && (
        <Box flexDirection="column" borderStyle="round" borderColor={theme.border} paddingX={1} marginBottom={1}>
          {matches.map((c, i) => (
            <Text key={c.name} color={i === sel ? accent : theme.text}>
              {i === sel ? "› " : "  "}
              {c.name.padEnd(11)}
              <Text color={theme.muted}>{c.desc}</Text>
            </Text>
          ))}
        </Box>
      )}
      <Box>
        <Box flexDirection="column">
          {Array.from({ length: total }).map((_, k) => (
            <Text key={k} color={accent} backgroundColor={theme.panel}>
              ┃
            </Text>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text backgroundColor={bg}>{blank}</Text>
          {rowsL.map((r, k) => {
            const isCur = k === cr;
            const cc = cursor - r.start;
            if (value.length === 0) {
              const ph = placeholder.slice(0, textW - 1);
              return (
                <Text key={k} backgroundColor={bg}>
                  {"  "}
                  <Text inverse> </Text>
                  <Text color={theme.muted}>{ph}</Text>
                  {" ".repeat(Math.max(0, panelW - 3 - ph.length))}
                </Text>
              );
            }
            const before = isCur ? r.text.slice(0, cc) : r.text;
            const ch = isCur ? r.text[cc] ?? " " : "";
            const after = isCur ? r.text.slice(cc + 1) : "";
            const len = Math.max(r.text.length, isCur ? cc + 1 : 0);
            return (
              <Text key={k} backgroundColor={bg} color={theme.text}>
                {"  "}
                {before}
                {isCur ? <Text inverse>{ch}</Text> : null}
                {after}
                {" ".repeat(Math.max(0, panelW - 2 - len))}
              </Text>
            );
          })}
          <Text backgroundColor={bg}>{blank}</Text>
          <Text backgroundColor={bg}>
            {"  "}
            <Text color={accent} bold backgroundColor={bg}>
              {agentLabel}
            </Text>
            <Text color={theme.muted} backgroundColor={bg}> · </Text>
            <Text color={theme.text} backgroundColor={bg}>{p.modelLabel}</Text>
            <Text color={theme.muted} backgroundColor={bg}> Anthropic</Text>
            {" ".repeat(Math.max(0, panelW - 2 - agentLabel.length - 3 - p.modelLabel.length - 10))}
          </Text>
          <Text backgroundColor={bg}>{blank}</Text>
        </Box>
      </Box>
    </Box>
  );
}

function layout(value: string, _cursor: number, w: number) {
  const rows: { text: string; start: number }[] = [];
  let pos = 0;
  for (const line of value.split("\n")) {
    if (line.length === 0) rows.push({ text: "", start: pos });
    else for (let i = 0; i < line.length; i += w) rows.push({ text: line.slice(i, i + w), start: pos + i });
    pos += line.length + 1;
  }
  return rows;
}
