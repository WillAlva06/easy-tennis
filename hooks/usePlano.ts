import { useEffect, useState, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { supabase } from "../lib/supabase";

interface PlanoInfo {
  plan_type: string;
  planoExpiresAt: string | null;
  convitesEnviados: number;
  convitesAceitos: number;
}

export function usePlano() {
  const [planoInfo, setPlanoInfo] = useState<PlanoInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // ✅ Refs para controle
  const loadedRef = useRef<boolean>(false);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    // ✅ Carregar plano na montagem
    if (!loadedRef.current) {
      loadedRef.current = true;
      loadPlano();
    }

    // ✅ NOVO: Listener para quando o app volta do background
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription?.remove();
    };
  }, []);

  // ✅ NOVO: Recarregar plano quando app volta do background
  function handleAppStateChange(nextAppState: AppStateStatus) {
    if (
      appState.current.match(/inactive|background/) &&
      nextAppState === 'active'
    ) {
      console.log('📱 App voltou do background - recarregando plano...');
      loadPlano();
    }
    appState.current = nextAppState;
  }

  async function loadPlano() {
    try {
      setError(null);
      
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) {
        setLoading(false);
        return;
      }

      // ✅ MELHORADO: Timeout com recuperação
      const timeoutDuration = 5000; // 5 segundos
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Timeout")), timeoutDuration)
      );

      const queryPromise = supabase
        .from("profiles")
        .select("plan_type, plano_expira_em, convites_enviados, convites_aceitos")
        .eq("id", user.id)
        .single();

      let data, queryError;
      
      try {
        const result = await Promise.race([queryPromise, timeoutPromise]);
        data = result.data;
        queryError = result.error;
      } catch (err: any) {
        if (err.message === "Timeout") {
          console.warn("⏱️ Timeout ao buscar plano - usando valores padrão");
          // ✅ NOVO: Usar valores padrão em caso de timeout
          setPlanoInfo({
            plan_type: "free",
            planoExpiresAt: null,
            convitesEnviados: 0,
            convitesAceitos: 0,
          });
          setLoading(false);
          setError("Timeout ao carregar plano");
          return;
        }
        throw err;
      }

      if (queryError) {
        console.error("❌ Erro ao carregar plano:", queryError);
        // ✅ NOVO: Usar valores padrão em caso de erro
        setPlanoInfo({
          plan_type: "free",
          planoExpiresAt: null,
          convitesEnviados: 0,
          convitesAceitos: 0,
        });
        setLoading(false);
        setError(queryError.message);
        return;
      }

      if (!data) {
        setLoading(false);
        return;
      }

      // Verificar se expirou
      let planType = data.plan_type;
      if (
        data.plano_expira_em &&
        new Date(data.plano_expira_em) < new Date()
      ) {
        planType = "free";
        // Atualizar no banco (sem await para não bloquear)
        (async () => {
          try {
            await supabase
              .from("profiles")
              .update({ plan_type: "free", plano_expira_em: null })
              .eq("id", user.id);
            console.log("✅ Plano expirado atualizado para free");
          } catch (err) {
            console.error("❌ Erro ao atualizar plano:", err);
          }
        })();
      }

      const newPlanoInfo = {
        plan_type: planType,
        planoExpiresAt: data.plano_expira_em,
        convitesEnviados: data.convites_enviados || 0,
        convitesAceitos: data.convites_aceitos || 0,
      };

      console.log("✅ Plano carregado:", planType);
      setPlanoInfo(newPlanoInfo);
      setLoading(false);
      setError(null);
    } catch (error: any) {
      console.error("❌ Erro ao carregar plano:", error);
      // ✅ NOVO: Usar valores padrão em caso de erro
      setPlanoInfo({
        plan_type: "free",
        planoExpiresAt: null,
        convitesEnviados: 0,
        convitesAceitos: 0,
      });
      setLoading(false);
      setError(error.message);
    }
  }

  // ✅ Verificações com fallback seguro
  const isPremium =
    planoInfo?.plan_type === "premium" || planoInfo?.plan_type === "premium_anual";
  const isFree = planoInfo?.plan_type === "free" || planoInfo === null;

  // Limites do plano free
  const canSendInvite = isPremium || (planoInfo?.convitesEnviados || 0) < 2;
  const canAcceptInvite = isPremium || (planoInfo?.convitesAceitos || 0) < 2;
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

      const { error } = await supabase.rpc(
        "incrementar_convites_enviados",
        {
          user_id: user.id,
        }
      );

      if (error) {
        console.error("❌ Erro ao incrementar convites enviados:", error);
        return false;
      }

      // Atualizar localmente
      setPlanoInfo((prev) => prev ? {
        ...prev,
        convitesEnviados: prev.convitesEnviados + 1,
      } : null);

      return true;
    } catch (error) {
      console.error("❌ Erro ao incrementar convites enviados:", error);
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

      const { error } = await supabase.rpc(
        "incrementar_convites_aceitos",
        {
          user_id: user.id,
        }
      );

      if (error) {
        console.error("❌ Erro ao incrementar convites aceitos:", error);
        return false;
      }

      // Atualizar localmente
      setPlanoInfo((prev) => prev ? {
        ...prev,
        convitesAceitos: prev.convitesAceitos + 1,
      } : null);

      return true;
    } catch (error) {
      console.error("❌ Erro ao incrementar convites aceitos:", error);
      return false;
    }
  }

  return {
    planoInfo,
    loading,
    error,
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
    refreshPlano: loadPlano,
  };
}
