import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { spawnShell, isWin } from "../platform.js";

/**
 * Motor de SesionCode: usa el CLI oficial `claude` (Claude Code) ya autenticado
 * con tu cuenta. No usa API keys ni extrae tokens.
 */

export type AgentMode = "build" | "plan";

export interface RunOptions {
  prompt: string;
  cwd: string;
  model: string;
  agent: AgentMode;
  sessionId?: string; // para continuar con --resume
}

export type EngineEvent =
  | { type: "session"; sessionId: string }
  | { type: "text"; delta: string }
  | { type: "thinking"; delta: string }
  | { type: "tool_start"; id: string; name: string }
  | { type: "tool_input"; id: string; name: string; input: Record<string, any> }
  | { type: "tool_result"; id: string; output: string; isError: boolean }
  | { type: "done"; costUsd?: number; tokens?: number; error?: string }
  | { type: "error"; message: string };

export interface Run {
  stop: () => void;
}

export function runClaude(opts: RunOptions, emit: (e: EngineEvent) => void): Run {
  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--model",
    opts.model,
    "--permission-mode",
    opts.agent === "plan" ? "plan" : "acceptEdits",
  ];
  if (opts.sessionId) args.push("--resume", opts.sessionId);

  let child: ChildProcess;
  try {
    child = spawn("claude", args, { cwd: opts.cwd, stdio: ["pipe", "pipe", "pipe"], shell: spawnShell, windowsHide: true });
    // El prompt va por stdin: evita problemas de comillas/escape en Windows (cmd).
    child.stdin?.on("error", () => {});
    child.stdin?.end(opts.prompt);
  } catch (err: any) {
    emit({ type: "error", message: `No se pudo lanzar 'claude': ${err.message}` });
    return { stop() {} };
  }

  let finished = false;
  let stderr = "";
  const toolNames = new Map<number, { id: string; name: string; json: string }>();
  const idToName = new Map<string, string>();
  const seenInput = new Set<string>();

  child.stderr?.on("data", (d) => (stderr += d.toString()));
  child.on("error", (err) => {
    if (finished) return;
    finished = true;
    emit({
      type: "error",
      message:
        (err as any).code === "ENOENT"
          ? "No se encontró el comando 'claude'. Instala Claude Code e inicia sesión con tu cuenta."
          : err.message,
    });
  });

  const rl = createInterface({ input: child.stdout! });
  rl.on("line", (line) => {
    let o: any;
    try {
      o = JSON.parse(line);
    } catch {
      return;
    }
    if (o.session_id && o.type === "system" && o.subtype === "init") {
      emit({ type: "session", sessionId: o.session_id });
    }
    if (o.type === "stream_event") {
      const ev = o.event;
      if (ev.type === "content_block_start" && ev.content_block?.type === "tool_use") {
        toolNames.set(ev.index, { id: ev.content_block.id, name: ev.content_block.name, json: "" });
        idToName.set(ev.content_block.id, ev.content_block.name);
        emit({ type: "tool_start", id: ev.content_block.id, name: ev.content_block.name });
      } else if (ev.type === "content_block_delta") {
        if (ev.delta.type === "text_delta") emit({ type: "text", delta: ev.delta.text });
        else if (ev.delta.type === "thinking_delta") emit({ type: "thinking", delta: ev.delta.thinking });
        else if (ev.delta.type === "input_json_delta") {
          const t = toolNames.get(ev.index);
          if (t) t.json += ev.delta.partial_json;
        }
      } else if (ev.type === "content_block_stop") {
        const t = toolNames.get(ev.index);
        if (t) {
          let input: Record<string, any> = {};
          try {
            input = t.json ? JSON.parse(t.json) : {};
          } catch {}
          seenInput.add(t.id);
          emit({ type: "tool_input", id: t.id, name: t.name, input });
          toolNames.delete(ev.index);
        }
      }
    } else if (o.type === "user" && Array.isArray(o.message?.content)) {
      for (const c of o.message.content) {
        if (c.type === "tool_result") {
          const out = Array.isArray(c.content)
            ? c.content.map((x: any) => x.text ?? "").join("\n")
            : String(c.content ?? "");
          emit({ type: "tool_result", id: c.tool_use_id, output: out, isError: !!c.is_error });
        }
      }
    } else if (o.type === "result") {
      finished = true;
      emit({
        type: "done",
        costUsd: o.total_cost_usd,
        tokens: (o.usage?.input_tokens ?? 0) + (o.usage?.output_tokens ?? 0) +
          (o.usage?.cache_read_input_tokens ?? 0) + (o.usage?.cache_creation_input_tokens ?? 0),
        error: o.is_error ? String(o.result ?? "error") : undefined,
      });
    }
  });

  child.on("close", (code) => {
    if (finished) return;
    finished = true;
    if (code === 0) emit({ type: "done" });
    else emit({ type: "error", message: stderr.trim() || `claude terminó con código ${code}` });
  });

  return {
    stop() {
      if (!finished) {
        finished = true;
        if (isWin && child.pid) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
        else child.kill("SIGINT");
        emit({ type: "done", error: "interrumpido" });
      }
    },
  };
}

/** Comprueba que Claude Code está disponible y logueado. */
export function checkAuth(): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    const c = spawn("claude", ["auth", "status"], { stdio: ["ignore", "pipe", "pipe"], shell: spawnShell, windowsHide: true });
    let out = "";
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (out += d));
    c.on("error", () => resolve({ ok: false, detail: "claude no instalado" }));
    c.on("close", (code) => resolve({ ok: code === 0, detail: out.trim() }));
  });
}
