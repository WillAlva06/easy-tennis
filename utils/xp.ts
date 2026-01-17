import { supabase } from "../lib/supabase";

// ============================================
// SISTEMA DE XP REBALANCEADO
// ============================================

export const XP_REWARDS = {
  // Ações Básicas
  signup: 10,
  profileComplete: 15,

  // Partidas
  vitoria: 15,
  derrota: 5,

  // Social & Educação
  convite_aceito: 10,
  aula_realizada: 20,
  compra_parceiro: 25,

  // Marcos & Conquistas
  first_match: 20,
  dez_partidas: 50,
  vinte_cinco_partidas: 100,
  cinquenta_partidas: 200,
  cem_partidas: 500,
  vencer_torneio: 100,
  vice_torneio: 50,
  participar_torneio: 20,
  sequencia_3_vitorias: 30,
  sequencia_5_vitorias: 75,
  sequencia_10_vitorias: 150,
};

export async function addXP(userId: string, amount: number) {
  if (!userId || amount === 0) return;

  // Pega dados atuais
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("xp, level, total_partidas, sequencia_vitorias")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    console.error(`❌ [XP] Erro ao buscar perfil:`, profileError);
    return;
  }

  const xpAtual = profile.xp ?? 0;
  const nivelAtual = profile.level ?? 1;

  // XP é ACUMULATIVO (não reseta!)
  const novoXP = xpAtual + amount;

  // Cada nível = 100 XP
  const novoNivel = Math.floor(novoXP / 100) + 1;

  // XP necessário para o próximo nível
  const xpProximoNivel = novoNivel * 100;

  console.log(`🔄 [XP] Atualizando XP:`, {
    userId,
    xpAtual,
    amount,
    novoXP,
    nivelAtual,
    novoNivel,
    xpProximoNivel,
    subiu: novoNivel > nivelAtual,
  });

  const { error } = await supabase
    .from("profiles")
    .update({
      xp: novoXP,
      level: novoNivel,
      xp_proximo_nivel: xpProximoNivel,
    })
    .eq("id", userId);

  if (error) {
    console.error(`❌ [XP] Erro ao atualizar:`, error);
  } else {
    console.log(`✅ [XP] Atualizado: ${xpAtual} → ${novoXP} (Nível ${nivelAtual} → ${novoNivel})`);
    if (novoNivel > nivelAtual) {
      console.log(`🎉 [XP] SUBIU DE NÍVEL! ${nivelAtual} → ${novoNivel}`);
      // TODO: Criar notificação de subida de nível
    }
  }

  // TODO: Verificar e conceder conquistas após adicionar XP
  // await verificarConquistas(userId, { ...profile, xp: novoXP, level: novoNivel });
}
