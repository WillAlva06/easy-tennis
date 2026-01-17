// Função Edge para enviar notificações push via Expo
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
    // Verificar método
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Parse do body
    const payload: NotificationPayload = await req.json();
    const { userId, title, body, data, notificationType } = payload;

    if (!userId || !title || !body || !notificationType) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Conectar ao Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verificar preferências do usuário
    const { data: preferences } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .single();

    // Se notificações desativadas, não enviar
    if (preferences && !preferences.notificacoes_ativadas) {
      return new Response(
        JSON.stringify({ message: "User has notifications disabled" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Verificar preferência específica do tipo de notificação
    if (preferences && !preferences[notificationType]) {
      return new Response(
        JSON.stringify({
          message: `User has ${notificationType} notifications disabled`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Buscar tokens do usuário
    const { data: tokens } = await supabase
      .from("push_tokens")
      .select("token")
      .eq("user_id", userId);

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ message: "No push tokens found for user" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Preparar mensagens para Expo
    const messages = tokens.map((t) => ({
      to: t.token,
      sound: "default",
      title,
      body,
      data: data || {},
      priority: "high",
      channelId: "default",
    }));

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

    // Salvar no histórico
    await supabase.from("notifications_history").insert({
      user_id: userId,
      notification_type: notificationType,
      title,
      body,
      data: data || {},
      sent_at: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ success: true, result }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
