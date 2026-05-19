// supabase/functions/stripe-webhook/index.ts
// ✅ API Endpoint para processar webhooks do Stripe

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = require("stripe")(Deno.env.get("STRIPE_SECRET_KEY"));
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

const supabase = createClient(supabaseUrl, supabaseKey);

serve(async (req) => {
  // Apenas POST
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const signature = req.headers.get("stripe-signature");
    const body = await req.text();

    // Verificar assinatura do Stripe
    let event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (err) {
      console.error("❌ Erro ao verificar assinatura:", err.message);
      return new Response("Invalid signature", { status: 400 });
    }

    console.log(`✅ Webhook recebido: ${event.type}`);

    // Processar eventos
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object);
        break;

      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object);
        break;

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object);
        break;

      case "charge.succeeded":
        await handleChargeSucceeded(event.data.object);
        break;

      case "charge.failed":
        await handleChargeFailed(event.data.object);
        break;

      default:
        console.log(`⚠️ Evento não tratado: ${event.type}`);
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("❌ Erro no webhook:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

// Processar checkout concluído
async function handleCheckoutCompleted(session: any) {
  try {
    const { data: metadata } = session;

    if (!metadata?.professor_id) {
      console.error("❌ Metadata ausente no checkout");
      return;
    }

    const professorId = metadata.professor_id;
    const planType = metadata.plan_type; // "mensal" ou "anual"
    const amount = session.amount_total / 100; // Converter de centavos

    console.log(
      `💰 Checkout concluído para professor ${professorId}: ${planType} - R$ ${amount}`
    );

    // 1. Atualizar plano do professor
    const { error: updateError } = await supabase
      .from("professor_subscriptions")
      .update({
        plano: "premium",
        status: "ativo",
        data_inicio: new Date().toISOString(),
        data_proxima_renovacao:
          planType === "mensal"
            ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        stripe_customer_id: session.customer,
        stripe_subscription_id: session.subscription,
      })
      .eq("professor_id", professorId);

    if (updateError) {
      console.error("❌ Erro ao atualizar plano:", updateError);
      return;
    }

    // 2. Criar comissão de bônus se for anual
    if (planType === "anual") {
      const bonusAmount = 10; // R$ 10 de bônus

      const { error: commissionError } = await supabase
        .from("professor_commissions")
        .insert({
          professor_id: professorId,
          tipo: "bonus_anual",
          valor_comissao: bonusAmount,
          descricao: "Bônus por contratação do plano anual",
          status: "pago",
        });

      if (commissionError) {
        console.error("❌ Erro ao criar comissão de bônus:", commissionError);
      }
    }

    // 3. Enviar notificação ao professor
    await supabase.from("notificacoes").insert({
      user_id: professorId,
      titulo: "✅ Upgrade realizado com sucesso!",
      mensagem: `Parabéns! Você agora tem acesso ao plano Premium. Aproveite todos os recursos!`,
      tipo: "upgrade",
      lida: false,
    });

    console.log(`✅ Professor ${professorId} atualizado para Premium`);
  } catch (error) {
    console.error("❌ Erro em handleCheckoutCompleted:", error);
  }
}

// Processar atualização de subscription
async function handleSubscriptionUpdated(subscription: any) {
  try {
    console.log(`📝 Subscription atualizada: ${subscription.id}`);

    // Atualizar data de próxima renovação
    const { error } = await supabase
      .from("professor_subscriptions")
      .update({
        data_proxima_renovacao: new Date(
          subscription.current_period_end * 1000
        ).toISOString(),
        status: subscription.status === "active" ? "ativo" : "inativo",
      })
      .eq("stripe_subscription_id", subscription.id);

    if (error) {
      console.error("❌ Erro ao atualizar subscription:", error);
    }
  } catch (error) {
    console.error("❌ Erro em handleSubscriptionUpdated:", error);
  }
}

// Processar cancelamento de subscription
async function handleSubscriptionDeleted(subscription: any) {
  try {
    console.log(`❌ Subscription cancelada: ${subscription.id}`);

    // Downgrade para Free
    const { error } = await supabase
      .from("professor_subscriptions")
      .update({
        plano: "free",
        status: "cancelado",
        data_cancelamento: new Date().toISOString(),
      })
      .eq("stripe_subscription_id", subscription.id);

    if (error) {
      console.error("❌ Erro ao cancelar plano:", error);
      return;
    }

    // Notificar professor
    const { data: prof } = await supabase
      .from("professor_subscriptions")
      .select("professor_id")
      .eq("stripe_subscription_id", subscription.id)
      .single();

    if (prof) {
      await supabase.from("notificacoes").insert({
        user_id: prof.professor_id,
        titulo: "Plano Premium cancelado",
        mensagem:
          "Seu plano Premium foi cancelado. Você voltou ao plano Free.",
        tipo: "downgrade",
        lida: false,
      });
    }
  } catch (error) {
    console.error("❌ Erro em handleSubscriptionDeleted:", error);
  }
}

// Processar cobrança bem-sucedida
async function handleChargeSucceeded(charge: any) {
  try {
    console.log(`💳 Cobrança bem-sucedida: ${charge.id} - R$ ${charge.amount / 100}`);

    // Registrar transação
    const { error } = await supabase.from("professor_transactions").insert({
      stripe_charge_id: charge.id,
      amount: charge.amount / 100,
      status: "sucesso",
      description: charge.description,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error("❌ Erro ao registrar transação:", error);
    }
  } catch (error) {
    console.error("❌ Erro em handleChargeSucceeded:", error);
  }
}

// Processar cobrança falhada
async function handleChargeFailed(charge: any) {
  try {
    console.error(`❌ Cobrança falhada: ${charge.id} - ${charge.failure_message}`);

    // Registrar transação falhada
    const { error } = await supabase.from("professor_transactions").insert({
      stripe_charge_id: charge.id,
      amount: charge.amount / 100,
      status: "falha",
      description: charge.failure_message,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error("❌ Erro ao registrar transação falhada:", error);
    }
  } catch (error) {
    console.error("❌ Erro em handleChargeFailed:", error);
  }
}
