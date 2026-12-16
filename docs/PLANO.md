# Mesa Viva — plano de adoção (16/12/2026)

Conceito aprovado por Igor ("absurdo de bom"), despoluído (40→17 elementos de chrome).
Regras: paridade total (nada do app atual se perde, direto/indireto/bastidor);
implícito/mágica por padrão; só 4 coisas sempre visíveis (mesa, resultado,
quem espera você, falar/+Adicionar). Plano aprovado por Igor em 16/12/2026; implementação neste repositório (llama-mesa), stack Tauri 2 + Rust + Vue 3 +
Vite + TailwindCSS (pedida por Igor). Fases 0–4 implementadas na v1.0.0;
binário Tauri GUI valida no Windows/CI (ambiente Linux sem gdk/WebKit).

## Fase 0 — Fundação invisível (motor)
- Log de eventos por conversa/projeto (toda ação vira evento: carta criada,
  aprovação, ferramenta usada) — base de timeline, replay, desfazer, rastro.
- Snapshots dos arquivos tocados por marco (barato, local) + bifurcação
  reaproveitando Ramificar.
- Roteador de motor por agente (sensibilidade da carta, capacidade, fichas)
  sobre APIs/modelo local atuais; custo por tarefa registrado.
Critério: app atual igual por fora, eventos gravando por dentro.

## Fase 1 — Mesa como vista alternativa
- Nova vista "Mesa" ao lado da conversa atual, para um projeto: resultado no
  centro, cartas de arquivo, agentes na borda, post-its, carta de aprovação,
  timeline fina. Conversa continua existindo (falar com a mesa = composer).
- Soltar pasta/link; +Adicionar (API/MCP/regra) com quarentena e crachá;
  prateleira MCP só ícones; skills como cartas-livro.
- Escudo (constituição+autonomia implícita), ficha única de custo, menu •••.
Critério: Igor usa a mesa num projeto real por uma semana sem voltar ao chat
para o básico; matriz de paridade conferida item a item.

## Fase 2 — Tempo e confiança
- Timeline reversível + bifurcar daqui + comparar futuros; replay narrado;
  desfazer universal (Ctrl+Z da mesa); raio de impacto antes de executar;
  crachá/reputação do agente; Aprendiz propondo post-its.
Critério: errar e voltar atrás vira gesto comum, sem medo.

## Fase 3 — Mesas que trabalham sozinhas
- Robôs como mesas com relógio (madrugada), digest/silêncio inteligente,
  mesa de amanhã (compromissos no futuro), celular espelho, Modo Família.
- Oficina: fila de impressão + Vigia (câmera) — depende de integração real.
Critério: acordar com resumo e 1 carta esperando, não 20 notificações.

## Fase 4 — Mesas entre pessoas e economia
- Empacotar mesa (quarentena ao receber), mesa compartilhada com presença,
  negociação entre mesas dentro da constituição, receitas de mesa,
  economia/prestação de contas, mesa sonha (simulação ociosa local).
Critério: Bruno abre uma mesa sua idêntica, com replay, sem acesso ao seu PC.

## O que NÃO fazer
- Não virar rede social; não esconder custo; não aprender sem aprovar;
  não remover recurso atual antes da paridade fechar em zero perdidos;
  não encher a tela de novo (orçamento de chrome: ~17 elementos).
