// Ponte front ↔ núcleo.
// No Tauri: comandos Rust via invoke (fonte da verdade: crates/mesa-core).
// No navegador (dev web): espelho TS em src/core/, mesmas regras testadas.
import { invoke } from "@tauri-apps/api/core";

export const noTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Chama um comando Rust se estiver no Tauri; senão retorna null (fallback web). */
export async function rust(comando, args = {}) {
  if (!noTauri()) return null;
  try {
    return await invoke(comando, args);
  } catch (err) {
    console.warn(`[bridge] ${comando} falhou no Rust:`, err);
    throw err;
  }
}
