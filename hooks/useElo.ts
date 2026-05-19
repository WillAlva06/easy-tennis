// hooks/useElo.ts
// Hook para gerenciar o sistema ELO
// ✅ CORRIGIDO: Busca ELO da tabela elo_history ao invés de profiles
// ✅ NOVO: Adicionado suporte para elo_duplas

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface EloData {
  elo_rating: number;
  elo_duplas: number; // ✅ NOVO
  total_partidas: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number;
  posicao_ranking?: number;
}

export interface EloHistoryItem {
  id: string;
  elo_before: number;
  elo_after: number;
  elo_change: number;
  opponent_name: string;
  opponent_elo: number;
  match_result: "win" | "loss";
  created_at: string;
}

export function useElo(userId: string | undefined) {
  const [eloData, setEloData] = useState<EloData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    loadEloData();
  }, [userId]);

  async function loadEloData() {
    if (!userId) return;

    try {
      setLoading(true);
      setError(null);

      // ✅ CORREÇÃO: Buscar ELO mais recente da tabela elo_history
      const { data: eloHistoryData, error: eloError } = await supabase
        .from("elo_history")
        .select("elo_after")
        .eq("player_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      // Se não houver histórico, buscar do perfil (ELO inicial)
      let currentElo = 1200; // ELO padrão
      
      if (eloHistoryData && !eloError) {
        currentElo = eloHistoryData.elo_after;
      } else {
        // Fallback: buscar do perfil
        const { data: profileData } = await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", userId)
          .single();
        
        if (profileData?.elo_rating) {
          currentElo = profileData.elo_rating;
        }
      }

      // ✅ NOVO: Buscar ELO Duplas do perfil
      let currentEloDuplas = 1200; // ELO duplas padrão
      const { data: profileData } = await supabase
        .from("profiles")
        .select("elo_duplas")
        .eq("id", userId)
        .single();
      
      if (profileData?.elo_duplas) {
        currentEloDuplas = profileData.elo_duplas;
      }

      // Buscar estatísticas de partidas
      const { data: matchesData, error: matchesError } = await supabase
        .from("matches")
        .select("*")
        .or(`player1_id.eq.${userId},player2_id.eq.${userId}`)
        .eq("status", "confirmed");

      if (matchesError) throw matchesError;

      const totalPartidas = matchesData?.length || 0;
      const vitorias = matchesData?.filter((m: any) => m.winner_id === userId).length || 0;
      const derrotas = totalPartidas - vitorias;
      const aproveitamento = totalPartidas > 0 ? (vitorias / totalPartidas) * 100 : 0;

      // Buscar posição no ranking (opcional)
      const { data: rankingData } = await supabase
        .rpc("buscar_ranking_elo", { p_limit: 1000 });

      const posicao = rankingData?.findIndex((p: any) => p.id === userId) + 1 || undefined;

      setEloData({
        elo_rating: currentElo, // ✅ Usando ELO da elo_history
        elo_duplas: currentEloDuplas, // ✅ NOVO: ELO duplas
        total_partidas: totalPartidas,
        vitorias,
        derrotas,
        aproveitamento: Math.round(aproveitamento),
        posicao_ranking: posicao > 0 ? posicao : undefined,
      });
    } catch (err: any) {
      console.error("Erro ao carregar ELO:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadEloHistory(limit: number = 20): Promise<EloHistoryItem[]> {
    if (!userId) return [];

    try {
      const { data, error } = await supabase
        .rpc("buscar_historico_elo", {
          p_player_id: userId,
          p_limit: limit,
        });

      if (error) throw error;

      return data || [];
    } catch (err) {
      console.error("Erro ao carregar histórico de ELO:", err);
      return [];
    }
  }

  async function recalcularElo() {
    try {
      const { data, error } = await supabase.rpc("recalcular_todos_elos");

      if (error) throw error;

      // Recarregar dados após recalcular
      await loadEloData();

      return { success: true, message: data };
    } catch (err: any) {
      console.error("Erro ao recalcular ELO:", err);
      return { success: false, message: err.message };
    }
  }

  return {
    eloData,
    loading,
    error,
    loadEloHistory,
    recalcularElo,
    refresh: loadEloData,
  };
}

// Hook para buscar ranking por ELO
export function useEloRanking(filters?: {
  estado?: string;
  cidade?: string;
  categoria?: string;
  limit?: number;
}) {
  const [ranking, setRanking] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadRanking();
  }, [filters]);

  async function loadRanking() {
    try {
      setLoading(true);
      setError(null);

      const { data, error: rankingError } = await supabase.rpc("buscar_ranking_elo", {
        p_estado: filters?.estado || null,
        p_cidade: filters?.cidade || null,
        p_categoria: filters?.categoria || null,
        p_limit: filters?.limit || 100,
      });

      if (rankingError) throw rankingError;

      setRanking(data || []);
    } catch (err: any) {
      console.error("Erro ao carregar ranking ELO:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return {
    ranking,
    loading,
    error,
    refresh: loadRanking,
  };
}
