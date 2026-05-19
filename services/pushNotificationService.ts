// services/pushNotificationService.ts
// ✅ VERSÃO CORRIGIDA - usa RPC upsert_push_token (SECURITY DEFINER) para evitar erro de RLS

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import Constants from 'expo-constants';

// Configurar como as notificações devem ser exibidas
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const PushNotificationService = {
  // Registrar para receber push notifications
  async registerForPushNotifications(): Promise<string | null> {
    try {
      // Verificar se é um dispositivo físico
      if (!Device.isDevice) {
        console.log('⚠️ Push notifications só funcionam em dispositivos físicos');
        return null;
      }

      // Verificar permissão atual
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      // Se não tem permissão, pedir
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      // Se usuário negou, retornar null
      if (finalStatus !== 'granted') {
        console.log('⚠️ Permissão para notificações negada');
        return null;
      }

      // Obter o push token
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ||
        (Constants as any).manifest?.extra?.eas?.projectId ||
        "53e58bb9-2593-46db-89e7-286a1b5e16f3";

      console.log('📋 Project ID usado:', projectId);

      const token = await Notifications.getExpoPushTokenAsync({ projectId });

      console.log('✅ Push token obtido:', token.data);

      // Configurações específicas do Android
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#6D4AFF',
        });
      }

      return token.data;
    } catch (error) {
      console.error('❌ Erro ao registrar push notifications:', error);
      return null;
    }
  },

  // Salvar token via função RPC (SECURITY DEFINER) — contorna RLS de forma segura
  async savePushToken(userId: string, token: string): Promise<boolean> {
    try {
      const platform = Platform.OS as 'ios' | 'android' | 'web';
      const deviceName = (await Device.deviceName) || `${platform} device`;

      // ✅ Usa RPC em vez de upsert direto — evita o erro de RLS 42501
      const { error } = await supabase.rpc('upsert_push_token', {
        p_user_id: userId,
        p_token: token,
        p_platform: platform,
        p_device_name: deviceName,
      });

      if (error) {
        console.error('❌ Erro ao salvar push token:', error);
        return false;
      }

      console.log('✅ Push token salvo na tabela push_tokens');
      return true;
    } catch (error) {
      console.error('❌ Erro ao salvar push token:', error);
      return false;
    }
  },

  // Remover token específico do dispositivo atual
  async removePushToken(userId: string, token: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('token', token);

      if (error) {
        console.error('❌ Erro ao remover push token:', error);
        return false;
      }

      console.log('✅ Push token removido da tabela push_tokens');
      return true;
    } catch (error) {
      console.error('❌ Erro ao remover push token:', error);
      return false;
    }
  },

  // Remover todos os tokens do usuário (logout completo)
  async removeAllUserTokens(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId);

      if (error) {
        console.error('❌ Erro ao remover tokens do usuário:', error);
        return false;
      }

      console.log('✅ Todos os tokens do usuário removidos');
      return true;
    } catch (error) {
      console.error('❌ Erro ao remover tokens:', error);
      return false;
    }
  },

  // Atualizar last_used_at do token
  async updateTokenLastUsed(token: string): Promise<void> {
    try {
      await supabase
        .from('push_tokens')
        .update({ last_used_at: new Date().toISOString() })
        .eq('token', token);
    } catch (error) {
      console.error('❌ Erro ao atualizar last_used_at:', error);
    }
  },

  // Listener para notificações recebidas enquanto o app está aberto
  addNotificationReceivedListener(callback: (notification: Notifications.Notification) => void) {
    return Notifications.addNotificationReceivedListener(callback);
  },

  // Listener para quando o usuário toca na notificação
  addNotificationResponseReceivedListener(
    callback: (response: Notifications.NotificationResponse) => void
  ) {
    return Notifications.addNotificationResponseReceivedListener(callback);
  },

  // Obter notificações pendentes
  async getPresentedNotifications() {
    return await Notifications.getPresentedNotificationsAsync();
  },

  // Limpar todas as notificações
  async dismissAllNotifications() {
    await Notifications.dismissAllNotificationsAsync();
  },

  // Limpar badge (iOS)
  async setBadgeCount(count: number) {
    await Notifications.setBadgeCountAsync(count);
  },
};
