import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type Part =
  | { kind: "text"; text: string }
  | { kind: "thinking"; text: string }
  | { kind: "tool"; id: string; name: string; input?: Record<string, any>; output?: string; isError?: boolean; done: boolean };

export interface Message {
  role: "user" | "assistant";
  parts: Part[];
  model?: string;
  agent?: string;
  time: number;
  costUsd?: number;
}

export interface Session {
  id: string; // id local
  claudeId?: string; // id de sesión de Claude Code para --resume
  title: string;
  cwd: string;
  created: number;
  updated: number;
  messages: Message[];
}

const DIR = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "sesioncode", "sessions");

function ensure() {
  mkdirSync(DIR, { recursive: true });
}

export function newSession(cwd: string): Session {
  const now = Date.now();
  return { id: `ses_${now.toString(36)}`, title: "Nueva sesión", cwd, created: now, updated: now, messages: [] };
}

export function saveSession(s: Session) {
  ensure();
  s.updated = Date.now();
  writeFileSync(join(DIR, `${s.id}.json`), JSON.stringify(s));
}

export function listSessions(): Session[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        return JSON.parse(readFileSync(join(DIR, f), "utf8")) as Session;
      } catch {
        return null;
      }
    })
    .filter((s): s is Session => !!s)
    .sort((a, b) => b.updated - a.updated);
}

// Configuración (modelo y agente por defecto)
const CFG = join(DIR, "..", "config.json");
export interface Config {
  model: string;
  agent: "build" | "plan";
}
export function loadConfig(): Config {
  try {
    return { model: "sonnet", agent: "build", ...JSON.parse(readFileSync(CFG, "utf8")) };
  } catch {
    return { model: "sonnet", agent: "build" };
  }
}
export function saveConfig(c: Config) {
  ensure();
  writeFileSync(CFG, JSON.stringify(c));
}
