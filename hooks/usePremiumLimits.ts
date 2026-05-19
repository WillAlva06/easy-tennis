// hooks/usePremiumLimits.ts
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

interface PremiumLimits {
  isPremium: boolean;
  canViewStats: boolean;
  canViewAchievements: boolean;
  canViewMatchHistory: boolean;
  canViewSuggestedCategory: boolean;
  canAccessStores: boolean;
  canAccessAcademies: boolean;
  canAccessTeachers: boolean;
  canAccessServices: boolean;
  canViewHeadToHead: boolean;
  canViewTournamentTables: boolean;
  friendlyInvitesLeft: number;
  friendlyMatchesLeft: number;
  maxFriendlyInvites: number;
  maxFriendlyMatches: number;
}

export function usePremiumLimits(): PremiumLimits {
  const { user } = useAuth();
  const [limits, setLimits] = useState<PremiumLimits>({
    isPremium: false,
    canViewStats: false,
    canViewAchievements: false,
    canViewMatchHistory: false,
    canViewSuggestedCategory: false,
    canAccessStores: false,
    canAccessAcademies: false,
    canAccessTeachers: false,
    canAccessServices: false,
    canViewHeadToHead: false,
    canViewTournamentTables: false,
    friendlyInvitesLeft: 0,
    friendlyMatchesLeft: 0,
    maxFriendlyInvites: 2,
    maxFriendlyMatches: 2,
  });

  useEffect(() => {
    loadLimits();
  }, [user]);

  async function loadLimits() {
    if (!user?.id) return;

    try {
      // Buscar perfil do usuário
      const { data: profile } = await supabase
        .from('profiles')
        .select('plan_type')
        .eq('id', user.id)
        .single();

      const isPremium = profile?.plan_type === 'premium';

      if (isPremium) {
        // Premium: tudo liberado
        setLimits({
          isPremium: true,
          canViewStats: true,
          canViewAchievements: true,
          canViewMatchHistory: true,
          canViewSuggestedCategory: true,
          canAccessStores: true,
          canAccessAcademies: true,
          canAccessTeachers: true,
          canAccessServices: true,
          canViewHeadToHead: true,
          canViewTournamentTables: true,
          friendlyInvitesLeft: 999,
          friendlyMatchesLeft: 999,
          maxFriendlyInvites: 999,
          maxFriendlyMatches: 999,
        });
      } else {
        // Free: contar convites e partidas do mês
        const now = new Date();
        const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        // Contar convites de amistoso no mês
        const { count: invitesCount } = await supabase
          .from('match_invites')
          .select('*', { count: 'exact', head: true })
          .eq('sender_id', user.id)
          .eq('match_type', 'amistoso')
          .gte('created_at', firstDayOfMonth.toISOString());

        // Contar partidas lançadas no mês
        const { count: matchesCount } = await supabase
          .from('matches')
          .select('*', { count: 'exact', head: true })
          .eq('player1_id', user.id)
          .eq('tipo', 'amistoso')
          .gte('created_at', firstDayOfMonth.toISOString());

        setLimits({
          isPremium: false,
          canViewStats: false,
          canViewAchievements: false,
          canViewMatchHistory: false,
          canViewSuggestedCategory: false,
          canAccessStores: false,
          canAccessAcademies: false,
          canAccessTeachers: false,
          canAccessServices: false,
          canViewHeadToHead: false,
          canViewTournamentTables: false,
          friendlyInvitesLeft: Math.max(0, 2 - (invitesCount || 0)),
          friendlyMatchesLeft: Math.max(0, 2 - (matchesCount || 0)),
          maxFriendlyInvites: 2,
          maxFriendlyMatches: 2,
        });
      }
    } catch (error) {
      console.error('Erro ao carregar limites:', error);
    }
  }

  return limits;
}
