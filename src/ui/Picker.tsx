import React, { useState } from "react";
import { Box, Text, useInput } from "ink";
import { theme } from "./theme.js";

export interface Item {
  id: string;
  label: string;
  hint?: string;
}

/** Selector modal (modelos, agentes, sesiones). */
export function Picker({
  title,
  items,
  current,
  onPick,
  onCancel,
  width = 70,
}: {
  width?: number;
  title: string;
  items: Item[];
  current?: string;
  onPick: (id: string) => void;
  onCancel: () => void;
}) {
  const [i, setI] = useState(Math.max(0, items.findIndex((x) => x.id === current)));
  useInput((_, key) => {
    if (key.escape) return onCancel();
    if (key.upArrow) setI((n) => Math.max(0, n - 1));
    if (key.downArrow) setI((n) => Math.min(items.length - 1, n + 1));
    if (key.return && items[i]) onPick(items[i].id);
  });
  const start = Math.max(0, Math.min(i - 5, items.length - 10));
  const view = items.slice(start, start + 10);
  return (
    <Box flexDirection="column" borderStyle="round" borderColor={theme.primary} paddingX={1} paddingY={0} width={width}>
      <Text bold>{title}</Text>
      <Text color={theme.muted}>↑↓ mover · enter elegir · esc cancelar</Text>
      <Box flexDirection="column" marginTop={1}>
        {items.length === 0 && <Text color={theme.muted}>(vacío)</Text>}
        {view.map((x, k) => {
          const idx = start + k;
          return (
            <Text key={x.id} color={idx === i ? theme.primary : theme.text} wrap="truncate-end">
              {idx === i ? "› " : "  "}
              {x.label}
              {x.id === current ? " ●" : ""}
              {x.hint ? <Text color={theme.muted}>  {x.hint}</Text> : null}
            </Text>
          );
        })}
      </Box>
    </Box>
  );
}
