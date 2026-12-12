import React from "react";
import { Box, Text } from "ink";
import { theme } from "./theme.js";

// Fuente en minúsculas de 4 filas (como el logo de opencode). ░ = celda sombreada.
const G: Record<string, string[]> = {
  s: ["    ", "█▀▀▀", "▀▀▀█", "▀▀▀▀"],
  e: ["    ", "█▀▀█", "█▀▀▀", "▀▀▀▀"],
  i: ["   ", "▀█▀", "░█░", "▀▀▀"],
  o: ["    ", "█▀▀█", "█░░█", "▀▀▀▀"],
  n: ["    ", "█▀▀▄", "█░░█", "▀░░▀"],
  c: ["    ", "█▀▀▀", "█░░░", "▀▀▀▀"],
  d: ["   █", "█▀▀█", "█░░█", "▀▀▀▀"],
};

const word = (w: string) => [0, 1, 2, 3].map((r) => [...w].map((ch) => G[ch][r]).join(" "));

const LEFT = word("sesion");
const RIGHT = word("code");

/** Pinta una fila: ░ en tono tenue, el resto en el color del bloque. */
function Row({ text, color, bold }: { text: string; color: string; bold?: boolean }) {
  return (
    <Text>
      {[...text].map((c, i) =>
        c === "░" ? (
          <Text key={i} color={theme.dim}>
            █
          </Text>
        ) : (
          <Text key={i} color={color} bold={bold}>
            {c}
          </Text>
        ),
      )}
    </Text>
  );
}

export function Logo({ cols = 100 }: { cols?: number }) {
  if (cols < 30)
    return (
      <Text bold color={theme.text}>
        sesioncode
      </Text>
    );
  if (cols < 62)
    return (
      <Box flexDirection="column" alignItems="center">
        {LEFT.map((l, i) => (
          <Row key={"a" + i} text={l} color={theme.muted} />
        ))}
        {RIGHT.map((l, i) => (
          <Row key={"b" + i} text={l} color={theme.text} bold />
        ))}
      </Box>
    );
  return (
    <Box flexDirection="column" alignItems="center">
      {LEFT.map((l, i) => (
        <Text key={i}>
          <Row text={l} color={theme.muted} />
          <Text>  </Text>
          <Row text={RIGHT[i]} color={theme.text} bold />
        </Text>
      ))}
    </Box>
  );
}
