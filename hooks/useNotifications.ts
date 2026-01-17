import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

// Configurar comportamento padrão das notificações
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export function useNotifications() {
  const { user } = useAuth();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notification, setNotification] = useState<Notifications.Notification | null>(null);
  const notificationListener = useRef<Notifications.Subscription>();
  const responseListener = useRef<Notifications.Subscription>();

  useEffect(() => {
    registerForPushNotificationsAsync().then((token) => {
      if (token) {
        setExpoPushToken(token);
        if (user?.id) {
          savePushToken(token);
        }
      }
    });

    // Listener para notificações recebidas
    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      setNotification(notification);
    });

    // Listener para quando o usuário toca na notificação
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      handleNotificationResponse(data);
    });

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, [user]);

  async function savePushToken(token: string) {
    if (!user?.id) return;

    try {
      const deviceType = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";
      const deviceName = Device.deviceName || "Unknown Device";

      const { error } = await supabase.from("push_tokens").upsert({
        user_id: user.id,
        token,
        device_type: deviceType,
        device_name: deviceName,
        last_used_at: new Date().toISOString(),
      });

      if (error) {
        console.error("Erro ao salvar token:", error);
      }
    } catch (error) {
      console.error("Erro ao salvar token:", error);
    }
  }

  function handleNotificationResponse(data: any) {
    // Navegar para a tela apropriada baseado no tipo de notificação
    if (data?.type === "torneio") {
      // router.push(`/torneios/${data.torneioId}`);
    } else if (data?.type === "amistoso") {
      // router.push(`/amistoso/${data.amistosoId}`);
    } else if (data?.type === "aula") {
      // router.push(`/aulas/${data.aulaId}`);
    }
    // Adicionar mais tipos conforme necessário
  }

  return {
    expoPushToken,
    notification,
  };
}

async function registerForPushNotificationsAsync() {
  let token: string | null = null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#6D4AFF",
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      alert("Permissão para notificações negada!");
      return null;
    }

    try {
      const projectId = "53e58bb9-2593-46db-89e7-286a1b5e16f3";
      token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    } catch (error) {
      console.error("Erro ao obter token:", error);
    }
  } else {
    alert("Notificações push funcionam apenas em dispositivos físicos!");
  }

  return token;
}

// Função para enviar notificação local (teste)
export async function sendLocalNotification(title: string, body: string, data?: any) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
      sound: true,
    },
    trigger: null, // Enviar imediatamente
  });
}

// Função para agendar notificação
export async function scheduleNotification(
  title: string,
  body: string,
  trigger: Date | number,
  data?: any
) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
      sound: true,
    },
    trigger:
      typeof trigger === "number"
        ? { seconds: trigger }
        : { date: trigger },
  });
}
