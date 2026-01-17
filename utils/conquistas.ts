import { supabase } from "../lib/supabase";

// ============================================
// SISTEMA DE CONQUISTAS E BADGES
// ============================================

export const CONQUISTAS = {
  // Marcos de Partidas
  PRIMEIRA_PARTIDA: { id: "PRIMEIRA_PARTIDA", nome: "Iniciante", descricao: "Jogue sua primeira partida." },
  DEZ_PARTIDAS: { id: "DEZ_PARTIDAS", nome: "Guerreiro", descricao: "Jogue 10 partidas." },
  CINQUENTA_PARTIDAS: { id: "CINQUENTA_PARTIDAS", nome: "Veterano", descricao: "Jogue 50 partidas." },
  CEM_PARTIDAS: { id: "CEM_PARTIDAS", nome: "Lenda", descricao: "Jogue 100 partidas." },

  // Sequências de Vitórias
  HAT_TRICK: { id: "HAT_TRICK", nome: "Hat-trick", descricao: "Vença 3 partidas seguidas." },
  IMPARAVEL: { id: "IMPARAVEL", nome: "Imparável", descricao: "Vença 5 partidas seguidas." },
  INVENCIVEL: { id: "INVENCIVEL", nome: "Invencível", descricao: "Vença 10 partidas seguidas." },

  // Ações Especiais
  PARCEIRO: { id: "PARCEIRO", nome: "Parceiro", descricao: "Realize uma compra em uma loja parceira." },
  ESTUDANTE: { id: "ESTUDANTE", nome: "Estudante", descricao: "Faça sua primeira aula com um professor." },
  
  // Torneios
  CAMPEAO: { id: "CAMPEAO", nome: "Campeão", descricao: "Vença um torneio." },
};

export async function concederConquista(userId: string, conquistaId: string) {
  if (!userId || !conquistaId) return;

  // Verifica se o usuário já tem a conquista
  const { data: existente, error: erroBusca } = await supabase
    .from("user_conquistas")
    .select("id")
    .eq("user_id", userId)
    .eq("conquista_id", conquistaId)
    .single();

  if (erroBusca && erroBusca.code !== "PGRST116") {
    console.error("Erro ao buscar conquista:", erroBusca);
    return;
  }

  if (existente) {
    // console.log(`[CONQUISTA] Usuário ${userId} já possui ${conquistaId}.`);
    return; // Já possui
  }

  // Concede a conquista
  const { error } = await supabase.from("user_conquistas").insert({
    user_id: userId,
    conquista_id: conquistaId,
  });

  if (error) {
    console.error(`❌ [CONQUISTA] Erro ao conceder ${conquistaId}:`, error);
  } else {
    console.log(`🏆 [CONQUISTA] ${userId} desbloqueou: ${CONQUISTAS[conquistaId]?.nome || conquistaId}!`);
    // TODO: Criar notificação para o usuário sobre a nova conquista
  }
}

// Função para verificar todas as conquistas de um usuário
// Esta função será chamada após eventos importantes (ex: fim de partida)
export async function verificarConquistas(userId: string) {
  if (!userId) return;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("total_partidas, sequencia_vitorias")
    .eq("id", userId)
    .single();

  if (error || !profile) {
    console.error("Erro ao buscar perfil para verificar conquistas:", error);
    return;
  }

  // Conquistas de Marcos de Partidas
  if (profile.total_partidas >= 1) await concederConquista(userId, CONQUISTAS.PRIMEIRA_PARTIDA.id);
  if (profile.total_partidas >= 10) await concederConquista(userId, CONQUISTAS.DEZ_PARTIDAS.id);
  if (profile.total_partidas >= 50) await concederConquista(userId, CONQUISTAS.CINQUENTA_PARTIDAS.id);
  if (profile.total_partidas >= 100) await concederConquista(userId, CONQUISTAS.CEM_PARTIDAS.id);

  // Conquistas de Sequência de Vitórias
  if (profile.sequencia_vitorias >= 3) await concederConquista(userId, CONQUISTAS.HAT_TRICK.id);
  if (profile.sequencia_vitorias >= 5) await concederConquista(userId, CONQUISTAS.IMPARAVEL.id);
  if (profile.sequencia_vitorias >= 10) await concederConquista(userId, CONQUISTAS.INVENCIVEL.id);
  
  // Outras conquistas (CAMPEAO, PARCEIRO, ESTUDANTE) serão concedidas em seus respectivos eventos.
}
