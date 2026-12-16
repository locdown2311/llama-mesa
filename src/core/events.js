// Log de eventos append-only: toda ação na mesa vira evento.
// Base da timeline, do replay, do rastro e do desfazer (Fase 0).

export const EVENT_TYPES = Object.freeze({
  MESA_CRIADA: "mesa.criada",
  CARTA_ADICIONADA: "carta.adicionada",
  CARTA_MOVIDA: "carta.movida",
  POSTIT_COLADO: "postit.colado",
  PRECO_ALTERADO: "resultado.preco_alterado",
  LEGENDA_ALTERADA: "resultado.legenda_alterada",
  APROVACAO: "aprovacao.resolvida",
  AUTONOMIA: "autonomia.ajustada",
  FERRAMENTA: "ferramenta.usada",
  API_ADICIONADA: "api.adicionada",
  MCP_ADICIONADO: "mcp.adicionado",
  CONSTITUICAO_BARROU: "constituicao.barrou",
  DESFAZER: "mesa.desfazer",
  EXPORTADA: "mesa.exportada",
  BIFURCADA: "mesa.bifurcada",
  RESTAURADA: "mesa.restaurada",
  REPLAY: "mesa.replay",
  IMPACTO: "impacto.confirmado",
  APRENDIZ: "aprendiz.propos",
  SILENCIO: "silencio.alternado",
  COMPROMISSO: "compromisso.deixado",
  OFICINA: "oficina.evento",
  QUARENTENA: "mesa.quarentena",
  NEGOCIACAO: "negociacao.evento",
  RECEITA: "receita.montada",
  SONHO: "mesa.sonhou",
  SUBMESA: "submesa.aberta",
  EMENDA: "constituicao.emendada",
  APOSENTADORIA: "agente.aposentado",
  FICHA: "ficha.gasta",
});

let seq = 0;

export class EventLog {
  #events = [];

  append(type, payload = {}, mesaId = null) {
    const ev = {
      id: ++seq,
      type,
      mesaId,
      at: new Date().toISOString(),
      payload: structuredClone(payload),
    };
    this.#events.push(ev);
    return structuredClone(ev);
  }

  list(mesaId = null) {
    const src = mesaId ? this.#events.filter((e) => e.mesaId === mesaId) : this.#events;
    return structuredClone(src);
  }

  get length() {
    return this.#events.length;
  }

  toJSON() {
    return structuredClone(this.#events);
  }

  static fromJSON(events = []) {
    const log = new EventLog();
    log.#events = structuredClone(events);
    seq = Math.max(seq, ...log.#events.map((e) => e.id), 0);
    return log;
  }
}
