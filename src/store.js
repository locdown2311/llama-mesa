// Store reativa (Vue) sobre o espelho TS do núcleo.
// No Tauri, ações críticas também passam pelo Rust via bridge (ver App.vue).
import { reactive, computed } from "vue";
import { Store, LocalStorageAdapter } from "./core/store.js";
import { EVENT_TYPES as E } from "./core/events.js";
import { createMesa, addCarta, addPostit } from "./core/mesa.js";
import * as F from "./core/fases.js";

export const core = new Store(new LocalStorageAdapter());

function seed() {
  const loja = createMesa({
    nome: "Martelo3D · Natal", autonomia: 0.5,
    resultado: { titulo: "Mini Jesus", legenda: "Mini Jesus impresso em 3D. Perfeito para o Natal da família inteira!", preco: 17.9 },
    constituicao: [
      { id: "a1", texto: "Nunca vender abaixo de R$ 15", regra: { tipo: "preco_minimo", valor: 15 } },
      { id: "a2", texto: "Nunca publicar sem foto" },
      { id: "a3", texto: "Cliente sempre respondido em 1h" },
    ],
  });
  loja.agentes = [
    { id: "ag1", papel: "Pesquisador", estado: "lendo 3 fontes", cracha: "só ler", tarefas: 42, correcoes: 3 },
    { id: "ag2", papel: "Redator", estado: "escrevendo", cracha: "escreve no resultado", tarefas: 1200, correcoes: 18 },
    { id: "ag3", papel: "Revisor", estado: "aguardando", cracha: "pede aprovação", tarefas: 87, correcoes: 1 },
    { id: "ag7", papel: "Aprendiz", estado: "observando você", cracha: "pede aprovação", tarefas: 4, correcoes: 0 },
  ];
  addCarta(loja, { nome: "posts/novembro.md", detalhe: "em uso", zona: "em-uso" });
  addCarta(loja, { nome: "foto-mini-jesus.jpg", detalhe: "em uso", zona: "em-uso" });
  addCarta(loja, { nome: "precos.xlsx", detalhe: "fonte" });
  addCarta(loja, { nome: "Campanha de Natal", detalhe: "carta que vira submesa (zoom)", zona: "em-uso" });
  addPostit(loja, "Preço mínimo R$ 15", "você, ontem");
  addPostit(loja, "Tom direto, sem “imperdível”", "a mesa aprendeu");
  loja.aprovacao = { id: "ap1", pergunta: "Publicar 3 posts hoje às 19h?", detalhe: "Mini Jesus, renas e cortadores." };
  loja.custoHoje = 0.4; loja.fichas = 19.6; loja.vendasMes = 800; loja.horasEconomizadas = 12;
  loja.ferramentas = [
    { id: "f1", nome: "Shopee", cracha: "pede aprovação", ligada: true },
    { id: "f2", nome: "Planilhas", cracha: "ler e escrever", ligada: true },
  ];

  const codigo = createMesa({ nome: "Código · llama-studio", autonomia: 0.25,
    resultado: { titulo: "src/entender.rs", legenda: "Sugestões do “Entendi assim” só quando ajudam.", preco: null },
    constituicao: [{ id: "c1", texto: "Nunca aplicar sem testes verdes" }] });
  codigo.agentes = [
    { id: "ag4", papel: "Implementador", estado: "propôs mudança", cracha: "escreve em cópia isolada", tarefas: 63, correcoes: 5 },
    { id: "ag5", papel: "Testador", estado: "42/42 verdes", cracha: "roda testes", tarefas: 210, correcoes: 0 },
  ];
  addCarta(codigo, { nome: "src/entender.rs", detalhe: "em uso", zona: "em-uso" });
  codigo.aprovacao = { id: "ap2", pergunta: "Aplicar e rodar os testes?", detalhe: "3 arquivos, +48 −12." };
  codigo.fichas = 20;

  const robo = createMesa({ nome: "Robô da madrugada", autonomia: 1,
    resultado: { titulo: "Enquanto você dormia", legenda: "3 pedidos respondidos, 1 esperando você.", preco: null } });
  robo.agentes = [{ id: "ag6", papel: "Guardião da loja", estado: "acorda às 23h", cracha: "responde clientes", tarefas: 340, correcoes: 2 }];
  robo.feitosNoite = ["respondeu 3 pedidos", "separou 2 encomendas", "avisou filamento baixo"];
  robo.aprovacao = { id: "ap3", pergunta: "Reembolsar R$ 17,90?", detalhe: "Cliente recebeu peça trincada." };
  robo.fichas = 20;

  const oficina = createMesa({ nome: "Oficina Martelo3D", autonomia: 0.75,
    resultado: { titulo: "Fila de impressão", legenda: "Mini Jesus ×3 imprimindo (simulado).", preco: null } });
  oficina.oficina = F.oficinaNova();
  oficina.agentes = [
    { id: "ag8", papel: "Fatiador", estado: "preparou 2 peças", cracha: "só preparar", tarefas: 150, correcoes: 4 },
    { id: "ag9", papel: "Vigia", estado: "olhando a câmera (simulado)", cracha: "pode pausar", tarefas: 90, correcoes: 0 },
    { id: "ag10", papel: "Estoque", estado: "PLA preto: 180g", cracha: "só ler", tarefas: 30, correcoes: 0 },
  ];
  oficina.fichas = 20;

  const tycoon = createMesa({ nome: "Tycoon com Bruno", autonomia: 0.5,
    resultado: { titulo: "Martelo3D Tycoon", legenda: "Atualização pronta. Bruno já selou; falta você.", preco: null } });
  tycoon.agentes = [
    { id: "ag11", papel: "Implementador (seu)", estado: "terminou a caixa surpresa", cracha: "escreve em cópia", tarefas: 55, correcoes: 2 },
    { id: "ag12", papel: "Revisor (do Bruno)", estado: "aprovou", cracha: "só ler", tarefas: 40, correcoes: 0 },
  ];
  tycoon.presenca = "Bruno está na mesa agora (presença simulada) — ele só vê o que está sobre a mesa.";
  tycoon.aprovacao = { id: "ap4", pergunta: "Publicar atualização? Precisa dos dois selos.", detalhe: "Selo do Bruno: ✓ · Seu selo: falta", doisSelos: true };
  addCarta(tycoon, { nome: "GDD v3.0", detalhe: "em uso", zona: "em-uso" });
  tycoon.fichas = 20;

  core.mesas = [loja, codigo, robo, oficina, tycoon];
  core.activeId = loja.id;
  core.dispatch("mesas de exemplo criadas", E.MESA_CRIADA, () => {}, loja.id);
  core.persist();
}
if (!core.restore() || !core.mesas.length) seed();

// Versão reativa: qualquer dispatch/undo incrementa e a UI recalcula.
export const ui = reactive({
  versao: 0,
  vista: null, // null | "familia" | "celular"
  silencio: false,
  blocoSel: null,
  toast: null,
});
core.subscribe(() => ui.versao++);

export const mesas = computed(() => (ui.versao, core.mesas));
export const mesa = computed(() => (ui.versao, core.active));
export const marcos = computed(() =>
  (ui.versao, core.marcos.filter((x) => x.mesaId === core.activeId).slice(-8)));

export function toast(msg, desfazer = true) {
  ui.toast = { msg, desfazer };
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (ui.toast = null), 7000);
}
export const brl = (v) => (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
