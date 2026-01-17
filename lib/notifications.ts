import { supabase } from "./supabase";

interface SendNotificationParams {
  userId: string;
  title: string;
  body: string;
  data?: any;
  notificationType: string;
}

/**
 * Envia uma notificação push para um usuário
 * Chama a Edge Function do Supabase que valida preferências e envia via Expo
 */
export async function sendPushNotification({
  userId,
  title,
  body,
  data,
  notificationType,
}: SendNotificationParams) {
  try {
    const { data: result, error } = await supabase.functions.invoke(
      "send-push-notification",
      {
        body: {
          userId,
          title,
          body,
          data,
          notificationType,
        },
      }
    );

    if (error) {
      console.error("Erro ao enviar notificação:", error);
      return { success: false, error };
    }

    return { success: true, data: result };
  } catch (error) {
    console.error("Erro ao enviar notificação:", error);
    return { success: false, error };
  }
}

/**
 * Envia notificação para múltiplos usuários
 */
export async function sendBulkNotifications(
  userIds: string[],
  title: string,
  body: string,
  notificationType: string,
  data?: any
) {
  const promises = userIds.map((userId) =>
    sendPushNotification({
      userId,
      title,
      body,
      data,
      notificationType,
    })
  );

  const results = await Promise.allSettled(promises);
  
  const successful = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;

  return { successful, failed, total: userIds.length };
}

// ==================== NOTIFICAÇÕES ESPECÍFICAS ====================

/**
 * Notifica sobre novo torneio
 */
export async function notifyNewTournament(
  userIds: string[],
  tournamentName: string,
  tournamentId: string
) {
  return sendBulkNotifications(
    userIds,
    "🎾 Novo Torneio Disponível!",
    `${tournamentName} - Inscreva-se agora!`,
    "torneios_novos",
    { type: "torneio", torneioId: tournamentId }
  );
}

/**
 * Notifica sobre confirmação de inscrição em torneio
 */
export async function notifyTournamentRegistration(
  userId: string,
  tournamentName: string,
  tournamentId: string
) {
  return sendPushNotification({
    userId,
    title: "✅ Inscrição Confirmada!",
    body: `Você está inscrito no torneio ${tournamentName}`,
    notificationType: "torneios_inscricoes",
    data: { type: "torneio", torneioId: tournamentId },
  });
}

/**
 * Notifica sobre resultado de partida
 */
export async function notifyMatchResult(
  userId: string,
  result: string,
  tournamentName: string,
  tournamentId: string
) {
  return sendPushNotification({
    userId,
    title: "🏆 Resultado da Partida",
    body: `${result} no torneio ${tournamentName}`,
    notificationType: "torneios_resultados",
    data: { type: "torneio", torneioId: tournamentId },
  });
}

/**
 * Notifica lembrete de partida próxima
 */
export async function notifyMatchReminder(
  userId: string,
  tournamentName: string,
  matchTime: string,
  tournamentId: string
) {
  return sendPushNotification({
    userId,
    title: "⏰ Partida em Breve!",
    body: `Sua partida no ${tournamentName} começa às ${matchTime}`,
    notificationType: "torneios_lembretes",
    data: { type: "torneio", torneioId: tournamentId },
  });
}

/**
 * Notifica convite para amistoso
 */
export async function notifyFriendlyMatchInvite(
  userId: string,
  inviterName: string,
  matchDate: string,
  matchId: string
) {
  return sendPushNotification({
    userId,
    title: "🎾 Convite para Amistoso",
    body: `${inviterName} convidou você para jogar em ${matchDate}`,
    notificationType: "amistosos_convites",
    data: { type: "amistoso", amistosoId: matchId },
  });
}

/**
 * Notifica confirmação de amistoso
 */
export async function notifyFriendlyMatchConfirmation(
  userId: string,
  playerName: string,
  matchDate: string,
  matchId: string
) {
  return sendPushNotification({
    userId,
    title: "✅ Amistoso Confirmado",
    body: `${playerName} confirmou presença no amistoso de ${matchDate}`,
    notificationType: "amistosos_confirmacoes",
    data: { type: "amistoso", amistosoId: matchId },
  });
}

/**
 * Notifica cancelamento de amistoso
 */
export async function notifyFriendlyMatchCancellation(
  userId: string,
  matchDate: string,
  reason?: string
) {
  return sendPushNotification({
    userId,
    title: "❌ Amistoso Cancelado",
    body: reason
      ? `Amistoso de ${matchDate} foi cancelado: ${reason}`
      : `Amistoso de ${matchDate} foi cancelado`,
    notificationType: "amistosos_cancelamentos",
    data: { type: "amistoso" },
  });
}

/**
 * Notifica lembrete de amistoso
 */
export async function notifyFriendlyMatchReminder(
  userId: string,
  matchDate: string,
  location: string,
  matchId: string
) {
  return sendPushNotification({
    userId,
    title: "⏰ Amistoso Hoje!",
    body: `Seu amistoso é hoje às ${matchDate} em ${location}`,
    notificationType: "amistosos_lembretes",
    data: { type: "amistoso", amistosoId: matchId },
  });
}

/**
 * Notifica convite para aula
 */
export async function notifyLessonInvite(
  userId: string,
  coachName: string,
  lessonDate: string,
  lessonId: string
) {
  return sendPushNotification({
    userId,
    title: "🎓 Convite para Aula",
    body: `${coachName} convidou você para uma aula em ${lessonDate}`,
    notificationType: "aulas_convites",
    data: { type: "aula", aulaId: lessonId },
  });
}

/**
 * Notifica confirmação de aula
 */
export async function notifyLessonConfirmation(
  userId: string,
  lessonDate: string,
  lessonId: string
) {
  return sendPushNotification({
    userId,
    title: "✅ Aula Confirmada",
    body: `Sua aula de ${lessonDate} foi confirmada`,
    notificationType: "aulas_confirmacoes",
    data: { type: "aula", aulaId: lessonId },
  });
}

/**
 * Notifica cancelamento de aula
 */
export async function notifyLessonCancellation(
  userId: string,
  lessonDate: string,
  reason?: string
) {
  return sendPushNotification({
    userId,
    title: "❌ Aula Cancelada",
    body: reason
      ? `Aula de ${lessonDate} foi cancelada: ${reason}`
      : `Aula de ${lessonDate} foi cancelada`,
    notificationType: "aulas_cancelamentos",
    data: { type: "aula" },
  });
}

/**
 * Notifica lembrete de aula
 */
export async function notifyLessonReminder(
  userId: string,
  lessonDate: string,
  location: string,
  lessonId: string
) {
  return sendPushNotification({
    userId,
    title: "⏰ Aula Hoje!",
    body: `Sua aula é hoje às ${lessonDate} em ${location}`,
    notificationType: "aulas_lembretes",
    data: { type: "aula", aulaId: lessonId },
  });
}

/**
 * Notifica promoção de loja
 */
export async function notifyStorePromotion(
  userIds: string[],
  storeName: string,
  promotion: string,
  storeId: string
) {
  return sendBulkNotifications(
    userIds,
    `🏪 ${storeName}`,
    promotion,
    "promocoes_lojas",
    { type: "loja", lojaId: storeId }
  );
}

/**
 * Notifica evento especial
 */
export async function notifySpecialEvent(
  userIds: string[],
  eventName: string,
  eventDate: string,
  eventId: string
) {
  return sendBulkNotifications(
    userIds,
    "🎉 Evento Especial",
    `${eventName} - ${eventDate}`,
    "promocoes_eventos",
    { type: "evento", eventoId: eventId }
  );
}

/**
 * Notifica nova mensagem
 */
export async function notifyNewMessage(
  userId: string,
  senderName: string,
  messagePreview: string,
  chatId: string
) {
  return sendPushNotification({
    userId,
    title: `💬 ${senderName}`,
    body: messagePreview,
    notificationType: "mensagens_chat",
    data: { type: "mensagem", chatId },
  });
}

/**
 * Notifica aviso do sistema
 */
export async function notifySystemAnnouncement(
  userIds: string[],
  title: string,
  message: string
) {
  return sendBulkNotifications(
    userIds,
    title,
    message,
    "mensagens_avisos",
    { type: "aviso" }
  );
}
