// supabase/functions/payment-webhook/index.ts — ADAPTADO PARA CONVITES
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req ) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("🔵 [WEBHOOK] Iniciando...");
    console.log("🔵 [WEBHOOK] Method:", req.method);
    console.log("🔵 [WEBHOOK] URL:", req.url);

    // Pegar parâmetros da URL (suporta ambos os formatos do Mercado Pago)
    const url = new URL(req.url);
    
    // Formato novo: ?data.id=...&type=...
    let topic = url.searchParams.get("type");
    let id = url.searchParams.get("data.id");
    
    // Formato antigo: ?id=...&topic=...
    if (!topic) topic = url.searchParams.get("topic");
    if (!id) id = url.searchParams.get("id");

    console.log("🔵 [WEBHOOK] Topic:", topic);
    console.log("🔵 [WEBHOOK] ID:", id);

    // Validar que veio do Mercado Pago
    const userAgent = req.headers.get("user-agent") || "";
    console.log("🔵 [WEBHOOK] User-Agent:", userAgent);

    if (!userAgent.includes("MercadoPago")) {
      console.error("❌ [WEBHOOK] Requisição não veio do Mercado Pago");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validar parâmetros
    if (!topic || !id) {
      console.error("❌ [WEBHOOK] Parâmetros topic ou id não fornecidos");
      return new Response(
        JSON.stringify({ error: "Missing parameters" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Criar cliente Supabase com SERVICE_ROLE_KEY (tem permissão total)
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("✅ [WEBHOOK] Cliente Supabase criado");

    // Buscar informações do pagamento no Mercado Pago
    const MERCADO_PAGO_ACCESS_TOKEN = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");

    if (!MERCADO_PAGO_ACCESS_TOKEN) {
      console.error("❌ [WEBHOOK] MERCADO_PAGO_ACCESS_TOKEN não configurado");
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("🔵 [WEBHOOK] Buscando informações do pagamento no Mercado Pago...");

    let paymentData;
    let userId;
    let tipo;
    let quantidade;

    if (topic === "payment") {
      // Buscar informações do payment
      const paymentResponse = await fetch(
        `https://api.mercadopago.com/v1/payments/${id}`,
        {
          headers: {
            Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
          },
        }
       );

      if (!paymentResponse.ok) {
        console.error("❌ [WEBHOOK] Erro ao buscar payment no Mercado Pago");
        return new Response(
          JSON.stringify({ error: "Failed to fetch payment data" }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      paymentData = await paymentResponse.json();
      console.log("✅ [WEBHOOK] Payment data:", JSON.stringify(paymentData, null, 2));

      userId = paymentData.external_reference;
      tipo = paymentData.metadata?.tipo;
      quantidade = paymentData.metadata?.quantidade;

    } else if (topic === "merchant_order") {
      // Buscar informações do merchant_order
      const orderResponse = await fetch(
        `https://api.mercadopago.com/merchant_orders/${id}`,
        {
          headers: {
            Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
          },
        }
       );

      if (!orderResponse.ok) {
        console.error("❌ [WEBHOOK] Erro ao buscar merchant_order no Mercado Pago");
        return new Response(
          JSON.stringify({ error: "Failed to fetch order data" }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      const orderData = await orderResponse.json();
      console.log("✅ [WEBHOOK] Order data:", JSON.stringify(orderData, null, 2));

      // Pegar o primeiro pagamento da ordem
      if (orderData.payments && orderData.payments.length > 0) {
        const firstPayment = orderData.payments[0];
        
        // Buscar detalhes do pagamento
        const paymentResponse = await fetch(
          `https://api.mercadopago.com/v1/payments/${firstPayment.id}`,
          {
            headers: {
              Authorization: `Bearer ${MERCADO_PAGO_ACCESS_TOKEN}`,
            },
          }
         );

        if (paymentResponse.ok) {
          paymentData = await paymentResponse.json();
          userId = paymentData.external_reference;
          tipo = paymentData.metadata?.tipo;
          quantidade = paymentData.metadata?.quantidade;
        }
      }
    }

    if (!userId) {
      console.error("❌ [WEBHOOK] userId não encontrado");
      return new Response(
        JSON.stringify({ error: "Invalid payment data" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("✅ [WEBHOOK] User ID:", userId);
    console.log("✅ [WEBHOOK] Tipo:", tipo);
    console.log("✅ [WEBHOOK] Quantidade:", quantidade);
    console.log("✅ [WEBHOOK] Payment Status:", paymentData.status);
    console.log("✅ [WEBHOOK] Payment ID:", paymentData.id);

    // Atualizar status do pagamento no banco (tabela PAYMENTS)
    console.log("🔵 [WEBHOOK] Atualizando pagamento na tabela payments...");

    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: paymentData.status,
        mercadopago_data: paymentData,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .eq("payment_id", paymentData.id);

    if (updateError) {
      console.error("❌ [WEBHOOK] Erro ao atualizar pagamento:", updateError);
    } else {
      console.log("✅ [WEBHOOK] Pagamento atualizado na tabela payments");
    }

    // Se o pagamento foi aprovado
    if (paymentData.status === "approved") {
      console.log("🎉 [WEBHOOK] Pagamento aprovado!");

      // Se é upgrade de plano (tipo = premium ou free)
      if (tipo === "premium" || tipo === "free") {
        console.log("🔵 [WEBHOOK] Atualizando plano do usuário...");

        const { error: profileError } = await supabase
          .from("profiles")
          .update({
            plan_type: tipo,
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId);

        if (profileError) {
          console.error("❌ [WEBHOOK] Erro ao atualizar perfil:", profileError);
        } else {
          console.log("✅ [WEBHOOK] Perfil atualizado para plano:", tipo);
        }
      }

      // Se é compra de convites extras (tipo = convites)
      if (tipo === "convites" && quantidade) {
        console.log("🔵 [WEBHOOK] Adicionando convites extras...");

        const hoje = new Date();
        const mes = hoje.getMonth() + 1;
        const ano = hoje.getFullYear();

        // Buscar ou criar registro de limite de convites
        const { data: limiteExistente } = await supabase
          .from("professor_convites_limite")
          .select("id, convites_aula_usados")
          .eq("professor_id", userId)
          .eq("mes", mes)
          .eq("ano", ano)
          .single();

        if (limiteExistente) {
          // Atualizar: adicionar quantidade ao saldo de convites avulsos
          const { error: updateError } = await supabase
            .from("professor_convites_limite")
            .update({
              convites_avulsos: (limiteExistente.convites_avulsos || 0) + quantidade,
              updated_at: new Date().toISOString(),
            })
            .eq("id", limiteExistente.id);

          if (updateError) {
            console.error("❌ [WEBHOOK] Erro ao atualizar convites:", updateError);
          } else {
            console.log("✅ [WEBHOOK] Convites avulsos adicionados:", quantidade);
          }
        } else {
          // Criar novo registro
          const { error: insertError } = await supabase
            .from("professor_convites_limite")
            .insert({
              professor_id: userId,
              mes,
              ano,
              convites_aula_usados: 0,
              convites_avulsos: quantidade,
              clinicas_usadas: 0,
            });

          if (insertError) {
            console.error("❌ [WEBHOOK] Erro ao criar limite de convites:", insertError);
          } else {
            console.log("✅ [WEBHOOK] Limite de convites criado com:", quantidade, "convites");
          }
        }
      }

      // Buscar dados do usuário para enviar email
      const { data: profile, error: fetchError } = await supabase
        .from("profiles")
        .select("name, email")
        .eq("id", userId)
        .single();

      if (fetchError || !profile) {
        console.error("❌ [WEBHOOK] Erro ao buscar perfil para email:", fetchError);
      } else {
        console.log("🔵 [WEBHOOK] Enviando email de confirmação...");
        console.log("🔵 [WEBHOOK] Nome:", profile.name);
        console.log("🔵 [WEBHOOK] Email:", profile.email);

        // Enviar email via Resend
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

        if (!RESEND_API_KEY) {
          console.error("❌ [WEBHOOK] RESEND_API_KEY não configurado");
        } else {
          const assunto = tipo === "convites" 
            ? "🎾 +10 Convites Adicionados ao Seu Saldo!"
            : "🎾 Bem-vindo ao Plano Premium do +Tennis!";

          const htmlContent = tipo === "convites"
            ? `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
              </head>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #6D4AFF 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                  <h1 style="color: white; margin: 0; font-size: 28px;">🎾 +Tennis</h1>
                </div>
                
                <div style="background-color: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
                  <h2 style="color: #6D4AFF; margin-top: 0;">Convites Adicionados! 🎉</h2>
                  
                  <p>Sua compra foi confirmada! Você agora tem <strong>+${quantidade} convites</strong> no seu saldo.</p>
                  
                  <div style="background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #6D4AFF;">
                    <h3 style="color: #6D4AFF; margin-top: 0;">📧 Seu Saldo de Convites</h3>
                    <p style="font-size: 24px; font-weight: bold; color: #6D4AFF; margin: 10px 0;">+${quantidade} convites</p>
                    <p style="color: #666; margin: 0;">Estes convites não expiram e podem ser usados quando quiser!</p>
                  </div>
                  
                  <p>Aproveite para convidar mais alunos para suas aulas!</p>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="easytennis://home" style="background: linear-gradient(135deg, #6D4AFF 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
                      Abrir o App
                    </a>
                  </div>
                  
                  <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
                  
                  <p style="font-size: 12px; color: #666; text-align: center;">
                    Dúvidas? Entre em contato conosco pelo app.  

                    +Tennis - Sua plataforma de tênis favorita 🎾
                  </p>
                </div>
              </body>
              </html>
            `
            : `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
              </head>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #6D4AFF 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                  <h1 style="color: white; margin: 0; font-size: 28px;">🎾 +Tennis</h1>
                </div>
                
                <div style="background-color: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
                  <h2 style="color: #6D4AFF; margin-top: 0;">Parabéns, ${profile.name || 'Professor'}! 🎉</h2>
                  
                  <p>Seu pagamento foi confirmado e agora você é um membro <strong>Premium</strong> do +Tennis!</p>
                  
                  <div style="background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #6D4AFF;">
                    <h3 style="color: #6D4AFF; margin-top: 0;">✨ Benefícios Premium Desbloqueados:</h3>
                    <ul style="padding-left: 20px;">
                      <li>📧 10 convites de aula por mês</li>
                      <li>👥 Alunos ilimitados</li>
                      <li>📅 Agenda e controle completo</li>
                      <li>💰 Comissão de 20% sobre alunos Premium</li>
                      <li>🏋️ Até 2 clínicas por mês</li>
                      <li>⭐ Destaque na lista de professores</li>
                    </ul>
                  </div>
                  
                  <p>Aproveite ao máximo sua experiência no +Tennis!</p>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="easytennis://home" style="background: linear-gradient(135deg, #6D4AFF 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
                      Abrir o App
                    </a>
                  </div>
                  
                  <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
                  
                  <p style="font-size: 12px; color: #666; text-align: center;">
                    Dúvidas? Entre em contato conosco pelo app.  

                    +Tennis - Sua plataforma de tênis favorita 🎾
                  </p>
                </div>
              </body>
              </html>
            `;

          const emailResponse = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: "+Tennis <noreply@maistennis.com.br>",
              to: profile.email,
              subject: assunto,
              html: htmlContent,
            } ),
          });

          if (emailResponse.ok) {
            const emailResult = await emailResponse.json();
            console.log("✅ [WEBHOOK] Email enviado com sucesso!");
            console.log("✅ [WEBHOOK] Email ID:", emailResult.id);
          } else {
            const emailError = await emailResponse.text();
            console.error("❌ [WEBHOOK] Erro ao enviar email:", emailError);
          }
        }
      }
    } else {
      console.log("⏳ [WEBHOOK] Pagamento ainda não aprovado. Status:", paymentData.status);
    }

    console.log("✅ [WEBHOOK] Processo concluído!");

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("❌ [WEBHOOK] Erro não tratado:", error);
    
    return new Response(
      JSON.stringify({ 
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
