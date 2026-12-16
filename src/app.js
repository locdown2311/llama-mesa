// Mesa Viva — Fase 1: vista da mesa, despoluída.
// Só 4 coisas sempre visíveis: qual mesa, o resultado, quem espera você,
// falar/+Adicionar. O resto é implícito, contextual ou está no menu •••.
import { Store, LocalStorageAdapter } from "./core/store.js";
import { EVENT_TYPES as E } from "./core/events.js";
import { createMesa, addCarta, addPostit, setPreco, encurtarLegenda, ajustarAutonomia, resolverAprovacao } from "./core/mesa.js";

const store = new Store(new LocalStorageAdapter());
let blocoSel = null, menuAberto = false;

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
    { id: "ag1", papel: "Pesquisador", estado: "lendo 3 fontes", cracha: "só ler" },
    { id: "ag2", papel: "Redator", estado: "escrevendo", cracha: "escreve no resultado" },
    { id: "ag3", papel: "Revisor", estado: "aguardando", cracha: "pede aprovação" },
  ];
  addCarta(loja, { nome: "posts/novembro.md", detalhe: "em uso", zona: "em-uso" });
  addCarta(loja, { nome: "foto-mini-jesus.jpg", detalhe: "em uso", zona: "em-uso" });
  addCarta(loja, { nome: "precos.xlsx", detalhe: "fonte" });
  addPostit(loja, "Preço mínimo R$ 15", "você, ontem");
  addPostit(loja, "Tom direto, sem “imperdível”", "a mesa aprendeu");
  loja.aprovacao = { id: "ap1", pergunta: "Publicar 3 posts hoje às 19h?", detalhe: "Mini Jesus, renas e cortadores." };
  loja.custoHoje = 0.4;
  loja.ferramentas = [
    { id: "f1", nome: "Shopee", cracha: "pede aprovação", ligada: true },
    { id: "f2", nome: "Planilhas", cracha: "ler e escrever", ligada: true },
  ];

  const codigo = createMesa({ nome: "Código · llama-studio", autonomia: 0.25,
    resultado: { titulo: "src/entender.rs", legenda: "Sugestões do “Entendi assim” só quando ajudam.", preco: null } });
  codigo.agentes = [
    { id: "ag4", papel: "Implementador", estado: "propôs mudança", cracha: "escreve em cópia isolada" },
    { id: "ag5", papel: "Testador", estado: "42/42 verdes", cracha: "roda testes" },
  ];
  addCarta(codigo, { nome: "src/entender.rs", detalhe: "em uso", zona: "em-uso" });
  codigo.aprovacao = { id: "ap2", pergunta: "Aplicar e rodar os testes?", detalhe: "3 arquivos, +48 −12." };

  const robo = createMesa({ nome: "Robô da madrugada", autonomia: 1,
    resultado: { titulo: "Enquanto você dormia", legenda: "3 pedidos respondidos, 1 esperando você.", preco: null } });
  robo.agentes = [{ id: "ag6", papel: "Guardião da loja", estado: "acorda às 23h", cracha: "responde clientes" }];
  robo.aprovacao = { id: "ap3", pergunta: "Reembolsar R$ 17,90?", detalhe: "Cliente recebeu peça trincada." };

  store.mesas = [loja, codigo, robo];
  store.activeId = loja.id;
  store.log.append(E.MESA_CRIADA, { label: "mesas de exemplo" }, loja.id);
  store.persist();
}
if (!store.restore()) seed();

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const brl = (v) => v?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function toast(msg, desfazer = true) {
  const t = $("#toast");
  t.innerHTML = `${esc(msg)} ${desfazer ? '<button id="t-undo">Desfazer</button>' : ""}`;
  t.hidden = false;
  $("#t-undo")?.addEventListener("click", () => { store.undo(); t.hidden = true; });
  setTimeout(() => (t.hidden = true), 6000);
}

function folha(html) { const f = $("#folha"); f.innerHTML = `<div class="caixa">${html}</div>`; f.hidden = false; }
const fecharFolha = () => ($("#folha").hidden = true);
$("#folha").addEventListener("click", (e) => { if (e.target.id === "folha") fecharFolha(); });

function render() {
  const m = store.active;
  $("#topo").innerHTML = `
    <h1>${esc(m.nome)}</h1>
    <button class="icone" id="escudo" title="Constituição e autonomia" aria-label="Constituição e autonomia">🛡</button>
    <span class="espaco"></span>
    <button class="ficha" id="custo" title="Detalhe do custo">${brl(m.custoHoje)} hoje</button>
    <button class="icone" id="menu-btn" aria-label="Menu da mesa">•••</button>
    <button class="primario" id="adicionar">+ Adicionar</button>
    ${menuAberto ? `<div class="menu" role="menu">
      ${["Rever como foi feito", "E se…?", "Não me interrompa", "Empacotar mesa (JSON)", "Importar mesa", "Saúde da mesa", "Modo Família", "Bastidor (configurações)"].map((i) => `<button data-menu="${i}">${i}</button>`).join("")}
    </div>` : ""}`;
  $("#mesas").innerHTML = store.mesas.map((x) =>
    `<button data-mesa="${x.id}" class="${x.id === m.id ? "ativa" : ""}">${esc(x.nome)}${x.aprovacao ? '<span class="ponto" title="esperando você"></span>' : ""}</button>`).join("")
    + `<button id="nova-mesa">+ Nova mesa</button>`;

  const eventos = store.log.list(m.id).slice(-6);
  $("#mesa").innerHTML = `
    <div class="agentes">${m.agentes.map((a) => `<span class="agente" title="Crachá: ${esc(a.cracha)}"><span class="avatar">${esc(a.papel[0])}</span>${esc(a.papel)} <small>${esc(a.estado)}</small></span>`).join("")}
      ${m.ferramentas.filter((f) => f.ligada).map((f) => `<span class="agente" title="MCP ${esc(f.nome)} · crachá: ${esc(f.cracha)}">🔌<small>${esc(f.nome)}</small></span>`).join("")}</div>
    <div class="grade">
      <div class="cartas">${m.cartas.map((c) => `<button class="carta" title="${esc(c.tipo)} · ${esc(c.zona)}">${c.tipo === "link" ? "🔗" : c.tipo === "pasta" ? "📁" : "📄"} ${esc(c.nome)}<small>${esc(c.detalhe)}</small></button>`).join("") || '<span class="ficha">Solte uma pasta ou link aqui</span>'}</div>
      <article class="resultado">
        <h2 class="bloco ${blocoSel === "titulo" ? "sel" : ""}" data-bloco="titulo">${esc(m.resultado.titulo)}</h2>
        <p class="bloco ${blocoSel === "legenda" ? "sel" : ""}" data-bloco="legenda">${esc(m.resultado.legenda)}</p>
        ${m.resultado.preco !== null ? `<p class="preco bloco ${blocoSel === "preco" ? "sel" : ""}" data-bloco="preco">${brl(m.resultado.preco)}</p>` : ""}
        ${blocoSel ? `<p class="ficha">Bloco selecionado: fale com a mesa sobre ele — ex.: “encurta”, “preço 16”.</p>` : ""}
      </article>
      <div>${m.aprovacao ? `<div class="aprovacao"><strong>${esc(m.aprovacao.pergunta)}</strong><br><small>${esc(m.aprovacao.detalhe)}</small>
        <div class="acoes"><button class="primario" id="ap-sim">Sim</button><button id="ap-nao">Não</button></div></div>` : '<span class="ficha">Nada esperando você.</span>'}</div>
    </div>
    <div class="postits">${m.postits.map((p) => `<div class="postit">${esc(p.texto)}<small>— ${esc(p.autor)}</small></div>`).join("")}</div>
    <div class="timeline">${eventos.map((e) => `<span class="marco"><i></i>${esc(e.payload.label || e.type)}</span>`).join("")}</div>`;

  $("#falar").innerHTML = `<input id="fala" placeholder="Fale com a mesa…" aria-label="Fale com a mesa">
    <button class="primario" id="enviar" aria-label="Enviar">↑</button>`;
  ligar(m);
}

function comando(texto) {
  const m = store.active, t = texto.toLowerCase();
  const preco = t.match(/pre[çc]o\s*(?:para\s*)?r?\$?\s*([\d.,]+)/);
  if (/encurt/.test(t)) {
    store.dispatch("legenda encurtada", E.LEGENDA_ALTERADA, () => encurtarLegenda(m));
    toast("Legenda encurtada.");
  } else if (preco) {
    const valor = parseFloat(preco[1].replace(",", "."));
    const r = store.dispatch(`preço ${brl(valor)}`, E.PRECO_ALTERADO, () => setPreco(m, valor));
    toast(r.ok ? `Preço agora é ${brl(valor)}.` : `🛡 ${r.motivo}`, r.ok);
  } else if (/me pergunta (mais|menos)/.test(t)) {
    const dir = t.includes("menos") ? "menos" : "mais";
    store.dispatch(`autonomia: pergunta ${dir}`, E.AUTONOMIA, () => ajustarAutonomia(m, dir));
    toast(dir === "menos" ? "Beleza, resolvo mais sozinha." : "Beleza, pergunto mais.");
  } else if (/^(nova regra|regra):/.test(t)) {
    const regra = texto.replace(/^[^:]+:\s*/, "");
    store.dispatch("post-it colado", E.POSTIT_COLADO, () => addPostit(m, regra));
    toast("Regra colada na mesa.");
  } else if (/adiciona.*api|nova api/.test(t)) { fluxoAPI(); return; }
  else if (/mcp/.test(t)) { fluxoMCP(); return; }
  else toast("Anotado na mesa. (Comandos locais: encurta, preço 16, nova regra: …, me pergunta mais/menos)", false);
}

function fluxoAdicionar() {
  folha(`<h3>Adicionar à mesa</h3><p class="ficha">Falar, soltar ou escolher:</p>
    <div class="acoes">
      <button data-add="api">API nova</button><button data-add="mcp">Ferramenta MCP</button>
      <button data-add="regra">Regra / configuração</button><button data-add="skill">Skill</button>
    </div><div class="acoes"><button id="f-fechar">Fechar</button></div>`);
  $("#f-fechar").onclick = fecharFolha;
  document.querySelectorAll("[data-add]").forEach((b) => b.onclick = () =>
    ({ api: fluxoAPI, mcp: fluxoMCP, regra: fluxoRegra, skill: fluxoSkill })[b.dataset.add]());
}

function fluxoAPI() {
  folha(`<h3>API nova</h3>
    <label>Provedor</label><input type="text" id="api-nome" placeholder="Ex.: DeepSeek">
    <label>Chave</label><input type="password" id="api-chave" placeholder="sk-…">
    <p class="selo">🔒 A chave fica no cofre, nunca aparece na mesa nem no pacote exportado.</p>
    <div class="acoes"><button id="api-testar">Testar</button><button id="f-fechar">Cancelar</button></div>
    <div id="api-ok"></div>`);
  $("#f-fechar").onclick = fecharFolha;
  $("#api-testar").onclick = () => {
    $("#api-ok").innerHTML = `<p class="selo">Conexão ok (simulado) — 2 modelos encontrados.</p>
      <div class="acoes"><button class="primario" id="api-colocar">Colocar na mesa</button></div>`;
    $("#api-colocar").onclick = () => {
      const nome = $("#api-nome").value || "API";
      store.dispatch(`API ${nome} adicionada`, E.API_ADICIONADA, () => { store.active.custoHoje += 0; });
      fecharFolha(); toast(`API ${nome} na mesa. Custo aparece na ficha.`);
    };
  };
}

function fluxoMCP() {
  folha(`<h3>Ferramenta MCP</h3>
    <label>Link ou comando do servidor</label><input type="text" id="mcp-nome" placeholder="Ex.: github">
    <div class="acoes"><button id="mcp-ver">Ver o que ele quer acessar</button><button id="f-fechar">Cancelar</button></div>
    <div id="mcp-quarentena"></div>`);
  $("#f-fechar").onclick = fecharFolha;
  $("#mcp-ver").onclick = () => {
    const nome = $("#mcp-nome").value || "MCP";
    $("#mcp-quarentena").innerHTML = `<p class="selo">Quarentena: “${esc(nome)}” oferece ler/escrever e quer acesso à rede. Nada ligado ainda.</p>
      <label>Crachá</label><div class="acoes">
      ${["só ler", "ler e escrever", "pede aprovação"].map((c) => `<button data-cracha="${c}">${c}</button>`).join("")}</div>`;
    document.querySelectorAll("[data-cracha]").forEach((b) => b.onclick = () => {
      store.dispatch(`MCP ${nome} na prateleira`, E.MCP_ADICIONADO, () =>
        store.active.ferramentas.push({ id: `f-${Date.now()}`, nome, cracha: b.dataset.cracha, ligada: true }));
      fecharFolha(); toast(`${nome} na prateleira, crachá “${b.dataset.cracha}”.`);
    });
  };
}

function fluxoRegra() {
  folha(`<h3>Regra / configuração</h3>
    <label>Qual é a regra?</label><input type="text" id="regra-texto" placeholder="Ex.: nunca responder depois das 22h">
    <p class="ficha">Destino:</p><div class="acoes">
      <button data-dest="postit">Post-it desta mesa</button>
      <button data-dest="constituicao">Constituição (nunca quebra)</button>
      <button data-dest="bastidor">Bastidor do app</button></div>
    <div class="acoes"><button id="f-fechar">Cancelar</button></div>`);
  $("#f-fechar").onclick = fecharFolha;
  document.querySelectorAll("[data-dest]").forEach((b) => b.onclick = () => {
    const texto = $("#regra-texto").value.trim(); if (!texto) return;
    if (b.dataset.dest === "postit") store.dispatch("post-it colado", E.POSTIT_COLADO, () => addPostit(store.active, texto));
    else if (b.dataset.dest === "constituicao") store.dispatch("artigo da constituição", E.POSTIT_COLADO, () =>
      store.active.constituicao.push({ id: `art-${Date.now()}`, texto }));
    else { folha(`<h3>Bastidor</h3><p class="ficha">Tema, servidor, atualizações, backup e avançado moram aqui — fora da mesa, sem sumir. (Fase 1: placeholder honesto.)</p><div class="acoes"><button id="f-fechar">Fechar</button></div>`);
      $("#f-fechar").onclick = fecharFolha; return; }
    fecharFolha(); toast("Regra guardada.");
  });
}

function fluxoSkill() {
  folha(`<h3>Skill (carta-livro)</h3>
    <label>Nome do manual</label><input type="text" id="skill-nome" placeholder="Ex.: Como precificar chaveiro">
    <div class="acoes"><button class="primario" id="skill-colocar">Colocar na mesa</button><button id="f-fechar">Cancelar</button></div>`);
  $("#f-fechar").onclick = fecharFolha;
  $("#skill-colocar").onclick = () => {
    const nome = $("#skill-nome").value.trim() || "Skill";
    store.dispatch(`skill ${nome}`, E.CARTA_ADICIONADA, () => addCarta(store.active, { tipo: "skill", nome, detalhe: "arraste para um agente para ensinar" }));
    fecharFolha(); toast("Skill na mesa.");
  };
}

function ligar(m) {
  $("#adicionar").onclick = fluxoAdicionar;
  $("#menu-btn").onclick = () => { menuAberto = !menuAberto; render(); };
  document.querySelectorAll("[data-mesa]").forEach((b) => b.onclick = () => { store.activeId = b.dataset.mesa; blocoSel = null; store.persist(); render(); });
  $("#nova-mesa").onclick = () => {
    const nova = createMesa({ nome: "Nova mesa", resultado: { titulo: "O que você quer fazer?", legenda: "Solte uma pasta, um link ou fale com a mesa." } });
    store.dispatch("mesa criada", E.MESA_CRIADA, (s) => { s.mesas.push(nova); s.activeId = nova.id; });
    toast("Mesa nova, vazia e pronta.");
  };
  $("#escudo").onclick = () => folha(`<h3>🛡 Constituição</h3>
    ${m.constituicao.map((a, i) => `<p>Art. ${i + 1}º · ${esc(a.texto)}</p>`).join("") || "<p>Sem artigos ainda.</p>"}
    <p class="ficha">Autonomia: ${Math.round(m.autonomia * 100)}% — ${m.autonomia >= 0.75 ? "resolve sozinha" : m.autonomia <= 0.25 ? "pergunta quase tudo" : "equilibrada"}. Ajuste falando “me pergunta mais/menos”.</p>
    <div class="acoes"><button id="f-fechar">Fechar</button></div>`) || ($("#f-fechar").onclick = fecharFolha);
  $("#custo").onclick = () => { folha(`<h3>Custo de hoje</h3><p>Local: R$ 0 · Nuvem: ${brl(m.custoHoje)}</p><p class="ficha">Sem fichas, o agente volta para o local sozinho.</p><div class="acoes"><button id="f-fechar">Fechar</button></div>`); $("#f-fechar").onclick = fecharFolha; };
  document.querySelectorAll("[data-bloco]").forEach((b) => b.onclick = () => { blocoSel = blocoSel === b.dataset.bloco ? null : b.dataset.bloco; render(); });
  $("#ap-sim") && ($("#ap-sim").onclick = () => { store.dispatch("aprovação: sim", E.APROVACAO, () => resolverAprovacao(m, true)); toast("Feito."); });
  $("#ap-nao") && ($("#ap-nao").onclick = () => { store.dispatch("aprovação: não", E.APROVACAO, () => resolverAprovacao(m, false)); toast("Recusado, nada foi feito."); });
  document.querySelectorAll("[data-menu]").forEach((b) => b.onclick = () => {
    menuAberto = false;
    if (b.dataset.menu.startsWith("Empacotar")) {
      const blob = new Blob([store.exportJSON()], { type: "application/json" });
      Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "mesa-viva.json" }).click();
      store.log.append(E.EXPORTADA, { label: "mesa exportada" }, m.id); toast("Mesa empacotada. Chaves nunca vão dentro.", false);
    } else if (b.dataset.menu.startsWith("Importar")) {
      folha(`<h3>Importar mesa</h3><p class="ficha">Mesa recebida abre em quarentena: agentes dormindo até você aprovar. (Fase 1: cola o JSON.)</p>
        <label>Pacote JSON</label><input type="text" id="imp"><div class="acoes"><button class="primario" id="imp-ok">Abrir em quarentena</button><button id="f-fechar">Cancelar</button></div>`);
      $("#f-fechar").onclick = fecharFolha;
      $("#imp-ok").onclick = () => { try { store.importJSON($("#imp").value); store.persist(); fecharFolha(); toast("Mesa aberta.", false); } catch { toast("Pacote inválido.", false); } };
    } else toast(`“${b.dataset.menu}” — chega nas próximas fases, sem sumir do mapa.`, false);
    render();
  });
  const fala = $("#fala");
  const enviar = () => { if (fala.value.trim()) comando(fala.value.trim()); };
  $("#enviar").onclick = enviar;
  fala.addEventListener("keydown", (e) => { if (e.key === "Enter") enviar(); });
}

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); const l = store.undo(); if (l) toast(`Desfeito: ${l}.`, false); }
});
const mesaEl = $("#mesa");
mesaEl.addEventListener("dragover", (e) => e.preventDefault());
mesaEl.addEventListener("drop", (e) => {
  e.preventDefault();
  const link = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
  const arquivos = [...e.dataTransfer.files];
  if (arquivos.length) {
    store.dispatch("pasta/arquivos soltos", E.CARTA_ADICIONADA, () =>
      arquivos.forEach((f) => addCarta(store.active, { tipo: f.type ? "arquivo" : "pasta", nome: f.name, detalhe: "recebido agora" })));
    toast(`${arquivos.length} carta(s) na mesa.`);
  } else if (/^https?:\/\//.test(link)) {
    store.dispatch("link solto", E.CARTA_ADICIONADA, () =>
      addCarta(store.active, { tipo: "link", nome: new URL(link).hostname, detalhe: "snapshot guardado" }));
    toast("Link virou carta-fonte, com snapshot.");
  }
});

store.subscribe(render);
render();
