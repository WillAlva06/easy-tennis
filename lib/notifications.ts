// lib/notifications.ts
// Helper para enviar notificações push

import { supabase } from './supabase';

// ============================================
// TIPOS
// ============================================

export type NotificationType =
  | 'torneios_novos'
  | 'torneios_inscricoes'
  | 'torneios_resultados'
  | 'torneios_lembretes'
  | 'amistosos_convites'
  | 'amistosos_confirmacoes'
  | 'amistosos_cancelamentos'
  | 'amistosos_lembretes'
  | 'aulas_convites'
  | 'aulas_confirmacoes'
  | 'aulas_cancelamentos'
  | 'aulas_lembretes'
  | 'promocoes_lojas'
  | 'promocoes_eventos'
  | 'promocoes_descontos'
  | 'mensagens_chat'
  | 'mensagens_avisos'
  | 'social_seguindo'
  | 'social_curtidas'
  | 'reservas_novas'
  | 'reservas_confirmadas'
  | 'reservas_canceladas'
  | 'reservas_lembretes'
  | 'rankings_aprovacao'
  | 'rankings_solicitacao'
  | 'social_aniversario';

// ============================================
// FUNÇÃO PRINCIPAL: Enviar Notificação
// ============================================

export async function sendNotification(
  userId: string,
  title: string,
  body: string,
  notificationType: NotificationType,
  data?: any
) {
  try {
    console.log('📤 [Notifications] Enviando notificação:', {
      userId: userId.substring(0, 8) + '...',
      title,
      type: notificationType,
    });

    // Chamar Edge Function
    const response = await supabase.functions.invoke('send-push-notification', {
      body: {
        userId,
        title,
        body,
        notificationType,
        data: data || {},
      },
    });

    if (response.error) {
      console.error('❌ [Notifications] Erro ao enviar:', response.error);
      return { success: false, error: response.error };
    }

    console.log('✅ [Notifications] Notificação enviada com sucesso');
    return { success: true, data: response.data };
  } catch (error) {
    console.error('❌ [Notifications] Erro:', error);
    return { success: false, error };
  }
}

// ============================================
// NOTIFICAÇÕES DE RESERVAS (CORRIGIDO)
// ============================================

/**
 * ✅ CORRIGIDO: Notifica academia quando usuário faz uma reserva
 * - Recebe o user_id da academia diretamente
 * - Formata a data corretamente (sem problema de fuso horário)
 * - Envia UMA notificação só (não múltiplas)
 * - Melhor tratamento de erros e logging
 * - CORRIGIDO: NÃO faz conversão de timezone (banco já está correto)
 */
export async function notifyReservationCreated(
  academiaUserId: string,
  userProfileName: string,
  quadraNome: string,
  data: string,
  horario: string,
  reservaId: string
) {
  try {
    console.log('📤 [Notifications] Enviando notificação para academia:', {
      academiaUserId: academiaUserId.substring(0, 8) + '...',
    });

    // ✅ CORRIGIDO: Usar academiaUserId diretamente (já é o user_id correto)

    // ✅ CORRIGIDO: Formatar data corretamente (sem problema de fuso horário)
    // Usar a data como string ISO (YYYY-MM-DD) diretamente
    const [ano, mes, dia] = data.split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;

    console.log('📤 [Notifications] Enviando notificação para academia:', {
      academiaUserId: academiaUserId.substring(0, 8) + '...',
      data: dataFormatada,
      horario,
      reservaId,
    });

    // ✅ CORRIGIDO: Formatar mensagem de forma clara e concisa
    // Extrair apenas HH:MM do horario (timestamp ou string)
    let horaFormatada = horario;
    try {
      if (horario.includes('T') || horario.includes(' ')) {
        // Timestamp: "2026-04-05 08:00:00+00" ou "2026-04-05T08:00:00+00:00"
        // NÃO fazer conversão! Só extrair HH:MM
        const date = new Date(horario);
        const horas = String(date.getHours()).padStart(2, '0');
        const minutos = String(date.getMinutes()).padStart(2, '0');
        horaFormatada = `${horas}:${minutos}`;
      } else if (horario.includes(':')) {
        // String: "18:00:00" -> "18:00"
        const partes = horario.split(':');
        horaFormatada = `${partes[0]}:${partes[1]}`;
      }
    } catch (e) {
      console.warn('⚠️ [Notifications] Erro ao formatar hora:', e);
    }

    const mensagem = `${userProfileName} reservou a quadra ${quadraNome} para o dia ${dataFormatada} às ${horaFormatada}`;

    await sendNotification(
      academiaUserId,
      '🎾 Nova Reserva!',
      mensagem,
      'reservas_novas' as any,
      { reservaId, type: 'reservation', action: 'created' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar academia:', error);
  }
}

/**
 * ✅ CORRIGIDO: Notifica usuário quando academia confirma a reserva
 * Enviada quando academia clica em "Confirmar"
 * CORRIGIDO: Formata apenas HH:MM sem timestamp completo
 * CORRIGIDO: NÃO faz conversão de timezone (banco já está correto)
 */
export async function notifyReservationConfirmed(
  userId: string,
  quadraNome: string,
  data: string,
  horario: string,
  reservaId: string
) {
  try {
    // ✅ CORRIGIDO: Formatar data corretamente
    const [ano, mes, dia] = data.split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;

    // ✅ CORRIGIDO: Formatar hora corretamente (HH:MM)
    // NÃO fazer conversão de timezone! Banco já está correto
    let horaFormatada = horario;
    try {
      if (horario.includes('T') || horario.includes(' ')) {
        // Timestamp: "2026-04-05 08:00:00+00" ou "2026-04-05T08:00:00+00:00"
        // NÃO fazer conversão! Só extrair HH:MM
        const date = new Date(horario);
        const horas = String(date.getHours()).padStart(2, '0');
        const minutos = String(date.getMinutes()).padStart(2, '0');
        horaFormatada = `${horas}:${minutos}`;
      } else if (horario.includes(':')) {
        // String: "18:00:00" -> "18:00"
        const partes = horario.split(':');
        horaFormatada = `${partes[0]}:${partes[1]}`;
      }
    } catch (e) {
      console.warn('⚠️ [Notifications] Erro ao formatar hora:', e);
    }

    console.log('📤 [Notifications] Enviando notificação de confirmação para usuário:', {
      userId: userId.substring(0, 8) + '...',
      data: dataFormatada,
      horario: horaFormatada,
      reservaId,
    });

    await sendNotification(
      userId,
      '✅ Reserva Confirmada!',
      `Sua reserva em ${quadraNome} para ${dataFormatada} às ${horaFormatada} foi confirmada!`,
      'reservas_confirmadas' as any,
      { reservaId, type: 'reservation', action: 'confirmed' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar confirmação:', error);
  }
}

/**
 * ✅ NOVO: Notifica usuário quando academia cancela a reserva
 * Enviada quando academia clica em "Cancelar"
 */
export async function notifyReservationCancelled(
  userId: string,
  quadraNome: string,
  data: string,
  horario: string,
  reservaId: string
) {
  try {
    // ✅ CORRIGIDO: Formatar data corretamente
    const [ano, mes, dia] = data.split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;

    // ✅ CORRIGIDO: Formatar hora corretamente (HH:MM)
    // NÃO fazer conversão de timezone! Banco já está correto
    let horaFormatada = horario;
    try {
      if (horario.includes('T') || horario.includes(' ')) {
        // Timestamp: "2026-04-05 08:00:00+00" ou "2026-04-05T08:00:00+00:00"
        // NÃO fazer conversão! Só extrair HH:MM
        const date = new Date(horario);
        const horas = String(date.getHours()).padStart(2, '0');
        const minutos = String(date.getMinutes()).padStart(2, '0');
        horaFormatada = `${horas}:${minutos}`;
      } else if (horario.includes(':')) {
        // String: "18:00:00" -> "18:00"
        const partes = horario.split(':');
        horaFormatada = `${partes[0]}:${partes[1]}`;
      }
    } catch (e) {
      console.warn('⚠️ [Notifications] Erro ao formatar hora:', e);
    }

    console.log('📤 [Notifications] Enviando notificação de cancelamento para usuário:', {
      userId: userId.substring(0, 8) + '...',
      data: dataFormatada,
      horario: horaFormatada,
      reservaId,
    });

    await sendNotification(
      userId,
      '❌ Reserva Cancelada',
      `Sua reserva em ${quadraNome} para ${dataFormatada} às ${horaFormatada} foi cancelada.`,
      'reservas_canceladas' as any,
      { reservaId, type: 'reservation', action: 'cancelled' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar cancelamento:', error);
  }
}

/**
 * ✅ NOVO: Notifica usuário sobre lembretes de reserva
 * Enviada 1 hora antes da reserva
 */
export async function notifyReservationReminder(
  userId: string,
  quadraNome: string,
  data: string,
  horario: string,
  reservaId: string
) {
  try {
    // ✅ CORRIGIDO: Formatar data corretamente
    const [ano, mes, dia] = data.split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;

    // ✅ CORRIGIDO: Formatar hora corretamente (HH:MM)
    let horaFormatada = horario;
    try {
      if (horario.includes('T') || horario.includes(' ')) {
        const date = new Date(horario);
        const horas = String(date.getHours()).padStart(2, '0');
        const minutos = String(date.getMinutes()).padStart(2, '0');
        horaFormatada = `${horas}:${minutos}`;
      } else if (horario.includes(':')) {
        const partes = horario.split(':');
        horaFormatada = `${partes[0]}:${partes[1]}`;
      }
    } catch (e) {
      console.warn('⚠️ [Notifications] Erro ao formatar hora:', e);
    }

    console.log('📤 [Notifications] Enviando lembrete de reserva para usuário:', {
      userId: userId.substring(0, 8) + '...',
      data: dataFormatada,
      horario: horaFormatada,
      reservaId,
    });

    await sendNotification(
      userId,
      '⏰ Lembrete de Reserva',
      `Sua reserva em ${quadraNome} é em 1 hora (${horaFormatada})!`,
      'reservas_lembretes' as any,
      { reservaId, type: 'reservation', action: 'reminder' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao enviar lembrete:', error);
  }
}

// ============================================
// NOTIFICAÇÕES DE TORNEIOS
// ============================================

export async function notifyNewTournament(
  userIds: string[],
  tournamentName: string,
  tournamentId: string
) {
  console.log(`📢 [Notifications] Notificando ${userIds.length} usuários sobre novo torneio`);

  for (const userId of userIds) {
    await sendNotification(
      userId,
      '🏆 Novo Torneio!',
      `${tournamentName} foi criado. Inscreva-se agora!`,
      'torneios_novos',
      { tournamentId, type: 'tournament' }
    );
  }
}

export async function notifyTournamentInscription(
  userId: string,
  tournamentName: string,
  tournamentId: string
) {
  await sendNotification(
    userId,
    '✅ Inscrição Confirmada',
    `Sua inscrição em ${tournamentName} foi confirmada!`,
    'torneios_inscricoes',
    { tournamentId, type: 'tournament' }
  );
}

export async function notifyTournamentResult(
  userId: string,
  tournamentName: string,
  result: string,
  tournamentId: string
) {
  await sendNotification(
    userId,
    '🏁 Resultado Disponível',
    `Resultado de ${tournamentName}: ${result}`,
    'torneios_resultados',
    { tournamentId, type: 'tournament' }
  );
}

export async function notifyTournamentReminder(
  userId: string,
  tournamentName: string,
  matchTime: string,
  tournamentId: string
) {
  await sendNotification(
    userId,
    '⏰ Lembrete de Partida',
    `Sua partida em ${tournamentName} começa em ${matchTime}`,
    'torneios_lembretes',
    { tournamentId, type: 'tournament' }
  );
}

// ============================================
// NOTIFICAÇÕES DE AMISTOSOS
// ============================================

export async function notifyFriendlyInvite(
  userId: string,
  inviterName: string,
  friendlyId: string
) {
  await sendNotification(
    userId,
    '👥 Convite para Amistoso',
    `${inviterName} te convidou para um amistoso!`,
    'amistosos_convites',
    { friendlyId, type: 'friendly' }
  );
}

export async function notifyFriendlyConfirmation(
  userId: string,
  playerName: string,
  friendlyId: string
) {
  await sendNotification(
    userId,
    '✅ Confirmação de Presença',
    `${playerName} confirmou sua presença no amistoso!`,
    'amistosos_confirmacoes',
    { friendlyId, type: 'friendly' }
  );
}

export async function notifyFriendlyCancellation(
  userId: string,
  friendlyName: string,
  friendlyId: string
) {
  await sendNotification(
    userId,
    '❌ Amistoso Cancelado',
    `O amistoso ${friendlyName} foi cancelado.`,
    'amistosos_cancelamentos',
    { friendlyId, type: 'friendly' }
  );
}

export async function notifyFriendlyReminder(
  userId: string,
  friendlyName: string,
  matchTime: string,
  friendlyId: string
) {
  await sendNotification(
    userId,
    '⏰ Lembrete de Amistoso',
    `Seu amistoso ${friendlyName} começa em ${matchTime}`,
    'amistosos_lembretes',
    { friendlyId, type: 'friendly' }
  );
}

// ============================================
// NOTIFICAÇÕES DE AULAS (EXISTENTES)
// ============================================

export async function notifyClassInvite(
  userId: string,
  teacherName: string,
  classId: string
) {
  await sendNotification(
    userId,
    '🎓 Convite para Aula',
    `${teacherName} te convidou para uma aula!`,
    'aulas_convites',
    { classId, type: 'class' }
  );
}

export async function notifyClassConfirmation(
  userId: string,
  className: string,
  classId: string
) {
  await sendNotification(
    userId,
    '✅ Aula Confirmada',
    `Sua aula ${className} foi confirmada!`,
    'aulas_confirmacoes',
    { classId, type: 'class' }
  );
}

export async function notifyClassCancellation(
  userId: string,
  className: string,
  classId: string
) {
  await sendNotification(
    userId,
    '❌ Aula Cancelada',
    `A aula ${className} foi cancelada.`,
    'aulas_cancelamentos',
    { classId, type: 'class' }
  );
}

export async function notifyClassReminder(
  userId: string,
  className: string,
  classTime: string,
  classId: string
) {
  await sendNotification(
    userId,
    '⏰ Lembrete de Aula',
    `Sua aula ${className} começa em ${classTime}`,
    'aulas_lembretes',
    { classId, type: 'class' }
  );
}

// ============================================
// NOTIFICAÇÕES DE AGENDAMENTO DE AULAS (NOVO)
// ============================================

/**
 * ✅ NOVO: Notifica alunos quando uma aula é agendada
 * Enviada imediatamente após o professor agendar
 */
export async function notifyClassScheduled(
  userIds: string[],
  teacherName: string,
  classType: 'individual' | 'dupla' | 'trio' | 'grupo',
  classDate: string,
  classTime: string,
  classId: string
) {
  const typeLabel = {
    individual: 'Individual',
    dupla: 'Dupla',
    trio: 'Trio',
    grupo: 'Grupo'
  }[classType];

  console.log(`📢 [Notifications] Notificando ${userIds.length} alunos sobre aula agendada`);

  for (const userId of userIds) {
    await sendNotification(
      userId,
      '🎓 Aula Agendada!',
      `${teacherName} agendou uma aula ${typeLabel} para ${classDate} às ${classTime}`,
      'aulas_confirmacoes',
      { classId, type: 'class', classType, classDate, classTime }
    );
  }
}

// ============================================
// NOTIFICAÇÕES DE PROMOÇÕES
// ============================================

export async function notifyPromotion(
  userId: string,
  storeName: string,
  promotionName: string,
  storeId: string
) {
  await sendNotification(
    userId,
    '🏷️ Promoção em Loja',
    `${storeName}: ${promotionName}`,
    'promocoes_lojas',
    { storeId, type: 'promotion' }
  );
}

export async function notifySpecialEvent(
  userId: string,
  eventName: string,
  eventId: string
) {
  await sendNotification(
    userId,
    '⭐ Evento Especial',
    `${eventName} está acontecendo agora!`,
    'promocoes_eventos',
    { eventId, type: 'event' }
  );
}

export async function notifyDiscount(
  userId: string,
  discountName: string,
  discountPercentage: number,
  discountId: string
) {
  await sendNotification(
    userId,
    '🎁 Desconto Exclusivo',
    `${discountName}: ${discountPercentage}% de desconto!`,
    'promocoes_descontos',
    { discountId, type: 'discount' }
  );
}

// ============================================
// NOTIFICAÇÕES DE MENSAGENS
// ============================================

export async function notifyChatMessage(
  userId: string,
  senderName: string,
  messagePreview: string,
  chatId: string
) {
  await sendNotification(
    userId,
    '💬 Nova Mensagem',
    `${senderName}: ${messagePreview}`,
    'mensagens_chat',
    { chatId, type: 'message' }
  );
}

export async function notifySystemAnnouncement(
  userId: string,
  announcementTitle: string,
  announcementBody: string
) {
  await sendNotification(
    userId,
    '📢 Aviso do Sistema',
    announcementBody,
    'mensagens_avisos',
    { type: 'announcement' }
  );
}

// ============================================
// NOTIFICAÇÕES DE SOCIAL
// ============================================

export async function notifyFollowingActivity(
  userId: string,
  followerName: string,
  activityType: string,
  profileId: string
) {
  await sendNotification(
    userId,
    '👤 Atividade de Seguido',
    `${followerName} ${activityType}`,
    'social_seguindo',
    { profileId, type: 'social' }
  );
}

export async function notifyLike(
  userId: string,
  likerName: string,
  contentType: string,
  contentId: string
) {
  await sendNotification(
    userId,
    '❤️ Nova Curtida',
    `${likerName} curtiu seu ${contentType}`,
    'social_curtidas',
    { contentId, type: 'like' }
  );
}

// ============================================
// FUNÇÃO: Enviar para Múltiplos Usuários
// ============================================

export async function notifyMultipleUsers(
  userIds: string[],
  title: string,
  body: string,
  notificationType: NotificationType,
  data?: any
) {
  console.log(`📢 [Notifications] Notificando ${userIds.length} usuários`);

  for (const userId of userIds) {
    await sendNotification(userId, title, body, notificationType, data);
  }
}

// ============================================
// NOTIFICAÇÕES DE TORNEIO — FLUXOS ESPECÍFICOS
// ============================================

/**
 * Notifica a academia quando um atleta solicita acesso a torneio privado
 */
export async function notifyTournamentAccessRequest(
  academiaUserId: string,
  atletaNome: string,
  torneiNome: string,
  torneioId: string
) {
  try {
    await sendNotification(
      academiaUserId,
      '🔒 Solicitação de Acesso',
      `${atletaNome} solicitou acesso ao torneio ${torneiNome}`,
      'torneios_inscricoes',
      { torneioId, type: 'tournament', action: 'access_request' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar solicitação de acesso:', error);
  }
}

/**
 * Notifica o atleta quando a academia confirma/aprova sua inscrição manualmente
 */
export async function notifyTournamentInscriptionConfirmed(
  atletaUserId: string,
  torneiNome: string,
  torneioId: string
) {
  try {
    await sendNotification(
      atletaUserId,
      '✅ Inscrição Confirmada!',
      `Sua inscrição no torneio ${torneiNome} foi confirmada!`,
      'torneios_inscricoes',
      { torneioId, type: 'tournament', action: 'inscription_confirmed' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar confirmação de inscrição:', error);
  }
}

/**
 * Notifica todos os atletas inscritos quando a chave do torneio é divulgada
 */
export async function notifyTournamentBracketPublished(
  atletaUserIds: string[],
  torneiNome: string,
  torneioId: string
) {
  try {
    for (const userId of atletaUserIds) {
      await sendNotification(
        userId,
        '🎾 Chave Divulgada!',
        `A chave do torneio ${torneiNome} foi divulgada. Confira sua posição!`,
        'torneios_resultados',
        { torneioId, type: 'tournament', action: 'bracket_published' }
      );
    }
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar divulgação de chave:', error);
  }
}

/**
 * Notifica a academia quando um atleta se inscreve no seu torneio
 */
export async function notifyAcademiaTournamentInscription(
  academiaUserId: string,
  atletaNome: string,
  torneiNome: string,
  torneioId: string
) {
  try {
    await sendNotification(
      academiaUserId,
      '🏆 Nova Inscrição!',
      `${atletaNome} se inscreveu no torneio ${torneiNome}`,
      'torneios_inscricoes',
      { torneioId, type: 'tournament', action: 'new_inscription' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar academia sobre inscrição:', error);
  }
}

// ============================================
// NOVAS NOTIFICAÇÕES — RANKING, PARCEIRO, ANIVERSÁRIO
// ============================================

/**
 * Notifica o parceiro quando alguém o inscreve em um torneio
 * Notificação 1: "William Alvarenga inscreveu você como parceiro na categoria X no torneio X"
 */
export async function notifyTournamentPartnerAdded(
  partnerUserId: string,
  inscritoPorNome: string,
  categoriaNome: string,
  torneiNome: string,
  torneioId: string
) {
  try {
    await sendNotification(
      partnerUserId,
      '🎾 Você foi inscrito como parceiro!',
      `${inscritoPorNome} inscreveu você como parceiro na categoria ${categoriaNome} no torneio ${torneiNome}`,
      'torneios_inscricoes',
      { torneioId, type: 'tournament', action: 'partner_added' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar parceiro:', error);
  }
}

/**
 * Notifica o atleta quando sua solicitação de entrada no ranking é aprovada
 * Notificação 2: "Sua solicitação para o ranking X foi aprovada!"
 */
export async function notifyRankingApproved(
  atletaUserId: string,
  rankingNome: string,
  rankingId: string
) {
  try {
    await sendNotification(
      atletaUserId,
      '✅ Entrada no Ranking Aprovada!',
      `Sua solicitação para o ranking ${rankingNome} foi aprovada. Bom jogo!`,
      'rankings_aprovacao',
      { rankingId, type: 'ranking', action: 'approved' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar aprovação no ranking:', error);
  }
}

/**
 * Notifica o administrador do ranking quando um atleta solicita entrada
 */
export async function notifyRankingAccessRequest(
  adminUserId: string,
  atletaNome: string,
  rankingNome: string,
  rankingId: string
) {
  try {
    await sendNotification(
      adminUserId,
      '🔔 Nova Solicitação no Ranking',
      `${atletaNome} solicitou entrada no ranking ${rankingNome}`,
      'rankings_solicitacao',
      { rankingId, type: 'ranking', action: 'access_request' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar solicitação no ranking:', error);
  }
}

/**
 * Notifica seguidores de um atleta no dia do aniversário dele
 * Notificação 6: disparada por cron job diário
 */
export async function notifyBirthday(
  followerUserId: string,
  atletaNome: string,
  atletaId: string
) {
  try {
    await sendNotification(
      followerUserId,
      '🎂 Aniversário!',
      `Hoje é aniversário de ${atletaNome}! Mande uma mensagem!`,
      'social_aniversario',
      { atletaId, type: 'social', action: 'birthday' }
    );
  } catch (error) {
    console.error('❌ [Notifications] Erro ao notificar aniversário:', error);
  }
}
