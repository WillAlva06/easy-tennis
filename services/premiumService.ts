// services/premiumService.ts
// Serviço para processar assinatura Premium

import { supabase } from "@/lib/supabase";
import { sendPremiumSubscriptionEmail } from "./emailService";

/**
 * Processa assinatura Premium após pagamento aprovado
 * 
 * @param userId - ID do usuário que assinou
 * @param planType - Tipo do plano ("monthly" ou "annual")
 * @returns true se processado com sucesso, false caso contrário
 */
export async function processarAssinaturaPremium(
  userId: string,
  planType: "monthly" | "annual"
): Promise<boolean> {
  try {
    console.log("🔄 Processando assinatura Premium para usuário:", userId);

    // 1. Buscar dados do usuário
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("nome, email")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      console.error("❌ Usuário não encontrado:", profileError);
      return false;
    }

    console.log("✅ Usuário encontrado:", profile.nome);

    // 2. Calcular datas
    const hoje = new Date();
    const dataExpiracao = new Date(hoje);
    const proximaCobranca = new Date(hoje);

    if (planType === "monthly") {
      dataExpiracao.setMonth(dataExpiracao.getMonth() + 1);
      proximaCobranca.setMonth(proximaCobranca.getMonth() + 1);
    } else {
      dataExpiracao.setFullYear(dataExpiracao.getFullYear() + 1);
      proximaCobranca.setFullYear(proximaCobranca.getFullYear() + 1);
    }

    console.log("📅 Data de expiração:", dataExpiracao.toLocaleDateString("pt-BR"));

    // 3. Atualizar plano no banco
    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        plan_type: 'premium',
        plano_tipo: planType,
        plano_expira_em: dataExpiracao.toISOString(),
      })
      .eq("id", userId);

    if (updateError) {
      console.error("❌ Erro ao atualizar plano:", updateError);
      return false;
    }

    console.log("✅ Plano atualizado no banco");

    // 4. Preparar detalhes da assinatura
    const planDetails = {
      planName: planType === "monthly" ? "Premium Mensal" : "Premium Anual",
      price: planType === "monthly" ? "R$ 29,90/mês" : "R$ 299,00/ano", // ⚠️ AJUSTE OS VALORES REAIS!
      startDate: hoje.toLocaleDateString("pt-BR"),
      nextBillingDate: proximaCobranca.toLocaleDateString("pt-BR"),
      features: [
        "Reservas ilimitadas de quadras",
        "Criar amistosos ilimitados",
        "Participar de todos os torneios",
        "Acesso prioritário a eventos e clínicas",
        "Estatísticas avançadas de desempenho",
        "Sem anúncios no app",
        "Suporte prioritário",
      ], // ⚠️ AJUSTE OS BENEFÍCIOS REAIS!
    };

    // 5. Enviar email
    console.log("📧 Enviando email para:", profile.email);
    
    const emailEnviado = await sendPremiumSubscriptionEmail(
      profile.email,
      profile.nome,
      planDetails
    );

    if (emailEnviado) {
      console.log("✅ Email de Premium enviado com sucesso!");
    } else {
      console.log("⚠️ Email não foi enviado, mas plano foi ativado");
    }

    return true;
  } catch (error) {
    console.error("❌ Erro ao processar assinatura Premium:", error);
    return false;
  }
}

/**
 * Verifica se o usuário tem plano Premium ativo
 * 
 * @param userId - ID do usuário
 * @returns true se Premium ativo, false caso contrário
 */
export async function verificarPremiumAtivo(userId: string): Promise<boolean> {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan_type, plano_expira_em")
      .eq("id", userId)
      .single();

    if (!profile || profile.plan_type !== "premium") {
      return false;
    }

    // Verificar se não expirou
    if (profile.plano_expira_em) {
      const dataExpiracao = new Date(profile.plano_expira_em);
      const hoje = new Date();
      
      if (hoje > dataExpiracao) {
        console.log("⚠️ Plano Premium expirado");
        return false;
      }
    }

    return true;
  } catch (error) {
    console.error("Erro ao verificar Premium:", error);
    return false;
  }
}

/**
 * Cancela assinatura Premium
 * 
 * @param userId - ID do usuário
 * @returns true se cancelado com sucesso
 */
export async function cancelarPremium(userId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("profiles")
      .update({
        plan_type: 'free',
        plano_tipo: null,
        plano_expira_em: null,
      })
      .eq("id", userId);

    if (error) {
      console.error("Erro ao cancelar Premium:", error);
      return false;
    }

    console.log("✅ Premium cancelado");
    return true;
  } catch (error) {
    console.error("Erro ao cancelar Premium:", error);
    return false;
  }
}
