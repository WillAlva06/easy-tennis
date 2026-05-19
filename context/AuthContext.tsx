// context/AuthContext.tsx
// ✅ VERSÃO ESTÁVEL - Face ID + Push Tokens + Sem travamento na inicialização

import 'react-native-gesture-handler';

import { router } from "expo-router";
import { createContext, useContext, useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabase";
import { BiometricService } from "../services/biometricService";
import { PushNotificationService } from "../services/pushNotificationService";

interface AuthContextProps {
  user: any;
  profile: any;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextProps>({
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: any) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const initializedRef = useRef(false);
  const listenerSetupRef = useRef(false);
  const redirectingRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (initializedRef.current) {
        console.log("⏭️ Já foi inicializado, ignorando...");
        return;
      }

      initializedRef.current = true;

      const startTime = Date.now();
      const minSplashTime = 2000;

      try {
        console.log("🔄 Carregando sessão...");

        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (!mounted) return;

        if (sessionError) {
          console.error("❌ Erro ao buscar sessão:", sessionError.message);
          
          if (sessionError.message.includes('Refresh Token Not Found') ||
              sessionError.message.includes('Invalid Refresh Token') ||
              sessionError.message.includes('expired')) {
            console.log('🧹 Limpando tokens inválidos...');
            await BiometricService.disable();
          }
          
          console.log("⚠️ Sem sessão ativa");
          
          const elapsed = Date.now() - startTime;
          if (elapsed < minSplashTime) {
            await new Promise(resolve => setTimeout(resolve, minSplashTime - elapsed));
          }
          
          setLoading(false);
          return;
        }

        if (!session) {
          console.log("⚠️ Sem sessão ativa");
          
          const elapsed = Date.now() - startTime;
          if (elapsed < minSplashTime) {
            await new Promise(resolve => setTimeout(resolve, minSplashTime - elapsed));
          }
          
          setLoading(false);
          return;
        }

        console.log("✅ Sessão encontrada:", session.user.email);
        console.log("📋 Carregando perfil para:", session.user.id);

        setUser(session.user);

        const { data: profileData } = await supabase
          .from("profiles")
          .select("*, plan_type")
          .eq("id", session.user.id)
          .single();

        if (!mounted) return;

        if (profileData) {
          console.log("✅ Perfil carregado:", profileData.email);
          setProfile(profileData);
          
          const elapsed = Date.now() - startTime;
          if (elapsed < minSplashTime) {
            await new Promise(resolve => setTimeout(resolve, minSplashTime - elapsed));
          }
          
          setLoading(false);
          redirectUser(profileData);

          // ✅ Registrar push token também na inicialização
          // (quando o app abre com sessão já ativa, SIGNED_IN não dispara)
          try {
            const pushToken = await PushNotificationService.registerForPushNotifications();
            if (pushToken) {
              await PushNotificationService.savePushToken(session.user.id, pushToken);
              console.log("✅ Push token registrado no init()");
            }
          } catch (pushErr) {
            console.warn("⚠️ Erro ao registrar push token no init():", pushErr);
          }
        }
      } catch (err) {
        console.error("❌ Erro ao inicializar:", err);
        
        const elapsed = Date.now() - startTime;
        if (elapsed < minSplashTime) {
          await new Promise(resolve => setTimeout(resolve, minSplashTime - elapsed));
        }
        
        if (mounted) {
          setLoading(false);
        }
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (listenerSetupRef.current) return;
    listenerSetupRef.current = true;

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        console.log("🔔 Auth state changed:", _event);

        if (_event === "INITIAL_SESSION") {
          console.log("⏭️ Ignorando INITIAL_SESSION");
          return;
        }

        // Atualizar tokens da biometria quando necessário
        if (_event === "TOKEN_REFRESHED" || _event === "SIGNED_IN") {
          console.log("🔄 Atualizando tokens da biometria...");
          if (session) {
            await BiometricService.updateTokens(
              session.access_token,
              session.refresh_token
            );
          }
        }

        if (_event === "SIGNED_OUT") {
          // Sem window.location no React Native - apenas ignorar se já estiver na tela de login
        }

        if (!session) {
          console.log("🚪 Sessão perdida - fazendo logout");
          setUser(null);
          setProfile(null);
          setLoading(false);
          initializedRef.current = false;
          redirectingRef.current = false;
          router.replace("/auth/login");
          return;
        }

        // Carregar perfil apenas em SIGNED_IN ou USER_UPDATED (igual à versão estável)
        // TOKEN_REFRESHED foi removido aqui pois causava loop de inicialização
        if (session && (_event === "SIGNED_IN" || _event === "USER_UPDATED")) {
          redirectingRef.current = false;
          const userSession = session.user;
          console.log("✅ Usuário autenticado:", userSession.email);
          setUser(userSession);

          const { data: profileData } = await supabase
            .from("profiles")
            .select("*, plan_type")
            .eq("id", userSession.id)
            .single();

          if (profileData) {
            setProfile(profileData);
            setLoading(false);
            redirectUser(profileData); // ✅ Navega PRIMEIRO

            // Registrar push token em segundo plano (não bloqueia a navegação)
            setTimeout(() => {
              PushNotificationService.registerForPushNotifications()
                .then((pushToken) => {
                  if (pushToken) {
                    return PushNotificationService.savePushToken(userSession.id, pushToken);
                  }
                })
                .catch((pushErr) => {
                  console.warn("⚠️ Erro ao registrar push token:", pushErr);
                });
            }, 2000); // aguarda 2s para não competir com a navegação
          }
        }
      }
    );

    return () => {
      subscription?.subscription?.unsubscribe();
    };
  }, []);

  function redirectUser(profileData: any) {
    if (!profileData) {
      console.log("⚠️ Sem dados de perfil");
      return;
    }

    if (redirectingRef.current) {
      console.log("⏭️ Já está redirecionando, ignorando...");
      return;
    }

    redirectingRef.current = true;

    setTimeout(() => {
      const tipoConta = profileData.tipo_conta;
      const tipoEmpresa = profileData.tipo_empresa;
      const perfilCompleto = profileData.perfil_completo;

      console.log("🔀 Redirecionando:", { tipoConta, tipoEmpresa, perfilCompleto });

      if (tipoConta === "empresa") {
        console.log("✅ Redirecionando empresa para dashboard");
        
        switch (tipoEmpresa) {
          case "academia":
            console.log("🏋️ Dashboard de academia");
            router.replace("/empresa/academia/dashboard");
            break;
          case "loja":
            console.log("🛒 Dashboard de loja");
            router.replace("/empresa/loja/dashboard");
            break;
          case "professor":
            console.log("👨‍🏫 Dashboard de professor");
            router.replace("/empresa/professor/dashboard");
            break;
          case "servico":
            console.log("🔧 Dashboard de serviço");
            router.replace("/empresa/servico/dashboard");
            break;
          case "quadra":
            console.log("🎾 Dashboard de quadra");
            router.replace("/empresa/quadra/dashboard");
            break;
          case "torneio":
            console.log("🏆 Dashboard de torneio");
            router.replace("/empresa/torneio/dashboard");
            break;
          default:
            console.log("⚠️ Tipo de empresa desconhecido, usando dashboard genérico");
            router.replace("/empresa/dashboard");
            break;
        }
        
        setTimeout(() => { redirectingRef.current = false; }, 1000);
        return;
      }

      if (tipoConta === "jogador" || !tipoConta) {
        if (!perfilCompleto) {
          console.log("⚠️ Perfil de jogador incompleto! Redirecionando para welcome...");
          router.replace("/auth/welcome-name");
          setTimeout(() => { redirectingRef.current = false; }, 1000);
          return;
        }
        console.log("✅ Redirecionando jogador para menu");
        router.replace("/(tabs)/menu");
        setTimeout(() => { redirectingRef.current = false; }, 1000);
        return;
      }
    }, 10);
  }

  async function signOut() {
    try {
      console.log("🚪 Fazendo logout...");
      
      await BiometricService.disable();
      await supabase.auth.signOut();
      setUser(null);
      setProfile(null);
      initializedRef.current = false;
      redirectingRef.current = false;
      router.replace("/auth/login");
    } catch (error) {
      console.error("❌ Erro ao fazer logout:", error);
    }
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
