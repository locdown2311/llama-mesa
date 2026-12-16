// Modelo da mesa: cartas, agentes, post-its, constituição e autonomia.
// Regras puras, sem DOM — testáveis em Node.

let uid = 0;
const nextId = (p) => `${p}-${++uid}`;

export function createMesa({ nome, resultado = {}, constituicao = [], autonomia = 0.5 }) {
  return {
    id: nextId("mesa"),
    nome,
    resultado: { titulo: "", legenda: "", preco: null, ...resultado },
    cartas: [], // {id, tipo: arquivo|link|pasta|skill, nome, detalhe, zona}
    agentes: [], // {id, papel, estado, cracha}
    postits: [], // {id, texto, autor}
    constituicao, // {id, texto, regra?: {tipo:'preco_minimo', valor}}
    autonomia: clampAutonomia(autonomia), // 0 = me pergunte tudo, 1 = faça sozinho
    aprovacao: null, // {id, pergunta, detalhe} esperando você
    custoHoje: 0,
    ferramentas: [], // prateleira MCP {id, nome, cracha, ligada}
  };
}

export const clampAutonomia = (v) => Math.min(1, Math.max(0, Number(v) || 0));

export function addCarta(mesa, { tipo = "arquivo", nome, detalhe = "", zona = "fontes" }) {
  const carta = { id: nextId("carta"), tipo, nome, detalhe, zona };
  mesa.cartas.push(carta);
  return carta;
}

export function addPostit(mesa, texto, autor = "você") {
  const postit = { id: nextId("postit"), texto, autor };
  mesa.postits.push(postit);
  return postit;
}

export function precoMinimo(mesa) {
  const art = mesa.constituicao.find((a) => a.regra?.tipo === "preco_minimo");
  return art ? art.regra.valor : null;
}

/** Altera o preço respeitando a constituição. Retorna {ok} ou {ok:false, artigo}. */
export function setPreco(mesa, valor) {
  const min = precoMinimo(mesa);
  if (min !== null && valor < min) {
    const artigo = mesa.constituicao.find((a) => a.regra?.tipo === "preco_minimo");
    return { ok: false, artigo, motivo: `A constituição barra: ${artigo.texto}` };
  }
  mesa.resultado.preco = valor;
  return { ok: true, preco: valor };
}

export function encurtarLegenda(mesa) {
  const atual = mesa.resultado.legenda || "";
  const curta = atual.split(/(?<=[.!?])\s+/)[0] || atual;
  mesa.resultado.legenda = curta.length < atual.length ? curta : atual.slice(0, 60).trim() + "…";
  return mesa.resultado.legenda;
}

/** "me pergunta mais" diminui autonomia; "menos" aumenta. Passo fixo de 0.25. */
export function ajustarAutonomia(mesa, direcao) {
  mesa.autonomia = clampAutonomia(mesa.autonomia + (direcao === "menos" ? 0.25 : -0.25));
  return mesa.autonomia;
}

export function resolverAprovacao(mesa, aceito) {
  if (!mesa.aprovacao) return null;
  const resolvida = { ...mesa.aprovacao, aceito };
  mesa.aprovacao = null;
  return resolvida;
}

/** Autonomia alta resolve aprovações de baixo risco sozinha (implícito/mágica). */
export const resolveSozinha = (mesa) => mesa.autonomia >= 0.75;
