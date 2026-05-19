// supabase/functions/send-push-notification/index.ts
// ✅ VERSÃO CORRIGIDA - Edge Function para enviar notificações push via Expo
// Deploy: supabase functions deploy send-push-notification

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

interface NotificationPayload {
  userId: string;
  title: string;
  body: string;
  data?: any;
  notificationType: string;
}

serve(async (req) => {
  try {
    console.log("📬 [Function] Requisição recebida:", req.method);

    // Verificar método
    if (req.method !== "POST") {
      console.log("❌ [Function] Método não permitido:", req.method);
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Parse do body
    const payload: NotificationPayload = await req.json();
    const { userId, title, body, data, notificationType } = payload;

    console.log("📋 [Function] Payload recebido:", {
      userId: userId.substring(0, 8) + "...",
      title,
      notificationType,
    });

    // Validar campos obrigatórios
    if (!userId || !title || !body || !notificationType) {
      console.log("❌ [Function] Campos obrigatórios faltando");
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Conectar ao Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("🔗 [Function] Conectado ao Supabase");

    // Verificar preferências do usuário
    console.log("🔍 [Function] Verificando preferências do usuário...");
    const { data: preferences, error: prefError } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (prefError && prefError.code !== "PGRST116") {
      console.log("⚠️ [Function] Erro ao buscar preferências:", prefError);
    }

    // Se notificações desativadas, não enviar
    if (preferences && !preferences.notificacoes_ativadas) {
      console.log("🔇 [Function] Notificações desativadas globalmente");
      return new Response(
        JSON.stringify({ message: "User has notifications disabled" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Verificar preferência específica do tipo de notificação
    if (preferences && !preferences[notificationType]) {
      console.log(
        `🔇 [Function] Notificações de tipo '${notificationType}' desativadas`
      );
      return new Response(
        JSON.stringify({
          message: `User has ${notificationType} notifications disabled`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log("✅ [Function] Preferências OK, buscando tokens...");

    // Buscar tokens do usuário
    const { data: tokens, error: tokensError } = await supabase
      .from("push_tokens")
      .select("token")
      .eq("user_id", userId);

    if (tokensError) {
      console.log("❌ [Function] Erro ao buscar tokens:", tokensError);
      return new Response(
        JSON.stringify({ error: "Error fetching tokens" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!tokens || tokens.length === 0) {
      console.log("⚠️ [Function] Nenhum token encontrado para o usuário");
      return new Response(
        JSON.stringify({ message: "No push tokens found for user" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`📱 [Function] ${tokens.length} token(s) encontrado(s)`);

    // Preparar mensagens para Expo
    const messages = tokens.map((t) => ({
      to: t.token,
      sound: "default",
      title,
      body,
      data: data || {},
      priority: "high",
      channelId: "default",
      badge: 1,
    }));

    console.log("📤 [Function] Enviando para Expo Push API...");

    // Enviar notificações para Expo
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();

    console.log("📬 [Function] Resposta do Expo:", result);

    // Verificar se houve erros no envio
    if (result.errors && result.errors.length > 0) {
      console.log("⚠️ [Function] Alguns tokens falharam:", result.errors);
    }

    // Salvar no histórico
    console.log("📝 [Function] Salvando no histórico...");
    const { error: historyError } = await supabase
      .from("notifications_history")
      .insert({
        user_id: userId,
        notification_type: notificationType,
        title,
        body,
        data: data || {},
        sent_at: new Date().toISOString(),
      });

    if (historyError) {
      console.log("⚠️ [Function] Erro ao salvar histórico:", historyError);
    } else {
      console.log("✅ [Function] Histórico salvo");
    }

    console.log("✅ [Function] Notificação enviada com sucesso!");

    return new Response(
      JSON.stringify({
        success: true,
        message: "Notification sent successfully",
        tokensCount: tokens.length,
        expoResult: result,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("❌ [Function] Erro:", error.message);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
