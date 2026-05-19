import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
  Alert,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { BiometricService } from "../../services/biometricService";
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

export default function LoginEmpresaScreen() {
  const [showWelcome, setShowWelcome] = useState(false); // ✅ Ir direto para login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricType, setBiometricType] = useState('Biometria');
  const [biometricPromptShown, setBiometricPromptShown] = useState(false);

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

    checkBiometric();
  }, []);

  // ✅ NOVO: Verificar biometria para empresas também - APENAS NA PRIMEIRA VEZ
  useEffect(() => {
    async function checkAndShowBiometric() {
      const { data } = await supabase.auth.getSession();
      
      if (data.session) {
        console.log('✅ Sessão ativa encontrada, pulando modal de biometria');
        return;
      }
      
      // Só mostrar modal se biometria está habilitada
      if (biometricEnabled) {
        setTimeout(() => {
          setBiometricPromptShown(true);
        }, 500);
      }
    }
    
    checkAndShowBiometric();
  }, []); // ✅ CORRIGIDO: Array vazio para executar apenas uma vez

  async function checkBiometric() {
    const available = await BiometricService.isAvailable();
    const enabled = await BiometricService.isEnabled();
    const type = await BiometricService.getBiometricType();
    
    console.log('🔐 Biometria:', { available, enabled, type });
    
    setBiometricAvailable(available);
    setBiometricEnabled(enabled);
    setBiometricType(type);
  }

  // ✅ NOVO: Mostrar modal de biometria
  async function showBiometricPrompt() {
    setBiometricPromptShown(true);
  }

  // ✅ NOVO: Modal de biometria para empresas (mesmo design do jogador)
  const BiometricModal = () => (
    <Modal
      visible={biometricPromptShown}
      transparent
      animationType="fade"
      onRequestClose={() => {
        setBiometricPromptShown(false);
      }}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Ícone */}
          <View style={styles.modalIconContainer}>
            <Ionicons name="log-in-outline" size={48} color="#6D4AFF" />
          </View>

          <Text style={styles.modalTitle}>
            {`Entrar com ${biometricType}?`}
          </Text>

          <Text style={styles.modalSubtitle}>
            {`Você pode fazer login rapidamente usando ${biometricType}`}
          </Text>

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={styles.modalButtonNo}
              onPress={() => {
                setBiometricPromptShown(false);
              }}
            >
              <Text style={styles.modalButtonNoText}>Usar Email/Senha</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalButtonYes}
              onPress={async () => {
                setBiometricPromptShown(false);
                await handleBiometricLogin();
              }}
            >
              <Text style={styles.modalButtonYesText}>{`Usar ${biometricType}`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // ✅ NOVO: Login com biometria para empresas
  async function handleBiometricLogin() {
    setLoading(true);
    
    try {
      console.log('🔐 Tentando login com biometria...');
      
      const tokens = await BiometricService.authenticate();
      
      if (!tokens) {
        console.log('⚠️ Biometria cancelada pelo usuário');
        setLoading(false);
        return;
      }
      
      console.log('✅ Biometria autenticada!');
      // ✅ AuthContext vai redirecionar automaticamente via SIGNED_IN
      // Não chamar setSession() aqui — já foi feito em BiometricService.authenticate()
      
    } catch (error) {
      console.error('❌ Erro no login biométrico:', error);
      Alert.alert('Erro', 'Não foi possível fazer login com biometria.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert("Erro", "Preencha email e senha.");
      return;
    }

    setLoading(true);

    try {
      // 1. Fazer login no Supabase Auth
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        Alert.alert("Erro", "Erro ao entrar: " + error.message);
        setLoading(false);
        return;
      }

      if (data.user && !data.user.email_confirmed_at) {
        Alert.alert(
          "Email não verificado",
          "Por favor, verifique sua caixa de entrada e clique no link de confirmação."
        );
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }

      // 2. ✅ CORRIGIDO: Buscar perfil IMEDIATAMENTE antes do AuthContext
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("tipo_conta")
        .eq("id", data.user.id)
        .single();

      // ✅ VERIFICAR SE É EMPRESA ANTES DE CONTINUAR
      if (profileError || !profile) {
        console.error("❌ Erro ao buscar perfil:", profileError);
        Alert.alert("Erro", "Perfil não encontrado");
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }

      // ✅ BLOQUEAR SE NÃO FOR EMPRESA (ANTES DO AUTHCONTEXT CARREGAR)
      if (profile.tipo_conta !== "empresa") {
        console.error("❌ Tentativa de login com conta de jogador!");
        // ✅ FAZER LOGOUT IMEDIATAMENTE
        await supabase.auth.signOut();
        setLoading(false);
        Alert.alert(
          "Erro",
          "Esta conta não é uma empresa. Use o login de jogador.",
          [{ text: "OK" }]
        );
        return;
      }

      // ✅ NOVO: Se biometria estava habilitada, habilitar novamente
      if (biometricEnabled) {
        console.log('🔄 Biometria já habilitada...');
        // ✅ CORRIGIDO: BiometricService.enable() não aceita argumentos
        // Os tokens já foram salvos na sessão anterior
      }

      // ✅ NOVO: Oferecer habilitar biometria
      if (biometricAvailable && !biometricEnabled) {
        Alert.alert(
          'Login com Biometria',
          `Deseja habilitar login rápido com ${biometricType}?`,
          [
            { text: 'Agora não', style: 'cancel' },
            {
              text: 'Sim',
              onPress: async () => {
                // ✅ CORRIGIDO: BiometricService.enable() não aceita argumentos
                const success = await BiometricService.enable();
                if (success) {
                  Alert.alert('Sucesso', `${biometricType} habilitado com sucesso!`);
                  setBiometricEnabled(true);
                  await checkBiometric();
                } else {
                  Alert.alert('Erro', 'Não foi possível habilitar a biometria.');
                }
              },
            },
          ]
        );
      }

      setLoading(false);

      // 3. Login bem-sucedido! O AuthContext vai redirecionar automaticamente
      console.log("✅ Login bem-sucedido - Empresa confirmada!");
      
    } catch (error: any) {
      console.error("❌ Erro no login:", error);
      Alert.alert("Erro", error.message || "Erro ao fazer login");
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'easytennis://', // ← Abre o app direto
        },
      });

      if (error) throw error;

      if (data?.url) {
        await WebBrowser.openAuthSessionAsync(data.url, 'easytennis://');
      }
    } catch (error: any) {
      Alert.alert('Erro', error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleLogin() {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'apple',
        options: {
          redirectTo: 'easytennis://', // ← Abre o app direto
        },
      });

      if (error) throw error;

      if (data?.url) {
        await WebBrowser.openAuthSessionAsync(data.url, 'easytennis://');
      }
    } catch (error: any) {
      Alert.alert('Erro', error.message);
    } finally {
      setLoading(false);
    }
  }

  // ========== TELA DE LOGIN ==========
  return (
    <View style={styles.container}>
      <BiometricModal />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fade,
            transform: [{ translateY }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace("/")}
        >
          <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>

        <Image
          source={require("../../assets/logo.png")}
          style={styles.logoLogin}
          resizeMode="contain"
        />

        <Text style={styles.subtitle}>Faça login na sua empresa</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#999"
          value={email}
          onChangeText={setEmail}
          editable={!loading}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <TextInput
          style={styles.input}
          placeholder="Senha"
          placeholderTextColor="#999"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          editable={!loading}
          autoCapitalize="none"
        />

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.loginButton]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>
              {loading ? "Entrando..." : "Entrar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.signupButton]}
            onPress={() => router.push("/auth/register")}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={[styles.actionButtonText, { color: "#6D4AFF" }]}>
              Criar conta
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.socialTitle}>Ou entre com</Text>

        <View style={styles.socialIcons}>
          <TouchableOpacity
            style={styles.socialIcon}
            onPress={handleGoogleLogin}
            disabled={loading}
          >
            <Ionicons name="logo-google" size={24} color="#DB4437" />
          </TouchableOpacity>

          {Platform.OS === "ios" && (
            <TouchableOpacity
              style={styles.socialIcon}
              onPress={handleAppleLogin}
              disabled={loading}
            >
              <Ionicons name="logo-apple" size={24} color="#000" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity onPress={() => router.push("/auth/forgot-password")}>
          <Text style={styles.link}>Esqueceu a senha?</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backToPlayerButton}
          onPress={() => router.replace("/")}
        >
          <Ionicons name="chevron-back" size={18} color="#6D4AFF" />
          <Text style={styles.backToPlayerText}>Voltar para login de jogador</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  content: {
    width: "100%",
    alignItems: "center",
  },

  backButton: {
    position: "absolute",
    top: 100,
    left: 30,
    zIndex: 10,
  },

  logoLogin: {
    width: 450,
    height: 270,
    marginBottom: -10,
  },

  subtitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
    lineHeight: 22,
  },

  input: {
    backgroundColor: "#F1F3F6",
    width: "100%",
    padding: 12,
    borderRadius: 10,
    fontSize: 15,
    marginBottom: 10,
  },

  buttonRow: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginTop: 15,
  },

  actionButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: "center",
  },

  loginButton: {
    backgroundColor: "#6D4AFF",
  },

  signupButton: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "#6D4AFF",
  },

  actionButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },

  link: {
    color: "#6D4AFF",
    fontWeight: "600",
    fontSize: 13,
    marginTop: 25,
  },

  socialTitle: {
    fontSize: 14,
    color: "#999",
    marginTop: 24,
    marginBottom: 12,
  },

  socialIcons: {
    flexDirection: "row",
    gap: 16,
  },

  socialIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  backToPlayerButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    padding: 10,
  },

  backToPlayerText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },

  // ===== MODAL ESTILO LIVELO (PADRONIZADO COM JOGADOR) =====
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  modalCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 32,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F5F0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111',
    textAlign: 'center',
    marginBottom: 10,
  },
  modalSubtitle: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  modalButtons: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  modalButtonNo: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#6D4AFF',
  },
  modalButtonNoText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6D4AFF',
    textAlign: 'center',
  },
  modalButtonYes: {
    flex: 1.2,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6D4AFF',
  },
  modalButtonYesText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF',
    textAlign: 'center',
  },
});
