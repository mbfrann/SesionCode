// Paleta inspirada en el tema oscuro por defecto de opencode.
export const theme = {
  text: "#eeeeee",
  muted: "#808080",
  dim: "#484848",
  primary: "#fab283", // naranja suave (acento build)
  secondary: "#5c9cf5", // azul
  accent: "#9d7cd8", // morado (acento plan)
  success: "#7fd88f",
  error: "#e06c75",
  warning: "#f5a742",
  border: "#484848",
  panel: "#1a1a1a",
};

export const MODELS = [
  { id: "sonnet", label: "Claude Sonnet", provider: "Anthropic" },
  { id: "opus", label: "Claude Opus", provider: "Anthropic" },
  { id: "haiku", label: "Claude Haiku", provider: "Anthropic" },
];

export const AGENTS = [
  { id: "build", label: "Build", desc: "Agente por defecto, edita archivos y ejecuta comandos" },
  { id: "plan", label: "Plan", desc: "Solo lectura: analiza y propone un plan sin modificar nada" },
] as const;

export const COMMANDS = [
  { name: "/new", desc: "Nueva sesión" },
  { name: "/sessions", desc: "Lista y cambia de sesión" },
  { name: "/models", desc: "Cambiar de modelo" },
  { name: "/agents", desc: "Cambiar de agente (build / plan)" },
  { name: "/clear", desc: "Limpiar la pantalla de la sesión" },
  { name: "/help", desc: "Mostrar ayuda y atajos" },
  { name: "/exit", desc: "Salir de SesionCode" },
];
