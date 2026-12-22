// Missão interativa "Caça ao Céu" (gamificação espacial clicando direto em planetas ou estrelas 3D).
// Puro JS/ESM — 100% testável em Node.js.

export const SKY_MISSIONS = [
  {
    id: 'm_earth',
    kind: 'planet',
    targetId: 'earth',
    prompt: 'Encontra a Terra',
    hint: 'Planeta azul com nuvens, Lua e luzes douradas no lado noturno.'
  },
  {
    id: 'm_saturn',
    kind: 'planet',
    targetId: 'saturn',
    prompt: 'Encontra Saturno',
    hint: 'O gigante dourado com anéis brilhantes e divisão de Cassini.'
  },
  {
    id: 'm_polaris',
    kind: 'star',
    constellationId: 'ursa_minor',
    targetId: 'polaris',
    prompt: 'Na Ursa Menor, clica em Polaris',
    hint: 'A estrela brilhante na ponta da cauda (Norte Verdadeiro).'
  },
  {
    id: 'm_betelgeuse',
    kind: 'star',
    constellationId: 'orion',
    targetId: 'betelgeuse',
    prompt: 'Em Órion, encontra Betelgeuse',
    hint: 'A supergigante vermelha/laranja no ombro superior esquerdo.'
  },
  {
    id: 'm_jupiter',
    kind: 'planet',
    targetId: 'jupiter',
    prompt: 'Encontra Júpiter',
    hint: 'O maior planeta do Sistema Solar, acompanhado pelas 4 luas Galileanas.'
  },
  {
    id: 'm_antares',
    kind: 'star',
    constellationId: 'scorpius',
    targetId: 'antares',
    prompt: 'Em Escorpião, clica em Antares',
    hint: 'O "coração rubi" alaranjado no centro da figura.'
  },
  {
    id: 'm_vega',
    kind: 'star',
    constellationId: 'lyra',
    targetId: 'vega',
    prompt: 'Em Lira, encontra Vega',
    hint: 'A estrela branco-azulada mais brilhante no topo da harpa.'
  },
  {
    id: 'm_acrux',
    kind: 'star',
    constellationId: 'crux',
    targetId: 'acrux',
    prompt: 'No Cruzeiro do Sul, clica em Acrux',
    hint: 'A estrela mais brilhante na base da cruz.'
  }
];

export function getMedalForScore(score, total = SKY_MISSIONS.length) {
  const ratio = score / Math.max(1, total);
  if (ratio >= 0.87) return { title: 'Mestre do Cosmos', icon: '★', note: 'Navegação estelar exemplar!' };
  if (ratio >= 0.6)  return { title: 'Navegador dos Mares', icon: '◈', note: 'Olho atento digno de astrolábio!' };
  return { title: 'Explorador Estelar', icon: '◎', note: 'Bom começo — volta a explorar as constelações!' };
}
