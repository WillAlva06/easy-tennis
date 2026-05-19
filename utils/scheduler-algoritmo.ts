// utils/scheduler-algoritmo.ts
// Funções de algoritmo para o sistema de agendamento em 3 pilares

import { supabase } from "../lib/supabase";

// ============================================================================
// TIPO 1: GERAÇÃO DE SLOTS (Pilar 1 - Inventário de Recursos)
// ============================================================================

export interface ConfiguracaoAgendamento {
  data_inicio: string; // YYYY-MM-DD
  data_fim: string; // YYYY-MM-DD
  hora_inicio: string; // HH:mm
  hora_fim: string; // HH:mm
  num_quadras: number;
  intervalo_minutos: number;
}

export interface Slot {
  data: string; // YYYY-MM-DD
  hora_inicio: string; // HH:mm
  hora_fim: string; // HH:mm
  quadra_numero: number;
  id_unico: string; // Para identificação única
}

/**
 * Gera a grade completa de slots disponíveis
 * Exemplo: 4 quadras, sábado 08h-20h, intervalo 60min = 48 slots
 */
export function gerarGradeDeSlots(config: ConfiguracaoAgendamento): Slot[] {
  const slots: Slot[] = [];
  const dataAtual = new Date(config.data_inicio);
  const dataFim = new Date(config.data_fim);

  while (dataAtual <= dataFim) {
    const dataFormatada = formatarData(dataAtual);
    
    // Gerar slots para cada quadra neste dia
    const horaAtual = converterHoraParaMinutos(config.hora_inicio);
    const horaFim = converterHoraParaMinutos(config.hora_fim);

    for (let minuto = horaAtual; minuto < horaFim; minuto += config.intervalo_minutos) {
      const horaInicio = converterMinutosParaHora(minuto);
      const horaFimSlot = converterMinutosParaHora(minuto + config.intervalo_minutos);

      // Criar um slot para cada quadra
      for (let quadra = 1; quadra <= config.num_quadras; quadra++) {
        slots.push({
          data: dataFormatada,
          hora_inicio: horaInicio,
          hora_fim: horaFimSlot,
          quadra_numero: quadra,
          id_unico: `${dataFormatada}_${horaInicio}_Q${quadra}`,
        });
      }
    }

    // Próximo dia
    dataAtual.setDate(dataAtual.getDate() + 1);
  }

  return slots;
}

/**
 * Salva os slots no banco de dados
 */
export async function salvarSlotsNoBanco(
  torneio_id: string,
  config_id: string,
  slots: Slot[]
): Promise<void> {
  const dadosParaInserir = slots.map((slot) => ({
    torneio_id,
    config_id,
    data: slot.data,
    hora_inicio: slot.hora_inicio,
    hora_fim: slot.hora_fim,
    quadra_numero: slot.quadra_numero,
    status: "disponivel",
  }));

  const { error } = await supabase
    .from("torneio_quadras_agenda")
    .insert(dadosParaInserir);

  if (error) {
    throw new Error(`Erro ao salvar slots: ${error.message}`);
  }
}

// ============================================================================
// TIPO 2: SCHEDULER INTELIGENTE (Pilar 2 - Auto-Schedule)
// ============================================================================

export interface Partida {
  id: string;
  categoria: string;
  fase: string; // "32-avos", "Oitavas", "Quartas", "Semis", "Final"
  numero_fase: number;
  jogador1_id: string;
  jogador2_id: string | null; // null = bye
  tipo_inscricao: string; // simples, duplas
  data_agendada?: string;
  hora_agendada?: string;
  quadra_numero?: number;
}

export interface ConfiguracaoScheduler {
  descanso_minimo_minutos: number; // Mínimo entre jogos do mesmo jogador
  prioridade_fases: string[]; // Ordem de preenchimento: ["32-avos", "Oitavas", ...]
}

/**
 * Auto-schedule: Preenche automaticamente os slots com as partidas
 * Respeita descanso obrigatório e evita conflitos
 */
export async function autoSchedulePartidas(
  torneio_id: string,
  partidas: Partida[],
  config: ConfiguracaoScheduler
): Promise<{
  partidas_agendadas: Partida[];
  conflitos: ConflitoDetetado[];
  slots_utilizados: number;
  slots_disponiveis: number;
}> {
  // 1. Buscar slots disponíveis
  const { data: slots, error: erroSlots } = await supabase
    .from("torneio_quadras_agenda")
    .select("*")
    .eq("torneio_id", torneio_id)
    .eq("status", "disponivel")
    .order("data", { ascending: true })
    .order("hora_inicio", { ascending: true });

  if (erroSlots || !slots) {
    throw new Error("Erro ao buscar slots disponíveis");
  }

  // 2. Ordenar partidas por fase (prioridade)
  const partidasOrdenadas = ordenarPartidas(partidas, config.prioridade_fases);

  // 3. Agendar partidas
  const partidas_agendadas: Partida[] = [];
  const conflitos: ConflitoDetetado[] = [];
  let slotsUtilizados = 0;
  let indexSlot = 0;

  for (const partida of partidasOrdenadas) {
    // Pular byes
    if (!partida.jogador2_id) {
      partidas_agendadas.push(partida);
      continue;
    }

    // Encontrar próximo slot disponível respeitando descanso
    const slotValido = encontrarSlotValido(
      slots,
      indexSlot,
      partida,
      partidas_agendadas,
      config.descanso_minimo_minutos
    );

    if (slotValido) {
      partida.data_agendada = slotValido.data;
      partida.hora_agendada = slotValido.hora_inicio;
      partida.quadra_numero = slotValido.quadra_numero;
      partidas_agendadas.push(partida);

      // Marcar slot como ocupado
      slots[slotValido.index].status = "ocupado";
      slotsUtilizados++;
      indexSlot = slotValido.index + 1;
    } else {
      // Registrar conflito
      conflitos.push({
        partida_id: partida.id,
        tipo: "sem_slot_disponivel",
        descricao: `Nenhum slot disponível para ${partida.categoria} - ${partida.fase}`,
      });
    }
  }

  // 4. Detectar conflitos adicionais
  const conflitosAdicionais = detectarConflitosAgendamento(
    partidas_agendadas,
    config.descanso_minimo_minutos
  );

  return {
    partidas_agendadas,
    conflitos: [...conflitos, ...conflitosAdicionais],
    slots_utilizados: slotsUtilizados,
    slots_disponiveis: slots.length,
  };
}

/**
 * Ordena partidas por fase (prioridade)
 * Exemplo: 32-avos antes de Oitavas
 */
function ordenarPartidas(partidas: Partida[], prioridade: string[]): Partida[] {
  return [...partidas].sort((a, b) => {
    const indexA = prioridade.indexOf(a.fase);
    const indexB = prioridade.indexOf(b.fase);

    if (indexA !== indexB) {
      return indexA - indexB; // Fase com maior prioridade primeiro
    }

    return a.numero_fase - b.numero_fase; // Dentro da mesma fase, ordem numérica
  });
}

/**
 * Encontra o próximo slot válido respeitando descanso obrigatório
 */
function encontrarSlotValido(
  slots: any[],
  indexInicio: number,
  partida: Partida,
  partidasAgendadas: Partida[],
  descansominimo: number
): any | null {
  for (let i = indexInicio; i < slots.length; i++) {
    const slot = slots[i];

    // Verificar se slot está disponível
    if (slot.status !== "disponivel") continue;

    // Verificar descanso obrigatório
    const temDescansoSuficiente = verificarDescansoObrigatorio(
      partida,
      slot,
      partidasAgendadas,
      descansominimo
    );

    if (temDescansoSuficiente) {
      return { ...slot, index: i };
    }
  }

  return null;
}

/**
 * Verifica se há descanso suficiente entre jogos do mesmo jogador
 */
function verificarDescansoObrigatorio(
  partida: Partida,
  slot: any,
  partidasAgendadas: Partida[],
  descansominimo: number
): boolean {
  const jogadores = [partida.jogador1_id, partida.jogador2_id];

  for (const jogador of jogadores) {
    if (!jogador) continue;

    // Encontrar último jogo deste jogador
    const ultimoJogo = [...partidasAgendadas]
      .reverse()
      .find(
        (p) =>
          (p.jogador1_id === jogador || p.jogador2_id === jogador) &&
          p.data_agendada &&
          p.hora_agendada
      );

    if (ultimoJogo) {
      const tempoDescanso = calcularMinutosEntre(
        ultimoJogo.data_agendada!,
        ultimoJogo.hora_agendada!,
        slot.data,
        slot.hora_inicio
      );

      if (tempoDescanso < descansominimo) {
        return false; // Descanso insuficiente
      }
    }
  }

  return true;
}

// ============================================================================
// TIPO 3: DETECÇÃO DE CONFLITOS
// ============================================================================

export interface ConflitoDetetado {
  partida_id: string;
  tipo: string; // "jogador_duplicado", "descanso_insuficiente", "simples_duplas_mesmo_horario", "sem_slot_disponivel"
  descricao: string;
  jogador_id?: string;
  partida_conflitante_id?: string;
}

/**
 * Detecta conflitos de agendamento
 */
function detectarConflitosAgendamento(
  partidas: Partida[],
  descansominimo: number
): ConflitoDetetado[] {
  const conflitos: ConflitoDetetado[] = [];

  // Conflito 1: Descanso insuficiente
  for (let i = 0; i < partidas.length; i++) {
    for (let j = i + 1; j < partidas.length; j++) {
      const p1 = partidas[i];
      const p2 = partidas[j];

      if (!p1.data_agendada || !p1.hora_agendada || !p2.data_agendada || !p2.hora_agendada) {
        continue;
      }

      const jogadores_p1 = [p1.jogador1_id, p1.jogador2_id];
      const jogadores_p2 = [p2.jogador1_id, p2.jogador2_id];

      for (const j1 of jogadores_p1) {
        for (const j2 of jogadores_p2) {
          if (j1 && j2 && j1 === j2) {
            const tempoDescanso = calcularMinutosEntre(
              p1.data_agendada,
              p1.hora_agendada,
              p2.data_agendada,
              p2.hora_agendada
            );

            if (tempoDescanso < descansominimo) {
              conflitos.push({
                partida_id: p1.id,
                tipo: "descanso_insuficiente",
                descricao: `Jogador tem apenas ${tempoDescanso}min de descanso (mínimo: ${descansominimo}min)`,
                jogador_id: j1,
                partida_conflitante_id: p2.id,
              });
            }
          }
        }
      }
    }
  }

  // Conflito 2: Simples + Duplas no mesmo horário
  for (let i = 0; i < partidas.length; i++) {
    for (let j = i + 1; j < partidas.length; j++) {
      const p1 = partidas[i];
      const p2 = partidas[j];

      if (
        p1.data_agendada === p2.data_agendada &&
        p1.hora_agendada === p2.hora_agendada &&
        p1.tipo_inscricao !== p2.tipo_inscricao
      ) {
        const jogadores_p1 = [p1.jogador1_id, p1.jogador2_id];
        const jogadores_p2 = [p2.jogador1_id, p2.jogador2_id];

        for (const j1 of jogadores_p1) {
          for (const j2 of jogadores_p2) {
            if (j1 && j2 && j1 === j2) {
              conflitos.push({
                partida_id: p1.id,
                tipo: "simples_duplas_mesmo_horario",
                descricao: `Jogador em Simples e Duplas no mesmo horário`,
                jogador_id: j1,
                partida_conflitante_id: p2.id,
              });
            }
          }
        }
      }
    }
  }

  return conflitos;
}

// ============================================================================
// UTILITÁRIOS
// ============================================================================

function formatarData(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function converterHoraParaMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

function converterMinutosParaHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function calcularMinutosEntre(
  data1: string,
  hora1: string,
  data2: string,
  hora2: string
): number {
  const dt1 = new Date(`${data1}T${hora1}:00`);
  const dt2 = new Date(`${data2}T${hora2}:00`);
  return Math.floor((dt2.getTime() - dt1.getTime()) / (1000 * 60));
}

/**
 * Calcula estatísticas de agendamento
 */
export function calcularEstatisticasAgendamento(
  partidas: Partida[],
  slots_totais: number
): {
  partidas_agendadas: number;
  partidas_nao_agendadas: number;
  taxa_ocupacao: number;
  slots_disponiveis: number;
} {
  const agendadas = partidas.filter((p) => p.data_agendada && p.hora_agendada).length;
  const nao_agendadas = partidas.length - agendadas;
  const slots_utilizados = agendadas;
  const slots_disponiveis = slots_totais - slots_utilizados;
  const taxa_ocupacao = (slots_utilizados / slots_totais) * 100;

  return {
    partidas_agendadas: agendadas,
    partidas_nao_agendadas: nao_agendadas,
    taxa_ocupacao,
    slots_disponiveis,
  };
}

/**
 * Exporta agendamento para CSV (para organizador revisar)
 */
export function exportarAgendamentoCSV(partidas: Partida[]): string {
  const header = "Data,Hora,Quadra,Categoria,Fase,Jogador 1,Jogador 2,Tipo\n";
  
  const linhas = partidas
    .filter((p) => p.data_agendada && p.hora_agendada)
    .map(
      (p) =>
        `${p.data_agendada},${p.hora_agendada},${p.quadra_numero},${p.categoria},${p.fase},${p.jogador1_id},${p.jogador2_id || "BYE"},${p.tipo_inscricao}`
    )
    .join("\n");

  return header + linhas;
}
