// hooks/useRegistrarVisualizacao.ts
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Hook para registrar visualização de perfil
 * Limita a 3 visualizações por usuário por dia para evitar fraudes
 * 
 * @param perfilId - ID do perfil sendo visualizado (loja, professor, academia, serviço)
 */
export function useRegistrarVisualizacao(perfilId: string | string[] | undefined) {
  useEffect(() => {
    if (!perfilId) return;

    const id = Array.isArray(perfilId) ? perfilId[0] : perfilId;
    registrarVisualizacao(id);
  }, [perfilId]);
}

/**
 * Função para registrar visualização de perfil
 * @param perfilId - ID do perfil sendo visualizado
 */
export async function registrarVisualizacao(perfilId: string) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Verificar quantas visualizações o usuário já fez hoje neste perfil
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    // ✅ CORRIGIDO: Usar count: "exact" para obter o count corretamente
    const { count, error: countError } = await supabase
      .from("perfil_visualizacoes")
      .select("id", { count: "exact", head: true })
      .eq("perfil_id", perfilId)
      .eq("usuario_id", user.id)
      .gte("visualizado_em", hoje.toISOString());

    if (countError) {
      console.error("Erro ao contar visualizações:", countError);
      return;
    }

    // Se já visualizou 3 vezes hoje, não registra mais (proteção contra fraude)
    if ((count || 0) >= 3) {
      return;
    }

    // Registrar nova visualização
    const { error: insertError } = await supabase
      .from("perfil_visualizacoes")
      .insert({
        perfil_id: perfilId,
        usuario_id: user.id,
        visualizado_em: new Date().toISOString(),
      });

    if (insertError) {
      console.error("Erro ao registrar visualização:", insertError);
    }
  } catch (error) {
    console.error("Erro ao registrar visualização:", error);
  }
}
