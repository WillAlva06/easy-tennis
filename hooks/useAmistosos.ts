// hooks/useAmistosos.ts
// Hook para controlar limite de amistosos (2/mês para Free, ilimitado para Premium)

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { usePlano } from "./usePlano";

export function useAmistosos() {
  const { isPremium } = usePlano();
  const [amistososMes, setAmistososMes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0); // ⭐ Força re-render

  useEffect(() => {
    loadAmistososMes();
  }, [refreshKey]); // ⭐ Recarrega quando refreshKey muda

  async function loadAmistososMes() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) {
        setLoading(false);
        return;
      }

      const mesAtual = new Date().getMonth() + 1; // 1-12
      const anoAtual = new Date().getFullYear();

      console.log("🔍 [DEBUG] Carregando amistosos do mês:", { mesAtual, anoAtual, userId: user.id });

      const { data, error } = await supabase
        .from("amistosos_mensais")
        .select("quantidade")
        .eq("jogador_id", user.id)
        .eq("mes", mesAtual)
        .eq("ano", anoAtual)
        .single();

      // PGRST116 = registro não encontrado (normal no primeiro uso)
      if (error && error.code !== "PGRST116") {
        console.error("❌ [DEBUG] Erro ao carregar amistosos:", error);
        return;
      }

      const quantidade = data?.quantidade || 0;
      console.log("✅ [DEBUG] Amistosos carregados:", quantidade);
      setAmistososMes(quantidade);
    } catch (error) {
      console.error("❌ [DEBUG] Erro ao carregar amistosos:", error);
    } finally {
      setLoading(false);
    }
  }

  async function podeEnviarAmistoso(): Promise<boolean> {
    // Premium sempre pode
    if (isPremium) return true;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) return false;

      const { data, error } = await supabase.rpc("pode_enviar_amistoso", {
        user_id: user.id,
      });

      if (error) {
        console.error("❌ [DEBUG] Erro ao verificar limite:", error);
        return false;
      }

      return data;
    } catch (error) {
      console.error("❌ [DEBUG] Erro ao verificar limite:", error);
      return false;
    }
  }

  async function incrementarAmistoso(): Promise<boolean> {
    // Premium não precisa incrementar (ilimitado)
    if (isPremium) {
      console.log("⭐ [DEBUG] Usuário Premium - sem limite");
      return true;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) return false;

      console.log("🔵 [DEBUG] Incrementando amistoso para user:", user.id);

      const { data, error } = await supabase.rpc(
        "incrementar_amistosos_mensais",
        {
          user_id: user.id,
        }
      );

      if (error) {
        console.error("❌ [DEBUG] Erro ao incrementar amistoso:", error);
        return false;
      }

      console.log("✅ [DEBUG] Incremento bem-sucedido, resultado:", data);

      // ⭐ Forçar re-render para atualizar contador
      setRefreshKey(prev => prev + 1);
      
      return data;
    } catch (error) {
      console.error("❌ [DEBUG] Erro ao incrementar amistoso:", error);
      return false;
    }
  }

  // Verificações úteis
  const podeEnviar = isPremium || amistososMes < 2;
  const limiteAtingido = !isPremium && amistososMes >= 2;
  const amistososRestantes = isPremium ? Infinity : Math.max(0, 2 - amistososMes);

  console.log("📊 [DEBUG] Estado atual:", {
    isPremium,
    amistososMes,
    podeEnviar,
    limiteAtingido,
    amistososRestantes,
  });

  return {
    // Estados
    amistososMes,
    loading,
    
    // Verificações
    podeEnviar,
    limiteAtingido,
    amistososRestantes,
    
    // Funções
    podeEnviarAmistoso,
    incrementarAmistoso,
    reload: () => setRefreshKey(prev => prev + 1), // ⭐ Força reload
  };
}
