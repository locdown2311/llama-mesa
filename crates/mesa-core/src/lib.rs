//! Núcleo da Mesa Viva (fonte da verdade das regras).
//! Modelo mesa/cartas/agentes/post-its, log de eventos, constituição que
//! barra, autonomia, bifurcação, quarentena, negociação e economia.
//! O espelho TS em `src/core/` existe só para dev web sem compilar Rust;
//! as regras críticas têm testes dos dois lados.

use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};

static SEQ: AtomicU64 = AtomicU64::new(1000);
fn next_id(prefixo: &str) -> String {
    format!("{}-{}", prefixo, SEQ.fetch_add(1, Ordering::Relaxed))
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Resultado {
    pub titulo: String,
    pub legenda: String,
    pub preco: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Carta {
    pub id: String,
    pub tipo: String, // arquivo|link|pasta|skill|editor|terminal
    pub nome: String,
    pub detalhe: String,
    pub zona: String, // fontes|em-uso|esperando|pronto
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Agente {
    pub id: String,
    pub papel: String,
    pub estado: String,
    pub cracha: String,
    #[serde(default)]
    pub tarefas: u64,
    #[serde(default)]
    pub correcoes: u64,
    #[serde(default)]
    pub dormindo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Postit {
    pub id: String,
    pub texto: String,
    pub autor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Artigo {
    pub id: String,
    pub texto: String,
    /// Ex.: ("preco_minimo", 15.0)
    #[serde(default)]
    pub regra: Option<(String, f64)>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Aprovacao {
    pub id: String,
    pub pergunta: String,
    pub detalhe: String,
    #[serde(default)]
    pub dois_selos: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Ferramenta {
    pub id: String,
    pub nome: String,
    pub cracha: String,
    pub ligada: bool,
    #[serde(default)]
    pub real: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Mesa {
    pub id: String,
    pub nome: String,
    pub resultado: Resultado,
    pub cartas: Vec<Carta>,
    pub agentes: Vec<Agente>,
    pub postits: Vec<Postit>,
    pub constituicao: Vec<Artigo>,
    /// 0 = me pergunte tudo, 1 = faça sozinho
    pub autonomia: f64,
    pub aprovacao: Option<Aprovacao>,
    pub custo_hoje: f64,
    pub fichas: f64,
    pub ferramentas: Vec<Ferramenta>,
    #[serde(default)]
    pub quarentena: bool,
    #[serde(default)]
    pub origem_id: Option<String>,
    #[serde(default)]
    pub mesa_mae_id: Option<String>,
    #[serde(default)]
    pub compromissos: Vec<String>,
    #[serde(default)]
    pub feitos_noite: Vec<String>,
    #[serde(default)]
    pub vendas_mes: f64,
    #[serde(default)]
    pub horas_economizadas: f64,
}

impl Mesa {
    pub fn nova(nome: &str) -> Self {
        Self {
            id: next_id("mesa"),
            nome: nome.to_string(),
            resultado: Resultado::default(),
            cartas: vec![],
            agentes: vec![],
            postits: vec![],
            constituicao: vec![],
            autonomia: 0.5,
            aprovacao: None,
            custo_hoje: 0.0,
            fichas: 20.0,
            ferramentas: vec![],
            quarentena: false,
            origem_id: None,
            mesa_mae_id: None,
            compromissos: vec![],
            feitos_noite: vec![],
            vendas_mes: 0.0,
            horas_economizadas: 0.0,
        }
    }

    pub fn preco_minimo(&self) -> Option<f64> {
        self.constituicao.iter().find_map(|a| match &a.regra {
            Some((tipo, valor)) if tipo == "preco_minimo" => Some(*valor),
            _ => None,
        })
    }

    /// Altera o preço respeitando a constituição.
    pub fn set_preco(&mut self, valor: f64) -> Result<f64, String> {
        if let Some(min) = self.preco_minimo() {
            if valor < min {
                let artigo = self
                    .constituicao
                    .iter()
                    .find(|a| matches!(&a.regra, Some((t, _)) if t == "preco_minimo"))
                    .map(|a| a.texto.clone())
                    .unwrap_or_default();
                return Err(format!("A constituição barra: {artigo}"));
            }
        }
        self.resultado.preco = Some(valor);
        Ok(valor)
    }

    pub fn encurtar_legenda(&mut self) -> String {
        let atual = self.resultado.legenda.clone();
        let curta = atual
            .split_inclusive(['.', '!', '?'])
            .next()
            .unwrap_or(&atual)
            .trim()
            .to_string();
        self.resultado.legenda = if curta.len() < atual.len() {
            curta
        } else {
            format!("{}…", atual.chars().take(60).collect::<String>().trim())
        };
        self.resultado.legenda.clone()
    }

    /// "me pergunta mais" diminui autonomia; "menos" aumenta. Passo 0.25.
    pub fn ajustar_autonomia(&mut self, direcao: &str) -> f64 {
        let delta = if direcao == "menos" { 0.25 } else { -0.25 };
        self.autonomia = (self.autonomia + delta).clamp(0.0, 1.0);
        self.autonomia
    }

    pub fn resolve_sozinha(&self) -> bool {
        self.autonomia >= 0.75
    }

    pub fn add_carta(&mut self, tipo: &str, nome: &str, detalhe: &str, zona: &str) -> Carta {
        let carta = Carta {
            id: next_id("carta"),
            tipo: tipo.to_string(),
            nome: nome.to_string(),
            detalhe: detalhe.to_string(),
            zona: zona.to_string(),
        };
        self.cartas.push(carta.clone());
        carta
    }

    pub fn add_postit(&mut self, texto: &str, autor: &str) -> Postit {
        let postit = Postit {
            id: next_id("postit"),
            texto: texto.to_string(),
            autor: autor.to_string(),
        };
        self.postits.push(postit.clone());
        postit
    }

    pub fn resolver_aprovacao(&mut self, aceito: bool) -> Option<(Aprovacao, bool)> {
        self.aprovacao.take().map(|a| (a, aceito))
    }

    /// Bifurcar: cópia profunda como futuro comparável.
    pub fn bifurcar(&self, rotulo: &str) -> Mesa {
        let mut copia = self.clone();
        copia.origem_id = Some(self.id.clone());
        copia.id = next_id("mesa");
        copia.nome = format!("{} · {}", self.nome, rotulo);
        copia
    }

    /// Quarentena: mesa recebida entra com agentes dormindo, nada executa.
    pub fn colocar_em_quarentena(&mut self) {
        self.quarentena = true;
        for a in &mut self.agentes {
            a.dormindo = true;
            a.estado = "dormindo (quarentena)".to_string();
        }
        for f in &mut self.ferramentas {
            f.ligada = false;
        }
    }

    pub fn aceitar_da_quarentena(&mut self, manter_cartas: bool) {
        for a in &mut self.agentes {
            a.dormindo = false;
            a.estado = "acordando".to_string();
        }
        if !manter_cartas {
            self.cartas.clear();
        }
        self.quarentena = false;
    }

    /// Gastar ficha de nuvem; sem fichas, o agente volta para o local.
    pub fn gastar_ficha(&mut self, valor: f64) -> Result<f64, String> {
        if valor > self.fichas {
            return Err("Sem fichas: o agente volta para o local.".to_string());
        }
        self.fichas = ((self.fichas - valor) * 100.0).round() / 100.0;
        self.custo_hoje = ((self.custo_hoje + valor) * 100.0).round() / 100.0;
        Ok(self.fichas)
    }

    /// Emenda à constituição: só com gesto deliberado (segurar).
    pub fn emendar_constituicao(&mut self, texto: &str, segurou: bool) -> Result<usize, String> {
        if !segurou {
            return Err("Emendar a constituição exige segurar para confirmar.".to_string());
        }
        self.constituicao.push(Artigo {
            id: next_id("artigo"),
            texto: texto.to_string(),
            regra: None,
        });
        Ok(self.constituicao.len())
    }

    /// Zoom: carta vira submesa herdando constituição e post-its.
    pub fn carta_vira_submesa(&self, carta: &Carta) -> Mesa {
        let mut sub = Mesa::nova(&format!("{} › {}", self.nome, carta.nome));
        sub.resultado.titulo = carta.nome.clone();
        sub.resultado.legenda = carta.detalhe.clone();
        sub.constituicao = self.constituicao.clone();
        sub.postits = self.postits.clone();
        sub.autonomia = self.autonomia;
        sub.mesa_mae_id = Some(self.id.clone());
        sub
    }
}

/// Negociação entre mesas, dentro do teto do post-it/constituição.
pub fn negociar(item: &str, pedido: f64, teto: f64) -> (bool, f64, String) {
    if pedido <= teto {
        (
            true,
            pedido,
            format!("{item} fechado a R$ {pedido:.2}, dentro do seu teto."),
        )
    } else {
        let contra = (teto * 0.95).round();
        (
            false,
            contra,
            format!(
                "Ele pede R$ {pedido:.2}; sua regra é até R$ {teto:.2}. Contraproposta enviada: R$ {contra:.2}."
            ),
        )
    }
}

/// Economia do mês: a mesa presta contas (horas = estimativa honesta).
pub fn economia_do_mes(mesa: &Mesa, valor_hora: f64) -> serde_json::Value {
    let custo_nuvem = (mesa.custo_hoje * 22.0 * 100.0).round() / 100.0;
    let valor_horas = mesa.horas_economizadas * valor_hora;
    serde_json::json!({
        "vendas": mesa.vendas_mes,
        "custoNuvem": custo_nuvem,
        "horas": mesa.horas_economizadas,
        "valorHoras": valor_horas,
        "liquido": ((mesa.vendas_mes - custo_nuvem + valor_horas) * 100.0).round() / 100.0,
        "nota": "Horas economizadas são estimativa, não medição."
    })
}

/// Reputação/crachá do agente.
pub fn reputacao(agente: &Agente) -> serde_json::Value {
    let experiencia = if agente.tarefas < 10 {
        "em experiência"
    } else if agente.tarefas < 100 {
        "confiável"
    } else {
        "veterano"
    };
    serde_json::json!({
        "papel": agente.papel,
        "cracha": agente.cracha,
        "estado": agente.estado,
        "tarefas": agente.tarefas,
        "correcoes": agente.correcoes,
        "experiencia": experiencia,
        "resumo": format!("{} tarefas · você corrigiu {} · nunca publicou sem aprovar",
            agente.tarefas, agente.correcoes)
    })
}

/* ---------------- Log de eventos + estado com desfazer ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Evento {
    pub id: u64,
    pub tipo: String,
    pub mesa_id: Option<String>,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Estado {
    pub mesas: Vec<Mesa>,
    pub active_id: Option<String>,
    pub eventos: Vec<Evento>,
    #[serde(skip)]
    pub undo_stack: Vec<(String, Vec<Mesa>, Option<String>)>,
    #[serde(skip)]
    pub redo_stack: Vec<(String, Vec<Mesa>, Option<String>)>,
    /// Marcos da timeline reversível: (id do evento, label, snapshot)
    #[serde(skip)]
    pub marcos: Vec<(u64, String, Vec<Mesa>, Option<String>)>,
}

impl Estado {
    pub fn ativa(&self) -> Option<&Mesa> {
        self.mesas.iter().find(|m| Some(&m.id) == self.active_id.as_ref())
    }
    pub fn ativa_mut(&mut self) -> Option<&mut Mesa> {
        let id = self.active_id.clone()?;
        self.mesas.iter_mut().find(|m| m.id == id)
    }

    fn snapshot(&self) -> (Vec<Mesa>, Option<String>) {
        (self.mesas.clone(), self.active_id.clone())
    }

    /// Registra evento + snapshot para desfazer/marco. Chamar ANTES de mutar
    /// é responsabilidade do comando; aqui só o registro pós-ação.
    pub fn registrar(&mut self, label: &str, tipo: &str, antes: (Vec<Mesa>, Option<String>)) {
        self.undo_stack.push((label.to_string(), antes.0, antes.1));
        self.redo_stack.clear();
        let id = SEQ.fetch_add(1, Ordering::Relaxed);
        self.eventos.push(Evento {
            id,
            tipo: tipo.to_string(),
            mesa_id: self.active_id.clone(),
            label: label.to_string(),
        });
        let (mesas, ativa) = self.snapshot();
        self.marcos.push((id, label.to_string(), mesas, ativa));
    }

    pub fn snapshot_antes(&self) -> (Vec<Mesa>, Option<String>) {
        self.snapshot()
    }

    pub fn undo(&mut self) -> Option<String> {
        let (label, mesas, ativa) = self.undo_stack.pop()?;
        let atual = self.snapshot();
        self.redo_stack.push((label.clone(), atual.0, atual.1));
        self.mesas = mesas;
        self.active_id = ativa;
        Some(label)
    }

    pub fn redo(&mut self) -> Option<String> {
        let (label, mesas, ativa) = self.redo_stack.pop()?;
        let atual = self.snapshot();
        self.undo_stack.push((label.clone(), atual.0, atual.1));
        self.mesas = mesas;
        self.active_id = ativa;
        Some(label)
    }

    /// Timeline reversível: volta ao estado do marco (desfazível).
    pub fn restaurar_marco(&mut self, marco_id: u64) -> Option<String> {
        let (_, label, mesas, ativa) = self.marcos.iter().find(|m| m.0 == marco_id)?.clone();
        let atual = self.snapshot();
        self.undo_stack
            .push((format!("voltar de “{label}”"), atual.0, atual.1));
        self.redo_stack.clear();
        self.mesas = mesas;
        self.active_id = ativa;
        Some(label)
    }

    /// Exportar pacote (chaves nunca vão dentro — nem existem aqui).
    pub fn exportar_json(&self) -> String {
        serde_json::json!({
            "versao": 1,
            "mesas": self.mesas,
            "activeId": self.active_id,
            "eventos": self.eventos,
        })
        .to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn loja() -> Mesa {
        let mut m = Mesa::nova("Martelo3D");
        m.resultado.preco = Some(17.9);
        m.resultado.legenda =
            "Mini Jesus impresso em 3D. Perfeito para o Natal da família inteira!".into();
        m.constituicao.push(Artigo {
            id: "a1".into(),
            texto: "Nunca vender abaixo de R$ 15".into(),
            regra: Some(("preco_minimo".into(), 15.0)),
        });
        m
    }

    #[test]
    fn constituicao_barra_preco_abaixo_do_minimo() {
        let mut m = loja();
        assert!(m.set_preco(12.0).is_err());
        assert_eq!(m.resultado.preco, Some(17.9));
        assert_eq!(m.set_preco(15.0), Ok(15.0));
    }

    #[test]
    fn autonomia_com_teto_e_piso() {
        let mut m = loja();
        assert_eq!(m.ajustar_autonomia("menos"), 0.75);
        assert!(m.resolve_sozinha());
        assert_eq!(m.ajustar_autonomia("menos"), 1.0);
        assert_eq!(m.ajustar_autonomia("menos"), 1.0);
        assert_eq!(m.ajustar_autonomia("mais"), 0.75);
    }

    #[test]
    fn bifurcacao_independente() {
        let m = loja();
        let mut b = m.bifurcar("bifurcação");
        assert_ne!(b.id, m.id);
        assert_eq!(b.origem_id.as_deref(), Some(m.id.as_str()));
        b.set_preco(16.0).unwrap();
        assert_eq!(m.resultado.preco, Some(17.9));
    }

    #[test]
    fn quarentena_dorme_e_aceitar_acorda() {
        let mut m = loja();
        m.agentes.push(Agente {
            id: "ag1".into(), papel: "Redator".into(), estado: "escrevendo".into(),
            cracha: "escreve".into(), tarefas: 1200, correcoes: 3, dormindo: false,
        });
        m.ferramentas.push(Ferramenta {
            id: "f1".into(), nome: "Shopee".into(), cracha: "pede aprovação".into(),
            ligada: true, real: false,
        });
        m.colocar_em_quarentena();
        assert!(m.agentes[0].dormindo);
        assert!(!m.ferramentas[0].ligada);
        m.aceitar_da_quarentena(true);
        assert!(!m.quarentena && !m.agentes[0].dormindo);
    }

    #[test]
    fn negociacao_respeita_teto() {
        assert!(negociar("PLA 1kg", 70.0, 75.0).0);
        let (ok, contra, _) = negociar("PLA 1kg", 89.0, 75.0);
        assert!(!ok && contra <= 75.0);
    }

    #[test]
    fn fichas_e_emenda_e_submesa() {
        let mut m = loja();
        m.fichas = 1.0;
        assert!(m.gastar_ficha(0.4).is_ok());
        assert!(m.gastar_ficha(5.0).is_err());
        assert!(m.emendar_constituicao("Nova regra", false).is_err());
        assert!(m.emendar_constituicao("Nova regra", true).is_ok());
        let carta = m.add_carta("arquivo", "Campanha", "zoom", "em-uso");
        let sub = m.carta_vira_submesa(&carta);
        assert_eq!(sub.mesa_mae_id.as_deref(), Some(m.id.as_str()));
        assert_eq!(sub.constituicao.len(), m.constituicao.len());
    }

    #[test]
    fn undo_redo_e_timeline_reversivel() {
        let mut e = Estado::default();
        let m = loja();
        let antes = e.snapshot_antes();
        e.mesas.push(m);
        e.active_id = Some(e.mesas[0].id.clone());
        e.registrar("mesa criada", "mesa.criada", antes);
        let antes = e.snapshot_antes();
        e.ativa_mut().unwrap().set_preco(16.0).unwrap();
        e.registrar("preço 16", "resultado.preco_alterado", antes);
        let marco = e.marcos.last().unwrap().0;
        let antes = e.snapshot_antes();
        e.ativa_mut().unwrap().add_postit("Tom direto", "você");
        e.registrar("post-it", "postit.colado", antes);
        assert_eq!(e.ativa().unwrap().postits.len(), 1);
        e.restaurar_marco(marco);
        assert_eq!(e.ativa().unwrap().postits.len(), 0);
        assert_eq!(e.ativa().unwrap().resultado.preco, Some(16.0));
        e.undo();
        assert_eq!(e.ativa().unwrap().postits.len(), 1);
        e.redo();
        assert_eq!(e.ativa().unwrap().postits.len(), 0);
    }

    #[test]
    fn economia_e_reputacao() {
        let mut m = loja();
        m.vendas_mes = 800.0;
        m.horas_economizadas = 12.0;
        m.custo_hoje = 0.4;
        let eco = economia_do_mes(&m, 50.0);
        assert!(eco["liquido"].as_f64().unwrap() > 800.0);
        let ag = Agente {
            id: "a".into(), papel: "Redator".into(), estado: "x".into(),
            cracha: "escreve".into(), tarefas: 1200, correcoes: 3, dormindo: false,
        };
        assert_eq!(reputacao(&ag)["experiencia"], "veterano");
    }
}
