import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, MemoryAdapter } from "../src/core/store.js";
import { EVENT_TYPES as E } from "../src/core/events.js";
import { createMesa, addCarta, addPostit, setPreco } from "../src/core/mesa.js";
import {
  bifurcarMesa, compararMesas, narrarEvento, raioDeImpacto, reputacao,
  propostaDoAprendiz, digest, resumoMadrugada, deixarCompromisso,
  oficinaNova, avancarImpressao, vigiaDetectaEspaguete, pedidoParaFila,
  saudeDaMesa, arrumarMesa, buscaEspacial, eSe, gastarFicha,
  colocarEmQuarentena, aceitarDaQuarentena, negociar, montarReceita,
  economiaDoMes, sonhar, cartaViraSubmesa, emendarConstituicao,
  aposentarAgente, comandoTerminal,
} from "../src/core/fases.js";

const loja = () => {
  const m = createMesa({
    nome: "Martelo3D",
    resultado: { titulo: "Mini Jesus", legenda: "Mini Jesus impresso em 3D. Perfeito para o Natal da família inteira!", preco: 17.9 },
    constituicao: [
      { id: "a1", texto: "Nunca vender abaixo de R$ 15", regra: { tipo: "preco_minimo", valor: 15 } },
      { id: "a2", texto: "Nunca publicar sem foto" },
    ],
  });
  addCarta(m, { nome: "precos.xlsx", zona: "fontes" });
  addCarta(m, { nome: "foto.jpg", zona: "em-uso" });
  m.agentes = [{ id: "ag1", papel: "Redator", estado: "escrevendo", cracha: "escreve", tarefas: 1200, correcoes: 3 }];
  return m;
};

test("bifurcação é cópia comparável e independente", () => {
  const m = loja();
  const b = bifurcarMesa(m);
  assert.notEqual(b.id, m.id);
  assert.equal(b.origemId, m.id);
  setPreco(b, 16);
  assert.equal(m.resultado.preco, 17.9);
  assert.equal(compararMesas(m, b).length, 2);
  assert.equal(compararMesas(m, b)[1].preco, 16);
});

test("timeline reversível + desfazer/refazer universal", () => {
  const s = new Store(new MemoryAdapter());
  const m = loja();
  s.dispatch("mesa criada", E.MESA_CRIADA, (st) => { st.mesas.push(m); st.activeId = m.id; });
  s.dispatch("preço 16", E.PRECO_ALTERADO, () => setPreco(s.active, 16));
  const marco = s.marcos.at(-1);
  s.dispatch("post-it", E.POSTIT_COLADO, () => addPostit(s.active, "Tom direto"));
  assert.equal(s.active.postits.length, 1);
  s.restoreMarco(marco.id); // volta ao marco do preço
  assert.equal(s.active.postits.length, 0);
  assert.equal(s.active.resultado.preco, 16);
  s.undo(); // desfaz a volta no tempo
  assert.equal(s.active.postits.length, 1);
  s.redo(); // refaz a volta
  assert.equal(s.active.postits.length, 0);
});

test("replay narra eventos em linguagem comum", () => {
  const frase = narrarEvento({ type: E.PRECO_ALTERADO, payload: { label: "preço R$ 16" } });
  assert.match(frase, /preço mudou/i);
});

test("raio de impacto mostra tocadas e barra pela constituição", () => {
  const m = loja();
  const ok = raioDeImpacto(m, { tipo: "preco", valor: 16 });
  assert.equal(ok.ok, true);
  assert.ok(ok.tocadas.some((t) => t.nome === "precos.xlsx"));
  const barrado = raioDeImpacto(m, { tipo: "preco", valor: 12 });
  assert.equal(barrado.ok, false);
  assert.match(barrado.motivo, /constituição/i);
});

test("reputação e proposta do Aprendiz", () => {
  const m = loja();
  const r = reputacao(m.agentes[0]);
  assert.equal(r.experiencia, "veterano");
  assert.match(r.resumo, /1200 tarefas/);
  assert.match(propostaDoAprendiz(m).texto, /Legendas curtas/);
});

test("digest, madrugada e compromisso de amanhã", () => {
  const m = loja();
  m.aprovacao = { id: "ap", pergunta: "Publicar?" };
  m.feitosNoite = ["respondeu 3 pedidos"];
  assert.equal(digest([m]).esperando.length, 1);
  assert.match(resumoMadrugada(m).texto, /Enquanto você dormia/);
  deixarCompromisso(m, "aprovar reembolso");
  assert.equal(m.compromissos[0].quando, "amanhã 9h");
});

test("oficina: fila avança, Vigia pausa, pedido entra", () => {
  const o = oficinaNova();
  pedidoParaFila(o, "Chaveiro Lula ×2");
  assert.equal(o.fila.length, 3);
  assert.equal(avancarImpressao(o, 40).pronta, "Mini Jesus ×3");
  vigiaDetectaEspaguete(o);
  assert.equal(avancarImpressao(o).ok, false);
});

test("saúde, arrumar, busca espacial, e-se e fichas", () => {
  const m = loja();
  m.aprovacao = { id: "ap", pergunta: "Publicar?" };
  assert.equal(saudeDaMesa(m).ok, false);
  assert.equal(arrumarMesa(m).ok, true);
  assert.ok(buscaEspacial(m, "preço").length >= 1);
  assert.match(eSe(m, { preco: 12 }).avisos[0], /constituição/i);
  m.fichas = 1;
  assert.equal(gastarFicha(m, 0.4).ok, true);
  assert.equal(gastarFicha(m, 5).ok, false); // volta ao local
});

test("quarentena dorme agentes e desliga ferramentas; aceitar acorda", () => {
  const m = loja();
  m.ferramentas = [{ id: "f1", nome: "Shopee", ligada: true }];
  colocarEmQuarentena(m);
  assert.equal(m.agentes[0].dormindo, true);
  assert.equal(m.ferramentas[0].ligada, false);
  aceitarDaQuarentena(m);
  assert.equal(m.quarentena, false);
  assert.equal(m.agentes[0].dormindo, false);
});

test("negociação respeita teto e constituição", () => {
  const m = loja();
  assert.equal(negociar(m, { item: "PLA 1kg", pedido: 70, teto: 75 }).ok, true);
  const n = negociar(m, { item: "PLA 1kg", pedido: 89, teto: 75 });
  assert.equal(n.ok, false);
  assert.ok(n.contraproposta <= 75);
});

test("receitas montam mesa; economia presta contas; sonho simula", () => {
  const mesa = montarReceita("loja");
  assert.ok(mesa.agentes.length >= 3);
  assert.equal(mesa.constituicao[0].regra.valor, 15);
  assert.throws(() => montarReceita("nada"), /desconhecida/);
  const eco = economiaDoMes(loja(), 50);
  assert.ok(eco.liquido > eco.vendas);
  assert.match(eco.nota, /estimativa/);
  assert.ok(sonhar(loja()).every((s) => s.simulado));
});

test("submesa herda constituição; emenda exige segurar; aposentadoria ensina", () => {
  const m = loja();
  const sub = cartaViraSubmesa(m, m.cartas[0]);
  assert.equal(sub.mesaMaeId, m.id);
  assert.equal(sub.constituicao.length, 2);
  assert.equal(emendarConstituicao(m, "Nova regra").ok, false);
  assert.equal(emendarConstituicao(m, "Nova regra", { segurou: true }).ok, true);
  const r = aposentarAgente(m, "ag1");
  assert.equal(r.ok, true);
  assert.ok(m.agentes.some((a) => a.papel === "Aprendiz"));
  assert.ok(m.postits.some((p) => /Aprendiz/.test(p.texto)));
});

test("terminal da mesa é simulado e só de leitura", () => {
  assert.match(comandoTerminal("ajuda"), /simulados/);
  assert.match(comandoTerminal("rm -rf /"), /não roda aqui/);
});
