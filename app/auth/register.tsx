import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { sendWelcomeEmail } from "../../services/emailService";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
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

  // Gerar token único e seguro
  function generateConfirmationToken(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 15);
    const randomPart2 = Math.random().toString(36).substring(2, 15);
    return `${timestamp}-${randomPart}-${randomPart2}`;
  }

  async function handleRegister() {
    // Validações
    if (!name || !email || !password || !confirmPassword) {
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
      // 1. Criar usuário no Supabase Auth SEM verificação automática
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: undefined, // Desabilitar email automático
          data: {
            name: name,
            email_confirmed: false, // Marcar como não confirmado
          },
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

      // Verificar se o email já está cadastrado
      if (data.user.identities && data.user.identities.length === 0) {
        Alert.alert(
          "Email já cadastrado",
          "Este email já está em uso. Tente fazer login ou recuperar sua senha."
        );
        setLoading(false);
        return;
      }

      // 2. Gerar token de confirmação
      const confirmationToken = generateConfirmationToken();
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24); // Token válido por 24 horas

      // 3. Salvar token no banco de dados
      const { error: tokenError } = await supabase
        .from("email_confirmations")
        .insert({
          user_id: data.user.id,
          email: email,
          token: confirmationToken,
          expires_at: expiresAt.toISOString(),
          confirmed: false,
        });

      if (tokenError) {
        console.error("Erro ao salvar token:", tokenError);
        Alert.alert("Erro", "Não foi possível criar o token de confirmação.");
        setLoading(false);
        return;
      }

      console.log("✅ Token de confirmação criado:", confirmationToken);

      // 4. Enviar email de boas-vindas com token
      try {
        await sendWelcomeEmail(email, name, confirmationToken);
        console.log("✅ Email de boas-vindas enviado!");
      } catch (emailError) {
        console.error("❌ Erro ao enviar email:", emailError);
        
        // ⚠️ AVISO: Email não foi enviado
        Alert.alert(
          "Atenção",
          "Sua conta foi criada, mas não conseguimos enviar o email de confirmação.\n\nEntre em contato conosco pelo WhatsApp para ativar sua conta.",
          [
            {
              text: "OK",
              onPress: () => router.replace("../(auth)/login"),
            },
          ]
        );
        setLoading(false);
        return; // Bloqueia o fluxo se email falhar
      }

      setLoading(false);

      // 5. Sucesso - Avisar sobre confirmação de email
      Alert.alert(
        "🎾 Conta Criada!",
        "Enviamos um email de confirmação para " +
          email +
          ". Por favor, confirme seu email para ativar sua conta.",
        [
          {
            text: "OK",
            onPress: () => router.replace("../(auth)/login"),
          },
        ]
      );
    } catch (error: any) {
      console.error("Erro no cadastro:", error);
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
      {/* BOTÃO VOLTAR */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.back()}
      >
        <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fade,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* TÍTULO */}
        <Text style={styles.introTitle}>Bem-vindo ao +Tennis!</Text>
        <Text style={styles.introSubtitle}>
          Crie sua conta de jogador
        </Text>

        {/* Campo de nome */}
        <TextInput
          style={styles.input}
          placeholder="Nome completo"
          placeholderTextColor="#999"
          autoCapitalize="words"
          value={name}
          onChangeText={setName}
        />

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#999"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="Senha (mínimo 6 caracteres)"
          placeholderTextColor="#999"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TextInput
          style={styles.input}
          placeholder="Confirmar Senha"
          placeholderTextColor="#999"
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
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },

  content: {
    alignItems: "center",
    width: "100%",
  },

  backButton: {
    position: "absolute",
    top: 70,
    left: 30,
    zIndex: 10,
    padding: 10,
  },

  introTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 8,
    textAlign: "center",
    marginTop: 80,
  },

  introSubtitle: {
    fontSize: 14,
    color: "#666",
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 32,
  },

  input: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    marginBottom: 12,
    width: "100%",
  },

  checkboxContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 16,
    marginBottom: 16,
    width: "100%",
    paddingHorizontal: 0,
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
    marginTop: 12,
    marginBottom: 20,
    overflow: "hidden",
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
    textAlign: "center",
  },
});
