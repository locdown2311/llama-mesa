// Regras das Fases 2, 3 e 4 — puras, sem DOM, testáveis em Node.
// Tempo/confiança, mesas que trabalham sozinhas, mesas entre pessoas/economia.
import { createMesa, addCarta, addPostit, precoMinimo } from "./mesa.js";

let uid = 1000;
const nextId = (p) => `${p}-${++uid}`;

/* ---------------- Fase 2: tempo e confiança ---------------- */

/** Bifurcar: cópia profunda da mesa como futuro comparável. */
export function bifurcarMesa(mesa, rotulo = "bifurcação") {
  const copia = structuredClone(mesa);
  copia.id = nextId("mesa");
  copia.nome = `${mesa.nome} · ${rotulo}`;
  copia.origemId = mesa.id;
  copia.aprovacao = copia.aprovacao ? { ...copia.aprovacao } : null;
  return copia;
}

/** Resumo comparável de duas mesas (para ficar com uma). */
export function compararMesas(a, b) {
  const linha = (m) => ({
    nome: m.nome, titulo: m.resultado.titulo, preco: m.resultado.preco,
    cartas: m.cartas.length, postits: m.postits.length,
    esperando: m.aprovacao ? m.aprovacao.pergunta : "nada",
  });
  return [linha(a), linha(b)];
}

/** Legenda narrada de um evento, para o replay. */
export function narrarEvento(ev) {
  const label = ev.payload?.label || ev.type;
  const frases = {
    "mesa.criada": "A mesa nasceu",
    "carta.adicionada": "Uma carta entrou na mesa",
    "postit.colado": "Uma decisão virou post-it",
    "resultado.preco_alterado": "O preço mudou",
    "resultado.legenda_alterada": "A legenda foi ajustada",
    "aprovacao.resolvida": "Você decidiu uma aprovação",
    "autonomia.ajustada": "A autonomia foi ajustada",
    "constituicao.barrou": "A constituição barrou uma ação",
    "mesa.desfazer": "Algo foi desfeito",
    "mesa.bifurcada": "Um futuro alternativo nasceu",
    "mesa.restaurada": "A mesa voltou no tempo",
  };
  return `${frases[ev.type] || "Algo aconteceu"}: ${label}`;
}

/** Raio de impacto: o que uma ação tocaria, antes de executar. */
export function raioDeImpacto(mesa, acao) {
  const tocadas = [];
  if (acao.tipo === "preco") {
    tocadas.push({ nome: "resultado (preço)", efeito: `${mesa.resultado.preco ?? "—"} → ${acao.valor}` });
    const carta = mesa.cartas.find((c) => /preco/i.test(c.nome));
    if (carta) tocadas.push({ nome: carta.nome, efeito: "seria atualizada" });
    const min = precoMinimo(mesa);
    if (min !== null && acao.valor < min)
      return { ok: false, tocadas, motivo: `A constituição barra: preço mínimo R$ ${min}` };
  } else if (acao.tipo === "publicar") {
    tocadas.push({ nome: "resultado", efeito: "sairia da mesa (publicar)" });
    mesa.cartas.filter((c) => c.zona === "em-uso")
      .forEach((c) => tocadas.push({ nome: c.nome, efeito: "iria junto" }));
    if (!mesa.cartas.some((c) => /\.(jpg|png)$/i.test(c.nome)) &&
        mesa.constituicao.some((a) => /sem foto/i.test(a.texto)))
      return { ok: false, tocadas, motivo: "A constituição barra: nunca publicar sem foto" };
  } else {
    tocadas.push({ nome: acao.nome || "resultado", efeito: acao.efeito || "seria alterado" });
  }
  return { ok: true, tocadas };
}

/** Crachá/reputação de um agente (histórico honesto, derivado de campos). */
export function reputacao(agente) {
  const tarefas = agente.tarefas ?? 0, correcoes = agente.correcoes ?? 0;
  return {
    papel: agente.papel, cracha: agente.cracha, estado: agente.estado,
    tarefas, correcoes,
    experiencia: tarefas < 10 ? "em experiência" : tarefas < 100 ? "confiável" : "veterano",
    resumo: `${tarefas} tarefas · você corrigiu ${correcoes} · ` +
      (agente.nuncaPublicouSemAprovar === false ? "já publicou sem aprovar" : "nunca publicou sem aprovar"),
  };
}

/** Aprendiz observa e propõe um post-it aprovável (nunca cola sozinho). */
export function propostaDoAprendiz(mesa) {
  if (mesa.resultado.legenda && mesa.resultado.legenda.length > 60)
    return { texto: "Legendas curtas, até 2 linhas", motivo: "Você encurtou legendas longas mais de uma vez." };
  if (mesa.resultado.preco)
    return { texto: `Preço de referência: R$ ${mesa.resultado.preco}`, motivo: "É o preço que você manteve nesta mesa." };
  return { texto: "Responder cliente em até 1h", motivo: "Padrão observado nas aprovações desta mesa." };
}

/* ---------------- Fase 3: mesas que trabalham sozinhas ---------------- */

/** Digest do silêncio inteligente: aprovações empilhadas viram resumo. */
export function digest(mesas) {
  const esperando = mesas.filter((m) => m.aprovacao)
    .map((m) => ({ mesa: m.nome, pergunta: m.aprovacao.pergunta }));
  return {
    esperando,
    texto: esperando.length
      ? `${esperando.length} coisa(s) esperando você`
      : "Nada esperando você. A mesa cuidou de tudo.",
  };
}

/** Resumo da madrugada (robô com relógio). */
export function resumoMadrugada(mesa) {
  const feitos = mesa.feitosNoite ?? [];
  return {
    feitos,
    esperando: mesa.aprovacao?.pergunta ?? null,
    texto: `Enquanto você dormia: ${feitos.length} coisa(s) feita(s)` +
      (mesa.aprovacao ? ", 1 esperando você." : ", nada esperando."),
  };
}

/** Compromisso na mesa de amanhã. */
export function deixarCompromisso(mesa, texto, quando = "amanhã 9h") {
  mesa.compromissos = mesa.compromissos ?? [];
  const c = { id: nextId("compromisso"), texto, quando };
  mesa.compromissos.push(c);
  return c;
}

/* Oficina: fila de impressão simulada (rotulado simulado na UI). */
export function oficinaNova() {
  return {
    fila: [
      { id: nextId("peca"), nome: "Mini Jesus ×3", progresso: 62, minutosRestantes: 38, estado: "imprimindo" },
      { id: nextId("peca"), nome: "Kit 3 Renas", progresso: 0, minutosRestantes: 95, estado: "na fila" },
    ],
    filamento: [{ material: "PLA preto", gramas: 180 }, { material: "PLA branco", gramas: 640 }],
    pausada: false,
  };
}
export function avancarImpressao(oficina, minutos = 10) {
  const atual = oficina.fila.find((p) => p.estado === "imprimindo");
  if (!atual || oficina.pausada) return { ok: false, motivo: oficina.pausada ? "pausada pelo Vigia" : "nada imprimindo" };
  atual.progresso = Math.min(100, atual.progresso + minutos);
  atual.minutosRestantes = Math.max(0, atual.minutosRestantes - minutos);
  if (atual.progresso >= 100) {
    atual.estado = "pronto para embalar";
    const proxima = oficina.fila.find((p) => p.estado === "na fila");
    if (proxima) proxima.estado = "imprimindo";
    return { ok: true, pronta: atual.nome };
  }
  return { ok: true, progresso: atual.progresso };
}
export function vigiaDetectaEspaguete(oficina) {
  oficina.pausada = true;
  return { ok: true, motivo: "Vigia viu espaguete e pausou a impressão (simulado)" };
}
export function pedidoParaFila(oficina, nome) {
  const peca = { id: nextId("peca"), nome, progresso: 0, minutosRestantes: 60, estado: "na fila" };
  oficina.fila.push(peca);
  return peca;
}

/** Saúde da mesa: bagunça/dívida visível só quando importa. */
export function saudeDaMesa(mesa) {
  const problemas = [];
  if (mesa.aprovacao) problemas.push("1 aprovação esperando");
  const vencidos = mesa.postits.filter((p) => /vencido/i.test(p.texto)).length;
  if (vencidos) problemas.push(`${vencidos} post-it(s) vencido(s)`);
  const contexto = Math.min(100, mesa.cartas.length * 9 + mesa.postits.length * 4);
  if (contexto > 70) problemas.push(`contexto ${contexto}%`);
  return { problemas, contexto, ok: problemas.length === 0 };
}
/** Arrumar: zonas organizadas, contexto compactado (simulado). */
export function arrumarMesa(mesa) {
  mesa.cartas.forEach((c) => { if (!c.zona) c.zona = "fontes"; });
  mesa.cartas.sort((a, b) => a.zona.localeCompare(b.zona));
  return { ok: true, cartas: mesa.cartas.length };
}

/** Busca espacial: cartas/blocos que casam com o termo. */
export function buscaEspacial(mesa, termo) {
  const t = termo.toLowerCase();
  const achados = [];
  mesa.cartas.forEach((c) => { if (c.nome.toLowerCase().includes(t)) achados.push({ tipo: "carta", nome: c.nome }); });
  if ((mesa.resultado.titulo || "").toLowerCase().includes(t)) achados.push({ tipo: "resultado", nome: mesa.resultado.titulo });
  if (t.includes("preç") || t.includes("prec")) achados.push({ tipo: "resultado", nome: `preço R$ ${mesa.resultado.preco ?? "—"}` });
  mesa.postits.forEach((p) => { if (p.texto.toLowerCase().includes(t)) achados.push({ tipo: "post-it", nome: p.texto }); });
  return achados;
}

/** "E se…?" sandbox: estima sem tocar na mesa real, respeitando post-its. */
export function eSe(mesa, { preco } = {}) {
  const min = precoMinimo(mesa);
  const avisos = [];
  if (preco !== undefined && min !== null && preco < min)
    avisos.push(`Fere a constituição: preço mínimo R$ ${min}.`);
  const estimativa = preco !== undefined
    ? `A R$ ${preco}, margem estimada ${preco >= 15 ? "positiva" : "negativa"} (simulado).`
    : "Sem mudança para estimar.";
  return { estimativa, avisos, real: false };
}

/** Orçamento em fichas: gastar ficha de nuvem; sem fichas, volta ao local. */
export function gastarFicha(mesa, valor) {
  mesa.fichas = mesa.fichas ?? 20;
  if (valor > mesa.fichas) return { ok: false, motivo: "Sem fichas: o agente volta para o local.", fichas: mesa.fichas };
  mesa.fichas = Math.round((mesa.fichas - valor) * 100) / 100;
  mesa.custoHoje = Math.round(((mesa.custoHoje || 0) + valor) * 100) / 100;
  return { ok: true, fichas: mesa.fichas };
}

/* ---------------- Fase 4: pessoas e economia ---------------- */

/** Quarentena: mesa recebida entra com agentes dormindo, nada executa. */
export function colocarEmQuarentena(mesa) {
  mesa.quarentena = true;
  mesa.agentes = (mesa.agentes || []).map((a) => ({ ...a, dormindo: true, estado: "dormindo (quarentena)" }));
  mesa.ferramentas = (mesa.ferramentas || []).map((f) => ({ ...f, ligada: false }));
  return mesa;
}
export function aceitarDaQuarentena(mesa, { agentes = true, cartas = true } = {}) {
  if (agentes) mesa.agentes.forEach((a) => { a.dormindo = false; a.estado = "acordando"; });
  if (!cartas) mesa.cartas = [];
  mesa.quarentena = false;
  return mesa;
}

/** Negociação entre mesas, dentro da constituição (teto/mínimo). */
export function negociar(mesa, { item, pedido, teto }) {
  const min = precoMinimo(mesa);
  if (pedido <= teto) return { ok: true, fechado: pedido, texto: `${item} fechado a R$ ${pedido}, dentro do seu teto.` };
  const contra = Math.round(teto * 0.95);
  return {
    ok: false, contraproposta: contra,
    texto: `Ele pede R$ ${pedido}; sua regra é até R$ ${teto}. Contraproposta enviada: R$ ${contra}.` +
      (min !== null ? ` (Constituição da mesa: mínimo de venda R$ ${min}.)` : ""),
  };
}

/** Receitas de mesa: configurações prontas que montam a mesa. */
export const RECEITAS = {
  loja: { nome: "Mesa de loja", agentes: ["Pesquisador", "Redator", "Revisor"],
    postits: ["Nunca publicar sem foto"], constituicao: [{ texto: "Nunca vender abaixo de R$ 15", regra: { tipo: "preco_minimo", valor: 15 } }] },
  codigo: { nome: "Mesa de código", agentes: ["Implementador", "Testador", "Revisor"],
    postits: ["Testes verdes antes de aplicar"], constituicao: [{ texto: "Nunca aplicar sem testes" }] },
  estudos: { nome: "Mesa de estudos", agentes: ["Pesquisador", "Tutor"],
    postits: ["Explicar com exemplo"], constituicao: [] },
  madrugada: { nome: "Mesa de madrugada", agentes: ["Guardião"],
    postits: ["Só acordar o Igor se travar"], constituicao: [{ texto: "Cliente sempre respondido em 1h" }] },
};
export function montarReceita(chave) {
  const r = RECEITAS[chave];
  if (!r) throw new Error(`Receita desconhecida: ${chave}`);
  const mesa = createMesa({
    nome: r.nome, autonomia: chave === "madrugada" ? 1 : 0.5,
    resultado: { titulo: r.nome, legenda: "Mesa montada da receita. Solte cartas ou fale com a mesa." },
    constituicao: r.constituicao.map((a, i) => ({ id: `art-${chave}-${i}`, ...a })),
  });
  mesa.agentes = r.agentes.map((papel, i) => ({
    id: nextId("agente"), papel, estado: "pronto", cracha: "pede aprovação",
    tarefas: 0, correcoes: 0,
  }));
  r.postits.forEach((t) => addPostit(mesa, t, "receita"));
  return mesa;
}

/** Economia do mês: a mesa presta contas (estimativa honesta). */
export function economiaDoMes(mesa, valorHora = 50) {
  const vendas = mesa.vendasMes ?? 800;
  const custoNuvem = Math.round((mesa.custoHoje || 0) * 22 * 100) / 100;
  const horas = mesa.horasEconomizadas ?? 12;
  return {
    vendas, custoNuvem, horas,
    valorHoras: horas * valorHora,
    liquido: Math.round((vendas - custoNuvem + horas * valorHora) * 100) / 100,
    nota: "Horas economizadas são estimativa, não medição.",
  };
}

/** Mesa sonha: simulação local gera cartas de risco/oportunidade. */
export function sonhar(mesa) {
  return [
    { tipo: "risco", texto: "Se o post viralizar, o estoque acaba em 2 dias.", acao: "Preparar lote extra?" },
    { tipo: "oportunidade", texto: "Sexta à noite é quando sua audiência mais compra.", acao: "Agendar post de sexta 19h?" },
    { tipo: "risco", texto: `Filamento pode acabar no sábado se a fila crescer.`, acao: "Pedir filamento agora?" },
  ].map((s) => ({ ...s, simulado: true }));
}

/** Zoom em submesa: carta vira mesa, herdando post-its/constituição. */
export function cartaViraSubmesa(mesa, carta) {
  const sub = createMesa({
    nome: `${mesa.nome} › ${carta.nome}`,
    resultado: { titulo: carta.nome, legenda: carta.detalhe || "Submesa aberta por zoom." },
    constituicao: structuredClone(mesa.constituicao),
    autonomia: mesa.autonomia,
  });
  sub.postits = structuredClone(mesa.postits);
  sub.mesaMaeId = mesa.id;
  return sub;
}

/** Emenda à constituição: só com gesto deliberado (segurar). */
export function emendarConstituicao(mesa, texto, { segurou = false } = {}) {
  if (!segurou) return { ok: false, motivo: "Emendar a constituição exige segurar para confirmar." };
  mesa.constituicao.push({ id: nextId("artigo"), texto });
  return { ok: true, artigos: mesa.constituicao.length };
}

/** Agente veterano se aposenta e ensina o Aprendiz (conhecimento vira post-it). */
export function aposentarAgente(mesa, agenteId) {
  const agente = mesa.agentes.find((a) => a.id === agenteId);
  if (!agente) return { ok: false, motivo: "Agente não encontrado." };
  agente.estado = "aposentado, só revisando";
  agente.cracha = "só revisar";
  const postit = addPostit(mesa, `Regras do ${agente.papel} passadas ao Aprendiz`, agente.papel);
  let aprendiz = mesa.agentes.find((a) => a.papel === "Aprendiz");
  if (!aprendiz) {
    aprendiz = { id: nextId("agente"), papel: "Aprendiz", estado: "aprendendo", cracha: "pede aprovação", tarefas: 0, correcoes: 0 };
    mesa.agentes.push(aprendiz);
  }
  aprendiz.estado = "com crachá novo, aprendendo com o veterano";
  return { ok: true, postit, aprendiz };
}

/* Editor e terminal mínimos (paridade): cartas editáveis locais. */
export function cartaEditor(nome = "rascunho.md", conteudo = "") {
  return { tipo: "editor", nome, detalhe: "editável na mesa", zona: "em-uso", conteudo };
}
/** Terminal seguro simulado: só comandos de leitura conhecidos. */
export function comandoTerminal(cmd) {
  const c = cmd.trim().toLowerCase();
  if (c === "ajuda" || c === "help") return "Comandos locais simulados: ajuda, mesas, custo, saude. Nada executa no seu PC.";
  if (c === "mesas") return "Use as abas no topo — cada mesa é um projeto.";
  if (c === "custo") return "Veja a ficha de custo no topo da mesa.";
  if (c === "saude") return "Veja Saúde da mesa no menu •••.";
  return `“${cmd}” não roda aqui: terminal da mesa é simulado e só de leitura, por segurança.`;
}
