// hooks/usePushNotifications.ts
// Hook para gerenciar registro de token de push notifications
// ✅ VERSÃO CORRIGIDA - Coluna "device_type" corrigida para "platform"

import { useEffect, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

// Configurar como as notificações devem ser exibidas quando o app está aberto
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function usePushNotifications() {
  const { user } = useAuth();
  const [expoPushToken, setExpoPushToken] = useState<string | undefined>(undefined);
  const [notification, setNotification] = useState<Notifications.Notification | undefined>(undefined);
  const [tokenStatus, setTokenStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const notificationListener = useRef<Notifications.Subscription | undefined>(undefined);
  const responseListener = useRef<Notifications.Subscription | undefined>(undefined);

  useEffect(() => {
    if (!user) {
      console.log('❌ [Push] Usuário não autenticado');
      return;
    }

    console.log('🔔 [Push] Iniciando registro de push notifications para:', user.email);

    // Registrar token
    registerForPushNotificationsAsync().then(token => {
      if (token) {
        console.log('✅ [Push] Token obtido:', token.substring(0, 20) + '...');
        setExpoPushToken(token);
        setTokenStatus('success');
        savePushTokenToDatabase(token, user.id);
      } else {
        console.log('⚠️ [Push] Não foi possível obter token');
        setTokenStatus('error');
      }
    }).catch(error => {
      console.error('❌ [Push] Erro ao registrar:', error);
      setTokenStatus('error');
    });

    // Listener para notificações recebidas
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      console.log('📬 [Push] Notificação recebida:', notification.request.content.title);
      setNotification(notification);
    });

    // Listener para quando usuário interage com a notificação
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      console.log('👆 [Push] Notificação clicada:', data);
      
      // Navegar para tela apropriada baseado no tipo
      handleNotificationNavigation(data);
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [user]);

  return {
    expoPushToken,
    notification,
    tokenStatus,
  };
}

// ============================================
// FUNÇÃO: Registrar para Push Notifications
// ============================================

async function registerForPushNotificationsAsync(): Promise<string | null> {
  let token: string | null = null;

  // Verificar se é dispositivo físico
  if (!Device.isDevice) {
    console.log('⚠️ [Push] Push notifications só funcionam em dispositivos físicos');
    return null;
  }

  try {
    console.log('🔍 [Push] Verificando permissões...');

    // Verificar permissões existentes
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    console.log('📋 [Push] Status de permissão atual:', existingStatus);

    // Pedir permissão se não tiver
    if (existingStatus !== 'granted') {
      console.log('🔐 [Push] Pedindo permissão ao usuário...');
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
      console.log('📋 [Push] Novo status de permissão:', finalStatus);
    }

    // Se não concedeu permissão
    if (finalStatus !== 'granted') {
      console.log('❌ [Push] Permissão de notificação negada pelo usuário');
      return null;
    }

    console.log('✅ [Push] Permissão concedida, obtendo token...');

    // ✅ CORRIGIDO: Usar o projectId correto do app.json
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: '53e58bb9-2593-46db-89e7-286a1b5e16f3',
    });
    token = tokenData.data;

    console.log('🎫 [Push] Token Expo obtido com sucesso');

    // Configurar canal de notificação (Android)
    if (Platform.OS === 'android') {
      console.log('🤖 [Push] Configurando canal de notificação para Android...');
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6D4AFF',
        sound: 'default',
      });
      console.log('✅ [Push] Canal de notificação configurado');
    }

    return token;
  } catch (error) {
    console.error('❌ [Push] Erro ao registrar para push notifications:', error);
    return null;
  }
}

// ============================================
// FUNÇÃO: Salvar Token no Supabase
// ============================================

async function savePushTokenToDatabase(token: string, userId: string) {
  try {
    console.log('💾 [Push] Salvando token no banco de dados...');

    // Verificar se token já existe
    const { data: existing, error: selectError } = await supabase
      .from('push_tokens')
      .select('id')
      .eq('token', token)
      .eq('user_id', userId)
      .single();

    if (selectError && selectError.code !== 'PGRST116') {
      console.error('❌ [Push] Erro ao verificar token existente:', selectError);
      return;
    }

    if (existing) {
      console.log('🔄 [Push] Token já existe, atualizando data...');
      
      // Atualizar data de última atualização
      const { error: updateError } = await supabase
        .from('push_tokens')
        .update({ 
          updated_at: new Date().toISOString(),
          last_used_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (updateError) {
        console.error('❌ [Push] Erro ao atualizar token:', updateError);
      } else {
        console.log('✅ [Push] Token atualizado com sucesso');
      }
    } else {
      console.log('➕ [Push] Inserindo novo token...');
      
      // ✅ CORRIGIDO: era "device_type", agora usa "platform" (nome correto da coluna)
      const { error: insertError } = await supabase
        .from('push_tokens')
        .insert({
          user_id: userId,
          token: token,
          platform: Platform.OS,   // ✅ CORRIGIDO: era "device_type"
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

      if (insertError) {
        console.error('❌ [Push] Erro ao inserir token:', insertError);
      } else {
        console.log('✅ [Push] Token salvo com sucesso no banco!');
      }
    }
  } catch (error) {
    console.error('❌ [Push] Erro ao salvar token:', error);
  }
}

// ============================================
// FUNÇÃO: Navegar baseado na notificação
// ============================================

function handleNotificationNavigation(data: any) {
  console.log('🧭 [Push] Dados da notificação:', data);
  
  // Implemente navegação baseada no tipo de notificação
  const { type, matchId, torneioId, amistosoId } = data;

  // Exemplo de navegação (descomente conforme necessário)
  // if (type === 'match' && matchId) {
  //   router.push(`/match/${matchId}`);
  // } else if (type === 'torneio' && torneioId) {
  //   router.push(`/torneios/${torneioId}`);
  // } else if (type === 'amistoso' && amistosoId) {
  //   router.push(`/amistoso/${amistosoId}`);
  // }
}

// ============================================
// FUNÇÃO: Remover Token (Logout)
// ============================================

export async function removePushToken(token: string, userId: string) {
  try {
    console.log('🗑️ [Push] Removendo token do banco...');
    
    const { error } = await supabase
      .from('push_tokens')
      .delete()
      .eq('token', token)
      .eq('user_id', userId);

    if (error) {
      console.error('❌ [Push] Erro ao remover token:', error);
    } else {
      console.log('✅ [Push] Token removido com sucesso');
    }
  } catch (error) {
    console.error('❌ [Push] Erro ao remover token:', error);
  }
}

// ============================================
// FUNÇÃO: Testar envio de notificação (DEBUG)
// ============================================

export async function sendTestNotification() {
  try {
    console.log('🧪 [Push] Enviando notificação de teste...');
    
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '✅ Notificações Funcionando!',
        body: 'Se você vê esta mensagem, as notificações push estão configuradas corretamente!',
        sound: 'default',
        badge: 1,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
      },
    });

    console.log('✅ [Push] Notificação de teste agendada');
  } catch (error) {
    console.error('❌ [Push] Erro ao enviar notificação de teste:', error);
  }
}
