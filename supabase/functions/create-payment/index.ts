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
    console.log("🔵 [CREATE-PAYMENT] Iniciando...");
    console.log("🔵 [CREATE-PAYMENT] Method:", req.method);
    console.log("🔵 [CREATE-PAYMENT] Headers:", JSON.stringify(Object.fromEntries(req.headers.entries())));

    // Ler o body
    const bodyText = await req.text();
    console.log("🔵 [CREATE-PAYMENT] Body recebido (texto):", bodyText);

    let body;
    try {
      body = JSON.parse(bodyText);
      console.log("🔵 [CREATE-PAYMENT] Body parseado:", JSON.stringify(body));
    } catch (e) {
      console.error("❌ [CREATE-PAYMENT] Erro ao parsear JSON:", e);
      return new Response(
        JSON.stringify({ 
          error: "JSON inválido",
          details: "O body da requisição não é um JSON válido",
          received: bodyText
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { userId, planType, amount } = body;
    
    console.log("🔵 [CREATE-PAYMENT] Parâmetros extraídos:");
    console.log("  - userId:", userId);
    console.log("  - planType:", planType);
    console.log("  - amount:", amount);

    // Validar parâmetros
    if (!userId) {
      console.error("❌ [CREATE-PAYMENT] userId não fornecido");
      return new Response(
        JSON.stringify({ 
          error: "Parâmetro userId é obrigatório",
          details: "O campo userId não foi fornecido no body da requisição"
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!planType) {
      console.error("❌ [CREATE-PAYMENT] planType não fornecido");
      return new Response(
        JSON.stringify({ 
          error: "Parâmetro planType é obrigatório",
          details: "O campo planType não foi fornecido no body da requisição"
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!amount) {
      console.error("❌ [CREATE-PAYMENT] amount não fornecido");
      return new Response(
        JSON.stringify({ 
          error: "Parâmetro amount é obrigatório",
          details: "O campo amount não foi fornecido no body da requisição"
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Obter Access Token do Mercado Pago
    const MERCADO_PAGO_ACCESS_TOKEN = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    
    if (!MERCADO_PAGO_ACCESS_TOKEN) {
      console.error("❌ [CREATE-PAYMENT] MERCADO_PAGO_ACCESS_TOKEN não configurado");
      return new Response(
        JSON.stringify({ 
          error: "Configuração inválida do servidor",
          details: "Access token do Mercado Pago não está configurado. Execute: npx supabase secrets set MERCADO_PAGO_ACCESS_TOKEN='seu-token'" 
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("✅ [CREATE-PAYMENT] Access Token encontrado");

    // Criar cliente Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("🔵 [CREATE-PAYMENT] Buscando perfil do usuário...");

    // Buscar dados do usuário
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("nome, email")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("❌ [CREATE-PAYMENT] Erro ao buscar perfil:", profileError);
      return new Response(
        JSON.stringify({ 
          error: "Usuário não encontrado",
          details: `Não foi possível encontrar o perfil do usuário ${userId}: ${profileError.message}`
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!profile) {
      console.error("❌ [CREATE-PAYMENT] Perfil não encontrado");
      return new Response(
        JSON.stringify({ 
          error: "Usuário não encontrado",
          details: `Nenhum perfil encontrado para o ID ${userId}`
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("✅ [CREATE-PAYMENT] Perfil encontrado:", profile.nome);

    // Criar preferência de pagamento no Mercado Pago
    console.log("🔵 [CREATE-PAYMENT] Criando preferência no Mercado Pago...");
    
    const preference = {
      items: [
        {
          title: `Easy Tennis - Plano ${planType.charAt(0).toUpperCase() + planType.slice(1)}`,
          quantity: 1,
          unit_price: Number(amount),
          currency_id: "BRL",
        },
      ],
      payer: {
        name: profile.nome || "Usuário Easy Tennis",
        email: profile.email || "usuario@easytennis.app",
      },
      back_urls: {
        success: "https://easytennis.app/payment/success",
        failure: "https://easytennis.app/payment/failure",
        pending: "https://easytennis.app/payment/pending",
      },
      auto_return: "approved",
      notification_url: `${supabaseUrl}/functions/v1/payment-webhook`,
      external_reference: userId,
      metadata: {
        user_id: userId,
        plan_type: planType,
      },
    };

    console.log("🔵 [CREATE-PAYMENT] Preferência:", JSON.stringify(preference, null, 2));
    console.log("🔵 [CREATE-PAYMENT] Enviando para Mercado Pago...");
    
    const mpResponse = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
        },
        body: JSON.stringify(preference),
      }
    );

    const mpResponseText = await mpResponse.text();
    console.log("🔵 [CREATE-PAYMENT] Resposta do MP (status):", mpResponse.status);
    console.log("🔵 [CREATE-PAYMENT] Resposta do MP (body):", mpResponseText);

    if (!mpResponse.ok) {
      console.error("❌ [CREATE-PAYMENT] Erro na API do Mercado Pago");
      return new Response(
        JSON.stringify({ 
          error: "Erro ao criar pagamento no Mercado Pago",
          details: mpResponseText,
          status: mpResponse.status
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const mpData = JSON.parse(mpResponseText);
    console.log("✅ [CREATE-PAYMENT] Preferência criada!");
    console.log("  - ID:", mpData.id);
    console.log("  - Init Point:", mpData.init_point);

    // Salvar no banco de dados
    console.log("🔵 [CREATE-PAYMENT] Salvando no banco...");
    
    const { error: insertError } = await supabase.from("payments").insert({
      user_id: userId,
      payment_id: mpData.id,
      plan_type: planType,
      amount: Number(amount),
      status: "pending",
      mercadopago_data: mpData,
    });

    if (insertError) {
      console.error("⚠️ [CREATE-PAYMENT] Erro ao salvar no banco:", insertError);
      // Não retornar erro, pois o pagamento já foi criado no MP
    } else {
      console.log("✅ [CREATE-PAYMENT] Salvo no banco");
    }

    // Retornar resposta de sucesso
    console.log("✅ [CREATE-PAYMENT] Processo concluído!");
    
    return new Response(
      JSON.stringify({
        init_point: mpData.init_point,
        payment_id: mpData.id,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("❌ [CREATE-PAYMENT] Erro não tratado:", error);
    
    return new Response(
      JSON.stringify({ 
        error: "Erro interno do servidor",
        details: error.message,
        stack: error.stack
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
