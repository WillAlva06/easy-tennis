import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";

export default function ResetPasswordScreen() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const sessionCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    checkOrEstablishSession();

    return () => {
      if (sessionCheckRef.current) clearInterval(sessionCheckRef.current);
    };
  }, []);

  async function checkOrEstablishSession() {
    try {
      // 1. Verificar se já há sessão ativa (AuthContext pode ter processado antes)
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        console.log("✅ Sessão de recovery ativa");
        setSessionReady(true);
        return;
      }

      // 2. Tentar processar a URL (PKCE ou legado)
      const url = await Linking.getInitialURL();
      console.log("🔗 URL recebida:", url);
      if (url) {
        const processed = await processResetUrl(url);
        if (processed) return;
      }

      // 3. Escutar URL que chega com app já aberto
      const urlSubscription = Linking.addEventListener("url", async ({ url: incomingUrl }) => {
        console.log("🔗 URL via listener:", incomingUrl);
        await processResetUrl(incomingUrl);
        urlSubscription.remove();
      });

      // 4. Fazer polling da sessão por 30 segundos (AUMENTADO DE 12s)
      // O AuthContext pode demorar alguns segundos para processar o PASSWORD_RECOVERY
      let attempts = 0;
      const maxAttempts = 60; // 60 × 500ms = 30 segundos

      sessionCheckRef.current = setInterval(async () => {
        attempts++;
        const { data: { session: polledSession } } = await supabase.auth.getSession();

        if (polledSession) {
          console.log("✅ Sessão estabelecida via polling após", attempts * 500, "ms");
          if (sessionCheckRef.current) clearInterval(sessionCheckRef.current);
          urlSubscription.remove();
          setSessionReady(true);
          return;
        }

        if (attempts >= maxAttempts) {
          console.log("❌ Timeout: nenhuma sessão estabelecida após 30s");
          if (sessionCheckRef.current) clearInterval(sessionCheckRef.current);
          urlSubscription.remove();
          setSessionError(
            "Link expirado ou inválido.\n\nSolicite um novo link de redefinição de senha."
          );
        }
      }, 500);

    } catch (err: any) {
      console.error("❌ Erro ao verificar sessão:", err);
      setSessionError("Erro ao verificar sessão. Tente novamente.");
    }
  }

  async function processResetUrl(url: string): Promise<boolean> {
    try {
      console.log("🔑 Processando URL:", url);

      // Formato PKCE: maistennis://auth/reset-password?code=XXXX
      const queryIndex = url.indexOf("?");
      if (queryIndex !== -1) {
        const query = url.substring(queryIndex + 1);
        const params: Record<string, string> = {};
        query.split("&").forEach((pair) => {
          const [key, value] = pair.split("=");
          if (key && value) params[key] = decodeURIComponent(value);
        });

        const code = params["code"];
        if (code) {
          console.log("✅ Code PKCE encontrado, trocando por sessão...");
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            console.error("❌ Erro ao trocar code:", error.message);
            setSessionError("Link expirado ou já utilizado. Solicite um novo link.");
            return true; // parar de tentar
          }
          if (data.session) {
            console.log("✅ Sessão estabelecida via PKCE");
            if (sessionCheckRef.current) clearInterval(sessionCheckRef.current);
            setSessionReady(true);
            return true;
          }
        }
      }

      // Fallback: formato legado com fragmento (#)
      const hashIndex = url.indexOf("#");
      if (hashIndex !== -1) {
        const fragment = url.substring(hashIndex + 1);
        const params: Record<string, string> = {};
        fragment.split("&").forEach((pair) => {
          const [key, value] = pair.split("=");
          if (key && value) params[key] = decodeURIComponent(value);
        });

        const accessToken = params["access_token"];
        const refreshToken = params["refresh_token"];
        const type = params["type"];

        if (accessToken && refreshToken && type === "recovery") {
          console.log("✅ Tokens de recovery encontrados (formato legado)...");
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            console.error("❌ Erro ao estabelecer sessão:", error.message);
            setSessionError("Link expirado ou já utilizado. Solicite um novo link.");
            return true; // parar de tentar
          }
          if (data.session) {
            console.log("✅ Sessão de recovery estabelecida (formato legado)");
            if (sessionCheckRef.current) clearInterval(sessionCheckRef.current);
            setSessionReady(true);
            return true;
          }
        }
      }

      return false;
    } catch (err: any) {
      console.error("❌ Erro ao processar URL:", err);
      return false;
    }
  }

  async function handleResetPassword() {
    if (!newPassword || !confirmPassword) {
      Alert.alert("Erro", "Preencha todos os campos.");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Erro", "A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Erro", "As senhas não coincidem.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      Alert.alert(
        "✅ Senha Atualizada!",
        "Sua senha foi alterada com sucesso. Faça login com a nova senha.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/auth/login"),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.card,
          {
            opacity: fade,
            transform: [{ translateY }],
          },
        ]}
      >
        <Ionicons
          name="lock-closed"
          size={60}
          color="#6D4AFF"
          style={{ marginBottom: 16 }}
        />

        <Text style={styles.title}>Redefinir Senha</Text>

        {/* Estado: carregando sessão */}
        {!sessionReady && !sessionError && (
          <View style={{ alignItems: "center", marginVertical: 20 }}>
            <ActivityIndicator size="large" color="#6D4AFF" />
            <Text style={[styles.subtitle, { marginTop: 12 }]}>
              Verificando link de redefinição...
            </Text>
          </View>
        )}

        {/* Estado: erro de sessão */}
        {sessionError && (
          <View style={{ alignItems: "center", marginVertical: 16 }}>
            <Text style={[styles.subtitle, { color: "#EF4444", textAlign: "center" }]}>
              {sessionError}
            </Text>
            <TouchableOpacity
              style={[styles.button, { marginTop: 16 }]}
              onPress={() => router.replace("/auth/forgot-password")}
            >
              <Text style={styles.buttonText}>Solicitar novo link</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.replace("/auth/login")}>
              <Text style={styles.back}>Voltar ao login</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Estado: sessão pronta — mostrar formulário */}
        {sessionReady && (
          <>
            <Text style={styles.subtitle}>
              Digite sua nova senha abaixo.
            </Text>

            {/* Nova Senha */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Nova senha (mín. 6 caracteres)"
                secureTextEntry={!showPassword}
                value={newPassword}
                onChangeText={setNewPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Ionicons
                  name={showPassword ? "eye-off" : "eye"}
                  size={22}
                  color="#999"
                />
              </TouchableOpacity>
            </View>

            {/* Confirmar Senha */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Confirmar nova senha"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off" : "eye"}
                  size={22}
                  color="#999"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleResetPassword}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                {loading ? "Atualizando..." : "Atualizar Senha"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.replace("/auth/login")}>
              <Text style={styles.back}>Voltar ao login</Text>
            </TouchableOpacity>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F6FF",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  card: {
    backgroundColor: "#FFF",
    padding: 26,
    borderRadius: 18,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    alignItems: "center",
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#6D4AFF",
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
  },

  inputContainer: {
    width: "100%",
    position: "relative",
    marginBottom: 14,
  },

  input: {
    backgroundColor: "#F1F3F6",
    width: "100%",
    padding: 14,
    paddingRight: 50,
    borderRadius: 10,
    fontSize: 16,
  },

  eyeIcon: {
    position: "absolute",
    right: 14,
    top: 14,
  },

  button: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 6,
  },

  buttonDisabled: {
    backgroundColor: "#9CA3AF",
  },

  buttonText: {
    textAlign: "center",
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },

  back: {
    marginTop: 16,
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
