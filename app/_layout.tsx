import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useNotifications } from "../hooks/useNotifications";

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    // Aguardar app carregar completamente
    const timer = setTimeout(async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("tipo_conta, tipo_empresa")
            .eq("id", user.id)
            .single();
          
          
          // Redirecionar baseado no tipo de conta
          if (profile?.tipo_conta === "empresa" && profile?.tipo_empresa) {
            const rota = `/empresa/${profile.tipo_empresa.toLowerCase()}/dashboard`;
            router.replace(rota as any);
          } else if (profile?.tipo_conta === "jogador") {
            router.replace("/(tabs)/menu");
          }
        }
      } catch (error) {
      }
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NotificationInitializer />
        <Stack screenOptions={{ headerShown: false }}>
              
        {/* TABS PRINCIPAIS */}
        <Stack.Screen name="(tabs)" />

        {/* AUTENTICAÇÃO */}
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/register" />

        {/* EDITAR PERFIL */}
        <Stack.Screen name="edit-profile/index" />

        {/* CONFIGURAÇÕES */}
        <Stack.Screen name="configuracoes/notificacoes" />

        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Componente para inicializar notificações
function NotificationInitializer() {
  useNotifications();
  return null;
}
