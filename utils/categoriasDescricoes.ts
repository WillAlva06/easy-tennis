// ============================================
// DESCRIÇÕES SIMPLIFICADAS DE CATEGORIAS
// ============================================

export const categoriasDescricoes = {
  "Iniciante": {
    label: "Iniciante",
    elo: 950,
    descricao: "Começando no tênis",
    detalhes: [
      "Está aprendendo o básico do tênis",
      "👤 Joga há menos de 6 meses",
      "🎯 Consegue fazer alguns golpes, mas com inconsistência",
      "⚡ Velocidade e potência ainda em desenvolvimento",
    ],
    cores: {
      bg: "#FFE5E5",
      border: "#FF6B6B",
      text: "#C92A2A",
    },
  },

  "Básico": {
    label: "Básico",
    elo: 1050,
    descricao: "Fundamentos consolidados",
    detalhes: [
      "Mais sólido nos golpes fundamentais",
      "👤 Joga entre 6 meses e 1 ano",
      "🎯 Consegue manter trocas com boa consistência",
      "⚡ Começa a desenvolver estratégia simples",
    ],
    cores: {
      bg: "#FFE8CC",
      border: "#FFA500",
      text: "#E67E22",
    },
  },

  "Intermediário C": {
    label: "Intermediário C",
    elo: 1250,
    descricao: "Técnica em desenvolvimento",
    detalhes: [
      "Técnica sólida em todos os golpes",
      "👤 Joga entre 1 e 2 anos",
      "🎯 Ralis longos e consistentes",
      "⚡ Começa a usar tática e variação",
    ],
    cores: {
      bg: "#E8F5E9",
      border: "#66BB6A",
      text: "#2E7D32",
    },
  },

  "Intermediário B": {
    label: "Intermediário B",
    elo: 1450,
    descricao: "Jogador competitivo",
    detalhes: [
      "Jogador competitivo com boa técnica",
      "👤 Joga entre 2 e 4 anos",
      "🎯 Estratégia bem definida",
      "⚡ Consegue variar jogo conforme o adversário",
    ],
    cores: {
      bg: "#E3F2FD",
      border: "#42A5F5",
      text: "#1565C0",
    },
  },

  "Intermediário A": {
    label: "Intermediário A",
    elo: 1650,
    descricao: "Jogador avançado",
    detalhes: [
      "Jogador avançado com potencial competitivo",
      "👤 Joga entre 4 e 6 anos ou treina intensamente",
      "🎯 Estratégia sofisticada e adaptativa",
      "⚡ Força, velocidade e resistência desenvolvidas",
    ],
    cores: {
      bg: "#F3E5F5",
      border: "#AB47BC",
      text: "#6A1B9A",
    },
  },

  "Avançado": {
    label: "Avançado",
    elo: 1850,
    descricao: "Nível profissional",
    detalhes: [
      "Jogador de alto nível, potencial profissional",
      "👤 Joga há mais de 6 anos ou profissionalmente",
      "🎯 Domínio técnico completo",
      "⚡ Força, velocidade e resistência de atleta",
    ],
    cores: {
      bg: "#FFF3E0",
      border: "#FFB74D",
      text: "#E65100",
    },
  },
};

// ============================================
// FUNÇÃO AUXILIAR
// ============================================

export function getDescricaoCategoria(categoria: string) {
  return categoriasDescricoes[categoria as keyof typeof categoriasDescricoes] || null;
}
