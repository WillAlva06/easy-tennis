// Utilitários para geração de chaves de torneio

export type Inscricao = {
  id: string;
  jogador_id: string;
  jogador_nome: string;
  elo_no_momento: number;
};

export type Partida = {
  fase: string;
  rodada: number;
  posicao_chave: number;
  jogador1_id: string | null;
  jogador1_nome: string | null;
  jogador2_id: string | null;
  jogador2_nome: string | null;
  data_hora: string;
  proxima_partida_posicao?: number;
  vencedor_vai_para?: 'jogador1' | 'jogador2';
};

/**
 * Calcula a próxima potência de 2 maior ou igual a n
 * Ex: 13 jogadores → 16 (2^4)
 */
function proximaPotenciaDe2(n: number): number {
  return Math.pow(2, Math.ceil(Math.log2(n)));
}

/**
 * Determina a fase baseada no número de jogadores
 */
function determinarFase(numJogadores: number): string {
  if (numJogadores <= 2) return 'final';
  if (numJogadores <= 4) return 'semis';
  if (numJogadores <= 8) return 'quartas';
  return 'oitavas'; // Para 16+ jogadores
}

/**
 * Distribui jogadores nas chaves separando os cabeças de chave
 * BYEs são distribuídos para favorecer os jogadores mais fortes
 * Ex: 6 jogadores em 8 chaves:
 *   Pos 0: Jogador 1 (mais forte)
 *   Pos 1: BYE
 *   Pos 2: Jogador 2 (2º mais forte)
 *   Pos 3: BYE
 *   Pos 4: Jogador 3
 *   Pos 5: Jogador 4
 *   Pos 6: Jogador 5
 *   Pos 7: Jogador 6
 */
function distribuirJogadores(inscricoes: Inscricao[]): (Inscricao | null)[] {
  const numChaves = proximaPotenciaDe2(inscricoes.length);
  const chaves: (Inscricao | null)[] = new Array(numChaves).fill(null);
  
  // Ordena por ELO (mais forte primeiro)
  const ordenados = [...inscricoes].sort((a, b) => b.elo_no_momento - a.elo_no_momento);
  
  const numByes = numChaves - inscricoes.length;
  
  // Distribui jogadores: os primeiros (mais fortes) pegam BYE
  // Coloca os N melhores nas posições pares (0, 2, 4...) que terão BYE
  let jogadorIndex = 0;
  
  // Primeiro, preenche as posições pares com os mais fortes (que pegarão BYE)
  for (let i = 0; i < numByes * 2; i += 2) {
    chaves[i] = ordenados[jogadorIndex++];
  }
  
  // Depois, preenche o resto das posições com os jogadores restantes
  for (let i = numByes * 2; i < numChaves; i++) {
    chaves[i] = ordenados[jogadorIndex++];
  }
  
  return chaves;
}

/**
 * Gera padrão de distribuição para separar cabeças de chave
 * Jogadores mais fortes ficam nas posições pares (0, 2, 4...)
 * Isso garante que BYEs fiquem com os mais fortes
 * Ex: 6 jogadores em 8 chaves → [0, 1, 2, 3, 4, 5, 6, 7]
 *     Mais forte (pos 0) vs BYE (pos 1)
 *     2º mais forte (pos 2) vs BYE (pos 3)
 */
function gerarPadraoDistribuicao(numChaves: number): number[] {
  // Distribuição simples sequencial
  // Os mais fortes ficam nas posições pares e pegam BYE se houver
  return Array.from({ length: numChaves }, (_, i) => i);
}

/**
 * Gera os horários das partidas respeitando início, término e intervalo
 */
function gerarHorarios(
  numPartidas: number,
  dataInicio: string, // YYYY-MM-DD
  horaInicio: string, // HH:MM
  horaTermino: string, // HH:MM
  intervaloMinutos: number
): string[] {
  const horarios: string[] = [];
  
  const [horaIni, minIni] = horaInicio.split(':').map(Number);
  const [horaFim, minFim] = horaTermino.split(':').map(Number);
  
  const minutosInicio = horaIni * 60 + minIni;
  const minutosTermino = horaFim * 60 + minFim;
  const minutosDisponiveis = minutosTermino - minutosInicio;
  const jogosPorDia = Math.floor(minutosDisponiveis / intervaloMinutos);
  
  let dataAtual = new Date(dataInicio + 'T00:00:00');
  let minutoAtual = minutosInicio;
  let jogosHoje = 0;
  
  for (let i = 0; i < numPartidas; i++) {
    // Se passou do horário de término, vai para o próximo dia
    if (jogosHoje >= jogosPorDia) {
      dataAtual.setDate(dataAtual.getDate() + 1);
      minutoAtual = minutosInicio;
      jogosHoje = 0;
    }
    
    const hora = Math.floor(minutoAtual / 60);
    const minuto = minutoAtual % 60;
    
    const dataHora = new Date(dataAtual);
    dataHora.setHours(hora, minuto, 0, 0);
    
    horarios.push(dataHora.toISOString());
    
    minutoAtual += intervaloMinutos;
    jogosHoje++;
  }
  
  return horarios;
}

/**
 * Gera as partidas da primeira rodada
 */
function gerarPrimeiraRodada(
  chaves: (Inscricao | null)[],
  horarios: string[],
  fase: string
): Partida[] {
  const partidas: Partida[] = [];
  const numPartidas = chaves.length / 2;
  
  for (let i = 0; i < numPartidas; i++) {
    const jogador1 = chaves[i * 2];
    const jogador2 = chaves[i * 2 + 1];
    
    partidas.push({
      fase,
      rodada: 1,
      posicao_chave: i + 1,
      jogador1_id: jogador1?.jogador_id || null,
      jogador1_nome: jogador1?.jogador_nome || null,
      jogador2_id: jogador2?.jogador_id || null,
      jogador2_nome: jogador2?.jogador_nome || null,
      data_hora: horarios[i] || horarios[horarios.length - 1],
    });
  }
  
  return partidas;
}

/**
 * Gera as partidas das próximas rodadas (vazias, serão preenchidas com vencedores)
 */
function gerarProximasRodadas(
  primeiraRodada: Partida[],
  horarios: string[]
): Partida[] {
  const todasPartidas: Partida[] = [...primeiraRodada];
  let partidasAnteriores = primeiraRodada;
  let rodadaAtual = 2;
  let horarioIndex = primeiraRodada.length;
  
  while (partidasAnteriores.length > 1) {
    const novasPartidas: Partida[] = [];
    const numNovasPartidas = partidasAnteriores.length / 2;
    
    // Determina a fase
    let fase = 'final';
    if (numNovasPartidas > 1) fase = 'semis';
    if (numNovasPartidas > 2) fase = 'quartas';
    if (numNovasPartidas > 4) fase = 'oitavas';
    
    for (let i = 0; i < numNovasPartidas; i++) {
      const novaPartida: Partida = {
        fase,
        rodada: rodadaAtual,
        posicao_chave: i + 1,
        jogador1_id: null,
        jogador1_nome: null,
        jogador2_id: null,
        jogador2_nome: null,
        data_hora: horarios[horarioIndex] || horarios[horarios.length - 1],
      };
      
      // Liga as partidas anteriores com esta
      const partida1 = partidasAnteriores[i * 2];
      const partida2 = partidasAnteriores[i * 2 + 1];
      
      partida1.proxima_partida_posicao = todasPartidas.length + i;
      partida1.vencedor_vai_para = 'jogador1';
      
      partida2.proxima_partida_posicao = todasPartidas.length + i;
      partida2.vencedor_vai_para = 'jogador2';
      
      novasPartidas.push(novaPartida);
      horarioIndex++;
    }
    
    todasPartidas.push(...novasPartidas);
    partidasAnteriores = novasPartidas;
    rodadaAtual++;
  }
  
  return todasPartidas;
}

/**
 * Função principal: Gera todas as chaves do torneio
 */
export function gerarChaves(
  inscricoes: Inscricao[],
  dataInicio: string,
  horaInicio: string,
  horaTermino: string,
  intervaloMinutos: number
): Partida[] {
  if (inscricoes.length < 2) {
    throw new Error('É necessário pelo menos 2 jogadores para gerar chaves');
  }
  
  // 1. Distribui jogadores nas chaves
  const chaves = distribuirJogadores(inscricoes);
  
  // 2. Determina a fase inicial
  const fase = determinarFase(chaves.length);
  
  // 3. Calcula total de partidas
  const totalPartidas = chaves.length - 1; // n-1 partidas em eliminatória simples
  
  // 4. Gera horários
  const horarios = gerarHorarios(
    totalPartidas,
    dataInicio,
    horaInicio,
    horaTermino,
    intervaloMinutos
  );
  
  // 5. Gera primeira rodada
  const primeiraRodada = gerarPrimeiraRodada(chaves, horarios, fase);
  
  // 6. Gera próximas rodadas
  const todasPartidas = gerarProximasRodadas(primeiraRodada, horarios);
  
  return todasPartidas;
}

/**
 * Formata nome da fase para exibição
 */
export function formatarFase(fase: string): string {
  const fases: Record<string, string> = {
    'oitavas': 'Oitavas de Final',
    'quartas': 'Quartas de Final',
    'semis': 'Semifinal',
    'final': 'Final',
  };
  return fases[fase] || fase;
}
