import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export type PlanType = 'free' | 'premium' | 'parceiro';
export type AccountType = 'jogador' | 'empresa';
export type CompanyType = 'Loja' | 'Professor' | 'Academia' | 'Serviço' | null;

export interface PlanData {
  plano: PlanType;
  tipo_conta: AccountType;
  tipo_empresa: CompanyType;
  partidas_mes: number;
  convites_mes: number;
  plano_expira_em: string | null;
}

export interface PlanLimits {
  partidas_mes: number;
  convites_mes: number;
  pode_ver_convites_abertos: boolean;
  pode_participar_torneios: boolean;
  pode_criar_torneios: boolean;
  pode_criar_rankings: boolean;
  xp_ilimitado: boolean;
  acesso_antecipado_dias: number;
  pode_gerar_qr_codes: boolean;
}

// Limites por plano
const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  free: {
    partidas_mes: 2,
    convites_mes: 2,
    pode_ver_convites_abertos: false,
    pode_participar_torneios: false,
    pode_criar_torneios: false, // Pode criar pagando R$ 99,90
    pode_criar_rankings: false, // Pode criar pagando R$ 49,90
    xp_ilimitado: false,
    acesso_antecipado_dias: 0,
    pode_gerar_qr_codes: false,
  },
  premium: {
    partidas_mes: 999, // Ilimitado
    convites_mes: 999, // Ilimitado
    pode_ver_convites_abertos: true,
    pode_participar_torneios: true,
    pode_criar_torneios: true, // Paga R$ 99,90 por torneio
    pode_criar_rankings: true, // Paga R$ 49,90 por ranking
    xp_ilimitado: true,
    acesso_antecipado_dias: 7,
    pode_gerar_qr_codes: true,
  },
  parceiro: {
    partidas_mes: 999, // Ilimitado
    convites_mes: 999, // Ilimitado
    pode_ver_convites_abertos: true,
    pode_participar_torneios: true,
    pode_criar_torneios: true,
    pode_criar_rankings: true,
    xp_ilimitado: true,
    acesso_antecipado_dias: 7,
    pode_gerar_qr_codes: true, // Parceiros podem gerar QR codes com XP
  },
};

export function usePlan() {
  const { user } = useAuth();
  const [planData, setPlanData] = useState<PlanData | null>(null);
  const [loading, setLoading] = useState(true);

  // Carregar dados do plano
  const loadPlanData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('plano, tipo_conta, tipo_empresa, partidas_mes, convites_mes, plano_expira_em')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      if (data) {
        setPlanData({
          plano: (data.plano || 'free') as PlanType,
          tipo_conta: (data.tipo_conta || 'jogador') as AccountType,
          tipo_empresa: data.tipo_empresa as CompanyType,
          partidas_mes: data.partidas_mes || 0,
          convites_mes: data.convites_mes || 0,
          plano_expira_em: data.plano_expira_em,
        });
      }
    } catch (error) {
      console.error('Erro ao carregar plano:', error);
    } finally {
      setLoading(false);
    }
  };

  // Verificar se pode realizar ação
  const canPerformAction = (action: 'partida' | 'convite'): boolean => {
    if (!planData) return false;

    const limits = PLAN_LIMITS[planData.plano];

    if (action === 'partida') {
      return planData.partidas_mes < limits.partidas_mes;
    }

    if (action === 'convite') {
      return planData.convites_mes < limits.convites_mes;
    }

    return false;
  };

  // Incrementar contador
  const incrementCounter = async (action: 'partida' | 'convite'): Promise<boolean> => {
    if (!user || !planData) return false;

    try {
      const field = action === 'partida' ? 'partidas_mes' : 'convites_mes';
      const newValue = planData[field] + 1;

      const { error } = await supabase
        .from('profiles')
        .update({ [field]: newValue })
        .eq('id', user.id);

      if (error) throw error;

      // Atualizar estado local
      setPlanData({
        ...planData,
        [field]: newValue,
      });

      return true;
    } catch (error) {
      console.error(`Erro ao incrementar ${action}:`, error);
      return false;
    }
  };

  // Obter limites do plano atual
  const getLimits = (): PlanLimits => {
    if (!planData) return PLAN_LIMITS.free;
    return PLAN_LIMITS[planData.plano];
  };

  // Verificar se é Premium
  const isPremium = (): boolean => {
    return planData?.plano === 'premium' || planData?.plano === 'parceiro';
  };

  // Verificar se é Parceiro
  const isPartner = (): boolean => {
    return planData?.plano === 'parceiro';
  };

  // Verificar se é Empresa
  const isCompany = (): boolean => {
    return planData?.tipo_conta === 'empresa';
  };

  useEffect(() => {
    loadPlanData();
  }, [user]);

  return {
    planData,
    loading,
    canPerformAction,
    incrementCounter,
    getLimits,
    isPremium,
    isPartner,
    isCompany,
    reload: loadPlanData,
  };
}
