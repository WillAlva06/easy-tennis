// utils/drag-drop-scheduler.ts
// Sistema de Drag & Drop com Ajuste Automático de Horários

export interface Partida {
  id: string;
  categoria: string;
  jogador1: string;
  jogador2?: string;
  duracao: number; // em minutos
  status: "nao_agendada" | "agendada" | "confirmada";
}

export interface SlotAgendado {
  id: string;
  data: string;
  hora_inicio: string;
  hora_fim: string;
  quadra_numero: number;
  partida_id?: string;
  duracao: number;
  status: "vazio" | "ocupado" | "conflito";
}

export interface ConflitoDetetado {
  tipo: string;
  descricao: string;
  partida_id?: string;
  jogador_id?: string;
}

/**
 * Calcula a hora de fim baseado na hora de início e duração
 */
export function calcularHoraFim(horaInicio: string, duracao: number): string {
  const [horas, minutos] = horaInicio.split(":").map(Number);
  const totalMinutos = horas * 60 + minutos + duracao;
  const novasHoras = Math.floor(totalMinutos / 60);
  const novosMinutos = totalMinutos % 60;
  
  return `${String(novasHoras).padStart(2, "0")}:${String(novosMinutos).padStart(2, "0")}`;
}

/**
 * Converte hora (HH:MM) para minutos desde meia-noite
 */
export function horaParaMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Converte minutos desde meia-noite para hora (HH:MM)
 */
export function minutosParaHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Detecta conflitos ao agendar uma partida
 */
export function detectarConflitos(
  partida: Partida,
  slotAgendado: SlotAgendado,
  todasAsPartidas: Partida[],
  todosOsSlots: SlotAgendado[]
): ConflitoDetetado[] {
  const conflitos: ConflitoDetetado[] = [];

  // 1. Verificar se o slot já está ocupado
  if (slotAgendado.status === "ocupado") {
    conflitos.push({
      tipo: "slot_ocupado",
      descricao: `Slot já está ocupado em ${slotAgendado.data} ${slotAgendado.hora_inicio}`,
    });
  }

  // 2. Verificar sobreposição de jogadores
  const jogadoresPartida = [partida.jogador1, partida.jogador2].filter(Boolean);
  const slotsDoMesmoDia = todosOsSlots.filter(
    (s) => s.data === slotAgendado.data && s.status === "ocupado"
  );

  for (const slot of slotsDoMesmoDia) {
    const partidaExistente = todasAsPartidas.find((p) => p.id === slot.partida_id);
    if (partidaExistente) {
      const jogadoresExistentes = [
        partidaExistente.jogador1,
        partidaExistente.jogador2,
      ].filter(Boolean);

      // Verificar sobreposição de horário
      const horaInicioExistente = horaParaMinutos(slot.hora_inicio);
      const horaFimExistente = horaParaMinutos(slot.hora_fim);
      const horaInicioNova = horaParaMinutos(slotAgendado.hora_inicio);
      const horaFimNova = horaParaMinutos(slotAgendado.hora_fim);

      const temSobreposicao =
        horaInicioNova < horaFimExistente && horaFimNova > horaInicioExistente;

      if (temSobreposicao) {
        for (const jogador of jogadoresPartida) {
          if (jogadoresExistentes.includes(jogador)) {
            conflitos.push({
              tipo: "sobreposicao_horario",
              descricao: `Jogador ${jogador} tem conflito de horário`,
              jogador_id: jogador,
              partida_id: partida.id,
            });
          }
        }
      }
    }
  }

  // 3. Verificar descanso mínimo (2 horas entre jogos)
  const DESCANSO_MINIMO = 120; // minutos
  for (const slot of slotsDoMesmoDia) {
    const partidaExistente = todasAsPartidas.find((p) => p.id === slot.partida_id);
    if (partidaExistente) {
      const jogadoresExistentes = [
        partidaExistente.jogador1,
        partidaExistente.jogador2,
      ].filter(Boolean);

      const horaFimExistente = horaParaMinutos(slot.hora_fim);
      const horaInicioNova = horaParaMinutos(slotAgendado.hora_inicio);

      for (const jogador of jogadoresPartida) {
        if (jogadoresExistentes.includes(jogador)) {
          const descanso = horaInicioNova - horaFimExistente;
          if (descanso < DESCANSO_MINIMO && descanso > 0) {
            conflitos.push({
              tipo: "descanso_insuficiente",
              descricao: `Jogador ${jogador} tem apenas ${descanso} minutos de descanso (mínimo: ${DESCANSO_MINIMO})`,
              jogador_id: jogador,
              partida_id: partida.id,
            });
          }
        }
      }
    }
  }

  return conflitos;
}

/**
 * Encontra o próximo slot disponível após um horário específico
 */
export function encontrarProximoSlotDisponivel(
  data: string,
  horaMinima: string,
  quadra: number,
  duracao: number,
  todosOsSlots: SlotAgendado[]
): SlotAgendado | null {
  const slotsDoMesmoDiaQuadra = todosOsSlots
    .filter((s) => s.data === data && s.quadra_numero === quadra)
    .sort((a, b) => horaParaMinutos(a.hora_inicio) - horaParaMinutos(b.hora_inicio));

  const horaMinimaNumerica = horaParaMinutos(horaMinima);

  for (const slot of slotsDoMesmoDiaQuadra) {
    const horaInicio = horaParaMinutos(slot.hora_inicio);
    const horaFim = horaParaMinutos(slot.hora_fim);

    if (horaInicio >= horaMinimaNumerica && slot.status === "vazio") {
      // Verificar se a duração cabe no slot
      if (horaFim - horaInicio >= duracao) {
        return {
          ...slot,
          hora_fim: minutosParaHora(horaInicio + duracao),
          duracao,
        };
      }
    }
  }

  return null;
}

/**
 * Ajusta os slots subsequentes após agendar uma partida
 * Recalcula os horários dos slots vazios para manter o fluxo
 */
export function ajustarSlotsSubsequentes(
  slotAgendado: SlotAgendado,
  todosOsSlots: SlotAgendado[],
  duracao: number
): SlotAgendado[] {
  const slotsAtualizados = [...todosOsSlots];
  const indexSlotAgendado = slotsAtualizados.findIndex((s) => s.id === slotAgendado.id);

  if (indexSlotAgendado === -1) return slotsAtualizados;

  // Atualizar o slot agendado
  slotsAtualizados[indexSlotAgendado] = {
    ...slotAgendado,
    status: "ocupado",
    duracao,
    hora_fim: calcularHoraFim(slotAgendado.hora_inicio, duracao),
  };

  const novaHoraFim = horaParaMinutos(slotsAtualizados[indexSlotAgendado].hora_fim);

  // Ajustar slots subsequentes da mesma quadra e dia
  for (let i = indexSlotAgendado + 1; i < slotsAtualizados.length; i++) {
    const slot = slotsAtualizados[i];

    // Parar se mudar de dia ou quadra
    if (
      slot.data !== slotAgendado.data ||
      slot.quadra_numero !== slotAgendado.quadra_numero
    ) {
      break;
    }

    if (slot.status === "vazio") {
      const horaAtualInicio = horaParaMinutos(slot.hora_inicio);

      if (horaAtualInicio < novaHoraFim) {
        // Slot sobrepõe, mover para após o slot agendado
        const novaHora = minutosParaHora(novaHoraFim);
        slotsAtualizados[i] = {
          ...slot,
          hora_inicio: novaHora,
          hora_fim: calcularHoraFim(novaHora, horaParaMinutos(slot.hora_fim) - horaParaMinutos(slot.hora_inicio)),
        };
      } else {
        // Slot não sobrepõe, parar de ajustar
        break;
      }
    }
  }

  return slotsAtualizados;
}

/**
 * Valida se uma partida pode ser agendada em um slot específico
 */
export function validarAgendamento(
  partida: Partida,
  slotAgendado: SlotAgendado,
  todasAsPartidas: Partida[],
  todosOsSlots: SlotAgendado[]
): { valido: boolean; conflitos: ConflitoDetetado[] } {
  const conflitos = detectarConflitos(partida, slotAgendado, todasAsPartidas, todosOsSlots);
  
  return {
    valido: conflitos.length === 0,
    conflitos,
  };
}
