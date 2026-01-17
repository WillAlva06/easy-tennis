import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

// Tabela de XP por ação
export const XP_REWARDS = {
  // Ações rotineiras (baixo XP)
  MATCH_PLAYED: 10,
  MATCH_WON: 10, // +10 adicional (total 20)
  INVITE_SENT: 5,
  INVITE_ACCEPTED: 10,
  FRIEND_ADDED: 5,
  PARTNER_REVIEWED: 5,
  
  // Parceiros (médio XP)
  PURCHASE_AT_STORE: 20,
  CLASS_WITH_TEACHER: 30,
  COURT_RENTAL: 15,
  SERVICE_USED: 20,
  
  // Competições (alto XP)
  TOURNAMENT_JOINED: 50,
  TOURNAMENT_WON: 100,
  RANKING_UP_3: 30,
  RANKING_MONTHLY_WIN: 80,
};

/**
 * Calcula o nível baseado no XP TOTAL acumulado
 * Fórmula: Nível 1 = 0-99 XP, Nível 2 = 100-199 XP, etc.
 */
export function calculateLevel(totalXP: number): number {
  return Math.floor(totalXP / 100) + 1;
}

/**
 * Calcula XP necessário para alcançar o próximo nível
 */
export function calculateNextLevelXP(currentLevel: number): number {
  return currentLevel * 100;
}

/**
 * Calcula XP atual dentro do nível (0-99)
 */
export function calculateCurrentLevelXP(totalXP: number): number {
  return totalXP % 100;
}

/**
 * Calcula XP restante para o próximo nível
 */
export function calculateXPToNextLevel(totalXP: number): number {
  const currentLevelXP = calculateCurrentLevelXP(totalXP);
  return 100 - currentLevelXP;
}

/**
 * Calcula progresso percentual no nível atual (0-100%)
 */
export function calculateLevelProgress(totalXP: number): number {
  const currentLevelXP = calculateCurrentLevelXP(totalXP);
  return (currentLevelXP / 100) * 100;
}

export interface XPData {
  xp: number;              // XP total acumulado
  level: number;           // Nível atual
  currentLevelXP: number;  // XP dentro do nível atual (0-99)
  nextLevelXP: number;     // XP necessário para próximo nível
  xpToNextLevel: number;   // XP restante para próximo nível
  progress: number;        // Progresso percentual (0-100)
}

export function useXP() {
  const { user } = useAuth();
  const [xpData, setXPData] = useState<XPData | null>(null);
  const [loading, setLoading] = useState(true);

  // Carregar dados de XP
  const loadXPData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('xp, level')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      if (data) {
        const totalXP = data.xp || 0;
        const level = calculateLevel(totalXP);
        const currentLevelXP = calculateCurrentLevelXP(totalXP);
        const nextLevelXP = calculateNextLevelXP(level);
        const xpToNextLevel = calculateXPToNextLevel(totalXP);
        const progress = calculateLevelProgress(totalXP);

        setXPData({
          xp: totalXP,
          level,
          currentLevelXP,
          nextLevelXP,
          xpToNextLevel,
          progress,
        });
      }
    } catch (error) {
      console.error('Erro ao carregar XP:', error);
    } finally {
      setLoading(false);
    }
  };

  // Adicionar XP e verificar mudança de nível
  const addXP = async (amount: number, reason?: string): Promise<{ success: boolean; leveledUp: boolean; newLevel?: number }> => {
    if (!user) return { success: false, leveledUp: false };

    try {
      // Buscar XP atual
      const { data: profile, error: fetchError } = await supabase
        .from('profiles')
        .select('xp, level')
        .eq('id', user.id)
        .single();

      if (fetchError) throw fetchError;

      const oldXP = profile.xp || 0;
      const oldLevel = calculateLevel(oldXP);
      
      // Calcular novo XP (ACUMULATIVO - não subtrai!)
      const newXP = oldXP + amount;
      const newLevel = calculateLevel(newXP);
      
      // Verificar se subiu de nível
      const leveledUp = newLevel > oldLevel;

      // Atualizar no banco
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          xp: newXP,
          level: newLevel,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Atualizar estado local
      const currentLevelXP = calculateCurrentLevelXP(newXP);
      const nextLevelXP = calculateNextLevelXP(newLevel);
      const xpToNextLevel = calculateXPToNextLevel(newXP);
      const progress = calculateLevelProgress(newXP);

      setXPData({
        xp: newXP,
        level: newLevel,
        currentLevelXP,
        nextLevelXP,
        xpToNextLevel,
        progress,
      });

      // Log para debug
      console.log(`✅ XP adicionado: +${amount} (${reason || 'sem motivo'})`);
      console.log(`📊 XP: ${oldXP} → ${newXP}`);
      console.log(`📈 Nível: ${oldLevel} → ${newLevel}${leveledUp ? ' 🎉 LEVEL UP!' : ''}`);

      // Se subiu de nível, enviar notificação
      if (leveledUp) {
        await enviarNotificacaoNivel(user.id, newLevel);
      }

      return { success: true, leveledUp, newLevel: leveledUp ? newLevel : undefined };
    } catch (error) {
      console.error('Erro ao adicionar XP:', error);
      return { success: false, leveledUp: false };
    }
  };

  // Enviar notificação de mudança de nível
  const enviarNotificacaoNivel = async (userId: string, nivel: number) => {
    try {
      // Mensagens especiais para níveis importantes
      const mensagensEspeciais: { [key: number]: string } = {
        5: "Parabéns! Você alcançou o nível 5! 🎾",
        10: "Incrível! Nível 10 desbloqueado! 🏆",
        15: "Excelente! Você chegou ao nível 15! 🌟",
        20: "Impressionante! Nível 20 conquistado! 🔥",
        25: "Lenda! Você chegou ao nível 25! ⭐",
        30: "Fenomenal! Nível 30 alcançado! 💎",
        40: "Extraordinário! Nível 40! 👑",
        50: "MASTER! Nível 50 conquistado! 🏅",
      };

      const titulo = mensagensEspeciais[nivel] || `Parabéns! Você subiu para o nível ${nivel}! 🎉`;

      await supabase.from("notificacoes").insert({
        user_id: userId,
        tipo: "nivel",
        titulo: titulo,
        mensagem: `Continue jogando para alcançar o próximo nível!`,
        data: new Date().toISOString(),
        lida: false,
      });

      console.log(`🔔 Notificação de nível ${nivel} enviada!`);
    } catch (error) {
      console.error('Erro ao enviar notificação de nível:', error);
    }
  };

  useEffect(() => {
    loadXPData();
  }, [user]);

  return {
    xpData,
    loading,
    addXP,
    reload: loadXPData,
  };
}
