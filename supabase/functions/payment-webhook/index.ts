import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("🔵 Webhook recebido do Mercado Pago");

    const MERCADO_PAGO_ACCESS_TOKEN = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    
    if (!MERCADO_PAGO_ACCESS_TOKEN) {
      console.error("❌ MERCADO_PAGO_ACCESS_TOKEN não configurado");
      return new Response("Configuration error", { status: 500 });
    }

    // Parse do body
    const body = await req.json();
    console.log("🔵 Dados recebidos:", JSON.stringify(body, null, 2));

    // Mercado Pago envia notificações com estrutura: { action, data: { id } }
    if (!body.data || !body.data.id) {
      console.log("⚠️ Notificação sem ID de pagamento, ignorando");
      return new Response("OK", { status: 200 });
    }

    const paymentId = body.data.id;
    console.log("🔵 Payment ID:", paymentId);

    // Buscar detalhes do pagamento na API do Mercado Pago
    console.log("🔵 Buscando detalhes do pagamento...");
    
    const mpResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${paymentId}`,
      {
        headers: {
          Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
        },
      }
    );

    if (!mpResponse.ok) {
      console.error("❌ Erro ao buscar pagamento no MP:", mpResponse.status);
      return new Response("Error fetching payment", { status: 500 });
    }

    const payment = await mpResponse.json();
    console.log("✅ Pagamento encontrado");
    console.log("- Status:", payment.status);
    console.log("- External Reference:", payment.external_reference);

    // Criar cliente Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Atualizar status do pagamento na tabela payments
    console.log("🔵 Atualizando status na tabela payments...");
    
    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: payment.status,
        mercadopago_data: payment,
        updated_at: new Date().toISOString(),
      })
      .eq("payment_id", payment.preference_id || paymentId);

    if (updateError) {
      console.error("❌ Erro ao atualizar payments:", updateError);
    } else {
      console.log("✅ Status atualizado na tabela payments");
    }

    // Se o pagamento foi aprovado, atualizar o plano do usuário
    if (payment.status === "approved" && payment.external_reference) {
      console.log("🔵 Pagamento aprovado! Ativando plano premium...");
      
      const userId = payment.external_reference;
      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 30); // 30 dias

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          plano: "premium",
          plano_expira_em: expirationDate.toISOString(),
        })
        .eq("id", userId);

      if (profileError) {
        console.error("❌ Erro ao atualizar perfil:", profileError);
      } else {
        console.log("✅ Plano premium ativado para o usuário:", userId);
        console.log("- Expira em:", expirationDate.toISOString());
      }
    } else if (payment.status === "rejected") {
      console.log("⚠️ Pagamento rejeitado");
    } else {
      console.log("⚠️ Status:", payment.status);
    }

    return new Response("OK", { 
      status: 200,
      headers: corsHeaders 
    });
  } catch (error) {
    console.error("❌ Erro no webhook:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        stack: error.stack 
      }), 
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
