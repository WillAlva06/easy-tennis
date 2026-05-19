// hooks/useTrial.ts - CORRIGIDO
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface TrialStatus {
  isInTrial: boolean;
  daysRemaining: number;
  trialEndDate: Date | null;
  hasActivePlan: boolean;
  planType: 'trial' | 'basico' | 'premium' | null;
  plano: string | null; // Campo adicional para verificar plano legado
}

export function useTrial(userId: string | undefined) {
  const [trialStatus, setTrialStatus] = useState<TrialStatus>({
    isInTrial: false,
    daysRemaining: 0,
    trialEndDate: null,
    hasActivePlan: false,
    planType: null,
    plan_type: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    loadTrialStatus();
  }, [userId]);

  async function loadTrialStatus() {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('plan_type, trial_end_date, created_at, plano')
        .eq('id', userId)
        .single();

      if (!profile) {
        setLoading(false);
        return;
      }

      const now = new Date();
      const trialEndDate = profile.trial_end_date 
        ? new Date(profile.trial_end_date)
        : null;

      // Se tem plano pago (basico ou premium)
      if (profile.plan_type === 'basico' || profile.plan_type === 'premium') {
        setTrialStatus({
          isInTrial: false,
          daysRemaining: 0,
          trialEndDate: null,
          hasActivePlan: true,
          planType: profile.plan_type,
          plano: profile.plano,
        });
        setLoading(false);
        return;
      }

      // Se tem plano legado (campo plano === 'premium')
      if (profile.plano === 'premium') {
        setTrialStatus({
          isInTrial: false,
          daysRemaining: 0,
          trialEndDate: null,
          hasActivePlan: true,
          planType: 'premium',
          plano: profile.plano,
        });
        setLoading(false);
        return;
      }

      // Se tem trial_end_date, calcular dias restantes
      if (trialEndDate) {
        const diffTime = trialEndDate.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays > 0) {
          // Ainda em trial
          setTrialStatus({
            isInTrial: true,
            daysRemaining: diffDays,
            trialEndDate,
            hasActivePlan: false,
            planType: 'trial',
            plano: profile.plano,
          });
        } else {
          // Trial expirado
          setTrialStatus({
            isInTrial: false,
            daysRemaining: 0,
            trialEndDate,
            hasActivePlan: false,
            planType: null,
            plano: profile.plano,
          });
        }
      } else {
        // Sem trial_end_date, criar um (7 dias a partir do cadastro)
        const createdAt = new Date(profile.created_at);
        const newTrialEnd = new Date(createdAt);
        newTrialEnd.setDate(newTrialEnd.getDate() + 7);

        // Salvar no banco
        await supabase
          .from('profiles')
          .update({ trial_end_date: newTrialEnd.toISOString() })
          .eq('id', userId);

        const diffTime = newTrialEnd.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays > 0) {
          setTrialStatus({
            isInTrial: true,
            daysRemaining: diffDays,
            trialEndDate: newTrialEnd,
            hasActivePlan: false,
            planType: 'trial',
            plano: profile.plano,
          });
        } else {
          setTrialStatus({
            isInTrial: false,
            daysRemaining: 0,
            trialEndDate: newTrialEnd,
            hasActivePlan: false,
            planType: null,
            plano: profile.plano,
          });
        }
      }
    } catch (error) {
      console.error('Erro ao carregar status do trial:', error);
    } finally {
      setLoading(false);
    }
  }

  return { trialStatus, loading, refresh: loadTrialStatus };
}
