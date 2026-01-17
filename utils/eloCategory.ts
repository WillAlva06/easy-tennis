// Função para sugerir categoria baseada no ELO
// Categorias do app: Avançado / Intermediário A / Intermediário B / Intermediário C / Básico / Iniciante
// ELO inicial = mínimo da categoria + 50 pontos (buffer)
export function getCategoriaByElo(elo: number): string {
  if (elo < 1000) return "Iniciante";       // ELO inicial: 950
  if (elo < 1200) return "Básico";          // ELO inicial: 1050
  if (elo < 1400) return "Intermediário C"; // ELO inicial: 1250
  if (elo < 1600) return "Intermediário B"; // ELO inicial: 1450
  if (elo < 1800) return "Intermediário A"; // ELO inicial: 1650
  return "Avançado";                        // ELO inicial: 1850
}

// Função para obter cor do badge baseada no ELO
export function getEloColor(elo: number): string {
  if (elo < 1000) return "#9CA3AF"; // Cinza - Iniciante
  if (elo < 1200) return "#CD7F32"; // Bronze - Básico
  if (elo < 1400) return "#C0C0C0"; // Prata - Intermediário C
  if (elo < 1600) return "#FFD700"; // Ouro - Intermediário B
  if (elo < 1800) return "#FF6B6B"; // Vermelho - Intermediário A
  return "#6D4AFF"; // Roxo - Avançado
}

// Função para obter ícone baseado no ELO
export function getEloIcon(elo: number): string {
  if (elo < 1000) return "shield";
  if (elo < 1200) return "ribbon";
  if (elo < 1400) return "medal";
  if (elo < 1600) return "star";
  if (elo < 1800) return "trophy";
  return "flame"; // Avançado
}
