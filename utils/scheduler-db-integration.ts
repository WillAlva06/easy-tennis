// utils/scheduler-db-integration.ts
// Integração com Supabase para Agendamento de Partidas

import { supabase } from "../lib/supabase";
import { Partida, SlotAgendado } from "./drag-drop-scheduler";

/**
 * Agendar uma partida em um slot
 */
export async function agendarPartidaNoSlot(
  torneioId: string,
  partida: Partida,
  slot: SlotAgendado
): Promise<void> {
  try {
    // 1. Atualizar a partida como agendada
    const { error: erroPartida } = await supabase
      .from("torneio_partidas")
      .update({
        status: "agendada",
        data_agendada: slot.data,
        hora_agendada: slot.hora_inicio,
        quadra_agendada: slot.quadra_numero,
      })
      .eq("id", partida.id);

    if (erroPartida) throw erroPartida;

    // 2. Atualizar o slot como ocupado
    const { error: erroSlot } = await supabase
      .from("torneio_quadras_agenda")
      .update({
        partida_id: partida.id,
        status: "ocupado",
        hora_fim: calcularHoraFim(slot.hora_inicio, slot.duracao),
      })
      .eq("id", slot.id);

    if (erroSlot) throw erroSlot;

    // 3. Registrar no histórico
    await registrarHistoricoAgendamento(torneioId, partida.id, slot.id, "agendada");
  } catch (erro) {
    console.error("Erro ao agendar partida:", erro);
    throw erro;
  }
}

/**
 * Desagendar uma partida
 */
export async function desagendarPartida(
  torneioId: string,
  partida: Partida,
  slotId: string
): Promise<void> {
  try {
    // 1. Atualizar partida como não agendada
    const { error: erroPartida } = await supabase
      .from("torneio_partidas")
      .update({
        status: "nao_agendada",
        data_agendada: null,
        hora_agendada: null,
        quadra_agendada: null,
      })
      .eq("id", partida.id);

    if (erroPartida) throw erroPartida;

    // 2. Liberar o slot
    const { error: erroSlot } = await supabase
      .from("torneio_quadras_agenda")
      .update({
        partida_id: null,
        status: "disponivel",
      })
      .eq("id", slotId);

    if (erroSlot) throw erroSlot;

    // 3. Registrar no histórico
    await registrarHistoricoAgendamento(torneioId, partida.id, slotId, "desagendada");
  } catch (erro) {
    console.error("Erro ao desagendar partida:", erro);
    throw erro;
  }
}

/**
 * Mover partida de um slot para outro
 */
export async function moverPartida(
  torneioId: string,
  partida: Partida,
  slotOrigem: SlotAgendado,
  slotDestino: SlotAgendado,
  duracao: number
): Promise<void> {
  try {
    // 1. Liberar slot de origem
    const { error: erroLiberarOrigem } = await supabase
      .from("torneio_quadras_agenda")
      .update({
        partida_id: null,
        status: "disponivel",
      })
      .eq("id", slotOrigem.id);

    if (erroLiberarOrigem) throw erroLiberarOrigem;

    // 2. Ocupar slot de destino
    const { error: erroOcuparDestino } = await supabase
      .from("torneio_quadras_agenda")
      .update({
        partida_id: partida.id,
        status: "ocupado",
        hora_fim: calcularHoraFim(slotDestino.hora_inicio, duracao),
      })
      .eq("id", slotDestino.id);

    if (erroOcuparDestino) throw erroOcuparDestino;

    // 3. Atualizar partida com novo horário
    const { error: erroPartida } = await supabase
      .from("torneio_partidas")
      .update({
        data_agendada: slotDestino.data,
        hora_agendada: slotDestino.hora_inicio,
        quadra_agendada: slotDestino.quadra_numero,
      })
      .eq("id", partida.id);

    if (erroPartida) throw erroPartida;

    // 4. Registrar no histórico
    await registrarHistoricoAgendamento(
      torneioId,
      partida.id,
      slotDestino.id,
      "movida"
    );
  } catch (erro) {
    console.error("Erro ao mover partida:", erro);
    throw erro;
  }
}

/**
 * Carregar todas as partidas de um torneio
 */
export async function carregarPartidas(torneioId: string): Promise<Partida[]> {
  try {
    const { data, error } = await supabase
      .from("torneio_partidas")
      .select("*")
      .eq("torneio_id", torneioId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return data.map((p: any) => ({
      id: p.id,
      categoria: p.categoria,
      jogador1: p.jogador1_nome,
      jogador2: p.jogador2_nome,
      duracao: p.duracao || 60,
      status: p.status,
    }));
  } catch (erro) {
    console.error("Erro ao carregar partidas:", erro);
    throw erro;
  }
}

/**
 * Carregar todos os slots de um torneio
 */
export async function carregarSlots(torneioId: string): Promise<SlotAgendado[]> {
  try {
    const { data, error } = await supabase
      .from("torneio_quadras_agenda")
      .select("*")
      .eq("torneio_id", torneioId)
      .order("data", { ascending: true })
      .order("hora_inicio", { ascending: true });

    if (error) throw error;

    return data.map((s: any) => ({
      id: s.id,
      data: s.data,
      hora_inicio: s.hora_inicio,
      hora_fim: s.hora_fim,
      quadra_numero: s.quadra_numero,
      partida_id: s.partida_id,
      duracao: calcularDuracao(s.hora_inicio, s.hora_fim),
      status: s.status,
    }));
  } catch (erro) {
    console.error("Erro ao carregar slots:", erro);
    throw erro;
  }
}

/**
 * Registrar no histórico de agendamento
 */
async function registrarHistoricoAgendamento(
  torneioId: string,
  partidaId: string,
  slotId: string,
  acao: "agendada" | "desagendada" | "movida"
): Promise<void> {
  try {
    await supabase.from("torneio_agendamento_historico").insert({
      torneio_id: torneioId,
      partida_id: partidaId,
      slot_id: slotId,
      acao,
      criado_em: new Date().toISOString(),
    });
  } catch (erro) {
    console.error("Erro ao registrar histórico:", erro);
    // Não lançar erro, apenas registrar no console
  }
}

/**
 * Calcular duração entre duas horas
 */
function calcularDuracao(horaInicio: string, horaFim: string): number {
  const [hInicio, mInicio] = horaInicio.split(":").map(Number);
  const [hFim, mFim] = horaFim.split(":").map(Number);

  const minutosInicio = hInicio * 60 + mInicio;
  const minutosFim = hFim * 60 + mFim;

  return minutosFim - minutosInicio;
}

/**
 * Calcular hora de fim
 */
function calcularHoraFim(horaInicio: string, duracao: number): string {
  const [horas, minutos] = horaInicio.split(":").map(Number);
  const totalMinutos = horas * 60 + minutos + duracao;
  const novasHoras = Math.floor(totalMinutos / 60);
  const novosMinutos = totalMinutos % 60;

  return `${String(novasHoras).padStart(2, "0")}:${String(novosMinutos).padStart(2, "0")}`;
}

/**
 * Obter estatísticas de agendamento
 */
export async function obterEstatisticasAgendamento(
  torneioId: string
): Promise<{
  totalPartidas: number;
  partidasAgendadas: number;
  partidasNaoAgendadas: number;
  percentualAgendamento: number;
  slotsOcupados: number;
  slotsDisponiveis: number;
}> {
  try {
    const [{ data: partidas }, { data: slots }] = await Promise.all([
      supabase.from("torneio_partidas").select("status").eq("torneio_id", torneioId),
      supabase.from("torneio_quadras_agenda").select("status").eq("torneio_id", torneioId),
    ]);

    const totalPartidas = partidas?.length || 0;
    const partidasAgendadas =
      partidas?.filter((p: any) => p.status === "agendada").length || 0;
    const partidasNaoAgendadas = totalPartidas - partidasAgendadas;

    const slotsOcupados =
      slots?.filter((s: any) => s.status === "ocupado").length || 0;
    const slotsDisponiveis =
      slots?.filter((s: any) => s.status === "disponivel").length || 0;

    return {
      totalPartidas,
      partidasAgendadas,
      partidasNaoAgendadas,
      percentualAgendamento:
        totalPartidas > 0 ? Math.round((partidasAgendadas / totalPartidas) * 100) : 0,
      slotsOcupados,
      slotsDisponiveis,
    };
  } catch (erro) {
    console.error("Erro ao obter estatísticas:", erro);
    throw erro;
  }
}
