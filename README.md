# llama-mesa — Mesa Viva

O chat deixa de ser a interface; **o trabalho é a interface**.

Cada projeto é uma **mesa**: o resultado vivo no centro, agentes trabalhando
ao redor, arquivos como cartas, decisões como post-its, aprovações como
cartas esperando você, e uma linha do tempo reversível embaixo. Rodar local
vira superpoder: snapshot, replay e bifurcação grátis e privados.

## Como rodar

Zero dependências. Precisa só de Node 24 (testes/servidor) ou qualquer
servidor estático:

```bash
npm run dev     # http://localhost:5173
npm test        # node --test
# ou: python3 -m http.server
```

Abra, fale com a mesa: `encurta`, `preço 16`, `nova regra: …`,
`me pergunta mais/menos`. Solte um link ou arquivos sobre a mesa.
Ctrl+Z desfaz qualquer coisa.

## Regras do conceito

1. **Paridade total** — tudo do llama-studio atual é possível aqui, direta ou
   indiretamente. Matriz honesta em [docs/PARIDADE.md](docs/PARIDADE.md).
2. **Implícito/mágica por padrão** — autonomia inferida, mesa já arrumada,
   saúde só aparece quando há problema.
3. **Orçamento de chrome: ~17 elementos** ao redor da mesa. A mesa não se
   explica; ela é óbvia ou mágica.
4. **Só 4 coisas sempre visíveis** — qual mesa, o resultado, quem espera
   você, falar/+Adicionar.
5. **Nada irreversível** — toda ação vira evento; desfazer é gesto comum.
6. **Privacidade por superfície** — a borda da mesa é a sua máquina; mesa
   recebida abre em quarentena; chaves nunca vão no pacote exportado.

## Estado

Fase 0+1 inicial: log de eventos, modelo da mesa com constituição que barra,
desfazer por snapshot, persistência local, exportar/importar JSON, UI
despoluída com 3 mesas de exemplo e fluxos de +Adicionar (API/MCP/regra,
simulados onde dependem de integração real). Plano em
[docs/PLANO.md](docs/PLANO.md).

Estrutura: `src/core/` (regras puras, testáveis), `src/app.js` (UI),
`tests/` (node --test).

## Release

Repositório público, release automático por tag. A versão do `package.json`
sobe junto em cada release (mesmo commit da tag):

```bash
# 1. suba "version" no package.json (ex.: 0.1.0 → 0.2.0) e commite
# 2. crie e envie a tag:
git tag v0.1.0
git push --tags
```

O workflow `.github/workflows/release.yml` roda os testes, empacota
`llama-mesa-<versão>.zip` (index.html, src/, docs/, README, package.json) e
cria a GitHub Release com notas geradas e o zip anexado. Também dá para
disparar manualmente em Actions › Release › Run workflow, informando a
versão. CI (`.github/workflows/ci.yml`) roda `npm test` em push/PR na main.
