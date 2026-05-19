// lib/notificationHandler.ts
// ✅ Handler para interceptar cliques em notificações push e navegar corretamente

import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

/**
 * Configura o handler para quando o usuário clica em uma notificação
 * Deve ser chamado no app.tsx ou no _layout.tsx raiz
 */
export function setupNotificationHandler() {
  // Handler para quando o app está em foreground e a notificação é clicada
  Notifications.addNotificationResponseReceivedListener(response => {
    handleNotificationClick(response.notification);
  });

  // Handler para quando o app está em background e a notificação é clicada
  // (isso abre o app automaticamente)
}

/**
 * Processa o clique em uma notificação e navega para a tela apropriada
 */
async function handleNotificationClick(notification: Notifications.Notification) {
  try {
    const data = notification.request.content.data;
    
    console.log('🔔 [NotificationHandler] Clique em notificação:', {
      type: data.type,
      action: data.action,
      reservaId: data.reservaId,
    });

    // Rotear baseado no tipo de notificação
    switch (data.type) {
      case 'reservation':
        handleReservationNotification(data);
        break;
      case 'class':
        handleClassNotification(data);
        break;
      case 'tournament':
        handleTournamentNotification(data);
        break;
      case 'friendly':
        handleFriendlyNotification(data);
        break;
      default:
        console.log('📌 [NotificationHandler] Tipo de notificação não mapeado:', data.type);
        // Navega para a tela padrão (eventos)
        router.push('/(tabs)/eventos');
    }
  } catch (error) {
    console.error('❌ [NotificationHandler] Erro ao processar notificação:', error);
    // Fallback: navega para eventos
    router.push('/(tabs)/eventos');
  }
}

/**
 * Handler para notificações de reservas
 * Navega para a tela de eventos/reservas
 */
function handleReservationNotification(data: any) {
  console.log('🎾 [NotificationHandler] Navegando para reserva:', data.reservaId);
  
  // Navega para a tela de eventos que mostra as reservas
  router.push({
    pathname: '/(tabs)/eventos',
    params: {
      reservaId: data.reservaId,
      action: data.action, // 'created', 'confirmed', 'cancelled'
    },
  });
}

/**
 * Handler para notificações de aulas
 */
function handleClassNotification(data: any) {
  console.log('🎓 [NotificationHandler] Navegando para aula:', data.classId);
  
  router.push({
    pathname: '/(tabs)/eventos',
    params: {
      classId: data.classId,
      type: 'class',
    },
  });
}

/**
 * Handler para notificações de torneios
 */
function handleTournamentNotification(data: any) {
  console.log('🏆 [NotificationHandler] Navegando para torneio:', data.tournamentId);
  
  router.push({
    pathname: '/(tabs)/eventos',
    params: {
      tournamentId: data.tournamentId,
    },
  });
}

/**
 * Handler para notificações de amistosos
 */
function handleFriendlyNotification(data: any) {
  console.log('👥 [NotificationHandler] Navegando para amistoso:', data.friendlyId);
  
  router.push({
    pathname: '/(tabs)/eventos',
    params: {
      friendlyId: data.friendlyId,
    },
  });
}

/**
 * Função auxiliar para registrar o handler no app
 * Chame isso no seu app.tsx ou _layout.tsx
 */
export function initializeNotifications() {
  // Configura o comportamento padrão das notificações
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  // Setup do handler de cliques
  setupNotificationHandler();

  console.log('✅ [Notifications] Sistema de notificações inicializado');
}
