import { useEffect, useState } from "react";
import { useStdout } from "ink";

/** Tamaño de la terminal que se actualiza al redimensionar (vertical/horizontal). */
export function useSize() {
  const { stdout } = useStdout();
  const read = () => ({ cols: stdout?.columns ?? 100, rows: stdout?.rows ?? 30 });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    stdout?.on("resize", on);
    return () => void stdout?.off("resize", on);
  }, [stdout]);
  return size;
}
