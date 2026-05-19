// hooks/usePremium.ts
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export interface PlanoLimites {
  // Limites gerais
  max_quadras: number;
  max_torneios_mes: number;
  max_promocoes_ativas: number;
  max_fotos_galeria: number;
  
  // Recursos disponíveis
  pode_criar_ranking: boolean;
  pode_anunciar: boolean;
  pode_agendar_aulas: boolean;
  acesso_estatisticas_avancadas: boolean;
  suporte_prioritario: boolean;
  
  // Visibilidade
  destaque_listagem: boolean;
  badge_premium: boolean;
}

export const LIMITES_FREE: PlanoLimites = {
  max_quadras: 1,
  max_torneios_mes: 1,
  max_promocoes_ativas: 2,
  max_fotos_galeria: 5,
  pode_criar_ranking: false,
  pode_anunciar: false,
  pode_agendar_aulas: false,
  acesso_estatisticas_avancadas: false,
  suporte_prioritario: false,
  destaque_listagem: false,
  badge_premium: false,
};

export const LIMITES_PREMIUM: PlanoLimites = {
  max_quadras: 999,
  max_torneios_mes: 999,
  max_promocoes_ativas: 999,
  max_fotos_galeria: 50,
  pode_criar_ranking: true,
  pode_anunciar: true,
  pode_agendar_aulas: true,
  acesso_estatisticas_avancadas: true,
  suporte_prioritario: true,
  destaque_listagem: true,
  badge_premium: true,
};

export function usePremium() {
  const { user } = useAuth();
  const [isPremium, setIsPremium] = useState(false);
  const [loading, setLoading] = useState(true);
  const [limites, setLimites] = useState<PlanoLimites>(LIMITES_FREE);

  useEffect(() => {
    if (user) {
      checkPremiumStatus();
    }
  }, [user]);

  async function checkPremiumStatus() {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(', plano_expira_em'))
        .eq("id", user?.id)
        .single();

      if (error) throw error;

      const premium = data?.plan_type === "premium" || data?.plan_type === "pro";
      
      // Verificar se não expirou
      let premiumAtivo = premium;
      if (premium && data?.plano_expira_em) {
        const expiraEm = new Date(data.plano_expira_em);
        premiumAtivo = expiraEm > new Date();
      }

      setIsPremium(premiumAtivo);
      setLimites(premiumAtivo ? LIMITES_PREMIUM : LIMITES_FREE);
    } catch (error) {
      console.error("Erro ao verificar status premium:", error);
      setIsPremium(false);
      setLimites(LIMITES_FREE);
    } finally {
      setLoading(false);
    }
  }

  function verificarLimite(recurso: keyof PlanoLimites): boolean {
    return limites[recurso] as boolean;
  }

  function obterLimite(recurso: keyof PlanoLimites): number {
    return limites[recurso] as number;
  }

  return {
    isPremium,
    loading,
    limites,
    verificarLimite,
    obterLimite,
    refresh: checkPremiumStatus,
  };
}
