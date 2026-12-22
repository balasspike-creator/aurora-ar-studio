# AURORA AR v8.1 — Planetário WebGL2, Constelações & Mãos AR

Aplicação interativa de **Realidade Aumentada e Astronomia 3D** executada localmente (Node.js 20+), com motor **WebGL2 PBR + Bloom multi-pass ACES Filmic**, **Observatório do Sistema Solar Kepleriano**, **Atlas 3D de 10 Constelações J2000**, **Tour Guiado cinematográfico**, **Quiz interativo** e **controlo por mãos via webcam (`Mãos AR`)** usando MediaPipe Hands **100% local (sem CDN)**.

## Arranque Rápido

Requisito: **Node.js 20+** (testado em Node `v24.18.0`).

```bash
cd realidade-aumentada-studio
npm start
```

Depois abre: **http://localhost:3080**

> **Nota para câmara no telemóvel:** os navegadores móveis exigem `HTTPS` (ou `localhost`) para ativar `getUserMedia` e giroscópio. Em LAN HTTP, o modo **Estúdio/Planetário 3D** funciona normalmente.

## Testes Automatizados

```bash
npm test
```

Valida matemática 3D (`math3d.js`), matrizes e malhas WebGL2 sem `NaN` (`gl-math.js`, `gl-meshes.js`), mecânica Kepleriana + caudas anti-solares (`solar-system.js`), projeções face-on e silhuetas das 10 constelações (`constellations.js`), classificador de gestos (`hand-gestures.js`) e CRUD/segurança da API REST (`server.mjs`).

## Destaques da v8.1

- **Observatório Heliocêntrico:** Sol com plasma `fBm` e 4 arcos magnéticos de proeminência, 8 planetas + Plutão (inclinações e excentricidades reais), 12 luas, 2 cometas (**Halley** e **Hale-Bopp**) com cauda iónica sempre anti-solar, **420 asteroides**, **320 corpos da Cintura de Kuiper**, **JWST**, **Voyager 1**, sombra analítica real nos anéis de Saturno/Úrano, luzes noturnas nas cidades da Terra, **Poço Gravitacional** relativístico e **Heliosfera**.
- **Máquina do Tempo (Efemérides J2000):** seletor de datas reais + atalhos (**Hoje**, **Ago 2026 — Eclipse**, **Set 2040 — Alinhamento**, **Jan 2000 — J2000**), indicador persistente da época ativa e botão **`1× Tempo`** para retomar a simulação.
- **Comparador de Tamanhos (Escala):** alinha todos os 9 corpos junto ao limbo do Sol com régua graduada e **zero colisões** (incluindo os anéis completos de Saturno), enquadrado entre os painéis laterais.
- **Estrelas Cadentes & Chuva de Meteoros (`☄ Meteoros`):** 28 bólidos com halo ionizado e núcleo incandescente (os primeiros 8 cruzam o ecrã de imediato, incluindo em `Câmara AR`).
- **Poster Espacial HD (`1200×1600 PNG`):** exportação de poster de museu tanto para o **Sistema Solar** (com a data ativa e faixa de escalas) como para qualquer uma das **10 Constelações**.
- **Missão Interativa "Caça ao Céu" (`⌖ Missão`):** 8 desafios clicando diretamente em planetas/estrelas 3D (rato ou `Mãos AR`), etiquetas escondidas durante o jogo, anel pulsante de dica (manual ou após 2 falhas), pontuação por sequência e medalhas.
- **Atlas de 10 Constelações J2000:** palco face-on nítido sem distorção polar, silhuetas ilustrativas tracejadas, estrelas com 4 picos de difração, objetos de céu profundo (`M42`, `M45`, `M31`), slider **`Profundidade 3D (a.l.)`** para quebrar a ilusão plana e etiquetas anti-colisão.
- **Tour Guiado Cinematográfico (11 paragens):** barra de progresso a 60 FPS, pontos clicáveis, controlos `‹ / ⏸ / › / ✕`, órbita suave automática e revelação 3D ao vivo em **Órion**.
- **Quiz "Descobre o Céu":** 6 perguntas interativas com foco automático na constelação correspondente.
- **Mãos AR (MediaPipe Hands local):** cursor virtual com alcance confortável, **íman magnético (`48 px`)**, **clique automático *Dwell* (`0,9 s`)**, **Pinça** (clicar/arrastar sliders/rodar câmara), **Swipe** (trocar planeta/constelação/paragem), **✌️ Sinal de Paz** (ciclo `Sólido → Raio-X → Explodido` ou `Profundidade 3D`), **✊ Punho** (pausa) e **👐 2 mãos** (zoom).
- **4 Cenas AR:** `Sistema Solar`, `Hélice de DNA`, `Pavilhão Espacial` e `Astrolábio Armilar`.
- **Ferramentas AR:** `Câmara AR` com sonda de cor ambiente da sala, `Giroscópio`, `Régua Espacial AR`, `Marcador Fiducial SVG`, `Galeria PNG` persistida no servidor e fallback automático `localStorage` / Canvas 2D.

## Estrutura do Projeto

- [server.mjs](./server.mjs) — Servidor Node.js (estáticos com `no-store` em dev, cache `immutable` em `/vendor/`, API REST com mutex, validação PNG, CSP `'wasm-unsafe-eval'`, proteção *path traversal*).
- [public/index.html](./public/index.html) / [public/styles.css](./public/styles.css) — HUD espacial glassmorphic responsivo, scrollbars escuras, cursor virtual `#hand-cursor`, cartão `#tour-hud` e modais.
- [public/js/solar-system.js](./public/js/solar-system.js) — Solucionador Kepleriano (Newton-Raphson), 10 corpos, 12 luas, 2 cometas, Voyager 1 e poços gravitacionais.
- [public/js/constellations.js](./public/js/constellations.js) — 10 constelações J2000, projeção face-on, silhuetas, guias, `SKY_QUIZ` e `TOUR_STOPS`.
- [public/js/gl-shaders.js](./public/js/gl-shaders.js) — Shaders GLSL ES 3.00 (céu noturno com estrelas circulares e Via Láctea, plasma `fBm`, luzes da Terra, Grande Mancha Vermelha, sombras nos anéis, poço gravitacional, Bloom e ACES Filmic).
- [public/js/gl-meshes.js](./public/js/gl-meshes.js) / [public/js/gl-math.js](./public/js/gl-math.js) — Malhas indexadas de alta densidade e álgebra matricial WebGL2.
- [public/js/webgl-engine.js](./public/js/webgl-engine.js) — Motor WebGL2 PBR + Bloom FBO + recuperação `webglcontextlost`.
- [public/js/hand-gestures.js](./public/js/hand-gestures.js) / [public/js/hand-tracker.js](./public/js/hand-tracker.js) — Classificador puro de gestos e wrapper MediaPipe local (`public/vendor/mediapipe/`).
- [public/js/lighting-probe.js](./public/js/lighting-probe.js) — Sonda de cor/luminosidade da câmara em tempo real.
- [public/js/renderer.js](./public/js/renderer.js) — Overlay 2D (palco de constelações, estrelas de difração, etiquetas anti-colisão, Régua AR, esqueleto da mão) e fallback 2D.
- [public/js/models.js](./public/js/models.js) / [public/js/math3d.js](./public/js/math3d.js) / [public/js/api.js](./public/js/api.js) / [public/js/audio.js](./public/js/audio.js) / [public/js/app.js](./public/js/app.js) — Modelos fallback, matemática 3D, cliente REST, síntese Web Audio e orquestração.
- [public/js/ephemeris.js](./public/js/ephemeris.js) / [public/js/missions.js](./public/js/missions.js) / [public/js/poster-generator.js](./public/js/poster-generator.js) — Efemérides J2000 + layout sem colisões do Comparador de Tamanhos, Missão "Caça ao Céu" e gerador de Posters HD `1200×1600 PNG`.
- [docs/RELATORIO_AR.md](./docs/RELATORIO_AR.md) — Relatório técnico atualizado (v8.1) pronto para apresentação.
- [tests/smoke.test.mjs](./tests/smoke.test.mjs) — Suite de 10 testes automatizados (`node:test`).

## Atalhos de Teclado

- `1`–`4`: Selecionar modelo (`Solar`, `DNA`, `Pavilhão`, `Armilar`)
- `Espaço`: Pausar / Retomar simulação
- `R`: Centrar câmara
- `←` / `→`: Paragem anterior / seguinte durante o `Tour Guiado`
- `Delete`: Remover âncora selecionada (quando existem 2+ âncoras)
- `Esc`: Fechar modais / sair do Tour / limpar foco / cancelar medição
