# llama-mesa — Mesa Viva

O chat deixa de ser a interface; **o trabalho é a interface**.

Cada projeto é uma **mesa**: o resultado vivo no centro, agentes trabalhando
ao redor, arquivos como cartas, decisões como post-its, aprovações como
cartas esperando você, e uma linha do tempo reversível embaixo. Rodar local
vira superpoder: snapshot, replay e bifurcação grátis e privados.

**Stack (pedida por Igor): Tauri 2 + Rust + Vue 3 + Vite + TailwindCSS.**

## Arquitetura

```
crates/mesa-core/   Núcleo Rust (fonte da verdade): modelo mesa/cartas/
                    agentes/post-its, log de eventos, constituição que
                    barra, autonomia, bifurcação, quarentena, negociação,
                    economia, undo/redo, timeline reversível. cargo test.
src-tauri/          App desktop Tauri 2: comandos Rust expostos ao front
                    (get/set_estado, set_preco, bifurcar, undo/redo,
                    restaurar_marco, negociar, economia, reputação, exportar).
src/                Front Vue 3 + Tailwind (tema verde-petróleo), reatividade
  components/       Agentes, Cartas, Resultado, Aprovacao, PostIts,
                    Timeline, Oficina, Folha.
  store.js          Store reativa (ref/reactive/computed).
  bridge.js         No Tauri chama o Rust via invoke; no navegador usa o
  core/             espelho TS do núcleo — SÓ para dev web sem compilar
                    Rust. Regras críticas têm testes dos dois lados
                    (constituição, undo, bifurcação): tests/ + cargo test.
tests/              Testes do espelho TS (node --test).
docs/               PLANO.md (fases) e PARIDADE.md (matriz nada se perde).
```

## Como rodar

```bash
npm install
npm run dev          # web dev em http://localhost:5173 (espelho TS)
npm test             # testes JS do espelho
cargo test -p mesa-core   # testes do núcleo Rust
npm run build        # build do front (dist/)
npm run tauri:dev    # app desktop (precisa das libs do SO: WebView2 no Windows)
npm run tauri:build  # instalador Windows (NSIS/MSI) — valida no Windows/CI
```

> Neste ambiente Linux de desenvolvimento falta gdk/WebKit, então o binário
> Tauri GUI só compila/valida no Windows ou no CI (release em `windows-latest`).
> O núcleo Rust e o front Vue são testados/buildados aqui.

## O que funciona (Fases 1–4)

- **Fase 1** — mesas, resultado clicável, cartas, agentes com crachá,
  post-its, aprovação, timeline, escudo (constituição/autonomia), ficha de
  custo, menu •••, +Adicionar (API/MCP/regra/skill), soltar pasta/link,
  falar com a mesa (comandos locais reais), Ctrl+Z, exportar JSON.
- **Fase 2** — timeline reversível (toque num marco), bifurcar e comparar
  futuros, replay narrado com pausa, desfazer/refazer universal, raio de
  impacto antes de publicar, reputação do agente, Aprendiz propõe post-it.
- **Fase 3** — robô da madrugada (resumo), silêncio inteligente com pilha,
  mesa de amanhã (compromisso), celular espelho, Modo Família, Oficina
  (fila simulada, Vigia pausa no espaguete, estoque, pedido da loja),
  saúde + arrumar, busca espacial (Ctrl+K), "e se…?" sandbox, fichas.
- **Fase 4** — empacotar/receber mesa com quarentena (agentes dormindo,
  aceitar por item), Tycoon com Bruno (presença simulada, dois selos),
  negociação dentro da constituição, receitas de mesa, economia do mês
  (slider valor/hora), mesa sonha, zoom em submesa, emenda à constituição
  segurando o botão, veterano aposenta e ensina o Aprendiz.
- **Integrações reais** — +Adicionar API: endpoint OpenAI-compatível
  (base URL + modelo + chave só no localStorage do navegador, nunca
  exportada); "fale com a mesa" chama o endpoint de verdade quando ligado
  (fallback local sem chave). MCP por URL HTTP: `tools/list` JSON-RPC de
  verdade; sem URL respondendo, simulado **rotulado**.
- **Editor/terminal** — carta-editor de texto editável e carta-terminal
  simulada só de leitura (rotulada), fechando a matriz de paridade.

Simulado/horizonte (honesto): presença do Bruno, câmera da impressora,
negociação com fornecedor real, sonhos e economia são simulações locais
rotuladas; terminal não executa comandos no PC.

## Roteiro de teste manual

1. `npm run dev`, abra a mesa Martelo3D. Fale `preço 12` → constituição barra.
   Fale `preço 16`, `encurta`, `nova regra: responder em 1h`, `publica`
   (raio de impacto → Executar). Ctrl+Z desfaz, Ctrl+Shift+Z refaz.
2. Toque num marco da timeline → volta no tempo. Menu ••• › Rever como foi
   feito (pausar/bifurcar). Bifurcar daqui → compare e fique com um futuro.
3. Toque num agente (reputação). Menu › Aprendiz propõe → vire post-it.
4. Menu › Ligar silêncio → aprovação some da vista; abra a pilha.
   Mesa de amanhã → deixe um compromisso. Celular espelho → aprove lá.
   Modo Família → três coisas grandes.
5. Mesa Oficina: Avançar 10 min, Vigia: espaguete!, Pedido da loja → fila.
6. Menu › E se…? preço 12 → aviso da constituição. Fichas: gaste e coloque.
   Busca Ctrl+K "preço".
7. Empacotar mesa → baixe o JSON; Receber mesa → cole o JSON → quarentena →
   aceite. Negociar filamento → aprove a R$ 75. Receitas → monte uma mesa.
   Economia → mexa no slider. Sonhar → aceite uma preparação.
8. Clique na carta "Campanha de Natal" → zoom em submesa; volte à mesa-mãe.
   +Adicionar › Regra › Constituição → segure o botão para emendar.
   Menu › Aposentar veterano.
9. +Adicionar › API: aponte para seu llama-server (`http://localhost:8080/v1`)
   ou uma API externa, Teste de verdade, Salvar e ligar, e fale qualquer
   coisa fora dos comandos locais — a resposta vem da API real.
10. +Adicionar › MCP com URL de um servidor MCP HTTP → quarentena mostra as
    ferramentas reais; sem URL, aparece "simulado".

## Regras do conceito

1. **Paridade total** — tudo do llama-studio atual é possível aqui, direta ou
   indiretamente. Matriz em [docs/PARIDADE.md](docs/PARIDADE.md).
2. **Implícito/mágica por padrão** — autonomia inferida, mesa já arrumada,
   saúde só aparece quando há problema.
3. **Orçamento de chrome: ~17 elementos.** A mesa não se explica.
4. **Só 4 coisas sempre visíveis** — qual mesa, o resultado, quem espera
   você, falar/+Adicionar.
5. **Nada irreversível** — toda ação vira evento; desfazer é gesto comum.
6. **Privacidade por superfície** — borda da mesa = sua máquina; mesa
   recebida em quarentena; chaves nunca no pacote.

## Release

Versão **1.0.0** sincronizada em `package.json`, `Cargo.toml` (workspace) e
`src-tauri/tauri.conf.json` — sobem juntas em cada release.

```bash
git tag v1.0.0 && git push --tags
```

O workflow de release (Windows) roda testes JS+Rust, builda o Tauri e anexa
instalador NSIS/MSI + zip web à GitHub Release. CI roda `npm test`,
`cargo test -p mesa-core` e `npm run build` em push/PR na main.
