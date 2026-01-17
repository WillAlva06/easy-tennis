// app/index.tsx
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export default function Index() {
  const { user, loading } = useAuth();
  const [checking, setChecking] = useState(true);
  const [isEmpresa, setIsEmpresa] = useState(false);

  useEffect(() => {
    async function checkUserType() {
      if (!user) {
        setChecking(false);
        return;
      }

      try {
        // Buscar tipo de conta no banco
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("tipo_conta")
          .eq("id", user.id)
          .maybeSingle(); // ✅ Usa maybeSingle() em vez de single()

        if (error) {
          setIsEmpresa(false);
          setChecking(false);
          return;
        }

        if (!profile) {
          // Criar perfil padrão se não existir
          const { error: insertError } = await supabase
            .from("profiles")
            .insert({
              id: user.id,
              name: user.email?.split("@")[0] || "Usuário",
              email: user.email,
              tipo_conta: "jogador",
            });

          if (insertError) {
          }

          setIsEmpresa(false);
          setChecking(false);
          return;
        }

        setIsEmpresa(profile.tipo_conta === "empresa");
        setChecking(false);
      } catch (error) {
        setIsEmpresa(false);
        setChecking(false);
      }
    }

    checkUserType();
  }, [user]);

  if (loading || checking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/auth/login" />;
  }

  // Redirecionar baseado no tipo de conta
  if (isEmpresa) {
    return <Redirect href="/empresa/dashboard" />;
  }

  return <Redirect href="/(tabs)/menu" />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },
});
