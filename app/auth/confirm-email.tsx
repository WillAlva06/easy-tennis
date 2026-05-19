import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function ConfirmEmailScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token) {
      confirmEmail(token);
    } else {
      setError("Token de confirmação inválido.");
      setLoading(false);
    }
  }, [token]);

  async function confirmEmail(confirmationToken: string) {
    try {
      setLoading(true);

      // 1. Buscar token no banco
      const { data: tokenData, error: tokenError } = await supabase
        .from("email_confirmations")
        .select("*")
        .eq("token", confirmationToken)
        .single();

      if (tokenError || !tokenData) {
        setError("Token inválido ou expirado.");
        setLoading(false);
        return;
      }

      // 2. Verificar se já foi confirmado
      if (tokenData.confirmed) {
        setError("Este email já foi confirmado.");
        setLoading(false);
        return;
      }

      // 3. Verificar se expirou
      const now = new Date();
      const expiresAt = new Date(tokenData.expires_at);
      if (now > expiresAt) {
        setError("Token expirado. Solicite um novo email de confirmação.");
        setLoading(false);
        return;
      }

      // 4. Marcar como confirmado
      const { error: updateError } = await supabase
        .from("email_confirmations")
        .update({
          confirmed: true,
          confirmed_at: new Date().toISOString(),
        })
        .eq("token", confirmationToken);

      if (updateError) {
        console.error("Erro ao confirmar:", updateError);
        setError("Erro ao confirmar email. Tente novamente.");
        setLoading(false);
        return;
      }

      // 5. Atualizar metadata do usuário no Supabase Auth
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          email_confirmed: true,
        },
      });

      if (authError) {
        console.error("Erro ao atualizar auth:", authError);
      }

      console.log("✅ Email confirmado com sucesso!");
      setSuccess(true);
      setLoading(false);

      // Redirecionar para login após 3 segundos
      setTimeout(() => {
        router.replace("/auth/login");
      }, 3000);
    } catch (error: any) {
      console.error("Erro na confirmação:", error);
      setError("Erro ao confirmar email. Tente novamente.");
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      {loading && (
        <View style={styles.content}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.title}>Confirmando seu email...</Text>
          <Text style={styles.subtitle}>Aguarde um momento</Text>
        </View>
      )}

      {!loading && success && (
        <View style={styles.content}>
          <Ionicons name="checkmark-circle" size={80} color="#27C46E" />
          <Text style={styles.title}>Email Confirmado! 🎉</Text>
          <Text style={styles.subtitle}>
            Sua conta foi ativada com sucesso!
          </Text>
          <Text style={styles.subtitle}>
            Redirecionando para o login...
          </Text>
        </View>
      )}

      {!loading && error && (
        <View style={styles.content}>
          <Ionicons name="close-circle" size={80} color="#EF4444" />
          <Text style={styles.titleError}>Erro na Confirmação</Text>
          <Text style={styles.subtitle}>{error}</Text>

          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace("/auth/login")}
          >
            <Text style={styles.buttonText}>Voltar para Login</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  logo: {
    width: 450,
    height: 270,
    marginBottom: 40,
  },

  content: {
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1a1a1a",
    marginTop: 20,
    marginBottom: 10,
    textAlign: "center",
  },

  titleError: {
    fontSize: 24,
    fontWeight: "700",
    color: "#EF4444",
    marginTop: 20,
    marginBottom: 10,
    textAlign: "center",
  },

  subtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 10,
    lineHeight: 24,
  },

  button: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginTop: 30,
  },

  buttonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
