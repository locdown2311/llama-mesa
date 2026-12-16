// Estado + persistência abstrata + desfazer por snapshot.
// Toda mutação passa por dispatch(), que registra evento e guarda o
// estado anterior para o Ctrl+Z da mesa inteira.

import { EventLog, EVENT_TYPES } from "./events.js";

export class MemoryAdapter {
  #data = null;
  load() { return this.#data; }
  save(json) { this.#data = json; }
}

export class LocalStorageAdapter {
  constructor(key = "llama-mesa-v1", storage = globalThis.localStorage) {
    this.key = key;
    this.storage = storage;
  }
  load() { try { return this.storage?.getItem(this.key) ?? null; } catch { return null; } }
  save(json) { try { this.storage?.setItem(this.key, json); } catch { /* sem persistência */ } }
}

export class Store {
  constructor(adapter = new MemoryAdapter()) {
    this.adapter = adapter;
    this.mesas = [];
    this.activeId = null;
    this.log = new EventLog();
    this.undoStack = []; // {label, snapshot}
    this.redoStack = [];
    this.marcos = []; // {id,label,mesaId,at,snapshot} — timeline reversível
    this.listeners = new Set();
  }

  get active() { return this.mesas.find((m) => m.id === this.activeId) ?? null; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  #emit() { for (const fn of this.listeners) fn(this); }

  /** Executa uma mutação registrando evento e snapshot para desfazer. */
  dispatch(label, type, mutator, mesaId = this.activeId) {
    const snapshot = structuredClone({ mesas: this.mesas, activeId: this.activeId });
    const result = mutator(this);
    if (result?.ok === false) {
      // Ação barrada (ex.: constituição): registra o bloqueio, sem snapshot.
      this.log.append(EVENT_TYPES.CONSTITUICAO_BARROU, { label, motivo: result.motivo }, mesaId);
      this.#emit();
      return result;
    }
    this.undoStack.push({ label, snapshot });
    this.redoStack = [];
    const ev = this.log.append(type, { label }, mesaId);
    this.marcos.push({ id: ev.id, label, mesaId, at: ev.at,
      snapshot: structuredClone({ mesas: this.mesas, activeId: this.activeId }) });
    this.persist();
    this.#emit();
    return result;
  }

  undo() {
    const last = this.undoStack.pop();
    if (!last) return null;
    this.redoStack.push({ label: last.label,
      snapshot: structuredClone({ mesas: this.mesas, activeId: this.activeId }) });
    this.mesas = last.snapshot.mesas;
    this.activeId = last.snapshot.activeId;
    this.log.append(EVENT_TYPES.DESFAZER, { desfeito: last.label }, this.activeId);
    this.persist();
    this.#emit();
    return last.label;
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push({ label: next.label,
      snapshot: structuredClone({ mesas: this.mesas, activeId: this.activeId }) });
    this.mesas = next.snapshot.mesas;
    this.activeId = next.snapshot.activeId;
    this.log.append(EVENT_TYPES.DESFAZER, { refeito: next.label }, this.activeId);
    this.persist();
    this.#emit();
    return next.label;
  }

  /** Timeline reversível: volta ao estado do marco (desfazível). */
  restoreMarco(marcoId) {
    const marco = this.marcos.find((m) => m.id === marcoId);
    if (!marco) return null;
    this.undoStack.push({ label: `voltar de “${marco.label}”`,
      snapshot: structuredClone({ mesas: this.mesas, activeId: this.activeId }) });
    this.redoStack = [];
    this.mesas = structuredClone(marco.snapshot.mesas);
    this.activeId = marco.snapshot.activeId;
    this.log.append(EVENT_TYPES.RESTAURADA, { label: marco.label }, this.activeId);
    this.persist();
    this.#emit();
    return marco.label;
  }

  persist() { this.adapter.save(this.exportJSON()); }

  exportJSON() {
    return JSON.stringify({
      versao: 1,
      mesas: this.mesas,
      activeId: this.activeId,
      eventos: this.log.toJSON(),
      marcos: this.marcos,
      // Chaves de API NUNCA vão no pacote.
    });
  }

  importJSON(json) {
    const data = typeof json === "string" ? JSON.parse(json) : json;
    if (data.versao !== 1 || !Array.isArray(data.mesas)) throw new Error("Pacote de mesa inválido");
    this.mesas = data.mesas;
    this.activeId = data.activeId ?? data.mesas[0]?.id ?? null;
    this.log = EventLog.fromJSON(data.eventos ?? []);
    this.marcos = data.marcos ?? [];
    this.undoStack = [];
    this.redoStack = [];
    this.#emit();
    return this;
  }

  restore() {
    const saved = this.adapter.load();
    if (!saved) return false;
    try { this.importJSON(saved); return this.mesas.length > 0; } catch { return false; }
  }
}
