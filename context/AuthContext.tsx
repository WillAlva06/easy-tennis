import { router } from "expo-router";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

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

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      const { data } = await supabase.auth.getSession();

      const session = data.session;
      
      if (mounted) {
        const userSession = session?.user ?? null;
        setUser(userSession);

        // 🔥 Se estiver logado, buscar perfil do banco
        if (userSession) {
          await loadProfile(userSession.id);
        } else {
          setLoading(false);
          router.replace("/auth/login");
        }
      }
    }

    loadSession();

    // 🔥 Listener de mudanças de autenticação
    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const userSession = session?.user ?? null;

        setUser(userSession);

        // Se sair → limpa perfil e manda para login
        if (!session) {
          setProfile(null);
          router.replace("/auth/login");
        }

        // Se logar → busca perfil
        if (session && userSession) {
          const userId = userSession.id;
          const userEmail = userSession.email;

          console.log("🔐 Auth OK:", { userId, userEmail });
          
          await loadProfile(userId);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  // ===========================================================
  // BUSCAR PERFIL DO BANCO DE DADOS
  // ===========================================================
  async function loadProfile(userId: string) {
    try {
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) {
        console.error("❌ Erro ao buscar perfil:", error);
        setLoading(false);
        return;
      }

      console.log("=== DEBUG LOGIN ===");
      console.log("Profile:", profileData);
      console.log("tipo_conta:", profileData?.tipo_conta);
      console.log("tipo_empresa:", profileData?.tipo_empresa);

      setProfile(profileData);
      setLoading(false);

      // 🔥 Redirecionar para a tela correta
      redirectUser(profileData);
    } catch (err) {
      console.error("❌ Erro ao carregar perfil:", err);
      setLoading(false);
    }
  }

  // ===========================================================
  // REDIRECIONAR BASEADO NO TIPO DE CONTA
  // ===========================================================
  function redirectUser(profileData: any) {
    if (!profileData) return;

    const tipoConta = profileData.tipo_conta;
    const tipoEmpresa = profileData.tipo_empresa;

    console.log("🔀 Redirecionando:", { tipoConta, tipoEmpresa });

    // Jogador → Menu
    if (tipoConta === "jogador" || !tipoConta) {
      router.replace("/(tabs)/menu");
      return;
    }

    // Empresa → Dashboard específica
    if (tipoConta === "empresa") {
      switch (tipoEmpresa) {
        case "academia":
          router.replace("/empresa/academia/dashboard");
          break;
        case "loja":
          router.replace("/empresa/loja/dashboard");
          break;
        case "professor":
          router.replace("/empresa/professor/dashboard");
          break;
        case "servico":
          router.replace("/empresa/servico/dashboard");
          break;
        default:
          // Se não tiver tipo_empresa definido, vai para seleção
          router.replace("/empresa/dashboard");
          break;
      }
    }
  }

  // ===========================================================
  // LOGOUT
  // ===========================================================
  async function signOut() {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setProfile(null);
      router.replace("/auth/login");
    } catch (error) {
      console.log("Erro ao sair:", error);
    }
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
