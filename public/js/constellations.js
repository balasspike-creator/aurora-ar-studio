// Catálogo astronómico de constelações (coordenadas J2000 reais RA/Dec),
// projeção tangente face-on (sem distorção polar!), silhuetas ilustrativas,
// distâncias em anos-luz, cores espectrais, mitologia, curiosidades e mini-quiz.
// Puro JS/ESM (sem DOM nem WebGL) — 100% testável em Node.js.

export function spectralToRgb(specClass = 'A') {
  const letter = String(specClass).trim().charAt(0).toUpperCase();
  switch (letter) {
    case 'O': return [0.50, 0.72, 1.0];  // Azul elétrico (>30 000 K)
    case 'B': return [0.64, 0.82, 1.0];  // Azul-safira (10 000–30 000 K)
    case 'A': return [0.94, 0.97, 1.0];  // Branco-diamante (7 500–10 000 K)
    case 'F': return [1.0, 0.96, 0.82];  // Branco-dourado (6 000–7 500 K)
    case 'G': return [1.0, 0.88, 0.56];  // Amarelo tipo Sol (5 200–6 000 K)
    case 'K': return [1.0, 0.66, 0.30];  // Âmbar-laranja (3 700–5 200 K)
    case 'M': return [1.0, 0.40, 0.24];  // Rubi-vermelho supergigante (<3 700 K)
    default:  return [0.92, 0.95, 1.0];
  }
}

export function raDecToVec3(raHours, decDeg, radius = 1) {
  const ra = (raHours / 24) * Math.PI * 2 - 0.35;
  const dec = (decDeg * Math.PI) / 180;
  const cd = Math.cos(dec);
  return {
    x: radius * cd * Math.cos(ra),
    y: radius * Math.sin(dec),
    z: radius * cd * Math.sin(ra)
  };
}

export function getLookAnglesForDirection(dir) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const ux = dir.x / len;
  const uy = dir.y / len;
  const uz = dir.z / len;
  const yaw = Math.atan2(-ux, -uz);
  const pitch = Math.max(-0.85, Math.min(1.15, -Math.asin(Math.max(-0.94, Math.min(0.94, uy)))));
  return { yaw, pitch };
}

// Formas ilustrativas de fundo (em coordenadas relativas às estrelas 2D normalizadas da própria constelação,
// usando pontos interpolados ou deslocamentos em relação ao bbox [-1..1]!)
// Cada silhueta define polígonos suaves fechados ou abertos que evocam imediatamente a figura clássica.
export const CONSTELLATIONS = [
  {
    id: 'orion',
    name: 'Órion',
    subtitle: 'O Caçador',
    accent: '#38bdf8',
    season: 'Inverno (Nov – Mar)',
    hemisphere: 'Norte e Sul',
    brightest: 'Rigel (863 a.l.)',
    myth: 'Na mitologia grega, Órion era um caçador gigante colocado entre as estrelas por Zeus, eternamente acompanhado pelos seus cães de caça em frente ao Touro.',
    fact: 'As "Três Marias" (Mintaka, Alnilam e Alnitak) parecem alinhadas lado a lado, mas Alnilam está quase o dobro mais longe da Terra do que Mintaka. Ativa Profundidade 3D para desfazer a ilusão!',
    deepSky: { name: 'Nebulosa M42', ra: 5.588, dec: -5.39, color: [0.95, 0.36, 0.78], size: 0.56, ly: 1344, kind: 'nebula', stagePos: [-0.04, -0.44] },
    guides: [
      { from: 'alnilam', text: 'Três Marias', dx: 0.62, dy: 0.04 }
    ],
    // Silhueta clássica de ombros, tronco afunilado, escudo e clava
    artLoops: [
      { closed: true, pts: [[-0.64, 1.02], [0.34, 0.90], [0.18, 0.06], [0.64, -0.84], [0.18, -0.58], [-0.08, -0.58], [-0.42, -0.98], [-0.26, -0.06]] },
      { closed: false, pts: [[0.34, 0.90], [0.84, 0.64], [1.02, 0.22], [0.92, -0.24]] },
      { closed: false, pts: [[-0.64, 1.02], [-0.94, 1.28], [-0.78, 1.50]] }
    ],
    stars: [
      { id: 'betelgeuse', name: 'Betelgeuse', ra: 5.919, dec: 7.407, mag: 0.5, ly: 548, spec: 'M' },
      { id: 'bellatrix',  name: 'Bellatrix',  ra: 5.419, dec: 6.350, mag: 1.64, ly: 252, spec: 'B' },
      { id: 'alnitak',    name: 'Alnitak',    ra: 5.679, dec: -1.943, mag: 1.77, ly: 1260, spec: 'O' },
      { id: 'alnilam',    name: 'Alnilam',    ra: 5.603, dec: -1.202, mag: 1.69, ly: 1340, spec: 'B' },
      { id: 'mintaka',    name: 'Mintaka',    ra: 5.533, dec: -0.299, mag: 2.23, ly: 900, spec: 'O' },
      { id: 'saiph',      name: 'Saiph',      ra: 5.796, dec: -9.670, mag: 2.09, ly: 650, spec: 'B' },
      { id: 'rigel',      name: 'Rigel',      ra: 5.242, dec: -8.202, mag: 0.13, ly: 863, spec: 'B' }
    ],
    edges: [
      ['betelgeuse', 'bellatrix'],
      ['betelgeuse', 'alnitak'],
      ['bellatrix', 'mintaka'],
      ['mintaka', 'alnilam'],
      ['alnilam', 'alnitak'],
      ['mintaka', 'rigel'],
      ['alnitak', 'saiph'],
      ['rigel', 'saiph']
    ]
  },
  {
    id: 'ursa_major',
    name: 'Ursa Maior',
    subtitle: 'O Grande Carro',
    accent: '#fbbf24',
    season: 'Todo o ano (Norte)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Alioth (83 a.l.)',
    myth: 'Zeus transformou a ninfa Calisto numa ursa para a proteger da fúria de Hera, levando-a depois para o céu junto ao seu filho Arcas (a Ursa Menor).',
    fact: 'As duas estrelas da frente do "Carro" (Dubhe e Merak) formam uma seta natural: prolonga a distância entre elas 5 vezes e encontras sempre Polaris, o Norte verdadeiro!',
    guides: [
      { arrowFrom: 'merak', arrowTo: 'dubhe', text: '5× → Norte (Polaris)' }
    ],
    stageCoords: {
      dubhe:  [ 0.94,  0.52],
      merak:  [ 1.04, -0.22],
      phecda: [ 0.36, -0.34],
      megrez: [ 0.14,  0.14],
      alioth: [-0.34,  0.22],
      mizar:  [-0.78,  0.24],
      alkaid: [-1.18, -0.14]
    },
    // Silhueta evocativa do "Grande Carro" / caçarola
    artLoops: [
      { closed: true, pts: [[0.94, 0.52], [1.04, -0.22], [0.36, -0.34], [0.14, 0.14]] },
      { closed: false, pts: [[0.14, 0.14], [-0.34, 0.22], [-0.78, 0.24], [-1.18, -0.14]] },
      { closed: true, pts: [[1.22, 0.62], [1.28, -0.34], [0.22, -0.54], [0.02, 0.28], [0.98, 0.68]] }
    ],
    stars: [
      { id: 'dubhe',  name: 'Dubhe',  ra: 11.062, dec: 61.751, mag: 1.79, ly: 123, spec: 'K' },
      { id: 'merak',  name: 'Merak',  ra: 11.031, dec: 56.382, mag: 2.37, ly: 80, spec: 'A' },
      { id: 'phecda', name: 'Phecda', ra: 11.897, dec: 53.695, mag: 2.44, ly: 83, spec: 'A' },
      { id: 'megrez', name: 'Megrez', ra: 12.257, dec: 57.033, mag: 3.31, ly: 81, spec: 'A' },
      { id: 'alioth', name: 'Alioth', ra: 12.900, dec: 55.960, mag: 1.77, ly: 83, spec: 'A' },
      { id: 'mizar',  name: 'Mizar',  ra: 13.399, dec: 54.925, mag: 2.23, ly: 83, spec: 'A' },
      { id: 'alkaid', name: 'Alkaid', ra: 13.792, dec: 49.313, mag: 1.86, ly: 104, spec: 'B' }
    ],
    edges: [
      ['dubhe', 'merak'],
      ['merak', 'phecda'],
      ['phecda', 'megrez'],
      ['megrez', 'dubhe'],
      ['megrez', 'alioth'],
      ['alioth', 'mizar'],
      ['mizar', 'alkaid']
    ]
  },
  {
    id: 'ursa_minor',
    name: 'Ursa Menor',
    subtitle: 'O Pequeno Carro • Estrela Polar',
    accent: '#67e8f9',
    season: 'Todo o ano (Norte)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Polaris (433 a.l.)',
    myth: 'Durante séculos, navegadores portugueses mediram a altura da Estrela Polar com o astrolábio para determinar a latitude em pleno Atlântico.',
    fact: 'A cauda do "Pequeno Carro" termina em Polaris — quase fixa no Polo Norte Celeste! Devido à precessão da Terra (ciclo de 26 000 anos), daqui a 12 000 anos será Vega a apontar o Norte.',
    guides: [
      { from: 'polaris', text: 'Norte Verdadeiro', dx: 0.0, dy: 0.34 },
      { from: 'kochab', text: 'Pequeno Carro', dx: -0.62, dy: -0.22 }
    ],
    // Coordenadas canónicas face-on da Ursa Menor (projeção polar limpa e inconfundível!)
    stageCoords: {
      polaris:  [ 1.12,  0.76],
      yildun:   [ 0.62,  0.48],
      urodelus: [ 0.16,  0.22],
      zeta_umi: [-0.24,  0.04],
      eta_umi:  [-0.36, -0.52],
      pherkad:  [-1.08, -0.60],
      kochab:   [-0.98,  0.02]
    },
    // Silhueta suave do "urso pequeno" envolvendo as 7 estrelas
    artLoops: [
      { closed: true, pts: [[-1.32, -0.18], [-1.18, -0.82], [-0.42, -0.78], [-0.08, -0.18], [0.22, 0.36], [-0.26, 0.24], [-0.96, 0.32], [-1.26, 0.12]] },
      { closed: false, pts: [[0.22, 0.36], [0.70, 0.60], [1.12, 0.76]] }
    ],
    stars: [
      { id: 'polaris',  name: 'Polaris',  ra: 2.530,  dec: 89.264, mag: 1.98, ly: 433, spec: 'F' },
      { id: 'yildun',   name: 'Yildun',   ra: 17.537, dec: 86.586, mag: 4.35, ly: 183, spec: 'A' },
      { id: 'urodelus', name: 'Epsilon',  ra: 16.766, dec: 82.037, mag: 4.21, ly: 347, spec: 'G' },
      { id: 'zeta_umi', name: 'Akhfa',    ra: 15.734, dec: 77.794, mag: 4.29, ly: 376, spec: 'A' },
      { id: 'kochab',   name: 'Kochab',   ra: 14.845, dec: 74.156, mag: 2.08, ly: 131, spec: 'K' },
      { id: 'pherkad',  name: 'Pherkad',  ra: 15.345, dec: 71.834, mag: 3.05, ly: 487, spec: 'A' },
      { id: 'eta_umi',  name: 'Anwar',    ra: 16.292, dec: 75.755, mag: 4.95, ly: 97, spec: 'F' }
    ],
    edges: [
      ['polaris', 'yildun'],
      ['yildun', 'urodelus'],
      ['urodelus', 'zeta_umi'],
      ['zeta_umi', 'kochab'],
      ['kochab', 'pherkad'],
      ['pherkad', 'eta_umi'],
      ['eta_umi', 'zeta_umi']
    ]
  },
  {
    id: 'cassiopeia',
    name: 'Cassiopeia',
    subtitle: 'O "W" Celeste • Rainha',
    accent: '#c084fc',
    season: 'Outono (Set – Jan)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Schedar (228 a.l.)',
    myth: 'A rainha vaidosa Cassiopeia foi condenada a girar presa ao seu trono no céu — passando metade do ano de cabeça para baixo para aprender humildade.',
    fact: 'Se alguém estivesse em Alfa Centauri, veria o nosso Sol como uma estrela extra brilhante a transformar o "W" de Cassiopeia num ziguezague de 6 estrelas!',
    stageCoords: {
      caph:      [-1.18,  0.44],
      schedar:   [-0.58, -0.34],
      gamma_cas: [ 0.02,  0.14],
      ruchbah:   [ 0.56, -0.44],
      segin:     [ 1.18,  0.34]
    },
    guides: [
      { from: 'gamma_cas', text: 'Forma em "W"', dx: 0.0, dy: 0.36 }
    ],
    artLoops: [
      { closed: true, pts: [[-1.32, 0.58], [-0.58, -0.58], [0.02, 0.36], [0.56, -0.68], [1.34, 0.48], [1.14, 0.62], [0.54, -0.24], [0.02, 0.64], [-0.58, -0.14], [-1.14, 0.66]] }
    ],
    stars: [
      { id: 'caph',      name: 'Caph',      ra: 0.153, dec: 59.150, mag: 2.27, ly: 55, spec: 'F' },
      { id: 'schedar',   name: 'Schedar',   ra: 0.675, dec: 56.537, mag: 2.24, ly: 228, spec: 'K' },
      { id: 'gamma_cas', name: 'Gamma Cas', ra: 0.945, dec: 60.717, mag: 2.47, ly: 550, spec: 'B' },
      { id: 'ruchbah',   name: 'Ruchbah',   ra: 1.430, dec: 60.235, mag: 2.68, ly: 99, spec: 'A' },
      { id: 'segin',     name: 'Segin',     ra: 1.906, dec: 63.670, mag: 3.38, ly: 410, spec: 'B' }
    ],
    edges: [
      ['caph', 'schedar'],
      ['schedar', 'gamma_cas'],
      ['gamma_cas', 'ruchbah'],
      ['ruchbah', 'segin']
    ]
  },
  {
    id: 'crux',
    name: 'Cruzeiro do Sul',
    subtitle: 'A Bússola Austral',
    accent: '#22d3ee',
    season: 'Outono / Inverno (Sul)',
    hemisphere: 'Hemisfério Sul',
    brightest: 'Acrux (321 a.l.)',
    myth: 'Símbolo eterno da navegação no Atlântico Sul e presente nas bandeiras lusófonas — celebrado por Luís de Camões em Os Lusíadas.',
    fact: 'É a mais pequena das 88 constelações oficiais do céu, mas tem 4 estrelas muito luminosas e orienta o Polo Sul Celeste onde não existe nenhuma estrela polar brilhante.',
    stageCoords: {
      gacrux: [ 0.00,  0.96],
      acrux:  [ 0.00, -0.92],
      mimosa: [-0.72,  0.14],
      imai:   [ 0.66,  0.22]
    },
    guides: [
      { arrowFrom: 'gacrux', arrowTo: 'acrux', text: '4.5× → Polo Sul Celeste' }
    ],
    artLoops: [
      { closed: true, pts: [[0, 1.18], [0.88, 0.22], [0, -1.14], [-0.94, 0.14]] }
    ],
    stars: [
      { id: 'acrux',  name: 'Acrux',  ra: 12.443, dec: -63.099, mag: 0.76, ly: 321, spec: 'B' },
      { id: 'mimosa', name: 'Mimosa', ra: 12.795, dec: -59.689, mag: 1.25, ly: 280, spec: 'B' },
      { id: 'gacrux', name: 'Gacrux', ra: 12.519, dec: -57.113, mag: 1.63, ly: 88, spec: 'M' },
      { id: 'imai',   name: 'Imai',   ra: 12.252, dec: -58.749, mag: 2.80, ly: 345, spec: 'B' }
    ],
    edges: [
      ['acrux', 'gacrux'],
      ['mimosa', 'imai']
    ]
  },
  {
    id: 'scorpius',
    name: 'Escorpião',
    subtitle: 'O Rival de Órion',
    accent: '#f87171',
    season: 'Verão (Jun – Ago)',
    hemisphere: 'Norte e Sul',
    brightest: 'Antares (550 a.l.)',
    myth: 'Diz a lenda que o escorpião foi enviado por Ártemis para derrotar Órion. Os deuses puseram-nos em lados opostos do céu: quando um nasce, o outro se põe.',
    fact: 'Antares ("rival de Marte", pela cor avermelhada) é uma supergigante tão colosal que, se estivesse no lugar do Sol, engoliria Mercúrio, Vénus, a Terra e Marte!',
    stageCoords: {
      graffias: [-0.95,  0.86],
      dschubba: [-1.05,  0.48],
      pi_sco:   [-0.90,  0.04],
      antares:  [-0.36,  0.34],
      eps_sco:  [ 0.14, -0.22],
      zeta_sco: [ 0.34, -0.88],
      sargas:   [ 0.92, -0.92],
      shaula:   [ 1.08, -0.34]
    },
    guides: [
      { from: 'antares', text: 'Coração Rubi', dx: 0.56, dy: 0.16 },
      { from: 'shaula', text: 'Ferrão', dx: 0.44, dy: 0.0 }
    ],
    artLoops: [
      { closed: false, pts: [[-1.35, 1.04], [-0.95, 0.86], [-0.36, 0.34], [0.14, -0.22], [0.34, -0.88], [0.92, -0.92], [1.14, -0.26], [0.92, -0.02]] },
      { closed: false, pts: [[-1.38, 0.54], [-1.05, 0.48], [-0.36, 0.34]] },
      { closed: false, pts: [[-1.24, -0.10], [-0.90, 0.04], [-0.36, 0.34]] }
    ],
    stars: [
      { id: 'graffias', name: 'Graffias', ra: 16.091, dec: -19.805, mag: 2.62, ly: 404, spec: 'B' },
      { id: 'dschubba', name: 'Dschubba', ra: 16.006, dec: -22.622, mag: 2.32, ly: 490, spec: 'B' },
      { id: 'pi_sco',   name: 'Pi Sco',   ra: 15.981, dec: -26.114, mag: 2.89, ly: 459, spec: 'B' },
      { id: 'antares',  name: 'Antares',  ra: 16.490, dec: -26.432, mag: 0.96, ly: 550, spec: 'M' },
      { id: 'eps_sco',  name: 'Larawag',  ra: 16.836, dec: -34.293, mag: 2.29, ly: 64, spec: 'K' },
      { id: 'zeta_sco', name: 'Zeta Sco', ra: 16.900, dec: -42.362, mag: 3.62, ly: 135, spec: 'B' },
      { id: 'sargas',   name: 'Sargas',   ra: 17.622, dec: -42.998, mag: 1.87, ly: 272, spec: 'F' },
      { id: 'shaula',   name: 'Shaula',   ra: 17.560, dec: -37.104, mag: 1.62, ly: 570, spec: 'B' }
    ],
    edges: [
      ['graffias', 'antares'],
      ['dschubba', 'antares'],
      ['pi_sco', 'antares'],
      ['antares', 'eps_sco'],
      ['eps_sco', 'zeta_sco'],
      ['zeta_sco', 'sargas'],
      ['sargas', 'shaula']
    ]
  },
  {
    id: 'cygnus',
    name: 'Cisne',
    subtitle: 'A Cruz do Norte',
    accent: '#60a5fa',
    season: 'Verão (Jun – Out)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Deneb (~2 615 a.l.)',
    myth: 'Um cisne de asas abertas a planar ao longo da Via Láctea. Na ponta do bico está Albireo, famosa estrela dupla azul e dourada.',
    fact: 'Deneb brilha quase 200 000 vezes mais do que o nosso Sol! A luz que vês hoje saiu de lá muito antes da construção do Coliseu de Roma.',
    stageCoords: {
      deneb:   [ 0.00,  0.96],
      sadr:    [ 0.00,  0.14],
      albireo: [ 0.00, -1.04],
      gienah:  [-1.12,  0.08],
      fawaris: [ 1.12,  0.22]
    },
    guides: [
      { from: 'albireo', text: 'Estrela dupla ouro/azul', dx: 0.65, dy: -0.02 }
    ],
    artLoops: [
      { closed: true, pts: [[0, 1.14], [0.22, 0.36], [1.28, 0.28], [0.85, -0.14], [0.18, 0.04], [0, -1.16], [-0.18, 0.04], [-0.88, -0.18], [-1.28, 0.14], [-0.22, 0.36]] }
    ],
    stars: [
      { id: 'deneb',   name: 'Deneb',   ra: 20.691, dec: 45.280, mag: 1.25, ly: 2615, spec: 'A' },
      { id: 'sadr',    name: 'Sadr',    ra: 20.370, dec: 40.257, mag: 2.20, ly: 1830, spec: 'F' },
      { id: 'albireo', name: 'Albireo', ra: 19.512, dec: 27.960, mag: 3.08, ly: 430, spec: 'K' },
      { id: 'gienah',  name: 'Gienah',  ra: 20.770, dec: 33.970, mag: 2.46, ly: 73, spec: 'K' },
      { id: 'fawaris', name: 'Fawaris', ra: 19.750, dec: 45.131, mag: 2.87, ly: 165, spec: 'B' }
    ],
    edges: [
      ['deneb', 'sadr'],
      ['sadr', 'albireo'],
      ['gienah', 'sadr'],
      ['sadr', 'fawaris']
    ]
  },
  {
    id: 'lyra',
    name: 'Lira',
    subtitle: 'A Harpa de Orfeu',
    accent: '#93c5fd',
    season: 'Verão (Jun – Out)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Vega (25 a.l.)',
    myth: 'Representa a lira dourada de Orfeu, cuja música encantava até pedras e rios. Foi a primeira estrela depois do Sol a ser fotografada (em 1850).',
    fact: 'Vega gira tão depressa (~12,5 h por volta) que fica achatada nos polos e forma com Deneb e Altair o célebre "Triângulo de Verão".',
    stageCoords: {
      vega:    [-0.58,  0.88],
      eps_lyr: [-0.04,  0.64],
      zeta_ly: [-0.14,  0.14],
      sheliak: [-0.28, -0.78],
      sulafat: [ 0.56, -0.82]
    },
    guides: [
      { from: 'vega', text: 'Futura Estrela Polar', dx: 0.65, dy: 0.22 }
    ],
    artLoops: [
      { closed: true, pts: [[-0.64, 1.06], [0.18, 0.86], [0.76, -0.96], [-0.46, -0.96]] }
    ],
    stars: [
      { id: 'vega',    name: 'Vega',    ra: 18.616, dec: 38.784, mag: 0.03, ly: 25, spec: 'A' },
      { id: 'eps_lyr', name: 'Epsilon', ra: 18.740, dec: 39.670, mag: 4.59, ly: 162, spec: 'A' },
      { id: 'zeta_ly', name: 'Zeta',    ra: 18.746, dec: 37.605, mag: 4.36, ly: 154, spec: 'A' },
      { id: 'sheliak', name: 'Sheliak', ra: 18.835, dec: 33.363, mag: 3.45, ly: 960, spec: 'B' },
      { id: 'sulafat', name: 'Sulafat', ra: 18.982, dec: 32.690, mag: 3.24, ly: 635, spec: 'B' }
    ],
    edges: [
      ['vega', 'eps_lyr'],
      ['vega', 'zeta_ly'],
      ['zeta_ly', 'eps_lyr'],
      ['zeta_ly', 'sheliak'],
      ['sheliak', 'sulafat'],
      ['sulafat', 'eps_lyr']
    ]
  },
  {
    id: 'taurus',
    name: 'Touro',
    subtitle: 'O Olho de Aldebaran & Plêiades',
    accent: '#fb923c',
    season: 'Inverno (Nov – Mar)',
    hemisphere: 'Norte e Sul',
    brightest: 'Aldebaran (65 a.l.)',
    myth: 'Uma das constelações mais antigas da Humanidade — pinturas rupestres em Lascaux (17 000 anos!) já representavam as Plêiades e o Touro.',
    fact: 'Aldebaran é o "olho ardente" laranja do Touro, mas não pertence às Híades atrás dela: está a menos de metade da distância. Ao lado brilha o berçário das Plêiades (M45)!',
    deepSky: { name: 'Plêiades (M45)', ra: 3.787, dec: 24.117, color: [0.42, 0.78, 1.0], size: 0.54, ly: 444, kind: 'cluster', stagePos: [1.14, 0.56] },
    stageCoords: {
      aldebaran: [-0.08, -0.02],
      hyadum:    [ 0.28, -0.32],
      ain:       [ 0.16,  0.22],
      elnath:    [-1.08,  0.86],
      tianguan:  [-1.04, -0.62]
    },
    guides: [
      { from: 'aldebaran', text: 'Olho do Touro', dx: 0.62, dy: -0.32 }
    ],
    artLoops: [
      { closed: false, pts: [[-1.08, 0.86], [-0.42, 0.42], [0.16, 0.22], [0.28, -0.32], [-0.08, -0.02], [-0.62, -0.36], [-1.04, -0.62]] }
    ],
    stars: [
      { id: 'aldebaran', name: 'Aldebaran', ra: 4.599, dec: 16.509, mag: 0.85, ly: 65, spec: 'K' },
      { id: 'elnath',    name: 'Elnath',    ra: 5.438, dec: 28.607, mag: 1.65, ly: 131, spec: 'B' },
      { id: 'tianguan',  name: 'Tianguan',  ra: 5.627, dec: 21.143, mag: 3.00, ly: 440, spec: 'B' },
      { id: 'ain',       name: 'Ain',       ra: 4.477, dec: 19.180, mag: 3.53, ly: 147, spec: 'K' },
      { id: 'hyadum',    name: 'Hyadum I',  ra: 4.330, dec: 15.628, mag: 3.65, ly: 154, spec: 'K' }
    ],
    edges: [
      ['elnath', 'ain'],
      ['ain', 'hyadum'],
      ['hyadum', 'aldebaran'],
      ['aldebaran', 'tianguan']
    ]
  },
  {
    id: 'pegasus',
    name: 'Pégaso',
    subtitle: 'O Grande Quadrado & Andrómeda',
    accent: '#a78bfa',
    season: 'Outono (Set – Dez)',
    hemisphere: 'Hemisfério Norte',
    brightest: 'Enif (690 a.l.)',
    myth: 'O cavalo alado nascido no mito de Perseu. O seu "Grande Quadrado" serve de mapa celeste para localizar a Galáxia de Andrómeda.',
    fact: 'Perto do canto de Alpheratz está a Galáxia de Andrómeda (M31) — o objeto mais distante visível a olho nu da Terra: a sua luz viaja há 2,5 milhões de anos!',
    deepSky: { name: 'Andrómeda (M31)', ra: 0.712, dec: 41.269, color: [0.85, 0.78, 1.0], size: 0.72, ly: 2537000, kind: 'galaxy', stagePos: [-1.18, 0.88] },
    stageCoords: {
      alpheratz: [-0.62,  0.54],
      scheat:    [ 0.36,  0.58],
      markab:    [ 0.42, -0.44],
      algenib:   [-0.58, -0.48],
      enif:      [ 1.24, -0.22]
    },
    guides: [
      { from: 'markab', text: 'Grande Quadrado', dx: -0.52, dy: -0.78 }
    ],
    artLoops: [
      { closed: true, pts: [[-0.62, 0.54], [0.36, 0.58], [0.42, -0.44], [-0.58, -0.48]] },
      { closed: false, pts: [[0.42, -0.44], [0.92, -0.18], [1.34, -0.12]] }
    ],
    stars: [
      { id: 'markab',    name: 'Markab',    ra: 23.079, dec: 15.205, mag: 2.49, ly: 133, spec: 'B' },
      { id: 'scheat',    name: 'Scheat',    ra: 23.063, dec: 28.083, mag: 2.42, ly: 196, spec: 'M' },
      { id: 'algenib',   name: 'Algenib',   ra: 0.221,  dec: 15.184, mag: 2.84, ly: 390, spec: 'B' },
      { id: 'alpheratz', name: 'Alpheratz', ra: 0.140,  dec: 29.091, mag: 2.06, ly: 97, spec: 'B' },
      { id: 'enif',      name: 'Enif',      ra: 21.736, dec: 9.875,  mag: 2.38, ly: 690, spec: 'K' }
    ],
    edges: [
      ['markab', 'scheat'],
      ['scheat', 'alpheratz'],
      ['alpheratz', 'algenib'],
      ['algenib', 'markab'],
      ['markab', 'enif']
    ]
  }
];

export const SKY_QUIZ = [
  {
    q: 'Qual é a estrela supergigante vermelha tão grande que engoliria Marte se estivesse no lugar do Sol?',
    options: ['Polaris', 'Antares', 'Vega'],
    answer: 1,
    constellationId: 'scorpius',
    reveal: 'Antares, em Escorpião — o seu nome significa literalmente "rival de Marte"!'
  },
  {
    q: 'As "Três Marias" parecem coladas no céu. Qual é a constelação onde elas vivem?',
    options: ['Órion', 'Touro', 'Lira'],
    answer: 0,
    constellationId: 'orion',
    reveal: 'Órion! Ativa "Profundidade 3D" para ver Alnilam muito mais atrás de Mintaka.'
  },
  {
    q: 'Qual é a mais pequena das 88 constelações oficiais do céu, ícone das navegações austrais?',
    options: ['Cassiopeia', 'Ursa Menor', 'Cruzeiro do Sul'],
    answer: 2,
    constellationId: 'crux',
    reveal: 'O Cruzeiro do Sul (Crux), celebrado até n’Os Lusíadas!'
  },
  {
    q: 'Daqui a cerca de 12 000 anos, qual estrela brilhante vai substituir Polaris como Estrela Polar?',
    options: ['Vega', 'Betelgeuse', 'Aldebaran'],
    answer: 0,
    constellationId: 'lyra',
    reveal: 'Vega (em Lira), devido à precessão do eixo da Terra!'
  },
  {
    q: 'Qual é o berçário estelar azulado visível ao lado de Aldebaran?',
    options: ['Andrómeda (M31)', 'Plêiades (M45)', 'Nebulosa de Órion'],
    answer: 1,
    constellationId: 'taurus',
    reveal: 'As Plêiades (M45), em Touro — um aglomerado jovem a 444 anos-luz!'
  },
  {
    q: 'De que constelação usamos as estrelas Dubhe e Merak como "seta" para achar o Norte?',
    options: ['Ursa Maior', 'Cisne', 'Pégaso'],
    answer: 0,
    constellationId: 'ursa_major',
    reveal: 'Ursa Maior! Multiplica 5× a distância entre Dubhe e Merak até chegar a Polaris.'
  }
];

function computeTangentCoords(constellation) {
  // Base tangente ortonormal segura nos polos (evita esmagamento de Polaris/Ursa Menor)
  const units = constellation.stars.map((s) => ({ id: s.id, u: raDecToVec3(s.ra, s.dec, 1) }));
  let cx = 0, cy = 0, cz = 0;
  for (const item of units) {
    cx += item.u.x; cy += item.u.y; cz += item.u.z;
  }
  const cLen = Math.hypot(cx, cy, cz) || 1;
  const fwd = { x: cx / cLen, y: cy / cLen, z: cz / cLen };
  const refUp = Math.abs(fwd.y) > 0.85 ? { x: 0, y: 0, z: -1 } : { x: 0, y: 1, z: 0 };
  // right = refUp x fwd
  let rx = refUp.y * fwd.z - refUp.z * fwd.y;
  let ry = refUp.z * fwd.x - refUp.x * fwd.z;
  let rz = refUp.x * fwd.y - refUp.y * fwd.x;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  const right = { x: rx / rLen, y: ry / rLen, z: rz / rLen };
  // up = fwd x right
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x
  };

  const raw = {};
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const item of units) {
    const dotF = Math.max(0.25, item.u.x * fwd.x + item.u.y * fwd.y + item.u.z * fwd.z);
    const px = (item.u.x * right.x + item.u.y * right.y + item.u.z * right.z) / dotF;
    const py = (item.u.x * up.x + item.u.y * up.y + item.u.z * up.z) / dotF;
    raw[item.id] = [px, py];
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  const halfSpan = Math.max(0.01, maxX - minX, maxY - minY) * 0.5;
  const norm = {};
  for (const [id, [px, py]] of Object.entries(raw)) {
    norm[id] = [(px - midX) / halfSpan, (py - midY) / halfSpan];
  }
  return norm;
}

// Projeção face-on limpa para o Palco 3D de Constelação (zero distorção polar, 100% reconhecível!)
export function computeConstellationStage(constellation, { scale = 1.15, depthFactor = 0, center = { x: 0, y: 1.35, z: 0 } } = {}) {
  const safeDepth = Math.max(0, Math.min(1, depthFactor));
  const coords2d = constellation.stageCoords || computeTangentCoords(constellation);

  const lys = constellation.stars.map((s) => s.ly);
  const minLy = Math.min(...lys);
  const maxLy = Math.max(...lys);
  const spanLy = Math.max(1, maxLy - minLy);

  const stars = [];
  const starMap = {};
  for (const s of constellation.stars) {
    const [nx, ny] = coords2d[s.id] || [0, 0];
    const relDepth = (s.ly - minLy) / spanLy; // 0 (perto) .. 1 (longe)
    const zShift = safeDepth * (1.25 - relDepth * 2.5); // +1.25 mais perto da câmara, -1.25 mais longe
    const flatPos = { x: center.x + nx * scale, y: center.y + ny * scale, z: center.z };
    const pos = { x: flatPos.x, y: flatPos.y, z: flatPos.z + zShift };
    const rgb = spectralToRgb(s.spec);
    const entry = { ...s, nx, ny, relDepth, flatPos, pos, rgb };
    stars.push(entry);
    starMap[s.id] = entry;
  }

  const edges = constellation.edges
    .map(([aId, bId]) => (starMap[aId] && starMap[bId] ? { a: starMap[aId], b: starMap[bId] } : null))
    .filter(Boolean);

  const artLoops = (constellation.artLoops || []).map((loop) => ({
    closed: Boolean(loop.closed),
    pts: loop.pts.map(([x, y]) => ({
      x: center.x + x * scale,
      y: center.y + y * scale,
      z: center.z
    }))
  }));

  const guides = (constellation.guides || []).map((g) => {
    if (g.arrowFrom && g.arrowTo && starMap[g.arrowFrom] && starMap[g.arrowTo]) {
      const a = starMap[g.arrowFrom].pos;
      const b = starMap[g.arrowTo].pos;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      return {
        kind: 'arrow',
        a: b,
        b: { x: b.x + (dx / len) * 0.72, y: b.y + (dy / len) * 0.72, z: b.z + (dz / len) * 0.72 },
        text: g.text
      };
    }
    if (g.from && starMap[g.from]) {
      const p = starMap[g.from].pos;
      return {
        kind: 'badge',
        pos: { x: p.x + (g.dx || 0) * scale, y: p.y + (g.dy || 0) * scale, z: p.z },
        text: g.text
      };
    }
    return null;
  }).filter(Boolean);

  let deepSky = null;
  if (constellation.deepSky) {
    const ds = constellation.deepSky;
    const [dx, dy] = ds.stagePos || [0.0, -0.35];
    deepSky = {
      ...ds,
      pos: { x: center.x + dx * scale, y: center.y + dy * scale, z: center.z - safeDepth * 0.85 }
    };
  }

  return { id: constellation.id, stars, starMap, edges, artLoops, guides, deepSky, center };
}

// Esfera celeste de fundo (para o modo Sistema Solar geral)
export function computeConstellationWorld(constellation, { radius = 10.6, depthFactor = 0, center = { x: 0, y: 1.05, z: 0 } } = {}) {
  const safeDepth = Math.max(0, Math.min(1, depthFactor));
  const starMap = {};
  const stars = [];
  let sumX = 0, sumY = 0, sumZ = 0;

  const lys = constellation.stars.map((s) => s.ly);
  const minLy = Math.min(...lys);
  const maxLy = Math.max(...lys);
  const spanLy = Math.max(1, maxLy - minLy);

  for (const s of constellation.stars) {
    const u = raDecToVec3(s.ra, s.dec, 1);
    sumX += u.x; sumY += u.y; sumZ += u.z;
    const relDepth = (s.ly - minLy) / spanLy;
    const r = radius + safeDepth * (relDepth * 5.2 - 1.8);
    const pos = { x: center.x + u.x * r, y: center.y + u.y * r, z: center.z + u.z * r };
    const flatPos = { x: center.x + u.x * radius, y: center.y + u.y * radius, z: center.z + u.z * radius };
    const rgb = spectralToRgb(s.spec);
    const entry = { ...s, pos, flatPos, unit: u, rgb };
    stars.push(entry);
    starMap[s.id] = entry;
  }

  const edges = constellation.edges
    .map(([aId, bId]) => (starMap[aId] && starMap[bId] ? { a: starMap[aId], b: starMap[bId] } : null))
    .filter(Boolean);

  const count = Math.max(1, stars.length);
  const cLen = Math.hypot(sumX / count, sumY / count, sumZ / count) || 1;
  const dir = { x: sumX / count / cLen, y: sumY / count / cLen, z: sumZ / count / cLen };
  const centroid = { x: center.x + dir.x * radius, y: center.y + dir.y * radius, z: center.z + dir.z * radius };

  let deepSky = null;
  if (constellation.deepSky) {
    const du = raDecToVec3(constellation.deepSky.ra, constellation.deepSky.dec, radius + safeDepth * 1.4);
    deepSky = { ...constellation.deepSky, pos: { x: center.x + du.x, y: center.y + du.y, z: center.z + du.z } };
  }

  return { id: constellation.id, stars, edges, dir, centroid, deepSky };
}

export const TOUR_STOPS = [
  {
    kind: 'planet', id: 'earth', duration: 6.5, badge: 'Planeta',
    title: 'Terra — Luzes da Noite',
    caption: 'Aproxima-te do nosso mundo: observa o terminador dia/noite, as nuvens e as luzes douradas das cidades no lado escuro.'
  },
  {
    kind: 'planet', id: 'saturn', duration: 6.5, badge: 'Planeta',
    title: 'Saturno — O Senhor dos Anéis',
    caption: 'Vê a sombra cilíndrica real do planeta projetada nos anéis de gelo com as divisões de Cassini e Encke.'
  },
  {
    kind: 'planet', id: 'jupiter', duration: 6.5, badge: 'Planeta',
    title: 'Júpiter — Grande Mancha Vermelha',
    caption: 'O maior gigante gasoso do Sistema Solar acompanhado pelas 4 luas Galileanas (Io, Europa, Ganimedes e Calisto).'
  },
  {
    kind: 'planet', id: 'sun', duration: 5.8, badge: 'Estrela',
    title: 'Sol — Motor do Sistema',
    caption: 'Plasma fBm em ebulição a 5 778 K com arcos magnéticos de proeminência e corona volumétrica.'
  },
  {
    kind: 'constellation', id: 'ursa_minor', duration: 6.2, badge: 'Constelação',
    title: 'Ursa Menor — Pequeno Carro',
    caption: 'A cauda do Pequeno Carro termina em Polaris — o farol do Norte verdadeiro durante séculos de navegação.'
  },
  {
    kind: 'constellation', id: 'orion', duration: 8.6, badge: 'Efeito 3D ao vivo', animateDepth: true,
    title: 'Órion — A Ilusão das Três Marias',
    caption: 'Observa agora as estrelas a afastarem-se em anos-luz reais: Alnilam está muito mais atrás do que Mintaka!'
  },
  {
    kind: 'constellation', id: 'ursa_major', duration: 6.0, badge: 'Constelação',
    title: 'Ursa Maior — Seta para o Norte',
    caption: 'Multiplica 5× a distância entre Dubhe e Merak na frente do carro e encontras sempre Polaris.'
  },
  {
    kind: 'constellation', id: 'crux', duration: 5.8, badge: 'Constelação',
    title: 'Cruzeiro do Sul',
    caption: 'A mais pequena das 88 constelações oficiais — bússola eterna do Atlântico Sul e dos Lusíadas.'
  },
  {
    kind: 'constellation', id: 'scorpius', duration: 6.2, badge: 'Constelação',
    title: 'Escorpião — Antares',
    caption: 'O rival de Órion: Antares é uma supergigante rubi que engoliria Marte se estivesse no lugar do Sol.'
  },
  {
    kind: 'constellation', id: 'taurus', duration: 6.2, badge: 'Céu Profundo',
    title: 'Touro & Plêiades (M45)',
    caption: 'Ao lado do olho laranja Aldebaran brilha o berçário estelar azul das Plêiades (444 anos-luz).'
  },
  {
    kind: 'constellation', id: 'pegasus', duration: 6.5, badge: 'Final • Galáxia',
    title: 'Pégaso & Andrómeda (M31)',
    caption: 'O Grande Quadrado aponta para Andrómeda — a luz que vês hoje saiu de lá há 2,5 milhões de anos!'
  }
];
