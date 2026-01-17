// app/empresa/index.tsx
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { supabase } from "../../lib/supabase";

export default function EmpresaIndexScreen() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    redirecionarParaDashboard();
  }, []);

  async function redirecionarParaDashboard() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Buscar tipo de empresa
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("tipo_conta, tipo_empresa")
        .eq("id", user.id)
        .single();

      if (error) throw error;


      // Redirecionar para dashboard específico
      switch (profileData.tipo_empresa) {
        case "loja":
          router.replace("/empresa/loja");
          break;
        case "academia":
          router.replace("/empresa/academia");
          break;
        case "professor":
          router.replace("/empresa/professor");
          break;
        case "servico":
          router.replace("/empresa/servico");
          break;
        default:
          router.replace("/empresa/dashboard");
      }
    } catch (error) {
      router.replace("/empresa/dashboard");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#6D4AFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
});
