<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import Agentes from "./components/Agentes.vue";
import Cartas from "./components/Cartas.vue";
import Resultado from "./components/Resultado.vue";
import Aprovacao from "./components/Aprovacao.vue";
import PostIts from "./components/PostIts.vue";
import Timeline from "./components/Timeline.vue";
import Folha from "./components/Folha.vue";
import { core, ui, mesas, mesa, marcos, toast, brl } from "./store.js";
import { EVENT_TYPES as E } from "./core/events.js";
import { createMesa, addCarta, addPostit, setPreco, encurtarLegenda, ajustarAutonomia, resolverAprovacao } from "./core/mesa.js";
import * as F from "./core/fases.js";
import { rust, noTauri } from "./bridge.js";

const folha = ref(null); // {titulo, tipo, dados}
const abrir = (titulo, tipo, dados = {}) => (folha.value = { titulo, tipo, dados });
const fechar = () => { folha.value = null; clearInterval(replayTimer); };
const fala = ref("");
const saude = computed(() => (ui.versao, F.saudeDaMesa(mesa.value)));
const apiCfg = () => { try { return JSON.parse(localStorage.getItem("llama-mesa-api") || "null"); } catch { return null; } };
const temAPI = ref(!!apiCfg());
let replayTimer = null;

/* ---------- ações básicas ---------- */
function trocarMesa(id) { core.activeId = id; ui.blocoSel = null; ui.vista = null; core.persist(); ui.versao++; }
function resolver(aceito) {
  core.dispatch(aceito ? "aprovação: sim" : "aprovação: não", E.APROVACAO,
    () => resolverAprovacao(mesa.value, aceito));
  ui.vista = null;
  toast(aceito ? "Feito." : "Recusado, nada foi feito.");
}
function desfazer() { const l = core.undo(); if (l) toast(`Desfeito: ${l}.`, false); }
function refazer() { const l = core.redo(); if (l) toast(`Refeito: ${l}.`, false); }
function voltarMarco(x) {
  const label = core.restoreMarco(x.id);
  if (label) toast(`Voltamos ao marco “${label}”. Desfazer volta para o agora.`);
}
function clicarCarta(carta) {
  if (carta.tipo === "editor") return abrir("✏️ Carta-editor", "editor", { texto: mesa.value.resultado.legenda });
  if (carta.tipo === "terminal") return abrir("⌨️ Carta-terminal", "terminal", { cmd: "", res: "" });
  const sub = F.cartaViraSubmesa(mesa.value, carta);
  core.dispatch(`zoom em ${carta.nome}`, E.SUBMESA, (s) => { s.mesas.push(sub); s.activeId = sub.id; });
  toast("Você deu zoom: a carta virou mesa. Post-its da mesa-mãe valem aqui.");
}
function reputacaoAgente(agente) {
  abrir(`${agente.papel}`, "reputacao", { r: F.reputacao(agente) });
  rust("reputacao_cmd", { agenteId: agente.id }).catch(() => {});
}
function oficinaAcao(acao) {
  const o = () => mesa.value.oficina;
  if (acao === "avancar") {
    const r = core.dispatch("impressão avançou (simulado)", E.OFICINA, () => F.avancarImpressao(o(), 10));
    toast(r.pronta ? `Peça pronta para embalar: ${r.pronta}` : r.ok ? `Imprimindo: ${r.progresso}%` : r.motivo, r.ok);
  } else if (acao === "vigia") {
    const r = core.dispatch("Vigia pausou (espaguete)", E.OFICINA, () => F.vigiaDetectaEspaguete(o()));
    toast(r.motivo);
  } else if (acao === "pedido") {
    core.dispatch("pedido da loja entrou na fila", E.OFICINA, () => F.pedidoParaFila(o(), "Chaveiro Album Blond ×2"));
    toast("Pedido na fila da oficina.");
  } else if (acao === "retomar") {
    core.dispatch("impressão retomada", E.OFICINA, () => { o().pausada = false; });
    toast("Impressão retomada.");
  }
}

/* ---------- menu / features ---------- */
function menu() { abrir("Menu da mesa", "menu"); }
const FEATURES = {
  replay() {
    const evs = core.log.list(core.activeId);
    if (!evs.length) return toast("Nada para rever ainda.", false);
    abrir("▶ Rever como foi feito", "replay", { evs, i: 0, pausado: false });
    clearInterval(replayTimer);
    replayTimer = setInterval(() => {
      const d = folha.value?.dados;
      if (d && !d.pausado && d.i < d.evs.length - 1) d.i++;
    }, 1400);
    core.log.append(E.REPLAY, { label: "replay assistido" }, core.activeId);
  },
  bifurcar() {
    const original = mesa.value;
    const copia = F.bifurcarMesa(original);
    core.dispatch("mesa bifurcada", E.BIFURCADA, (s) => { s.mesas.push(copia); });
    rust("bifurcar").catch(() => {});
    abrir("Dois futuros", "comparar", { original, copia, linhas: F.compararMesas(original, copia) });
  },
  impacto() {
    const r = F.raioDeImpacto(mesa.value, { tipo: "publicar" });
    abrir("Raio de impacto — antes de fazer", "impacto", { r });
  },
  aprendiz() { abrir("🌱 O Aprendiz observou", "aprendiz", { p: F.propostaDoAprendiz(mesa.value) }); },
  desfazer() { fechar(); desfazer(); },
  refazer() { fechar(); refazer(); },
  madrugada() {
    const robo = core.mesas.find((x) => /madrugada/i.test(x.nome)) || mesa.value;
    abrir(`🌙 ${robo.nome}`, "madrugada", { robo, r: F.resumoMadrugada(robo) });
  },
  silencio() {
    ui.silencio = !ui.silencio;
    core.log.append(E.SILENCIO, { label: ui.silencio ? "silêncio ligado" : "silêncio desligado" }, core.activeId);
    fechar();
    const d = F.digest(core.mesas);
    toast(ui.silencio ? `🔕 Não te interrompo. ${d.texto} — resumo às 18h.` : "Silêncio desligado.", false);
  },
  amanha() { abrir("🗓 Mesa de amanhã", "amanha", { texto: "" }); },
  celular() { ui.vista = "celular"; fechar(); },
  familia() { ui.vista = "familia"; fechar(); },
  saude() { abrir("Saúde da mesa", "saude", { s: F.saudeDaMesa(mesa.value) }); },
  busca() { abrir("Onde está…?", "busca", { termo: "", achados: null }); },
  ese() { abrir("E se…? (cópia fantasma)", "ese", { preco: "", res: null }); },
  fichas() { abrir("🪙 Orçamento em fichas", "fichas"); },
  empacotar() {
    const blob = new Blob([core.exportJSON()], { type: "application/json" });
    Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "mesa-viva.json" }).click();
    core.log.append(E.EXPORTADA, { label: "mesa empacotada" }, core.activeId);
    fechar(); toast("Mesa empacotada. Chaves NUNCA vão dentro.", false);
  },
  importar() { abrir("Receber mesa", "importar", { json: "" }); },
  negociar() { abrir("Negociar filamento", "negociar", { res: null }); },
  receitas() { abrir("Receitas de mesa", "receitas"); },
  economia() { abrir("💰 Economia do mês", "economia", { hora: 50 }); },
  sonhar() { abrir("🌙 A mesa sonhou", "sonhar", { sonhos: F.sonhar(mesa.value) }); },
  aposentar() {
    const veterano = mesa.value.agentes.reduce((a, b) => ((b.tarefas || 0) > (a?.tarefas || 0) ? b : a), null);
    if (!veterano) return toast("Sem agente para aposentar.", false);
    abrir("🎓 Aposentar e ensinar", "aposentar", { veterano });
  },
  editor() { abrir("✏️ Carta-editor", "editor", { texto: mesa.value.resultado.legenda }); },
  terminal() { abrir("⌨️ Carta-terminal", "terminal", { cmd: "", res: "" }); },
  bastidor() { abrir("Bastidor", "bastidor", { cfg: apiCfg() }); },
  escudo() { abrir("🛡 Constituição", "escudo"); },
  adicionar() { abrir("Adicionar à mesa", "adicionar"); },
  api() { const c = apiCfg(); abrir("API nova (OpenAI-compatível)", "api",
    { baseUrl: c?.baseUrl || "", model: c?.model || "", key: "", msg: "" }); },
  mcp() { abrir("Ferramenta MCP", "mcp", { entrada: "", quarentena: null }); },
  regra() { abrir("Regra / configuração", "regra", { texto: "", segurar: false }); },
  skill() { abrir("Skill (carta-livro)", "skill", { nome: "" }); },
  novaMesa() { abrir("Nova mesa", "nova-mesa"); },
};

/* ---------- ações das folhas ---------- */
function ficarCom(i) {
  const { original, copia } = folha.value.dados;
  const ficar = i === 0 ? original : copia;
  const sair = i === 0 ? copia : original;
  core.dispatch(`ficou com ${ficar.nome}`, E.BIFURCADA, (s) => {
    s.mesas = s.mesas.filter((x) => x.id !== sair.id); s.activeId = ficar.id;
  });
  fechar(); toast(`Ficamos com “${ficar.nome}”.`);
}
function executarImpacto() {
  core.dispatch("publicado (impacto confirmado)", E.IMPACTO, () => resolverAprovacao(mesa.value, true));
  fechar(); toast("Publicado. Desfazer continua valendo.");
}
function aceitarAprendiz() {
  const p = folha.value.dados.p;
  core.dispatch("Aprendiz: regra aprovada", E.APRENDIZ,
    () => addPostit(mesa.value, p.texto, "Aprendiz, aprovado por você"));
  fechar(); toast("Regra colada.");
}
function deixarCompromisso() {
  const texto = folha.value.dados.texto.trim(); if (!texto) return;
  core.dispatch("compromisso para amanhã", E.COMPROMISSO, () => F.deixarCompromisso(mesa.value, texto));
  fechar(); toast("Carta deixada no futuro.");
}
function arrumar() {
  core.dispatch("mesa arrumada", E.CARTA_MOVIDA, () => F.arrumarMesa(mesa.value));
  fechar(); toast("Mesa arrumada: cartas agrupadas por zona.");
}
function buscar() {
  folha.value.dados.achados = F.buscaEspacial(mesa.value, folha.value.dados.termo);
}
function simularEse() {
  folha.value.dados.res = F.eSe(mesa.value,
    { preco: parseFloat(String(folha.value.dados.preco).replace(",", ".")) });
}
function gastarFicha() {
  const r = core.dispatch("ficha gasta na nuvem", E.FICHA, () => F.gastarFicha(mesa.value, 0.4));
  fechar(); toast(r.ok ? `Revisor trabalhou na nuvem. Restam ${brl(r.fichas)}.` : r.motivo, r.ok);
}
function porFichas() {
  core.dispatch("fichas colocadas", E.FICHA, () => { mesa.value.fichas = (mesa.value.fichas ?? 20) + 10; });
  fechar(); toast("Fichas na mesa.");
}
function importarMesa() {
  try {
    const data = JSON.parse(folha.value.dados.json);
    const recebidas = (data.mesas || []).map((m) => F.colocarEmQuarentena(m));
    if (!recebidas.length) throw new Error("sem mesas");
    core.dispatch("mesa recebida em quarentena", E.QUARENTENA, (s) => {
      s.mesas.push(...recebidas); s.activeId = recebidas[0].id;
    });
    abrir("🛡 Mesa em quarentena", "quarentena");
  } catch { toast("Pacote inválido.", false); }
}
function quarentenaAcao(acao) {
  const m = mesa.value;
  if (acao === "aceitar") {
    core.dispatch("mesa aceita da quarentena", E.QUARENTENA, () => F.aceitarDaQuarentena(m));
    fechar(); toast("Mesa acordou.");
  } else if (acao === "sem-cartas") {
    core.dispatch("mesa aceita sem cartas", E.QUARENTENA, () => F.aceitarDaQuarentena(m, { cartas: false }));
    fechar(); toast("Mesa acordou, sem as cartas.");
  } else {
    core.dispatch("mesa recusada", E.QUARENTENA, (s) => {
      s.mesas = s.mesas.filter((x) => x.id !== m.id); s.activeId = s.mesas[0]?.id;
    });
    fechar(); toast("Mesa descartada.", false);
  }
}
function negociarAgora() {
  const r = F.negociar(mesa.value, { item: "PLA 1kg", pedido: 89, teto: 75 });
  core.log.append(E.NEGOCIACAO, { label: "negociação de filamento" }, core.activeId);
  rust("negociar_cmd", { item: "PLA 1kg", pedido: 89, teto: 75 }).catch(() => {});
  folha.value.dados.res = r;
}
function fecharNegociacao() {
  core.dispatch("filamento fechado a R$ 75", E.NEGOCIACAO, () =>
    addCarta(mesa.value, { nome: "PLA 1kg — pedido", detalhe: "fechado a R$ 75 (simulado)" }));
  fechar(); toast("Fechado dentro da sua regra.");
}
function montarReceita(chave) {
  const nova = F.montarReceita(chave);
  core.dispatch(`receita ${nova.nome}`, E.RECEITA, (s) => { s.mesas.push(nova); s.activeId = nova.id; });
  fechar(); toast(`${nova.nome} montada e pronta.`);
}
function sonhoAcao(s) {
  core.dispatch("sonho virou compromisso", E.SONHO, () => F.deixarCompromisso(mesa.value, s.acao));
  fechar(); toast("Preparação deixada na mesa de amanhã.");
}
function aposentarAgora() {
  const v = folha.value.dados.veterano;
  core.dispatch(`${v.papel} aposentado, ensinou o Aprendiz`, E.APOSENTADORIA,
    () => F.aposentarAgente(mesa.value, v.id));
  fechar(); toast("Conhecimento virou post-it. Nada se perdeu.");
}
function salvarEditor() {
  const texto = folha.value.dados.texto;
  core.dispatch("carta-editor salva", E.LEGENDA_ALTERADA, () => { mesa.value.resultado.legenda = texto; });
  fechar(); toast("Texto salvo no resultado.");
}
function rodarTerminal() {
  folha.value.dados.res = F.comandoTerminal(folha.value.dados.cmd);
}
function mesaVazia() {
  const nova = createMesa({ nome: "Nova mesa",
    resultado: { titulo: "O que você quer fazer?", legenda: "Solte uma pasta, um link ou fale com a mesa." } });
  nova.fichas = 20;
  core.dispatch("mesa criada", E.MESA_CRIADA, (s) => { s.mesas.push(nova); s.activeId = nova.id; });
  fechar(); toast("Mesa nova, vazia e pronta.");
}
let segurarTimer = null;
function segurarInicio() {
  segurarTimer = setTimeout(() => {
    const texto = folha.value.dados.texto.trim(); if (!texto) return;
    const r = core.dispatch("constituição emendada", E.EMENDA,
      () => F.emendarConstituicao(mesa.value, texto, { segurou: true }));
    if (r.ok) { fechar(); toast("Artigo novo na constituição."); }
  }, 1000);
}
const segurarFim = () => clearTimeout(segurarTimer);
function regraDestino(dest) {
  const texto = folha.value.dados.texto.trim(); if (!texto) return;
  if (dest === "postit") {
    core.dispatch("post-it colado", E.POSTIT_COLADO, () => addPostit(mesa.value, texto));
    fechar(); toast("Regra colada.");
  } else if (dest === "bastidor") FEATURES.bastidor();
  else folha.value.dados.segurar = true;
}
function colocarSkill() {
  const nome = folha.value.dados.nome.trim() || "Skill";
  core.dispatch(`skill ${nome}`, E.CARTA_ADICIONADA,
    () => addCarta(mesa.value, { tipo: "skill", nome, detalhe: "manual da mesa" }));
  fechar(); toast("Skill na mesa.");
}

/* ---------- API real / MCP real ---------- */
async function testarAPI() {
  const d = folha.value.dados;
  d.msg = "Testando…";
  try {
    const viaRust = await rust("api_testar", { baseUrl: d.baseUrl, chave: d.key || "" })
      .catch((e) => { throw new Error(String(e)); });
    if (viaRust !== null) { d.msg = "Conexão real ok — endpoint respondeu (via Rust, sem CORS)."; return; }
    const r = await fetch(`${d.baseUrl.replace(/\/$/, "")}/models`,
      { headers: d.key ? { authorization: `Bearer ${d.key}` } : {} });
    d.msg = r.ok ? "Conexão real ok — endpoint respondeu."
      : `Endpoint respondeu HTTP ${r.status}. Confira URL/chave.`;
  } catch (err) {
    d.msg = `Sem resposta (${err.message}). Confira base URL, modelo e chave.`;
  }
}
function salvarAPI() {
  const d = folha.value.dados;
  if (!d.baseUrl.trim() || !d.model.trim()) return toast("Preencha base URL e modelo.", false);
  localStorage.setItem("llama-mesa-api",
    JSON.stringify({ baseUrl: d.baseUrl.trim(), model: d.model.trim(), key: d.key.trim() }));
  temAPI.value = true;
  core.dispatch(`API ${d.model} ligada (real)`, E.API_ADICIONADA, () => {});
  fechar(); toast("API real ligada: fale com a mesa e ela responde de verdade.");
}
function desligarAPI() {
  localStorage.removeItem("llama-mesa-api"); temAPI.value = false;
  fechar(); toast("API desligada. Voltamos aos comandos locais.", false);
}
async function verMCP() {
  const entrada = folha.value.dados.entrada.trim() || "MCP";
  let ferramentas = null, real = false;
  if (/^https?:\/\//.test(entrada)) {
    try {
      const r = await fetch(entrada, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      });
      const data = await r.json();
      ferramentas = (data.result?.tools || []).map((t) => t.name);
      real = ferramentas.length > 0;
    } catch { /* simulado rotulado */ }
  }
  folha.value.dados.quarentena = {
    nome: real ? new URL(entrada).hostname : entrada, real, ferramentas,
  };
}
function ligarMCP(cracha) {
  const q = folha.value.dados.quarentena;
  core.dispatch(`MCP ${q.nome} na prateleira`, E.MCP_ADICIONADO, () =>
    mesa.value.ferramentas.push({ id: `f-${Date.now()}`, nome: q.nome, cracha, ligada: true, real: q.real }));
  fechar(); toast(`${q.nome} na prateleira (${q.real ? "real" : "simulado"}), crachá “${cracha}”.`);
}
async function falarComAPI(texto) {
  const cfg = apiCfg();
  toast("Perguntando à API real…", false);
  const sistema = `Você é a mesa "${mesa.value.nome}". Responda curto, em pt-BR. Post-its: ${mesa.value.postits.map((p) => p.texto).join("; ")}`;
  try {
    const viaRust = await rust("api_chat", {
      baseUrl: cfg.baseUrl, chave: cfg.key || "", modelo: cfg.model, sistema, texto,
    }).catch((e) => { throw new Error(String(e)); });
    if (viaRust !== null) {
      core.dispatch("resposta da API real", E.FERRAMENTA, () =>
        addCarta(mesa.value, { tipo: "link", nome: `API ${cfg.model}`, detalhe: String(viaRust).slice(0, 90) }));
      abrir("Resposta da API (real)", "resposta-api", { resposta: String(viaRust) });
      return;
    }
    const resp = await fetch(`${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json",
        ...(cfg.key ? { authorization: `Bearer ${cfg.key}` } : {}) },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: "system", content: sistema },
          { role: "user", content: texto },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const resposta = data.choices?.[0]?.message?.content || "(sem resposta)";
    core.dispatch("resposta da API real", E.FERRAMENTA, () =>
      addCarta(mesa.value, { tipo: "link", nome: `API ${cfg.model}`, detalhe: resposta.slice(0, 90) }));
    abrir("Resposta da API (real)", "resposta-api", { resposta });
  } catch (err) {
    toast(`API não respondeu (${err.message}). Nada foi feito; comandos locais seguem valendo.`, false);
  }
}

/* ---------- falar com a mesa ---------- */
async function comando() {
  const texto = fala.value.trim(); if (!texto) return;
  fala.value = "";
  const m = mesa.value, t = texto.toLowerCase();
  const preco = t.match(/pre[çc]o\s*(?:para\s*)?r?\$?\s*([\d.,]+)/);
  if (/encurt/.test(t)) {
    core.dispatch("legenda encurtada", E.LEGENDA_ALTERADA, () => encurtarLegenda(m));
    toast("Legenda encurtada.");
  } else if (preco && /pre[çc]o/.test(t)) {
    const valor = parseFloat(preco[1].replace(",", "."));
    const impacto = F.raioDeImpacto(m, { tipo: "preco", valor });
    if (!impacto.ok) return toast(`🛡 ${impacto.motivo}`, false);
    const r = core.dispatch(`preço ${brl(valor)}`, E.PRECO_ALTERADO, () => setPreco(m, valor));
    rust("set_preco", { valor }).catch(() => {}); // Rust barra também, se no Tauri
    toast(r.ok ? `Preço agora é ${brl(valor)}.` : `🛡 ${r.motivo}`, r.ok);
  } else if (/publica/.test(t)) FEATURES.impacto();
  else if (/me pergunta (mais|menos)/.test(t)) {
    const dir = t.includes("menos") ? "menos" : "mais";
    core.dispatch(`autonomia: pergunta ${dir}`, E.AUTONOMIA, () => ajustarAutonomia(m, dir));
    rust("ajustar_autonomia", { direcao: dir }).catch(() => {});
    toast(dir === "menos" ? "Beleza, resolvo mais sozinha." : "Beleza, pergunto mais.");
  } else if (/^(nova regra|regra):/.test(t)) {
    const regra = texto.replace(/^[^:]+:\s*/, "");
    core.dispatch("post-it colado", E.POSTIT_COLADO, () => addPostit(m, regra));
    toast("Regra colada na mesa.");
  } else if (/bifurca/.test(t)) FEATURES.bifurcar();
  else if (/rever|replay/.test(t)) FEATURES.replay();
  else if (/sonha/.test(t)) FEATURES.sonhar();
  else if (/adiciona.*api|nova api/.test(t)) FEATURES.api();
  else if (/mcp/.test(t)) FEATURES.mcp();
  else if (apiCfg()) await falarComAPI(texto);
  else toast("Anotado. Comandos locais: encurta, preço 16, publica, nova regra: …, bifurca, rever, sonha — ou ligue uma API em +Adicionar.", false);
}

/* ---------- teclado e soltar ---------- */
function teclado(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); desfazer(); }
  else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); refazer(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); FEATURES.busca(); }
}
function soltar(e) {
  e.preventDefault();
  const link = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
  const arquivos = [...e.dataTransfer.files];
  if (arquivos.length) {
    core.dispatch("pasta/arquivos soltos", E.CARTA_ADICIONADA, () =>
      arquivos.forEach((f) => addCarta(mesa.value,
        { tipo: f.type ? "arquivo" : "pasta", nome: f.name, detalhe: "recebido agora" })));
    toast(`${arquivos.length} carta(s) na mesa.`);
  } else if (/^https?:\/\//.test(link)) {
    core.dispatch("link solto", E.CARTA_ADICIONADA, () =>
      addCarta(mesa.value, { tipo: "link", nome: new URL(link).hostname, detalhe: "snapshot guardado" }));
    toast("Link virou carta-fonte, com snapshot.");
  }
}
onMounted(() => {
  document.addEventListener("keydown", teclado);
  if (noTauri()) rust("set_estado", { mesas: core.mesas, activeId: core.activeId }).catch(() => {});
});
onBeforeUnmount(() => document.removeEventListener("keydown", teclado));
</script>

<template>
  <header class="flex items-center gap-2 px-4 py-3">
    <h1 class="text-lg font-semibold m-0">{{ mesa.nome }}
      <span v-if="mesa.quarentena" class="selo">quarentena</span></h1>
    <button class="icone" title="Constituição e autonomia" aria-label="Constituição e autonomia" @click="FEATURES.escudo">🛡</button>
    <button v-if="!saude.ok" class="icone" :title="`Saúde: ${saude.problemas.join(' · ')}`" aria-label="Saúde da mesa" @click="FEATURES.saude">🟠</button>
    <span class="flex-1"></span>
    <button class="ficha" title="Custo e fichas" @click="FEATURES.fichas">{{ brl(mesa.custoHoje) }} hoje</button>
    <button class="icone" aria-label="Buscar na mesa (Ctrl+K)" @click="FEATURES.busca">🔍</button>
    <button class="icone" aria-label="Menu da mesa" @click="menu">•••</button>
    <button class="primario" @click="FEATURES.adicionar">+ Adicionar</button>
  </header>

  <nav class="flex gap-2 px-4 flex-wrap" aria-label="Suas mesas">
    <button v-for="x in mesas" :key="x.id" @click="trocarMesa(x.id)"
      :class="x.id === mesa.id && 'bg-acento text-white border-acento'">
      {{ x.nome }}<span v-if="x.aprovacao && !ui.silencio" class="inline-block w-2 h-2 rounded-full bg-ambar ml-1" title="esperando você"></span>
    </button>
    <button @click="FEATURES.novaMesa">+ Nova mesa</button>
  </nav>

  <!-- Modo Família -->
  <main v-if="ui.vista === 'familia'" class="m-4 border border-borda rounded-3xl mesa-fundo p-6 text-center">
    <h2 class="text-2xl font-bold">{{ mesa.resultado.titulo }}</h2>
    <p class="grande my-4">{{ mesa.aprovacao ? mesa.aprovacao.pergunta : "Está tudo bem por aqui. Nada precisa de você agora." }}</p>
    <div v-if="mesa.aprovacao" class="flex gap-3 justify-center flex-wrap">
      <button class="primario gigante" @click="resolver(true)">Sim, pode fazer</button>
      <button class="gigante" @click="resolver(false)">Não</button>
    </div>
    <p class="mt-4"><button class="gigante" @click="toast('Igor chamado (simulado).', false)">Chamar o Igor</button></p>
    <p class="mt-4"><button @click="ui.vista = null">Voltar à mesa completa</button></p>
  </main>

  <!-- Celular espelho -->
  <main v-else-if="ui.vista === 'celular'" class="m-4 border border-borda rounded-3xl mesa-fundo p-4 max-w-sm mx-auto">
    <p class="ficha">📱 Celular espelho — mesma mesa, resumida</p>
    <h2 class="text-xl font-bold">{{ mesa.resultado.titulo }}</h2>
    <p>{{ mesa.resultado.legenda }}</p>
    <Aprovacao :mesa="mesa" :silencio="ui.silencio" @resolver="resolver" @abrir-pilha="ui.silencio = false" />
    <p class="mt-4"><button @click="ui.vista = null">Voltar à mesa completa</button></p>
  </main>

  <!-- Mesa completa -->
  <main v-else class="m-4 border border-borda rounded-3xl mesa-fundo p-4 min-h-[52vh]"
        @dragover.prevent @drop="soltar" aria-label="Mesa">
    <p v-if="mesa.mesaMaeId" class="ficha mb-2">
      <button @click="trocarMesa(mesa.mesaMaeId)">‹ Voltar para a mesa-mãe</button></p>
    <p v-if="mesa.presenca" class="selo mb-2">👥 {{ mesa.presenca }}</p>
    <Agentes :mesa="mesa" @agente="reputacaoAgente" />
    <div class="grid gap-4 md:grid-cols-[190px_1fr_230px] items-start">
      <Cartas :mesa="mesa" @carta="clicarCarta" />
      <Resultado :mesa="mesa" :bloco-sel="ui.blocoSel"
        @bloco="ui.blocoSel = ui.blocoSel === $event ? null : $event" @oficina="oficinaAcao" />
      <div><Aprovacao :mesa="mesa" :silencio="ui.silencio" @resolver="resolver" @abrir-pilha="ui.silencio = false" /></div>
    </div>
    <PostIts :mesa="mesa" />
    <Timeline :marcos="marcos" @marco="voltarMarco" @amanha="FEATURES.amanha" />
  </main>

  <footer v-if="ui.vista !== 'familia'" class="flex gap-2 px-4 pb-4 max-w-3xl mx-auto">
    <input v-model="fala" @keydown.enter="comando"
      :placeholder="`Fale com a mesa…${temAPI ? ' (API real ligada)' : ''}`"
      aria-label="Fale com a mesa"
      class="flex-1 border-none bg-campo rounded-2xl px-4 py-3">
    <button class="primario" aria-label="Enviar" @click="comando">↑</button>
  </footer>

  <div v-if="ui.toast" class="fixed bottom-5 left-1/2 -translate-x-1/2 bg-neutral-800 text-white rounded-full px-4 py-2 flex gap-3 items-center z-20 max-w-[92vw]">
    <span>{{ ui.toast.msg }}</span>
    <button v-if="ui.toast.desfazer" class="border-none bg-transparent text-acento-claro font-bold p-0"
      @click="desfazer(); ui.toast = null">Desfazer</button>
  </div>

  <!-- Folhas -->
  <Folha :aberta="!!folha" :titulo="folha?.titulo" @fechar="fechar">
    <template v-if="folha">
      <!-- menu -->
      <div v-if="folha.tipo === 'menu'">
        <p class="ficha">Tempo e confiança</p><div class="acoes">
          <button @click="FEATURES.replay">▶ Rever como foi feito</button><button @click="FEATURES.bifurcar">Bifurcar daqui</button>
          <button @click="FEATURES.impacto">Raio de impacto: publicar</button><button @click="FEATURES.aprendiz">Aprendiz propõe</button>
          <button @click="FEATURES.desfazer">Desfazer</button><button @click="FEATURES.refazer">Refazer</button></div>
        <p class="ficha mt-3">Trabalha sozinha</p><div class="acoes">
          <button @click="FEATURES.madrugada">Resumo da madrugada</button>
          <button @click="FEATURES.silencio">{{ ui.silencio ? "Desligar" : "Ligar" }} silêncio</button>
          <button @click="FEATURES.amanha">Mesa de amanhã</button><button @click="FEATURES.celular">Celular espelho</button>
          <button @click="FEATURES.familia">Modo Família</button><button @click="FEATURES.saude">Saúde + arrumar</button>
          <button @click="FEATURES.busca">Onde está…?</button><button @click="FEATURES.ese">E se…?</button>
          <button @click="FEATURES.fichas">Orçamento em fichas</button></div>
        <p class="ficha mt-3">Pessoas e economia</p><div class="acoes">
          <button @click="FEATURES.empacotar">Empacotar mesa</button><button @click="FEATURES.importar">Receber mesa (quarentena)</button>
          <button @click="FEATURES.negociar">Negociar filamento</button><button @click="FEATURES.receitas">Receitas de mesa</button>
          <button @click="FEATURES.economia">Economia do mês</button><button @click="FEATURES.sonhar">Sonhar esta noite</button>
          <button @click="FEATURES.aposentar">Aposentar veterano</button></div>
        <p class="ficha mt-3">Ferramentas</p><div class="acoes">
          <button @click="FEATURES.editor">Carta-editor</button><button @click="FEATURES.terminal">Carta-terminal</button>
          <button @click="FEATURES.bastidor">Bastidor (configurações)</button></div>
      </div>

      <div v-else-if="folha.tipo === 'replay'">
        <p class="grande">{{ folha.dados.evs[folha.dados.i] ? F.narrarEvento(folha.dados.evs[folha.dados.i]) : "" }}</p>
        <p class="ficha">{{ folha.dados.i + 1 }} de {{ folha.dados.evs.length }}</p>
        <div class="acoes">
          <button @click="folha.dados.pausado = !folha.dados.pausado">{{ folha.dados.pausado ? "Continuar" : "Pausar" }}</button>
          <button @click="fechar(); FEATURES.bifurcar()">Bifurcar daqui</button></div>
      </div>

      <div v-else-if="folha.tipo === 'comparar'" class="grid gap-3">
        <div v-for="(x, i) in folha.dados.linhas" :key="i" class="border-[1.5px] border-ambar rounded-2xl p-3 bg-amber-50">
          <strong>{{ x.nome }}</strong>
          <p>{{ x.titulo }}<template v-if="x.preco"> · {{ brl(x.preco) }}</template><br>
          <small>{{ x.cartas }} cartas · {{ x.postits }} post-its · esperando: {{ x.esperando }}</small></p>
          <button class="primario" @click="ficarCom(i)">Ficar com este</button>
        </div>
        <p class="ficha">Mexa na bifurcação (aba nova) e compare de novo pelo menu.</p>
      </div>

      <div v-else-if="folha.tipo === 'impacto'">
        <p v-for="t in folha.dados.r.tocadas" :key="t.nome">✨ <strong>{{ t.nome }}</strong> — {{ t.efeito }}</p>
        <p v-if="!folha.dados.r.ok" class="selo">🛡 {{ folha.dados.r.motivo }}</p>
        <div class="acoes">
          <button v-if="folha.dados.r.ok" class="primario" @click="executarImpacto">Executar</button>
          <button @click="fechar">Cancelar</button></div>
      </div>

      <div v-else-if="folha.tipo === 'aprendiz'">
        <p class="grande">“{{ folha.dados.p.texto }}” — vira regra?</p>
        <p class="ficha">{{ folha.dados.p.motivo }} Aprendizado nunca é silencioso.</p>
        <div class="acoes"><button class="primario" @click="aceitarAprendiz">Virar post-it</button>
        <button @click="fechar">Agora não</button></div>
      </div>

      <div v-else-if="folha.tipo === 'madrugada'">
        <p class="grande">{{ folha.dados.r.texto }}</p>
        <p v-for="f in folha.dados.r.feitos" :key="f">✓ {{ f }}</p>
        <div class="acoes"><button class="primario" @click="trocarMesa(folha.dados.robo.id); fechar()">Ir para a mesa do robô</button></div>
      </div>

      <div v-else-if="folha.tipo === 'amanha'">
        <p>Amanhã 9h esta mesa estará assim: <strong>{{ mesa.resultado.titulo }}</strong>,
          {{ mesa.aprovacao ? `com “${mesa.aprovacao.pergunta}” esperando` : "sem nada esperando" }}.</p>
        <p v-for="c in mesa.compromissos || []" :key="c.id || c" class="selo">🗓 {{ c.quando || "amanhã 9h" }}: {{ c.texto || c }}</p>
        <label class="block mt-3 text-sm text-muted">Deixar uma carta no futuro</label>
        <input v-model="folha.dados.texto" class="w-full p-2 border border-borda rounded-lg"
          placeholder="Ex.: me lembra de aprovar o reembolso">
        <div class="acoes"><button class="primario" @click="deixarCompromisso">Deixar para amanhã 9h</button></div>
      </div>

      <div v-else-if="folha.tipo === 'saude'">
        <p v-if="folha.dados.s.ok">Tudo arrumado. Nada esperando, contexto leve.</p>
        <p v-for="p in folha.dados.s.problemas" :key="p">🟠 {{ p }}</p>
        <p class="ficha">Contexto estimado: {{ folha.dados.s.contexto }}%</p>
        <div class="acoes"><button class="primario" @click="arrumar">Arrumar a mesa</button></div>
      </div>

      <div v-else-if="folha.tipo === 'busca'">
        <input v-model="folha.dados.termo" @keydown.enter="buscar" placeholder="Ex.: preço"
          class="w-full p-2 border border-borda rounded-lg">
        <div class="acoes"><button class="primario" @click="buscar">Procurar na mesa</button></div>
        <template v-if="folha.dados.achados">
          <p v-for="a in folha.dados.achados" :key="a.nome" class="selo mt-2">✨ {{ a.tipo }}: {{ a.nome }}</p>
          <p v-if="!folha.dados.achados.length">Nada com esse nome nesta mesa.</p>
        </template>
      </div>

      <div v-else-if="folha.tipo === 'ese'">
        <p class="ficha">Cópia fantasma — nada aqui é de verdade.</p>
        <label class="block mt-2 text-sm text-muted">E se o preço fosse…</label>
        <input v-model="folha.dados.preco" placeholder="12" class="w-full p-2 border border-borda rounded-lg">
        <div class="acoes"><button class="primario" @click="simularEse">Simular</button>
        <button @click="fechar">Descartar cópia</button></div>
        <template v-if="folha.dados.res">
          <p class="mt-2">{{ folha.dados.res.estimativa }}</p>
          <p v-for="a in folha.dados.res.avisos" :key="a" class="selo">🛡 {{ a }}</p>
        </template>
      </div>

      <div v-else-if="folha.tipo === 'fichas'">
        <p class="grande">{{ brl(mesa.fichas ?? 20) }} em fichas nesta mesa</p>
        <p class="ficha">Agente de nuvem gasta ficha; sem fichas, volta para o local sozinho e avisa.
          Local: R$ 0 · Nuvem hoje: {{ brl(mesa.custoHoje) }}</p>
        <div class="acoes"><button @click="gastarFicha">Revisor usa nuvem (R$ 0,40)</button>
        <button @click="porFichas">Colocar +R$ 10</button></div>
      </div>

      <div v-else-if="folha.tipo === 'importar'">
        <p class="ficha">Mesa recebida abre em <strong>quarentena</strong>: agentes dormindo,
          ferramentas desligadas, nada acessa seu PC até você aceitar.</p>
        <input v-model="folha.dados.json" placeholder="cole o pacote JSON aqui"
          class="w-full p-2 border border-borda rounded-lg mt-2">
        <div class="acoes"><button class="primario" @click="importarMesa">Abrir em quarentena</button></div>
      </div>

      <div v-else-if="folha.tipo === 'quarentena'">
        <p>“{{ mesa.nome }}” chegou de fora. Agentes dormindo, ferramentas desligadas,
          nada acessa seu PC. Você pode só olhar, aceitar por item ou recusar.</p>
        <div class="acoes">
          <button class="primario" @click="quarentenaAcao('aceitar')">Aceitar mesa inteira</button>
          <button @click="quarentenaAcao('sem-cartas')">Aceitar sem as cartas</button>
          <button @click="quarentenaAcao('recusar')">Recusar e descartar</button>
          <button @click="fechar">Só olhar por enquanto</button></div>
      </div>

      <div v-else-if="folha.tipo === 'negociar'">
        <p>A mesa do fornecedor pede <strong>R$ 89</strong> no PLA 1kg. Seu teto (post-it): <strong>R$ 75</strong>.</p>
        <div class="acoes"><button class="primario" @click="negociarAgora">Deixar a mesa negociar</button></div>
        <template v-if="folha.dados.res">
          <p class="mt-2">{{ folha.dados.res.texto }}</p>
          <div class="acoes"><button class="primario" @click="fecharNegociacao">Aprovar fechamento a R$ 75</button></div>
        </template>
      </div>

      <div v-else-if="folha.tipo === 'receitas'">
        <p class="ficha">Começar de uma receita: agentes, post-its e constituição já montados.</p>
        <div class="acoes">
          <button v-for="(r, k) in { loja: 'Mesa de loja', codigo: 'Mesa de código', estudos: 'Mesa de estudos', madrugada: 'Mesa de madrugada' }"
            :key="k" @click="montarReceita(k)">{{ r }}</button>
        </div>
      </div>

      <div v-else-if="folha.tipo === 'economia'">
        <label class="block text-sm text-muted">Valor da sua hora: {{ brl(folha.dados.hora) }}</label>
        <input type="range" min="10" max="200" step="10" v-model.number="folha.dados.hora" class="w-full">
        <p>Vendas atribuídas: <strong>{{ brl(mesa.vendasMes || 800) }}</strong><br>
          Custo de nuvem: {{ brl((mesa.custoHoje || 0) * 22) }}<br>
          Horas economizadas: ~{{ mesa.horasEconomizadas || 12 }}h × {{ brl(folha.dados.hora) }}
          = {{ brl((mesa.horasEconomizadas || 12) * folha.dados.hora) }}<br>
          <strong>Líquido estimado: {{ brl((mesa.vendasMes || 800) - (mesa.custoHoje || 0) * 22 + (mesa.horasEconomizadas || 12) * folha.dados.hora) }}</strong></p>
        <p class="ficha">Horas economizadas são estimativa, não medição.</p>
      </div>

      <div v-else-if="folha.tipo === 'sonhar'">
        <p class="ficha">Simulação local com o PC ocioso — custo R$ 0, rotulado simulado.</p>
        <div v-for="s in folha.dados.sonhos" :key="s.texto" class="border-[1.5px] border-ambar rounded-2xl p-3 bg-amber-50 my-2">
          <strong>{{ s.tipo === "risco" ? "⚠️ Risco" : "✨ Oportunidade" }}</strong>
          <p>{{ s.texto }}</p><button @click="sonhoAcao(s)">{{ s.acao }}</button>
        </div>
      </div>

      <div v-else-if="folha.tipo === 'aposentar'">
        <p class="grande">{{ folha.dados.veterano.papel }} ({{ folha.dados.veterano.tarefas || 0 }} tarefas)
          propõe passar as regras ao Aprendiz e ficar só revisando.</p>
        <div class="acoes"><button class="primario" @click="aposentarAgora">Aceitar</button>
        <button @click="fechar">Agora não</button></div>
      </div>

      <div v-else-if="folha.tipo === 'editor'">
        <textarea v-model="folha.dados.texto" rows="6" class="w-full border border-borda rounded-lg p-2"></textarea>
        <p class="ficha">Editor mínimo da mesa: o texto salvo vira a legenda do resultado.</p>
        <div class="acoes"><button class="primario" @click="salvarEditor">Salvar na mesa</button></div>
      </div>

      <div v-else-if="folha.tipo === 'terminal'">
        <p class="ficha">Simulado e só de leitura, por segurança — nada executa no seu PC. Tente: ajuda</p>
        <input v-model="folha.dados.cmd" @keydown.enter="rodarTerminal" placeholder="ajuda"
          class="w-full p-2 border border-borda rounded-lg">
        <div class="acoes"><button class="primario" @click="rodarTerminal">Rodar</button></div>
        <pre class="whitespace-pre-wrap mt-2">{{ folha.dados.res }}</pre>
      </div>

      <div v-else-if="folha.tipo === 'bastidor'">
        <p class="ficha">Configurações do app moram aqui — fora da mesa, sem sumir.</p>
        <p>Tema: claro (verde-petróleo) · Servidor local: ficha de custo no topo ·
          Atualizações: release automático por tag · Backup: empacotar mesa.</p>
        <p>API real: {{ folha.dados.cfg ? `ligada (${folha.dados.cfg.model} em ${folha.dados.cfg.baseUrl})` : "nenhuma — falar usa comandos locais" }}.</p>
      </div>

      <div v-else-if="folha.tipo === 'escudo'">
        <p v-for="(a, i) in mesa.constituicao" :key="a.id">Art. {{ i + 1 }}º · {{ a.texto }}</p>
        <p v-if="!mesa.constituicao.length">Sem artigos ainda.</p>
        <p class="ficha mt-2">Autonomia: {{ Math.round(mesa.autonomia * 100) }}% —
          {{ mesa.autonomia >= 0.75 ? "resolve sozinha" : mesa.autonomia <= 0.25 ? "pergunta quase tudo" : "equilibrada" }}.
          Ajuste falando “me pergunta mais/menos”. Emendar: +Adicionar › Regra › Constituição (segurar).</p>
      </div>

      <div v-else-if="folha.tipo === 'reputacao'">
        <p>Crachá: {{ folha.dados.r.cracha }}<br>Estado: {{ folha.dados.r.estado }}<br>
          Experiência: {{ folha.dados.r.experiencia }}<br>{{ folha.dados.r.resumo }}</p>
      </div>

      <div v-else-if="folha.tipo === 'adicionar'">
        <p class="ficha">Falar, soltar ou escolher:</p>
        <div class="acoes">
          <button @click="FEATURES.api">API nova</button><button @click="FEATURES.mcp">Ferramenta MCP</button>
          <button @click="FEATURES.regra">Regra / configuração</button><button @click="FEATURES.skill">Skill</button>
          <button @click="FEATURES.receitas">Receita de mesa</button>
        </div>
      </div>

      <div v-else-if="folha.tipo === 'api'">
        <label class="block mt-2 text-sm text-muted">Base URL</label>
        <input v-model="folha.dados.baseUrl" class="w-full p-2 border border-borda rounded-lg"
          placeholder="http://localhost:8080/v1 ou https://api.deepseek.com/v1">
        <label class="block mt-2 text-sm text-muted">Modelo</label>
        <input v-model="folha.dados.model" class="w-full p-2 border border-borda rounded-lg" placeholder="Ex.: llama-3.1-8b">
        <label class="block mt-2 text-sm text-muted">Chave (opcional p/ local)</label>
        <input v-model="folha.dados.key" type="password" class="w-full p-2 border border-borda rounded-lg" placeholder="sk-…">
        <p class="selo mt-2">🔒 A chave fica só no localStorage deste navegador, nunca aparece na mesa nem no pacote exportado.</p>
        <p v-if="folha.dados.msg" class="selo mt-2">{{ folha.dados.msg }}</p>
        <div class="acoes"><button @click="testarAPI">Testar de verdade</button>
          <button class="primario" @click="salvarAPI">Salvar e ligar</button>
          <button v-if="temAPI" @click="desligarAPI">Desligar API</button></div>
      </div>

      <div v-else-if="folha.tipo === 'mcp'">
        <label class="block text-sm text-muted">URL do servidor MCP (HTTP) ou nome</label>
        <input v-model="folha.dados.entrada" class="w-full p-2 border border-borda rounded-lg"
          placeholder="https://… ou github">
        <div class="acoes"><button @click="verMCP">Ver o que ele oferece</button></div>
        <template v-if="folha.dados.quarentena">
          <p class="selo mt-2">Quarentena ({{ folha.dados.quarentena.real ? "real: tools/list respondeu" : "simulado — sem URL válida respondendo" }}):
            “{{ folha.dados.quarentena.nome }}” oferece
            {{ folha.dados.quarentena.real ? folha.dados.quarentena.ferramentas.join(", ") : "ler/escrever" }}
            e quer acesso à rede. Nada ligado ainda.</p>
          <p class="ficha mt-2">Crachá:</p>
          <div class="acoes">
            <button v-for="c in ['só ler', 'ler e escrever', 'pede aprovação']" :key="c" @click="ligarMCP(c)">{{ c }}</button>
          </div>
        </template>
      </div>

      <div v-else-if="folha.tipo === 'regra'">
        <label class="block text-sm text-muted">Qual é a regra?</label>
        <input v-model="folha.dados.texto" class="w-full p-2 border border-borda rounded-lg"
          placeholder="Ex.: nunca responder depois das 22h">
        <p class="ficha mt-2">Destino:</p>
        <div class="acoes">
          <button @click="regraDestino('postit')">Post-it desta mesa</button>
          <button @click="regraDestino('constituicao')">Constituição (segurar p/ confirmar)</button>
          <button @click="regraDestino('bastidor')">Bastidor do app</button>
        </div>
        <template v-if="folha.dados.segurar">
          <p class="selo mt-2">Emendar a constituição é gesto deliberado: segure o botão por 1 segundo.</p>
          <div class="acoes"><button @pointerdown="segurarInicio" @pointerup="segurarFim" @pointerleave="segurarFim">
            Segurar para virar artigo</button></div>
        </template>
      </div>

      <div v-else-if="folha.tipo === 'skill'">
        <label class="block text-sm text-muted">Nome do manual</label>
        <input v-model="folha.dados.nome" class="w-full p-2 border border-borda rounded-lg"
          placeholder="Ex.: Como precificar chaveiro">
        <div class="acoes"><button class="primario" @click="colocarSkill">Colocar na mesa</button></div>
      </div>

      <div v-else-if="folha.tipo === 'nova-mesa'">
        <p class="ficha">Vazia, de uma receita, ou solte uma pasta/link na mesa.</p>
        <div class="acoes"><button class="primario" @click="mesaVazia">Mesa vazia</button>
        <button @click="FEATURES.receitas">De uma receita</button></div>
      </div>

      <div v-else-if="folha.tipo === 'resposta-api'">
        <p>{{ folha.dados.resposta }}</p>
      </div>

      <div class="acoes"><button @click="fechar">Fechar</button></div>
    </template>
  </Folha>
</template>
