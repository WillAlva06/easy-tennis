import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

interface PlanoInfo {
  plano: string;
  planoExpiresAt: string | null;
  convitesEnviados: number;
  convitesAceitos: number;
}

export function usePlano() {
  const [planoInfo, setPlanoInfo] = useState<PlanoInfo>({
    plano: "free",
    planoExpiresAt: null,
    convitesEnviados: 0,
    convitesAceitos: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPlano();
  }, []);

  async function loadPlano() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("plano, plano_expira_em, convites_enviados, convites_aceitos")
        .eq("id", user.id)
        .single();

      if (error) {
        console.log("Erro ao carregar plano:", error);
        return;
      }

      // Verificar se expirou
      let plano = data.plano;
      if (
        data.plano_expira_em &&
        new Date(data.plano_expira_em) < new Date()
      ) {
        plano = "free";
        // Atualizar no banco
        await supabase
          .from("profiles")
          .update({ plano: "free", plano_expira_em: null })
          .eq("id", user.id);
      }

      setPlanoInfo({
        plano,
        planoExpiresAt: data.plano_expira_em,
        convitesEnviados: data.convites_enviados || 0,
        convitesAceitos: data.convites_aceitos || 0,
      });
    } catch (error) {
      console.log("Erro ao carregar plano:", error);
    } finally {
      setLoading(false);
    }
  }

  // Verificações
  const isPremium =
    planoInfo.plano === "premium" || planoInfo.plano === "premium_anual";
  const isFree = planoInfo.plano === "free";

  // Limites do plano free
  const canSendInvite = isPremium || planoInfo.convitesEnviados < 2;
  const canAcceptInvite = isPremium || planoInfo.convitesAceitos < 2;
  const canViewTournamentBracket = isPremium;
  const canJoinRanking = true; // Free pode participar mas vê apenas sua linha
  const canAccessLojas = isPremium;
  const canAccessProfessores = isPremium;
  const canAccessAcademias = isPremium;
  const canAccessServicos = isPremium;
  const canBeTaggedInMatch = true; // Premium pode marcar Free, mas Free não ganha pontos
  const canViewStatistics = isPremium;

  // Incrementar contadores
  async function incrementConvitesEnviados(): Promise<boolean> {
    if (!canSendInvite) return false;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc(
        "incrementar_convites_enviados",
        {
          user_id: user.id,
        }
      );

      if (error) {
        console.log("Erro ao incrementar convites enviados:", error);
        return false;
      }

      if (data) {
        await loadPlano(); // Recarregar plano
        return true;
      }

      return false;
    } catch (error) {
      console.log("Erro ao incrementar convites enviados:", error);
      return false;
    }
  }

  async function incrementConvitesAceitos(): Promise<boolean> {
    if (!canAcceptInvite) return false;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc(
        "incrementar_convites_aceitos",
        {
          user_id: user.id,
        }
      );

      if (error) {
        console.log("Erro ao incrementar convites aceitos:", error);
        return false;
      }

      if (data) {
        await loadPlano(); // Recarregar plano
        return true;
      }

      return false;
    } catch (error) {
      console.log("Erro ao incrementar convites aceitos:", error);
      return false;
    }
  }

  return {
    planoInfo,
    loading,
    isPremium,
    isFree,
    canSendInvite,
    canAcceptInvite,
    canViewTournamentBracket,
    canJoinRanking,
    canAccessLojas,
    canAccessProfessores,
    canAccessAcademias,
    canAccessServicos,
    canBeTaggedInMatch,
    canViewStatistics,
    incrementConvitesEnviados,
    incrementConvitesAceitos,
    reload: loadPlano,
  };
}
