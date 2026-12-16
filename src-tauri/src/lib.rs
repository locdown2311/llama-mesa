//! App desktop Tauri 2 — casca fina sobre o crate `mesa-core`.
//! O front Vue chama estes comandos via invoke; no navegador (dev web)
//! usa o espelho TS em `src/core/`, com as mesmas regras testadas.

use mesa_core::{economia_do_mes, negociar, reputacao, Estado, Mesa};
use std::sync::Mutex;
use tauri::State;

struct AppState(Mutex<Estado>);

fn estado_json(e: &Estado) -> serde_json::Value {
    serde_json::json!({
        "mesas": e.mesas,
        "activeId": e.active_id,
        "eventos": e.eventos,
        "marcos": e.marcos.iter().map(|m| serde_json::json!({"id": m.0, "label": m.1})).collect::<Vec<_>>(),
    })
}

#[tauri::command]
fn get_estado(state: State<AppState>) -> serde_json::Value {
    estado_json(&state.0.lock().unwrap())
}

/// Substitui o estado inteiro (seed/import do front) registrando evento.
#[tauri::command]
fn set_estado(state: State<AppState>, mesas: Vec<Mesa>, active_id: Option<String>) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    let antes = e.snapshot_antes();
    e.mesas = mesas;
    e.active_id = active_id;
    e.registrar("estado carregado", "mesa.criada", antes);
    estado_json(&e)
}

#[tauri::command]
fn set_preco(state: State<AppState>, valor: f64) -> Result<serde_json::Value, String> {
    let mut e = state.0.lock().unwrap();
    let antes = e.snapshot_antes();
    let mesa = e.ativa_mut().ok_or("sem mesa ativa")?;
    mesa.set_preco(valor)?; // constituição barra aqui, no Rust
    e.registrar(&format!("preço R$ {valor:.2}"), "resultado.preco_alterado", antes);
    Ok(estado_json(&e))
}

#[tauri::command]
fn ajustar_autonomia(state: State<AppState>, direcao: String) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    let antes = e.snapshot_antes();
    if let Some(m) = e.ativa_mut() {
        m.ajustar_autonomia(&direcao);
    }
    e.registrar(&format!("autonomia: pergunta {direcao}"), "autonomia.ajustada", antes);
    estado_json(&e)
}

#[tauri::command]
fn bifurcar(state: State<AppState>) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    let antes = e.snapshot_antes();
    if let Some(m) = e.ativa().cloned() {
        let copia = m.bifurcar("bifurcação");
        e.mesas.push(copia);
    }
    e.registrar("mesa bifurcada", "mesa.bifurcada", antes);
    estado_json(&e)
}

#[tauri::command]
fn undo(state: State<AppState>) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    e.undo();
    estado_json(&e)
}

#[tauri::command]
fn redo(state: State<AppState>) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    e.redo();
    estado_json(&e)
}

#[tauri::command]
fn restaurar_marco(state: State<AppState>, marco_id: u64) -> serde_json::Value {
    let mut e = state.0.lock().unwrap();
    e.restaurar_marco(marco_id);
    estado_json(&e)
}

#[tauri::command]
fn negociar_cmd(item: String, pedido: f64, teto: f64) -> serde_json::Value {
    let (ok, valor, texto) = negociar(&item, pedido, teto);
    serde_json::json!({ "ok": ok, "valor": valor, "texto": texto })
}

#[tauri::command]
fn economia_cmd(state: State<AppState>, valor_hora: f64) -> serde_json::Value {
    let e = state.0.lock().unwrap();
    match e.ativa() {
        Some(m) => economia_do_mes(m, valor_hora),
        None => serde_json::json!({}),
    }
}

#[tauri::command]
fn reputacao_cmd(state: State<AppState>, agente_id: String) -> serde_json::Value {
    let e = state.0.lock().unwrap();
    e.ativa()
        .and_then(|m| m.agentes.iter().find(|a| a.id == agente_id))
        .map(reputacao)
        .unwrap_or_else(|| serde_json::json!({}))
}

#[tauri::command]
fn exportar(state: State<AppState>) -> String {
    state.0.lock().unwrap().exportar_json()
}


/// Chamada HTTP feita pelo Rust (sem CORS do WebView): a chave vai direto
/// do app para a API do usuário, sem passar por servidor nenhum.
fn http_json(metodo: &str, url: &str, chave: &str, corpo: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    let agente = ureq::AgentBuilder::new()
        .timeout(std::time::Duration::from_secs(120))
        .build();
    let mut req = if metodo == "POST" { agente.post(url) } else { agente.get(url) };
    if !chave.trim().is_empty() {
        req = req.set("authorization", &format!("Bearer {}", chave.trim()));
    }
    let resp = match corpo {
        Some(c) => req.send_json(c),
        None => req.call(),
    };
    match resp {
        Ok(r) => r.into_json().map_err(|e| format!("resposta não é JSON: {e}")),
        Err(ureq::Error::Status(codigo, r)) => {
            let txt = r.into_string().unwrap_or_default();
            Err(format!("HTTP {codigo}: {}", txt.chars().take(300).collect::<String>()))
        }
        Err(e) => Err(format!("sem resposta: {e}")),
    }
}

#[tauri::command]
fn api_testar(base_url: String, chave: String) -> Result<serde_json::Value, String> {
    let url = format!("{}/models", base_url.trim().trim_end_matches('/'));
    http_json("GET", &url, &chave, None)
}

#[tauri::command]
fn api_chat(base_url: String, chave: String, modelo: String, sistema: String, texto: String) -> Result<String, String> {
    let url = format!("{}/chat/completions", base_url.trim().trim_end_matches('/'));
    let corpo = serde_json::json!({
        "model": modelo,
        "messages": [
            {"role": "system", "content": sistema},
            {"role": "user", "content": texto}
        ]
    });
    let data = http_json("POST", &url, &chave, Some(corpo))?;
    Ok(data["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or("(sem resposta)")
        .to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState(Mutex::new(Estado::default())))
        .invoke_handler(tauri::generate_handler![
            get_estado,
            set_estado,
            set_preco,
            ajustar_autonomia,
            bifurcar,
            undo,
            redo,
            restaurar_marco,
            negociar_cmd,
            economia_cmd,
            reputacao_cmd,
            exportar,
            api_testar,
            api_chat
        ])
        .run(tauri::generate_context!())
        .expect("erro ao rodar o llama-mesa");
}
