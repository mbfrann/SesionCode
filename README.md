# SesionCode

Agente de código en terminal (estilo opencode) que usa **tu cuenta de Claude** sin API key.

Funciona lanzando el CLI oficial `claude` (Claude Code) en modo `-p --output-format stream-json`,
así que usa el login que ya tienes. No extrae ni reutiliza tokens.

## Requisitos
- Node 20+
- Linux o Windows 10+ (en Windows, usa Windows Terminal o PowerShell)
- Claude Code instalado y con sesión iniciada (`claude`)

## Instalación
```
git clone <url-del-repo> && cd SesionCode
npm install        # instala dependencias y compila (script `prepare`)
npm link           # comando global `sesioncode`
sesioncode
```
Antes, ejecuta `claude` una vez para iniciar sesión con tu cuenta.

## Desarrollo
```
npm run dev        # desarrollo
npm run typecheck
```

## Atajos
Tab: Build/Plan · Esc: interrumpir · Shift+Enter: nueva línea · Ctrl+N: nueva sesión · Ctrl+C: salir
Comandos: /new /sessions /models /agents /clear /help /exit

Sesiones guardadas en `~/.local/share/sesioncode/` (Linux) o `%APPDATA%\sesioncode\` (Windows).
