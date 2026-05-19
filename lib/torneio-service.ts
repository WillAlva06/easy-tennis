// lib/torneio-service.ts
// ✅ Serviço de Torneios - Operações Gerais

import { supabase } from './supabase';

// ============================================
// TIPOS
// ============================================

export interface Torneio {
  id: string;
  empresa_id: string;
  organizador_id: string;
  nome: string;
  descricao?: string;
  local?: string;
  data_inicio: string;
  data_fim?: string;
  tipo_inscricao: string;
  inscricoes_abertas: boolean;
  max_inscritos_por_categoria?: number;
  categorias_aceitas?: string[];
  formato_eliminacao?: string;
  formato_partida?: string;
  status: string;
  config?: Record<string, any>;
  visibilidade?: string;
  cidade?: string;
  estado?: string;
  created_at: string;
  updated_at: string;
}

export interface Inscricao {
  id: string;
  torneio_id: string;
  jogador_id: string;
  categoria: string;
  status: string;
  tipo_inscricao: string;
  parceiro_id?: string;
  valor_pago?: number;
  forma_pagamento?: string;
  comprovante_url?: string;
  observacoes?: string;
  elo_no_momento?: number;
  categoria_sugerida?: string;
  created_at: string;
  updated_at: string;
}

export interface Chave {
  id: string;
  torneio_id: string;
  categoria: string;
  total_jogadores: number;
  total_rodadas: number;
  estrutura: Record<string, any>;
  status: string;
  vencedor_id?: string;
  vice_id?: string;
  created_at: string;
  updated_at: string;
}

export interface Partida {
  id: string;
  torneio_id: string;
  chave_id: string;
  jogador1_id?: string;
  jogador2_id?: string;
  rodada: number;
  posicao: number;
  vencedor_id?: string;
  placar?: string;
  status: string;
  proxima_partida_id?: string;
  data_prevista?: string;
  data_realizada?: string;
  match_id?: string;
  resultado_confirmado_j1: boolean;
  resultado_confirmado_j2: boolean;
  elo_ganho_j1?: number;
  elo_ganho_j2?: number;
  xp_ganho_j1?: number;
  xp_ganho_j2?: number;
  created_at: string;
  updated_at: string;
}

export interface ResultadoFinal {
  id: string;
  torneio_id: string;
  categoria: string;
  posicao: number;
  user_id: string;
  partidas_jogadas: number;
  partidas_vencidas: number;
  elo_inicial?: number;
  elo_final?: number;
  elo_ganho: number;
  xp_ganho: number;
  created_at: string;
}

export interface TorneioFiltros {
  status?: string;
  cidade?: string;
  data_inicio?: string;
  visibilidade?: string;
  limit?: number;
  offset?: number;
}

// ============================================
// TORNEIOS
// ============================================

/**
 * Obter torneio por ID
 */
export async function getTorneioById(torneioId: string): Promise<Torneio | null> {
  try {
    const { data, error } = await supabase
      .from('torneios')
      .select('*')
      .eq('id', torneioId)
      .single();

    if (error) {
      console.error('❌ [Torneio] Erro ao obter torneio:', error);
      return null;
    }

    return data as Torneio;
  } catch (error) {
    console.error('❌ [Torneio] Erro:', error);
    return null;
  }
}

/**
 * Listar torneios disponíveis
 */
export async function listTorneios(filtros?: TorneioFiltros): Promise<Torneio[]> {
  try {
    let query = supabase
      .from('torneios')
      .select('*')
      .eq('visibilidade', 'publico')
      .eq('inscricoes_abertas', true);

    if (filtros?.status) {
      query = query.eq('status', filtros.status);
    }

    if (filtros?.cidade) {
      query = query.eq('cidade', filtros.cidade);
    }

    if (filtros?.data_inicio) {
      query = query.gte('data_inicio', filtros.data_inicio);
    }

    const limit = filtros?.limit || 20;
    const offset = filtros?.offset || 0;

    query = query.order('data_inicio', { ascending: true })
      .range(offset, offset + limit - 1);

    const { data, error } = await query;

    if (error) {
      console.error('❌ [Torneio] Erro ao listar torneios:', error);
      return [];
    }

    return (data || []) as Torneio[];
  } catch (error) {
    console.error('❌ [Torneio] Erro:', error);
    return [];
  }
}

/**
 * Listar meus torneios (como organizador)
 */
export async function listMeusTorneios(): Promise<Torneio[]> {
  try {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return [];

    const { data, error } = await supabase
      .from('torneios')
      .select('*')
      .eq('organizador_id', user.user.id)
      .order('data_inicio', { ascending: false });

    if (error) {
      console.error('❌ [Torneio] Erro ao listar meus torneios:', error);
      return [];
    }

    return (data || []) as Torneio[];
  } catch (error) {
    console.error('❌ [Torneio] Erro:', error);
    return [];
  }
}

// ============================================
// INSCRIÇÕES
// ============================================

/**
 * Obter inscrições de um torneio
 */
export async function getInscricoes(
  torneioId: string,
  categoria?: string
): Promise<Inscricao[]> {
  try {
    let query = supabase
      .from('torneio_inscricoes')
      .select('*')
      .eq('torneio_id', torneioId);

    if (categoria) {
      query = query.eq('categoria', categoria);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ [Inscrição] Erro ao obter inscrições:', error);
      return [];
    }

    return (data || []) as Inscricao[];
  } catch (error) {
    console.error('❌ [Inscrição] Erro:', error);
    return [];
  }
}

/**
 * Obter minhas inscrições
 */
export async function getMinhasInscricoes(): Promise<Inscricao[]> {
  try {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return [];

    const { data, error } = await supabase
      .from('torneio_inscricoes')
      .select('*')
      .eq('jogador_id', user.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ [Inscrição] Erro ao obter minhas inscrições:', error);
      return [];
    }

    return (data || []) as Inscricao[];
  } catch (error) {
    console.error('❌ [Inscrição] Erro:', error);
    return [];
  }
}

/**
 * Validar se jogador já está inscrito
 */
export async function validarInscricao(
  torneioId: string,
  jogadorId: string,
  categoria: string
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('torneio_inscricoes')
      .select('id')
      .eq('torneio_id', torneioId)
      .eq('jogador_id', jogadorId)
      .eq('categoria', categoria)
      .single();

    if (error && error.code === 'PGRST116') {
      // Não encontrado
      return false;
    }

    return !!data;
  } catch (error) {
    console.error('❌ [Inscrição] Erro ao validar:', error);
    return false;
  }
}

// ============================================
// CHAVES
// ============================================

/**
 * Obter chaves de um torneio
 */
export async function getChaves(
  torneioId: string,
  categoria?: string
): Promise<Chave[]> {
  try {
    let query = supabase
      .from('torneio_chaves')
      .select('*')
      .eq('torneio_id', torneioId);

    if (categoria) {
      query = query.eq('categoria', categoria);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ [Chave] Erro ao obter chaves:', error);
      return [];
    }

    return (data || []) as Chave[];
  } catch (error) {
    console.error('❌ [Chave] Erro:', error);
    return [];
  }
}

/**
 * Obter chave por ID
 */
export async function getChaveById(chaveId: string): Promise<Chave | null> {
  try {
    const { data, error } = await supabase
      .from('torneio_chaves')
      .select('*')
      .eq('id', chaveId)
      .single();

    if (error) {
      console.error('❌ [Chave] Erro ao obter chave:', error);
      return null;
    }

    return data as Chave;
  } catch (error) {
    console.error('❌ [Chave] Erro:', error);
    return null;
  }
}

// ============================================
// PARTIDAS
// ============================================

/**
 * Obter partidas de uma chave
 */
export async function getPartidas(
  chaveId: string,
  rodada?: number
): Promise<Partida[]> {
  try {
    let query = supabase
      .from('torneio_partidas')
      .select('*')
      .eq('chave_id', chaveId);

    if (rodada !== undefined) {
      query = query.eq('rodada', rodada);
    }

    const { data, error } = await query.order('posicao', { ascending: true });

    if (error) {
      console.error('❌ [Partida] Erro ao obter partidas:', error);
      return [];
    }

    return (data || []) as Partida[];
  } catch (error) {
    console.error('❌ [Partida] Erro:', error);
    return [];
  }
}

/**
 * Obter partida por ID
 */
export async function getPartidaById(partidaId: string): Promise<Partida | null> {
  try {
    const { data, error } = await supabase
      .from('torneio_partidas')
      .select('*')
      .eq('id', partidaId)
      .single();

    if (error) {
      console.error('❌ [Partida] Erro ao obter partida:', error);
      return null;
    }

    return data as Partida;
  } catch (error) {
    console.error('❌ [Partida] Erro:', error);
    return null;
  }
}

/**
 * Obter minhas partidas
 */
export async function getMinhasPartidas(): Promise<Partida[]> {
  try {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return [];

    const { data, error } = await supabase
      .from('torneio_partidas')
      .select('*')
      .or(`jogador1_id.eq.${user.user.id},jogador2_id.eq.${user.user.id}`)
      .order('data_prevista', { ascending: true });

    if (error) {
      console.error('❌ [Partida] Erro ao obter minhas partidas:', error);
      return [];
    }

    return (data || []) as Partida[];
  } catch (error) {
    console.error('❌ [Partida] Erro:', error);
    return [];
  }
}

/**
 * Obter partidas de um torneio
 */
export async function getPartidasTorneio(torneioId: string): Promise<Partida[]> {
  try {
    const { data, error } = await supabase
      .from('torneio_partidas')
      .select('*')
      .eq('torneio_id', torneioId)
      .order('data_prevista', { ascending: true });

    if (error) {
      console.error('❌ [Partida] Erro ao obter partidas do torneio:', error);
      return [];
    }

    return (data || []) as Partida[];
  } catch (error) {
    console.error('❌ [Partida] Erro:', error);
    return [];
  }
}

// ============================================
// RESULTADOS FINAIS
// ============================================

/**
 * Obter resultado final de um torneio
 */
export async function getResultadoFinal(
  torneioId: string,
  categoria: string
): Promise<ResultadoFinal[]> {
  try {
    const { data, error } = await supabase
      .from('torneio_resultados_finais')
      .select('*')
      .eq('torneio_id', torneioId)
      .eq('categoria', categoria)
      .order('posicao', { ascending: true });

    if (error) {
      console.error('❌ [Resultado] Erro ao obter resultado final:', error);
      return [];
    }

    return (data || []) as ResultadoFinal[];
  } catch (error) {
    console.error('❌ [Resultado] Erro:', error);
    return [];
  }
}

/**
 * Obter meu desempenho em um torneio
 */
export async function getMeuDesempenho(torneioId: string): Promise<ResultadoFinal | null> {
  try {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return null;

    const { data, error } = await supabase
      .from('torneio_resultados_finais')
      .select('*')
      .eq('torneio_id', torneioId)
      .eq('user_id', user.user.id)
      .single();

    if (error && error.code === 'PGRST116') {
      // Não encontrado
      return null;
    }

    if (error) {
      console.error('❌ [Resultado] Erro ao obter desempenho:', error);
      return null;
    }

    return data as ResultadoFinal;
  } catch (error) {
    console.error('❌ [Resultado] Erro:', error);
    return null;
  }
}

// ============================================
// PAGAMENTOS
// ============================================

/**
 * Validar se inscrição foi paga
 */
export async function validarPagamento(inscricaoId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('torneio_inscricoes')
      .select('status')
      .eq('id', inscricaoId)
      .single();

    if (error) {
      console.error('❌ [Pagamento] Erro ao validar pagamento:', error);
      return false;
    }

    return data?.status === 'aprovada' || data?.status === 'paga';
  } catch (error) {
    console.error('❌ [Pagamento] Erro:', error);
    return false;
  }
}

// ============================================
// DUPLAS
// ============================================

/**
 * Obter solicitações de duplas
 */
export async function getSolicitacoesDuplas(torneioId: string): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from('torneio_solicitacoes')
      .select('*')
      .eq('torneio_id', torneioId)
      .eq('status', 'pendente');

    if (error) {
      console.error('❌ [Dupla] Erro ao obter solicitações:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('❌ [Dupla] Erro:', error);
    return [];
  }
}

/**
 * Minhas solicitações de duplas
 */
export async function getMinhasSolicitacoesDuplas(): Promise<any[]> {
  try {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return [];

    const { data, error } = await supabase
      .from('torneio_solicitacoes')
      .select('*')
      .eq('jogador_id', user.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ [Dupla] Erro ao obter minhas solicitações:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('❌ [Dupla] Erro:', error);
    return [];
  }
}

// ============================================
// UTILITÁRIOS
// ============================================

/**
 * Obter categorias de um torneio
 */
export async function getCategoriasTorneio(torneioId: string): Promise<string[]> {
  try {
    const torneio = await getTorneioById(torneioId);
    return torneio?.categorias_aceitas || [];
  } catch (error) {
    console.error('❌ [Torneio] Erro ao obter categorias:', error);
    return [];
  }
}

/**
 * Verificar se torneio está aberto para inscrições
 */
export async function torneioAbertoPraInscricoes(torneioId: string): Promise<boolean> {
  try {
    const torneio = await getTorneioById(torneioId);
    return torneio?.inscricoes_abertas || false;
  } catch (error) {
    console.error('❌ [Torneio] Erro ao verificar inscrições:', error);
    return false;
  }
}

/**
 * Contar inscritos em uma categoria
 */
export async function contarInscritosPorCategoria(
  torneioId: string,
  categoria: string
): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('torneio_inscricoes')
      .select('*', { count: 'exact', head: true })
      .eq('torneio_id', torneioId)
      .eq('categoria', categoria)
      .eq('status', 'aprovada');

    if (error) {
      console.error('❌ [Inscrição] Erro ao contar inscritos:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('❌ [Inscrição] Erro:', error);
    return 0;
  }
}
