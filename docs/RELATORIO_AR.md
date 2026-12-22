# Relatório Técnico — AURORA AR v8.1

**Tema:** Planetário WebGL2 e Aplicação WebAR Interativa com Constelações 3D, Efemérides J2000, Gamificação, Controlo por Mãos (MediaPipe) e Persistência Espacial  
**Versão:** 8.1.0  
**Tecnologias:** Node.js (v20+), WebGL2 (GLSL ES 3.00 customizado com Bloom + ACES Filmic), Canvas 2D HUD, WebRTC (`getUserMedia`), `DeviceOrientationEvent`, MediaPipe Hands (`@mediapipe/tasks-vision` local/WASM), Web Audio API.

---

## 1. Enquadramento e Objetivo

A Realidade Aumentada (RA/AR) sobrepõe elementos digitais tridimensionais ao ambiente físico em tempo real, permitindo explorar modelos científicos complexos com interação natural.

O **AURORA AR v8.1** evoluiu de um protótipo básico Canvas 2D para uma **plataforma educativa e demonstrativa completa de astronomia e WebAR**, integrando:

1. **Renderização PBR em WebGL2 sem CDNs** (com fallback automático para Canvas 2D e recuperação de perda de contexto WebGL).
2. **Observatório Heliocêntrico Kepleriano** (10 corpos principais, 12 luas, 2 cometas, cinturas de asteroides e Kuiper, iluminação solar real e deformação gravitacional do espaço-tempo).
3. **Atlas de 10 Constelações J2000** com projeção face-on livre de distorção polar, silhuetas ilustrativas, objetos de céu profundo (`M42`, `M45`, `M31`) e revelação de **Profundidade 3D real em anos-luz**.
4. **Controlo natural por gestos (`Mãos AR`)** totalmente local (WASM + modelo `.task` servidos pelo próprio backend) com **íman magnético**, **clique automático *Dwell***, **Swipe**, **Sinal de Paz**, **Pinça** e **Zoom com duas mãos**.
5. **Persistência segura no servidor Node.js** para âncoras, medições da Régua AR, ambiente de iluminação e galeria de fotografias PNG compositadas.

---

## 2. Arquitetura em Dupla Camada

```text
[Utilizador: Desktop / Telemóvel]
        │
        ▼
[Frontend WebGL2 / WebAR — public/]
  ├── <video> WebRTC            → Feed de câmara real + sonda de luz ambiente (lighting-probe.js)
  ├── <canvas id="gl-canvas">   → Motor WebGL2 PBR + Sky Dome Via Láctea + Bloom multi-pass ACES
  ├── <canvas id="ar-canvas">   → HUD vetorial nítido: palco face-on de constelações, picos de
  │                               difração, etiquetas anti-colisão, Régua AR, esqueleto de mão
  ├── js/solar-system.js        → Solucionador Kepleriano (Newton-Raphson) puro em ESM
  ├── js/constellations.js      → 10 constelações J2000, silhuetas, Quiz e 11 paragens de Tour
  ├── js/hand-gestures.js       → Classificador puro de gestos (Swipe, Paz, Pinça, Punho, 2 Mãos)
  ├── js/hand-tracker.js        → MediaPipe Hands local (public/vendor/mediapipe/ — zero CDN)
  ├── js/audio.js               → Síntese sonora Web Audio (acordes, cliques, ambiente espacial)
  ├── js/api.js                 → Sincronização REST com fallback transparente para localStorage
  └── js/app.js                 → Orquestração de estado, Air-Mouse, Tour Director e gestos
        │
        ▼  REST JSON (/api/state, /api/anchors, /api/measurements, /api/snapshots, /api/settings)
[Backend Node.js — server.mjs]
  ├── Cache immutable (7 dias) para /vendor/ (WASM & modelo .task)
  ├── Cabeçalhos CSP ('wasm-unsafe-eval' blob:), Permissions-Policy e X-Content-Type-Options
  ├── Fila mutex para evitar perda de dados em escritas concorrentes
  └── Persistência atómica em disco (data/ar-state.json e data/snapshots/*.png)
```

---

## 3. Funcionalidades Principais

### 3.1 Observatório do Sistema Solar
- **Mecânica orbital Kepleriana:** resolução de $M = E - e\sin E$ por Newton-Raphson com excentricidades, inclinações orbitais, nós ascendentes e inclinações axiais reais (ex.: Vénus `177.4°`, Úrano `97.8°`).
- **Astrofísica em GLSL:** plasma solar `fBm` com 4 arcos magnéticos de proeminência, terminador dia/noite heliocêntrico (`uSunPos`), **luzes douradas de cidades no lado noturno da Terra**, Grande Mancha Vermelha (Júpiter), calotes polares (Marte), lava (Io), gelo fraturado (Europa), *Tombaugh Regio* (Plutão), sombra cilíndrica analítica real nos anéis de Saturno/Úrano com divisões de **Cassini** e **Encke**.
- **População espacial:** 12 luas, 2 cometas (**Halley** e **Hale-Bopp**) com cauda iónica sempre oposta ao Sol, **420 asteroides**, **320 corpos da Cintura de Kuiper**, **JWST** (L2), **Voyager 1**, **Heliosfera** e **Poço Gravitacional** (malha `68×68` deformada em tempo real pela massa dos astros).

### 3.2 Constelações 3D, Tour Guiado & Quiz
- **10 Constelações:** Órion (`M42`), Ursa Maior, Ursa Menor (Polaris), Cassiopeia, Cruzeiro do Sul, Escorpião, Cisne, Lira, Touro (`M45` Plêiades) e Pégaso (`M31` Andrómeda).
- **Palco Face-On Anti-Distorção:** projeta cada constelação focada com proporção fiel (eliminando o esmagamento polar), linhas duplas luminosas, silhueta tracejada translúcida, estrelas com 4 picos de difração e solver iterativo anti-colisão nas etiquetas (18 iterações).
- **Profundidade 3D (`0% → 100%`):** desloca as estrelas ao longo do eixo `Z` pelas suas distâncias reais em anos-luz.
- **Tour Guiado (11 paragens):** cartão cinematográfico próprio com barra de progresso a 60 FPS, órbita automática, pontos clicáveis e revelação 3D automática em Órion.
- **Quiz "Descobre o Céu":** 6 perguntas que orientam o céu 3D para a resposta correta.

### 3.3 Interação Espacial & `Mãos AR`
- **MediaPipe Hands 100% local:** zero chamadas externas após instalação (assets `wasm/` podados de `mask_tracker` poupando ~37,5 MB).
- **Rato no Ar ergonómico:** mapeamento confortável `[0.14..0.86] → [0..1]`, assistência magnética (`48 px`), clique automático *Dwell* (`0,9 s` com anel SVG), **Pinça** para rodar/clicar/arrastar sliders, **Swipe** para navegar, **✌️ Sinal de Paz** para mudar modo (`Sólido / Raio-X / Explodido` ou `Profundidade 3D`), **✊ Punho** para pausar e **👐 Duas mãos** para zoom.
- **Outras cenas AR:** `Hélice de DNA` tubular bio-luminescente, `Pavilhão Espacial` em titânio e `Astrolábio Armilar` (Esfera de Dyson).

---

## 4. Segurança, Qualidade e Testes

- **Segurança:** CSP estrita com `'wasm-unsafe-eval'`, validação da assinatura binária PNG (8 bytes mágicos, máx. 5 MB), sanitização contra HTML/XSS, prevenção de *path traversal* (`safeResolve`) e proteção contra escrita concorrente (mutex `storage.mutate`).
- **Estabilidade:** recuperação de `webglcontextlost`, pausa automática do Tour em `visibilitychange` e proteção contra eliminação acidental por `Backspace`.
- **Novidades da v8.1:** **Máquina do Tempo J2000** (datas reais + atalhos de eventos e retoma `1× Tempo`), **Comparador de Tamanhos** com layout matemático sem colisões (anéis de Saturno incluídos) e régua graduada, **Chuva de Meteoros** (28 bólidos com halo ionizado imediato), **Posters Espaciais HD (`1200×1600 PNG`)** do Sistema Solar e de cada constelação, e **Missão Interativa "Caça ao Céu"** (8 alvos, dicas visuais para planetas e estrelas, sequências e medalhas).
- **Verificação automatizada (`npm test`):** **10 testes** em `node:test` cobrindo projeção inversa raio-plano, clipping, normais externas, malhas indexadas sem `NaN`, convergência de Kepler, proporções das 10 constelações, classificador de gestos, efemérides J2000, layout sem colisões do comparador, cabeçalhos `Cache-Control` (`no-store` em dev / `immutable` em `/vendor/`) e API REST completa.

---

## 5. Evolução Futura Recomendada

1. **HTTPS local automático (`mkcert`):** facilitar câmara traseira e giroscópio em telemóveis na mesma rede Wi-Fi.
2. **Modo Multi-utilizador (WebSockets):** sincronizar o cursor, âncoras e Tour Guiado entre dois ecrãs na mesma sala de aula.
3. **Exportação de cenas em glTF/OBJ:** permitir imprimir modelos 3D (Pavilhão, Armilar ou Planetas).
