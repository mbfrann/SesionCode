import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import { useSize } from "./useSize.js";
import { buildRows } from "./rows.js";
import { homedir } from "node:os";
import { runClaude, checkAuth, type EngineEvent, type Run } from "../engine/claude.js";
import {
  loadConfig,
  saveConfig,
  newSession,
  saveSession,
  listSessions,
  type Session,
  type Message,
  type Config,
} from "../store.js";
import { theme, MODELS, AGENTS, COMMANDS } from "./theme.js";
import { Logo } from "./Logo.js";
import { Prompt } from "./Prompt.js";
import { Picker, type Item } from "./Picker.js";

const VERSION = "0.1.0";
const TIPS = [
  "Pulsa Tab para alternar entre los agentes Build y Plan",
  "Escribe / para ver los comandos disponibles",
  "Usa /sessions para retomar una conversación anterior",
  "Esc interrumpe la respuesta en curso",
  "Plan analiza tu código sin modificar ningún archivo",
];

type Modal = null | "models" | "agents" | "sessions" | "help" | "commands";

export function App() {
  const { exit } = useApp();
  const { cols, rows } = useSize();
  const narrow = cols < 70; // modo vertical / ventana estrecha
  const compact = rows < 22; // ventana baja
  const cwd = process.cwd();

  const [cfg, setCfg] = useState<Config>(() => loadConfig());
  const [session, setSession] = useState<Session>(() => newSession(cwd));
  const [, force] = useState(0);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const [offset, setOffset] = useState(0); // líneas desde el final
  const [promptH, setPromptH] = useState(5);
  const lastTotal = useRef(0);
  const [auth, setAuth] = useState<string>("comprobando…");
  const run = useRef<Run | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const tip = useRef(TIPS[Math.floor(Math.random() * TIPS.length)]).current;

  useEffect(() => {
    checkAuth().then((r) => setAuth(r.ok ? "conectado" : "sin sesión: ejecuta 'claude' para iniciar sesión"));
  }, []);

  const model = MODELS.find((m) => m.id === cfg.model) ?? MODELS[0];
  const rerender = () => force((n) => n + 1);

  const updateCfg = (c: Config) => {
    setCfg(c);
    saveConfig(c);
  };

  const toggleAgent = () => updateCfg({ ...cfg, agent: cfg.agent === "build" ? "plan" : "build" });

  const startNew = () => {
    run.current?.stop();
    setBusy(false);
    setSession(newSession(cwd));
    setOffset(0);
  };

  const handleEvent = useCallback((e: EngineEvent) => {
    const s = sessionRef.current;
    const msg = s.messages[s.messages.length - 1];
    if (!msg || msg.role !== "assistant") return;
    const last = msg.parts[msg.parts.length - 1];
    switch (e.type) {
      case "session":
        s.claudeId = e.sessionId;
        break;
      case "text":
        if (last?.kind === "text") last.text += e.delta;
        else msg.parts.push({ kind: "text", text: e.delta });
        break;
      case "thinking":
        if (last?.kind === "thinking") last.text += e.delta;
        else msg.parts.push({ kind: "thinking", text: e.delta });
        break;
      case "tool_start":
        msg.parts.push({ kind: "tool", id: e.id, name: e.name, done: false });
        break;
      case "tool_input": {
        const t = msg.parts.find((p) => p.kind === "tool" && p.id === e.id);
        if (t && t.kind === "tool") t.input = e.input;
        break;
      }
      case "tool_result": {
        const t = msg.parts.find((p) => p.kind === "tool" && p.id === e.id);
        if (t && t.kind === "tool") {
          t.output = e.output;
          t.isError = e.isError;
          t.done = true;
        }
        break;
      }
      case "error":
        msg.parts.push({ kind: "text", text: `⚠ ${e.message}` });
        setBusy(false);
        saveSession(s);
        break;
      case "done":
        msg.costUsd = e.costUsd;
        if (e.error) msg.parts.push({ kind: "text", text: `⚠ ${e.error}` });
        msg.parts.forEach((p) => p.kind === "tool" && (p.done = true));
        setBusy(false);
        saveSession(s);
        break;
    }
    rerender();
  }, []);

  const send = (text: string) => {
    if (text.startsWith("/")) return command(text);
    if (busy) return setNotice("Espera a que termine la respuesta (Esc para interrumpir)");
    const s = sessionRef.current;
    if (s.messages.length === 0) s.title = text.slice(0, 50);
    const user: Message = { role: "user", parts: [{ kind: "text", text }], time: Date.now() };
    const asst: Message = {
      role: "assistant",
      parts: [],
      model: model.label,
      agent: cfg.agent,
      time: Date.now(),
    };
    s.messages.push(user, asst);
    setBusy(true);
    setNotice("");
    setOffset(0);
    rerender();
    run.current = runClaude(
      { prompt: text, cwd: s.cwd, model: cfg.model, agent: cfg.agent, sessionId: s.claudeId },
      handleEvent,
    );
  };

  const command = (raw: string) => {
    const [cmd] = raw.trim().split(/\s+/);
    switch (cmd) {
      case "/new":
        return startNew();
      case "/sessions":
        return setModal("sessions");
      case "/models":
        return setModal("models");
      case "/agents":
        return setModal("agents");
      case "/help":
        return setModal("help");
      case "/clear":
        sessionRef.current.messages = [];
        return rerender();
      case "/exit":
      case "/quit":
        run.current?.stop();
        return exit();
      default:
        setNotice(`Comando desconocido: ${cmd}`);
    }
  };

  const scrollBy = (n: number) => setOffset((o) => Math.max(0, o + n));
  const page = Math.max(3, rows - promptH - 6);

  useEffect(() => {
    // Rueda del ratón (SGR): botón 64 = arriba, 65 = abajo.
    const onData = (d: Buffer) => {
      const m = /\x1b\[<(\d+);\d+;\d+[Mm]/g;
      let r: RegExpExecArray | null;
      const str = d.toString();
      while ((r = m.exec(str))) {
        if (r[1] === "64") scrollBy(3);
        else if (r[1] === "65") scrollBy(-3);
      }
    };
    process.stdin.on("data", onData);
    return () => void process.stdin.off("data", onData);
  }, []);

  useInput((input, key) => {
    if (modal) return;
    if (key.pageUp || (key.shift && key.upArrow)) return scrollBy(page);
    if (key.pageDown || (key.shift && key.downArrow)) return scrollBy(-page);
    if (key.ctrl && input === "g") return setOffset(0);
    if (key.ctrl && input === "c") {
      if (busy) run.current?.stop();
      else {
        run.current?.stop();
        exit();
      }
    }
    if (key.ctrl && input === "n") startNew();
  });

  const home = session.messages.length === 0;
  const short = cwd.replace(homedir(), "~");

  const promptEl = (
    <Prompt
      agent={cfg.agent}
      modelLabel={model.label}
      busy={busy}
      width={home ? Math.min(75, cols - 2) : cols - 2}
      narrow={narrow}
      disabled={!!modal}
      onSubmit={send}
      onToggleAgent={toggleAgent}
      onCommands={() => setModal("commands")}
      onHeight={setPromptH}
      onInterrupt={() => run.current?.stop()}
    />
  );

  let modalEl: React.ReactNode = null;
  if (modal === "models")
    modalEl = (
      <Picker
        width={Math.min(70, cols - 2)}
        title="Seleccionar modelo"
        current={cfg.model}
        items={MODELS.map((m) => ({ id: m.id, label: m.label, hint: m.provider }))}
        onPick={(id) => (updateCfg({ ...cfg, model: id }), setModal(null))}
        onCancel={() => setModal(null)}
      />
    );
  if (modal === "agents")
    modalEl = (
      <Picker
        width={Math.min(70, cols - 2)}
        title="Seleccionar agente"
        current={cfg.agent}
        items={AGENTS.map((a) => ({ id: a.id, label: a.label, hint: a.desc }))}
        onPick={(id) => (updateCfg({ ...cfg, agent: id as "build" | "plan" }), setModal(null))}
        onCancel={() => setModal(null)}
      />
    );
  if (modal === "sessions") {
    const all = listSessions();
    const items: Item[] = all.map((s) => ({
      id: s.id,
      label: s.title,
      hint: new Date(s.updated).toLocaleString(),
    }));
    modalEl = (
      <Picker
        width={Math.min(70, cols - 2)}
        title="Sesiones"
        current={session.id}
        items={items}
        onPick={(id) => {
          const s = all.find((x) => x.id === id);
          if (s) setSession(s);
          setModal(null);
        }}
        onCancel={() => setModal(null)}
      />
    );
  }
  if (modal === "commands")
    modalEl = (
      <Picker
        width={Math.min(70, cols - 2)}
        title="Comandos"
        items={COMMANDS.map((c) => ({ id: c.name, label: c.name, hint: c.desc }))}
        onPick={(id) => {
          setModal(null);
          setTimeout(() => command(id), 0);
        }}
        onCancel={() => setModal(null)}
      />
    );
  if (modal === "help")
    modalEl = (
      <Picker
        width={Math.min(70, cols - 2)}
        title="Ayuda · atajos"
        items={[
          { id: "1", label: "Tab", hint: "alternar Build / Plan (o autocompletar comando)" },
          { id: "2", label: "Esc", hint: "interrumpir respuesta / limpiar entrada" },
          { id: "3", label: "Shift+Enter", hint: "salto de línea" },
          { id: "4", label: "Ctrl+N", hint: "nueva sesión" },
          { id: "5", label: "Ctrl+C", hint: "interrumpir o salir" },
          { id: "6", label: "/models /agents /sessions /new", hint: "comandos" },
        ]}
        onPick={() => setModal(null)}
        onCancel={() => setModal(null)}
      />
    );

  if (modalEl)
    return (
      <Box height={rows - 1} width={cols} alignItems="center" justifyContent="center">
        {modalEl}
      </Box>
    );

  if (home)
    return (
      <Box flexDirection="column" height={rows - 1} width={cols} alignItems="center">
        <Box flexGrow={1} />
        <Logo cols={cols} />
        <Box height={compact ? 0 : 2} />
        {promptEl}
        <Box width={Math.min(75, cols - 2)} justifyContent="flex-end" marginTop={1}>
          <Text>
            <Text color={theme.text}>{narrow ? "tab" : "shift+tab"}</Text>
            <Text color={theme.muted}> agents  </Text>
            <Text color={theme.text}>ctrl+p</Text>
            <Text color={theme.muted}> commands</Text>
          </Text>
        </Box>
        {!compact && (
          <Box marginTop={1} width={Math.min(75, cols - 4)}>
            <Text>
              <Text color={theme.warning}>● Tip </Text>
              <Text color={theme.muted}>{tip}</Text>
            </Text>
          </Box>
        )}
        {notice ? <Text color={theme.warning}>{notice}</Text> : null}
        <Box flexGrow={1} />
        <Box width={cols} justifyContent="space-between" paddingX={1}>
          <Text color={theme.muted} wrap="truncate-start">{short}</Text>
          <Text color={theme.muted} wrap="truncate-end">
            {auth === "conectado" || auth.startsWith("comprob") ? "" : "⚠ sin sesión de Claude · "}
            {VERSION}
          </Text>
        </Box>
      </Box>
    );

  // Vista de sesión con scroll por líneas.
  const allRows = buildRows(session.messages, cols - 2);
  const budget = Math.max(3, rows - 1 - 1 - 1 - 1 - promptH - (notice ? 1 : 0));
  const maxOff = Math.max(0, allRows.length - budget);
  // si estás leyendo arriba, mantén la posición mientras llegan líneas nuevas
  if (offset > 0 && allRows.length > lastTotal.current) {
    const grown = allRows.length - lastTotal.current;
    queueMicrotask(() => setOffset((o) => Math.min(o + grown, maxOff)));
  }
  lastTotal.current = allRows.length;
  const off = Math.min(offset, maxOff);
  const end = allRows.length - off;
  const view = allRows.slice(Math.max(0, end - budget), end);
  const thumbH = Math.max(1, Math.round((budget * budget) / Math.max(budget, allRows.length)));
  const thumbTop = maxOff === 0 ? 0 : Math.round(((maxOff - off) / maxOff) * (budget - thumbH));
  return (
    <Box flexDirection="column" width={cols} height={rows - 1}>
      <Box paddingX={1} justifyContent="space-between">
        <Box flexShrink={1}>
          <Text bold color={theme.text} wrap="truncate-end">
            # {session.title}
          </Text>
        </Box>
        {off > 0 ? (
          <Text color={theme.warning} wrap="truncate-end">↓ {off} líneas · PgDn / ctrl+g</Text>
        ) : (!narrow || busy) ? (
          <Text color={theme.muted} wrap="truncate-start">{busy ? "● trabajando…" : short}</Text>
        ) : null}
      </Box>
      <Box height={budget + 1} paddingLeft={1}>
        <Box flexDirection="column" flexGrow={1} justifyContent="flex-end" overflow="hidden">
          {view.map((r) => (
            <Box key={r.key} height={1}>{r.node}</Box>
          ))}
        </Box>
        <Box flexDirection="column" width={1}>
          {Array.from({ length: budget }).map((_, k) => (
            <Text key={k} color={k >= thumbTop && k < thumbTop + thumbH ? theme.muted : theme.dim}>
              {maxOff === 0 ? " " : k >= thumbTop && k < thumbTop + thumbH ? "█" : "│"}
            </Text>
          ))}
        </Box>
      </Box>
      {notice ? <Text color={theme.warning}> {notice}</Text> : null}
      <Box marginTop={1} paddingX={1}>
        {promptEl}
      </Box>
      <Box paddingX={1} justifyContent="space-between">
        <Text color={theme.muted} wrap="truncate-end">{narrow ? "tab · pgup/pgdn · /help" : "tab agente · pgup/pgdn scroll · esc interrumpir · /help"}</Text>
        <Text color={theme.muted}>v{VERSION}</Text>
      </Box>
    </Box>
  );
}
