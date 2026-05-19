// app/empresa/cadastro.tsx
// CADASTRO SIMPLIFICADO DE EMPRESA
// Apenas 5 campos: tipo, nome, email, senha, confirmar senha

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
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
} from "react-native";
import { supabase } from "../../lib/supabase";


const TIPOS_EMPRESA = [
  {
    id: "loja",
    titulo: "Loja",
    icone: "storefront",
    gradient: ["#667eea", "#764ba2"] as const,
  },
  {
    id: "professor",
    titulo: "Professor",
    icone: "school",
    gradient: ["#f093fb", "#f5576c"] as const,
  },
  {
    id: "academia",
    titulo: "Academia",
    icone: "business",
    gradient: ["#4facfe", "#00f2fe"] as const,
  },
  {
    id: "servico",
    titulo: "Serviço",
    icone: "fitness",
    gradient: ["#43e97b", "#38f9d7"] as const,
  },
];

export default function CadastroEmpresaScreen() {
  const router = useRouter();
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Apenas 5 campos essenciais
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");

  async function handleCadastro() {
    // Validações
    if (!tipoSelecionado) {
      Alert.alert("Atenção", "Selecione o tipo de empresa");
      return;
    }

    if (!nome || !email || !senha || !confirmarSenha) {
      Alert.alert("Atenção", "Preencha todos os campos");
      return;
    }

    if (senha.length < 6) {
      Alert.alert("Atenção", "A senha deve ter no mínimo 6 caracteres");
      return;
    }

    if (senha !== confirmarSenha) {
      Alert.alert("Atenção", "As senhas não coincidem");
      return;
    }

    try {
      setLoading(true);

      console.log("🔐 Criando usuário no Supabase Auth...");

      // 1. Criar usuário no Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: senha,
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Erro ao criar usuário");

      console.log("✅ Usuário criado:", authData.user.id);

      // 2. Aguardar trigger criar o perfil
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // 3. Atualizar perfil com dados mínimos
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          name: nome,
          tipo_conta: "empresa",
          tipo_empresa: tipoSelecionado,
          perfil_completo: false, // ← Importante: perfil ainda não está completo
        })
        .eq("id", authData.user.id);

      if (profileError) {
        console.error("❌ Erro ao atualizar perfil:", profileError);
        throw profileError;
      }

      console.log("✅ Perfil criado com sucesso!");

      Alert.alert(
        "Conta Criada! 🎉",
        "Verifique seu email para confirmar o cadastro.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/empresa/login"),
          },
        ]
      );
    } catch (error: any) {
      console.error("❌ Erro ao criar conta:", error);
      Alert.alert("Erro", error.message || "Não foi possível criar a conta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* BOTÃO VOLTAR */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>

        {/* Título e Subtítulo */}
        <View style={styles.introSection}>
          <Text style={styles.introTitle}>Bem-vindo ao +Tennis!</Text>
          <Text style={styles.introSubtitle}>
            Crie sua conta de empresa
          </Text>
        </View>

        {/* Seleção de Tipo */}
        <View style={styles.section}>
          <Text style={styles.label}>Tipo de Empresa *</Text>
          <View style={styles.tiposGrid}>
            {TIPOS_EMPRESA.map((tipo) => (
              <TouchableOpacity
                key={tipo.id}
                onPress={() => setTipoSelecionado(tipo.id)}
                style={styles.tipoCard}
              >
                <LinearGradient
                  colors={
                    tipoSelecionado === tipo.id
                      ? tipo.gradient
                      : ["#f3f3f3", "#f0f0f0"]
                  }
                  style={styles.tipoGradient}
                >
                  <Ionicons
                    name={tipo.icone as any}
                    size={32}
                    color={tipoSelecionado === tipo.id ? "#FFF" : "#999"}
                  />
                  <Text
                    style={[
                      styles.tipoTitulo,
                      tipoSelecionado === tipo.id && styles.tipoTituloSelected,
                    ]}
                  >
                    {tipo.titulo}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Formulário Simplificado */}
        <View style={styles.section}>
          <Text style={styles.label}>Nome da Empresa *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Academia Top Tennis"
            value={nome}
            onChangeText={setNome}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Email *</Text>
          <TextInput
            style={styles.input}
            placeholder="seu@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Senha *</Text>
          <TextInput
            style={styles.input}
            placeholder="Mínimo 6 caracteres"
            value={senha}
            onChangeText={setSenha}
            secureTextEntry
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Confirmar Senha *</Text>
          <TextInput
            style={styles.input}
            placeholder="Digite a senha novamente"
            value={confirmarSenha}
            onChangeText={setConfirmarSenha}
            secureTextEntry
          />
        </View>

        {/* Botão de Cadastro */}
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleCadastro}
          disabled={loading}
        >
          <LinearGradient
            colors={["#667eea", "#764ba2"]}
            style={styles.buttonGradient}
          >
            {loading ? (
              <Text style={styles.buttonText}>Criando conta...</Text>
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                <Text style={styles.buttonText}>Criar Conta</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Aviso */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color="#6D4AFF" />
          <Text style={styles.infoText}>
            Após criar a conta, você receberá um email de confirmação. Depois de
            confirmar, você poderá completar seu perfil com endereço, telefone,
            fotos e outras informações.
          </Text>
        </View>

        {/* Link para Login */}
        <View style={styles.loginLink}>
          <Text style={styles.loginLinkText}>Já tem uma conta? </Text>
          <TouchableOpacity onPress={() => router.replace("/empresa/login")}>
            <Text style={styles.loginLinkButton}>Fazer login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollView: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  backButton: {
    position: "absolute",
    top: 70,
    left: 30,
    zIndex: 10,
    padding: 10,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  introSection: {
    marginBottom: 32,
    alignItems: "center",
  },
  introTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#6D4AFF", // ✅ Roxo
    marginTop: 80,
    marginBottom: 8,
    textAlign: "center",
  },
  introSubtitle: {
    fontSize: 14,
    color: "#666",
    lineHeight: 22,
    textAlign: "center",
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6D4AFF", // ✅ Roxo
    marginBottom: 8,
  },
  tiposGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  tipoCard: {
    width: "48%",
    aspectRatio: 1.2,
    borderRadius: 16,
    overflow: "hidden",
  },
  tipoGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  tipoTitulo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#999",
  },
  tipoTituloSelected: {
    color: "#FFF",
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
  },
  button: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 12,
    marginBottom: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
  infoBox: {
    flexDirection: "row",
    backgroundColor: "#F0EBFF",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginBottom: 20,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
  loginLink: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  loginLinkText: {
    fontSize: 14,
    color: "#666",
  },
  loginLinkButton: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
});
