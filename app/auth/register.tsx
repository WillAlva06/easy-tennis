import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Linking,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [loading, setLoading] = useState(false);

  // Animações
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

  async function handleRegister() {
    // Validações
    if (!email || !password || !confirmPassword) {
      Alert.alert("Erro", "Preencha todos os campos.");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Erro", "As senhas não coincidem.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Erro", "A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    if (!aceitouTermos) {
      Alert.alert(
        "Atenção",
        "Você precisa aceitar os Termos de Uso e a Política de Privacidade para continuar."
      );
      return;
    }

    setLoading(true);

    try {
      // Criar usuário no Supabase Auth COM verificação de email
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: undefined, // Não redirecionar automaticamente
        },
      });

      if (error) {
        Alert.alert("Erro", error.message);
        setLoading(false);
        return;
      }

      if (!data.user) {
        Alert.alert("Erro", "Não foi possível criar a conta.");
        setLoading(false);
        return;
      }

      setLoading(false);

      // Verificar se precisa confirmar email
      if (data.user.identities && data.user.identities.length === 0) {
        Alert.alert(
          "Email já cadastrado",
          "Este email já está em uso. Tente fazer login ou recuperar sua senha."
        );
        return;
      }

      // Sucesso - Avisar sobre confirmação de email
      Alert.alert(
        "🎾 Conta Criada!",
        "Enviamos um email de confirmação para " +
          email +
          ". Por favor, confirme seu email antes de fazer login.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/auth/login"),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Erro ao criar conta.");
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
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
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>

        {/* LOGO +TENNIS */}
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.subtitle}>
          Junte-se à comunidade de tenistas!
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="Senha (mínimo 6 caracteres)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TextInput
          style={styles.input}
          placeholder="Confirmar Senha"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />

        {/* Checkbox LGPD */}
        <TouchableOpacity
          style={styles.checkboxContainer}
          onPress={() => setAceitouTermos(!aceitouTermos)}
        >
          <Ionicons
            name={aceitouTermos ? "checkbox" : "square-outline"}
            size={24}
            color={aceitouTermos ? "#6D4AFF" : "#999"}
          />
          <Text style={styles.checkboxText}>
            Li e aceito os{" "}
            <Text
              style={styles.link}
              onPress={() => router.push("/legal/termos-de-uso")}
            >
              Termos de Uso
            </Text>{" "}
            e a{" "}
            <Text
              style={styles.link}
              onPress={() => router.push("/legal/politica-privacidade")}
            >
              Política de Privacidade
            </Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, !aceitouTermos && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={loading || !aceitouTermos}
        >
          <Text style={styles.buttonText}>
            {loading ? "Criando..." : "Criar Conta"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginTop: 20, marginBottom: 40 }}
        >
          <Text style={styles.linkBottom}>Já tem conta? Faça login</Text>
        </TouchableOpacity>
      </Animated.View>
    </ScrollView>
  );
}

/* ==================== ESTILOS ==================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },

  content: {
    alignItems: "center",
  },

  backButton: {
    position: "absolute",
    top: -20,
    left: 0,
    padding: 10,
  },

  logo: {
    width: 450,
    height: 270,
    marginBottom: -10,
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#6D4AFF",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 40,
    textAlign: "center",
  },

  input: {
    backgroundColor: "#F1F3F6",
    width: "100%",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 12,
  },

  checkboxContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 16,
    marginBottom: 16,
    width: "100%",
  },

  checkboxText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },

  link: {
    color: "#6D4AFF",
    fontWeight: "600",
    textDecorationLine: "underline",
  },

  button: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
  },

  buttonDisabled: {
    backgroundColor: "#CCC",
  },

  buttonText: {
    textAlign: "center",
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },

  linkBottom: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
