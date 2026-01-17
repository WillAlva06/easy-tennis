// components/EmpresaRedirect.tsx
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

/**
 * Componente para redirecionar empresas automaticamente
 * ao abrir o app após login
 */
export default function EmpresaRedirect() {
  const { user } = useAuth();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkAndRedirect();
  }, [user]);

  async function checkAndRedirect() {
    if (!user) {
      setChecking(false);
      return;
    }

    try {
      // Buscar perfil do usuário
      const { data: profileData } = await supabase
        .from("profiles")
        .select("tipo_empresa")
        .eq("id", user.id)
        .single();

      // Se tem tipo_empresa, é uma empresa
      if (profileData?.tipo_empresa) {
        const tipoEmpresa = profileData.tipo_empresa;

        // Redirecionar para o dashboard correto
        switch (tipoEmpresa) {
          case "professor":
            router.replace("/empresa/professor/dashboard" as any);
            break;
          case "academia":
            router.replace("/empresa/academia/dashboard" as any);
            break;
          case "loja":
            router.replace("/empresa/loja/dashboard" as any);
            break;
          case "servico":
            router.replace("/empresa/servico/dashboard" as any);
            break;
        }
      }
    } catch (error) {
      console.error("Erro ao verificar tipo de usuário:", error);
    } finally {
      setChecking(false);
    }
  }

  if (checking) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return null;
}
