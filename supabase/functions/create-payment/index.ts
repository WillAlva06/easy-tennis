// supabase/functions/create-payment/index.ts — CÓDIGO COMPLETO CORRIGIDO
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req ) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("🔵 [CREATE-PAYMENT] Iniciando...");

    const bodyText = await req.text();
    console.log("🔵 [CREATE-PAYMENT] Body recebido:", bodyText);

    let body;
    try {
      body = JSON.parse(bodyText);
    } catch (e) {
      console.error("❌ [CREATE-PAYMENT] Erro ao parsear JSON:", e);
      return new Response(
        JSON.stringify({ error: "JSON inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // MUDANÇA IMPORTANTE: Aceitar AMBOS userId E usuario_id
    const userId = body.usuario_id || body.userId;
    const tipo = body.tipo || body.planType;
    const quantidade = body.quantidade || 1;
    const valor = body.valor || body.amount;
    
    console.log("🔵 [CREATE-PAYMENT] Parâmetros:");
    console.log("  - userId:", userId);
    console.log("  - tipo:", tipo);
    console.log("  - quantidade:", quantidade);
    console.log("  - valor:", valor);

    if (!userId) {
      console.error("❌ [CREATE-PAYMENT] userId não fornecido");
      return new Response(
        JSON.stringify({ error: "userId é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!tipo) {
      console.error("❌ [CREATE-PAYMENT] tipo não fornecido");
      return new Response(
        JSON.stringify({ error: "tipo é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!valor) {
      console.error("❌ [CREATE-PAYMENT] valor não fornecido");
      return new Response(
        JSON.stringify({ error: "valor é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const MERCADO_PAGO_ACCESS_TOKEN = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    
    if (!MERCADO_PAGO_ACCESS_TOKEN) {
      console.error("❌ [CREATE-PAYMENT] MERCADO_PAGO_ACCESS_TOKEN não configurado");
      return new Response(
        JSON.stringify({ error: "Configuração inválida do servidor" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("🔵 [CREATE-PAYMENT] Buscando perfil do usuário...");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("name, email")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      console.error("❌ [CREATE-PAYMENT] Erro ao buscar perfil:", profileError);
      return new Response(
        JSON.stringify({ error: "Usuário não encontrado" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("✅ [CREATE-PAYMENT] Perfil encontrado:", profile.name);

    const descricao = tipo === "convites" ? "+10 Convites Extras" : `Plano ${tipo}`;

    const preference = {
      items: [
        {
          title: descricao,
          quantity: 1,
          unit_price: Number(valor),
          currency_id: "BRL",
        },
      ],
      payer: {
        name: profile.name || "Usuário +Tennis",
        email: profile.email || "usuario@easytennis.app",
      },
      back_urls: {
        success: "easytennis://payment/success",
        failure: "easytennis://payment/failure",
        pending: "easytennis://payment/pending",
      },
      auto_return: "approved",
      notification_url: `${supabaseUrl}/functions/v1/payment-webhook`,
      external_reference: userId,
      metadata: {
        user_id: userId,
        tipo: tipo,
        quantidade: quantidade,
      },
    };

    console.log("🔵 [CREATE-PAYMENT] Enviando para Mercado Pago...");
    
    const mpResponse = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
        },
        body: JSON.stringify(preference ),
      }
    );

    const mpResponseText = await mpResponse.text();
    console.log("🔵 [CREATE-PAYMENT] Resposta MP (status):", mpResponse.status);

    if (!mpResponse.ok) {
      console.error("❌ [CREATE-PAYMENT] Erro MP:", mpResponseText);
      return new Response(
        JSON.stringify({ error: "Erro ao criar pagamento no Mercado Pago" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const mpData = JSON.parse(mpResponseText);
    console.log("✅ [CREATE-PAYMENT] Preferência criada! ID:", mpData.id);

    const { error: insertError } = await supabase.from("payments").insert({
      user_id: userId,
      payment_id: mpData.id,
      tipo: tipo,
      quantidade: quantidade,
      amount: Number(valor),
      status: "pending",
      mercadopago_data: mpData,
    });

    if (insertError) {
      console.error("⚠️ [CREATE-PAYMENT] Erro ao salvar no banco:", insertError);
    } else {
      console.log("✅ [CREATE-PAYMENT] Salvo no banco");
    }

    console.log("✅ [CREATE-PAYMENT] Sucesso!");
    
    return new Response(
      JSON.stringify({
        payment_url: mpData.init_point,
        payment_id: mpData.id,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("❌ [CREATE-PAYMENT] Erro:", error);
    return new Response(
      JSON.stringify({ error: "Erro interno do servidor" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
