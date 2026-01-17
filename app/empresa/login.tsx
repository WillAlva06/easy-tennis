// app/empresa/login.tsx
// Login para empresas (academias, lojas, professores, serviços)

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function LoginEmpresaScreen() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !senha.trim()) {
      Alert.alert("Erro", "Preencha todos os campos");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });

      if (error) throw error;

      // Verificar se é empresa
      const { data: profile } = await supabase
        .from("profiles")
        .select("tipo_conta, tipo_empresa")
        .eq("id", data.user.id)
        .single();

      
      Alert.alert("DEBUG", `Tipo: ${profile?.tipo_empresa}\nConta: ${profile?.tipo_conta}`);

      if (profile?.tipo_conta !== "empresa") {
        await supabase.auth.signOut();
        Alert.alert("Erro", "Esta conta não é uma empresa");
        return;
      }

      // Redirecionar para dashboard específico
      const tiposServico = ["nutricionista", "personal_trainer", "medico", "fisioterapeuta", "psicologo"];
      
      
      if (profile.tipo_empresa === "academia") {
        router.replace("/empresa/academia/dashboard");
      } else if (profile.tipo_empresa === "loja") {
        router.replace("/empresa/loja/dashboard");
      } else if (profile.tipo_empresa === "professor") {
        router.replace("/empresa/professor/dashboard");
      } else if (profile.tipo_empresa === "servico" || tiposServico.includes(profile.tipo_empresa)) {
        router.replace("/empresa/servico/dashboard");
      } else {
        router.replace("/empresa/dashboard");
      }
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível fazer login");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Logo +Tennis */}
        <View style={styles.logoContainer}>
          <Image
            source={require("../../assets/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Formulário */}
        <View style={styles.form}>
          {/* Email */}
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* Senha */}
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.input}
              placeholder="Senha"
              placeholderTextColor="#9CA3AF"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setMostrarSenha(!mostrarSenha)}>
              <Ionicons
                name={mostrarSenha ? "eye-off-outline" : "eye-outline"}
                size={20}
                color="#9CA3AF"
              />
            </TouchableOpacity>
          </View>

          {/* Botão de Login */}
          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.loginButtonText}>
              {loading ? "Entrando..." : "Entrar"}
            </Text>
          </TouchableOpacity>

          {/* Esqueci a senha */}
          <TouchableOpacity
            style={styles.forgotPasswordButton}
            onPress={() => router.push("/auth/forgot")}
          >
            <Text style={styles.forgotPasswordText}>Esqueci minha senha</Text>
          </TouchableOpacity>

          {/* Criar conta */}
          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Não tem uma conta? </Text>
            <TouchableOpacity onPress={() => router.push("/empresa/cadastro")}>
              <Text style={styles.signupLink}>Cadastre-se</Text>
            </TouchableOpacity>
          </View>

          {/* Voltar para login normal */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/" as any)}
          >
            <Ionicons name="arrow-back" size={20} color="#6D4AFF" />
            <Text style={styles.backButtonText}>Voltar para login normal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: -20,
  },
  logo: {
    width: 450,
    height: 300,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#9CA3AF",
  },
  form: {
    width: "100%",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#1F2937",
    marginLeft: 12,
  },
  loginButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
  forgotPasswordButton: {
    alignItems: "center",
    marginTop: 16,
  },
  forgotPasswordText: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
  },
  signupText: {
    fontSize: 14,
    color: "#6B7280",
  },
  signupLink: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    gap: 8,
  },
  backButtonText: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
