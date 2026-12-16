import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, MemoryAdapter } from "../src/core/store.js";
import { EVENT_TYPES } from "../src/core/events.js";
import { createMesa, addPostit, setPreco } from "../src/core/mesa.js";

function storeComMesa() {
  const s = new Store(new MemoryAdapter());
  const m = createMesa({
    nome: "Martelo3D",
    resultado: { preco: 17.9 },
    constituicao: [{ id: "a1", texto: "Nunca vender abaixo de R$ 15", regra: { tipo: "preco_minimo", valor: 15 } }],
  });
  s.dispatch("mesa criada", EVENT_TYPES.MESA_CRIADA, (st) => { st.mesas.push(m); st.activeId = m.id; });
  return s;
}

test("log de eventos registra cada ação, append-only", () => {
  const s = storeComMesa();
  s.dispatch("post-it", EVENT_TYPES.POSTIT_COLADO, () => addPostit(s.active, "Tom direto"));
  const tipos = s.log.list().map((e) => e.type);
  assert.deepEqual(tipos, [EVENT_TYPES.MESA_CRIADA, EVENT_TYPES.POSTIT_COLADO]);
  s.log.list().push({ type: "forjado" }); // cópia: não altera o log
  assert.equal(s.log.length, 2);
});

test("desfazer restaura o estado anterior e registra o desfazer", () => {
  const s = storeComMesa();
  s.dispatch("post-it", EVENT_TYPES.POSTIT_COLADO, () => addPostit(s.active, "Tom direto"));
  assert.equal(s.active.postits.length, 1);
  assert.equal(s.undo(), "post-it");
  assert.equal(s.active.postits.length, 0);
  assert.equal(s.log.list().at(-1).type, EVENT_TYPES.DESFAZER);
});

test("ação barrada pela constituição não entra no desfazer", () => {
  const s = storeComMesa();
  const antes = s.undoStack.length;
  const r = s.dispatch("preço R$ 12", EVENT_TYPES.PRECO_ALTERADO, () => setPreco(s.active, 12));
  assert.equal(r.ok, false);
  assert.equal(s.undoStack.length, antes);
  assert.equal(s.log.list().at(-1).type, EVENT_TYPES.CONSTITUICAO_BARROU);
});

test("exportar/importar mesa (serialização) sem perder estado nem eventos", () => {
  const s = storeComMesa();
  s.dispatch("post-it", EVENT_TYPES.POSTIT_COLADO, () => addPostit(s.active, "Preço mínimo R$ 15"));
  const json = s.exportJSON();
  assert.ok(!/api[_-]?key|chave/i.test(json)); // chaves nunca no pacote
  const s2 = new Store(new MemoryAdapter()).importJSON(json);
  assert.equal(s2.active.nome, "Martelo3D");
  assert.equal(s2.active.postits.length, 1);
  assert.equal(s2.log.length, s.log.length);
  assert.throws(() => s2.importJSON('{"versao":99}'), /inválido/);
});

test("persistência pelo adapter restaura a mesa", () => {
  const adapter = new MemoryAdapter();
  const s = new Store(adapter);
  const m = createMesa({ nome: "Código" });
  s.dispatch("mesa", EVENT_TYPES.MESA_CRIADA, (st) => { st.mesas.push(m); st.activeId = m.id; });
  const s2 = new Store(adapter);
  assert.equal(s2.restore(), true);
  assert.equal(s2.active.nome, "Código");
});
