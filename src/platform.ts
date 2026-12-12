import { homedir } from "node:os";
import { join, relative, isAbsolute } from "node:path";

export const isWin = process.platform === "win32";

/** Carpeta de datos: XDG en Linux, %APPDATA% en Windows. */
export function dataDir(): string {
  if (process.env.XDG_DATA_HOME) return process.env.XDG_DATA_HOME;
  if (isWin) return process.env.APPDATA ?? join(homedir(), "AppData", "Roaming");
  return join(homedir(), ".local", "share");
}

/** Ruta relativa al cwd si está dentro; si no, la ruta original. */
export function relPath(p?: string): string {
  if (!p) return "";
  const r = relative(process.cwd(), p);
  return r && !r.startsWith("..") && !isAbsolute(r) ? r : p;
}

/** En Windows `claude` puede ser claude.cmd (npm), que requiere shell. */
export const spawnShell = isWin;
