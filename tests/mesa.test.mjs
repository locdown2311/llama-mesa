import { test } from "node:test";
import assert from "node:assert/strict";
import { createMesa, addCarta, addPostit, setPreco, encurtarLegenda, ajustarAutonomia, resolveSozinha } from "../src/core/mesa.js";

const mesaLoja = () => createMesa({
  nome: "Martelo3D",
  resultado: { titulo: "Mini Jesus", legenda: "Mini Jesus impresso em 3D. Perfeito para o Natal da família inteira!", preco: 17.9 },
  constituicao: [{ id: "art1", texto: "Nunca vender abaixo de R$ 15", regra: { tipo: "preco_minimo", valor: 15 } }],
});

test("constituição barra preço abaixo do mínimo", () => {
  const m = mesaLoja();
  const r = setPreco(m, 12);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /R\$ 15/);
  assert.equal(m.resultado.preco, 17.9); // não mudou
  assert.equal(setPreco(m, 15).ok, true);
  assert.equal(m.resultado.preco, 15);
});

test("adicionar carta e post-it", () => {
  const m = mesaLoja();
  addCarta(m, { tipo: "link", nome: "shopee.com.br/martelo3d" });
  addPostit(m, "Nunca publicar sem foto");
  assert.equal(m.cartas.length, 1);
  assert.equal(m.cartas[0].zona, "fontes");
  assert.equal(m.postits[0].autor, "você");
});

test("autonomia: me pergunta mais/menos, com teto e piso", () => {
  const m = mesaLoja();
  assert.equal(ajustarAutonomia(m, "menos"), 0.75);
  assert.equal(resolveSozinha(m), true);
  assert.equal(ajustarAutonomia(m, "menos"), 1);
  assert.equal(ajustarAutonomia(m, "menos"), 1); // teto
  assert.equal(ajustarAutonomia(m, "mais"), 0.75);
});

test("encurtar legenda mantém a primeira frase", () => {
  const m = mesaLoja();
  assert.equal(encurtarLegenda(m), "Mini Jesus impresso em 3D.");
});
