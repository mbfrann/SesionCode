import React from "react";
import { Box, Text } from "ink";
import { theme } from "./theme.js";
import type { Message, Part } from "../store.js";

const ICONS: Record<string, string> = {
  Bash: "$",
  Read: "→",
  Write: "←",
  Edit: "←",
  MultiEdit: "←",
  Glob: "✱",
  Grep: "✱",
  WebFetch: "%",
  WebSearch: "◈",
  Task: "◉",
  TodoWrite: "☐",
};

function summarize(name: string, input: Record<string, any> = {}): string {
  const rel = (p?: string) => (p ? p.replace(process.cwd() + "/", "") : "");
  switch (name) {
    case "Bash":
      return input.command ?? input.description ?? "";
    case "Read":
    case "Write":
    case "Edit":
    case "MultiEdit":
      return rel(input.file_path);
    case "Glob":
    case "Grep":
      return `${input.pattern ?? ""}${input.path ? "  " + rel(input.path) : ""}`;
    case "WebFetch":
      return input.url ?? "";
    case "WebSearch":
      return input.query ?? "";
    default:
      return input.description ?? input.prompt ?? "";
  }
}

function DiffPreview({ input }: { input: Record<string, any> }) {
  const oldS: string = input.old_string ?? "";
  const newS: string = input.new_string ?? "";
  if (!oldS && !newS) return null;
  const lines = [
    ...oldS.split("\n").slice(0, 6).map((l) => ({ t: "-", l })),
    ...newS.split("\n").slice(0, 6).map((l) => ({ t: "+", l })),
  ];
  return (
    <Box flexDirection="column" marginLeft={3}>
      {lines.map((x, i) => (
        <Text key={i} color={x.t === "+" ? theme.success : theme.error}>
          {x.t} {x.l}
        </Text>
      ))}
    </Box>
  );
}

function ToolPart({ part }: { part: Extract<Part, { kind: "tool" }> }) {
  const icon = ICONS[part.name] ?? "⚙";
  const color = part.isError ? theme.error : part.done ? theme.muted : theme.warning;
  const out = part.output?.trim().split("\n").slice(0, part.name === "Bash" ? 8 : 0) ?? [];
  return (
    <Box flexDirection="column" marginTop={0}>
      <Text color={color}>
        {icon} <Text bold>{part.name}</Text> <Text color={theme.muted}>{summarize(part.name, part.input)}</Text>
        {!part.done && <Text color={theme.warning}> …</Text>}
      </Text>
      {(part.name === "Edit" || part.name === "MultiEdit") && part.input && <DiffPreview input={part.input} />}
      {out.length > 0 && (
        <Box flexDirection="column" marginLeft={3}>
          {out.map((l, i) => (
            <Text key={i} color={part.isError ? theme.error : theme.muted} wrap="truncate-end">
              {l}
            </Text>
          ))}
        </Box>
      )}
    </Box>
  );
}

export function MessageView({ msg, width }: { msg: Message; width: number }) {
  if (msg.role === "user") {
    return (
      <Box marginTop={1}>
        <Text color={theme.secondary}>┃</Text>
        <Box paddingLeft={1} width={width - 2}>
          <Text color={theme.text}>{msg.parts.map((p) => (p.kind === "text" ? p.text : "")).join("")}</Text>
        </Box>
      </Box>
    );
  }
  return (
    <Box flexDirection="column" marginTop={1} paddingLeft={1}>
      {msg.parts.map((p, i) => {
        if (p.kind === "text") return <Text key={i}>{p.text}</Text>;
        if (p.kind === "thinking")
          return (
            <Text key={i} color={theme.muted} italic wrap="truncate-end">
              ✻ {p.text.trim().split("\n").slice(-1)[0]}
            </Text>
          );
        return <ToolPart key={i} part={p} />;
      })}
      {msg.model && (
        <Text color={theme.dim}>
          ▣ {msg.agent === "plan" ? "Plan" : "Build"} · {msg.model}
          {msg.costUsd != null ? ` · $${msg.costUsd.toFixed(3)}` : ""}
        </Text>
      )}
    </Box>
  );
}
