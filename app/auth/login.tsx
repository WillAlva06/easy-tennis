import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function LoginScreen() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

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
  }, []);

  async function handleLogin() {
    if (!email || !password) {
      alert("Preencha email e senha.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      alert("Erro ao entrar: " + error.message);
      return;
    }

    // Verificar se o email foi confirmado
    if (data.user && !data.user.email_confirmed_at) {
      alert(
        "Email nao verificado. Por favor, verifique sua caixa de entrada e clique no link de confirmacao."
      );
      await supabase.auth.signOut();
      return;
    }

    router.replace("/(tabs)/profile");
  }

  // ========== TELA DE BOAS-VINDAS ==========
  if (showWelcome) {
    return (
      <View style={styles.container}>
        <Animated.View
          style={[
            styles.welcomeContent,
            { opacity: fade, transform: [{ translateY }] },
          ]}
        >
          {/* LOGO +TENNIS EM ALTA RESOLUÇÃO */}
          <Image
            source={require("../../assets/logo.png")}
            style={styles.logoWelcome}
            resizeMode="contain"
          />

          <Text style={styles.subtitle}>
            Conecte-se com jogadores, participe de torneios e acompanhe rankings
          </Text>

          {/* BOTÃO JOGADOR */}
          <TouchableOpacity
            style={[styles.button, styles.buttonJogador]}
            onPress={() => setShowWelcome(false)}
            activeOpacity={0.8}
          >
            <View style={styles.buttonIconContainer}>
              <Ionicons name="tennisball" size={32} color="#6D4AFF" />
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>Sou Jogador</Text>
              <Text style={styles.buttonDescription}>
                Encontre parceiros e participe de torneios
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
          </TouchableOpacity>

          {/* BOTÃO EMPRESA */}
          <TouchableOpacity
            style={[styles.button, styles.buttonEmpresa]}
            onPress={() => router.push("/empresa/login")}
            activeOpacity={0.8}
          >
            <View style={styles.buttonIconContainer}>
              <Ionicons name="briefcase" size={32} color="#27C46E" />
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>Sou Empresa</Text>
              <Text style={styles.buttonDescription}>
                Loja, Professor, Academia ou Serviço
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#27C46E" />
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  // ========== TELA DE LOGIN (ORIGINAL) ==========
  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fade,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* BOTÃO VOLTAR */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setShowWelcome(true)}
        >
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>

        {/* LOGO +TENNIS EM ALTA RESOLUÇÃO */}
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logoLogin}
          resizeMode="contain"
        />

        <Text style={styles.subtitle}>
          Encontre lojas, professores, torneios, marque amistosos e muito mais.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="Senha"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={styles.loginButton}
          onPress={handleLogin}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Entrando..." : "Entrar"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/auth/forgot-password")}
          style={{ marginTop: 14 }}
        >
          <Text style={styles.link}>Esqueci minha senha</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/auth/register")}
          style={{ marginTop: 14 }}
        >
          <Text style={styles.link2}>Criar conta</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

/* ==================== ESTILOS ==================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  content: {
    alignItems: "center",
  },

  welcomeContent: {
    alignItems: "center",
  },

  backButton: {
    position: "absolute",
    top: -70,
    left: 0,
    padding: 10,
  },

  // LOGO TELA DE BOAS-VINDAS (500x300)
  logoWelcome: {
    width: 500,
    height: 300,
    marginBottom: -20,
  },

  // LOGO TELA DE LOGIN (450x270)
  logoLogin: {
    width: 450,
    height: 270,
    marginBottom: -10,
  },

  subtitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 24,
    marginTop: 0,
    textAlign: "center",
    lineHeight: 20,
  },

  button: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    width: "100%",
    borderWidth: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },

  buttonJogador: {
    borderColor: "#6D4AFF",
  },

  buttonEmpresa: {
    borderColor: "#27C46E",
  },

  buttonIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F5F0FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  buttonContent: {
    flex: 1,
  },

  buttonTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },

  buttonDescription: {
    fontSize: 13,
    color: "#666",
    lineHeight: 18,
  },

  input: {
    backgroundColor: "#F1F3F6",
    width: "100%",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 12,
  },

  loginButton: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
  },

  buttonText: {
    textAlign: "center",
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },

  link: {
    color: "#6D4AFF",
    fontWeight: "600",
    marginTop: 4,
  },

  link2: {
    color: "#444",
    fontWeight: "600",
    marginTop: 2,
  },
});
