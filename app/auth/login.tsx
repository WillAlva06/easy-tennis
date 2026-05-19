// app/auth/login.tsx
// ✅ Fluxo estilo Livelo:
// - Ao abrir a tela de login com biometria habilitada, mostra modal "Sua sessão expirou"
// - Clicar em "Sim" dispara o Face ID automaticamente
// - Clicar em "Não" vai para email/senha
// - Primeiro acesso (sem biometria): vai direto para email/senha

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
  ActivityIndicator,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { BiometricService } from "../../services/biometricService";
import { PushNotificationService } from "../../services/pushNotificationService";
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

async function registerExpoPushToken(userId: string) {
  try {
    const token = await PushNotificationService.registerForPushNotifications();
    if (token) {
      await PushNotificationService.savePushToken(userId, token);
    }
  } catch (_) {}
}

type Screen = 'welcome' | 'login';

export default function LoginScreen() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricType, setBiometricType] = useState('Biometria');

  // Modal estilo Livelo
  const [showSessionModal, setShowSessionModal] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();
    checkBiometricAndShowModal();
  }, []);

  async function checkBiometricAndShowModal() {
    const available = await BiometricService.isAvailable();
    const enabled = await BiometricService.isEnabled();
    const type = await BiometricService.getBiometricType();
    setBiometricAvailable(available);
    setBiometricEnabled(enabled);
    setBiometricType(type);

    // Se biometria habilitada, mostra modal automaticamente ao abrir a tela
    if (available && enabled) {
      setShowSessionModal(true);
    }
  }

  // Chamado ao clicar "Sim" no modal — dispara Face ID automaticamente
  async function handleBiometricFromModal() {
    setShowSessionModal(false);
    setLoading(true);
    try {
      const tokens = await BiometricService.authenticate();

      if (!tokens) {
        // Cancelou ou falhou → vai para email/senha
        setLoading(false);
        setScreen('login');
        return;
      }

      // ✅ AJUSTE 1: Aguardar um pouco para a sessão ser aplicada
      await new Promise(resolve => setTimeout(resolve, 500));

      // Sessão já aplicada pelo authenticate()
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        // ✅ AJUSTE 2: Adicionar setLoading(false)
        setLoading(false);
        setScreen('login');
        return;
      }

      const userId = sessionData.session.user.id;
      registerExpoPushToken(userId);

      // Buscar perfil para redirecionar
      const { data: profileData } = await supabase
        .from('profiles')
        .select('tipo_conta, tipo_empresa, perfil_completo')
        .eq('id', userId)
        .single();

      if (!profileData) {
        // ✅ AJUSTE 3: Adicionar setLoading(false)
        setLoading(false);
        setScreen('login');
        return;
      }

      const { tipo_conta, tipo_empresa, perfil_completo } = profileData;

      if (tipo_conta === 'empresa') {
        const dashboards: Record<string, string> = {
          academia: '/empresa/academia/dashboard',
          loja: '/empresa/loja/dashboard',
          professor: '/empresa/professor/dashboard',
          servico: '/empresa/servico/dashboard',
          quadra: '/empresa/quadra/dashboard',
          torneio: '/empresa/torneio/dashboard',
        };
        router.replace((dashboards[tipo_empresa] || '/empresa/dashboard') as any);
        return;
      }

      if (!perfil_completo) {
        router.replace('/auth/welcome-name' as any);
        return;
      }

      router.replace('/(tabs)/menu' as any);

    } catch (error: any) {
      const msg = error.message || '';
      if (
        msg.includes('session missing') ||
        msg.includes('expired') ||
        msg.includes('invalid') ||
        msg.includes('Refresh Token Not Found') ||
        msg.includes('Invalid Refresh Token')
      ) {
        await BiometricService.disable();
        setBiometricEnabled(false);
        // ✅ AJUSTE 4: Adicionar setLoading(false)
        setLoading(false);
        setScreen('login');
      } else {
        Alert.alert('Erro', msg || 'Não foi possível fazer login com biometria.');
        // ✅ AJUSTE 5: Adicionar setLoading(false)
        setLoading(false);
        setScreen('login');
      }
    } finally {
      setLoading(false);
    }
  }

  // Chamado ao clicar em "Sou Jogador" (sem modal ativo)
  async function handleJogadorPress() {
    if (biometricEnabled) {
      // Mostra modal estilo Livelo
      setShowSessionModal(true);
      return;
    }
    setScreen('login');
  }

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert("Erro", "Preencha email e senha.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        Alert.alert("Erro ao entrar", "Email ou senha incorretos.");
      } else if (error.message.includes('Email not confirmed')) {
        Alert.alert("Email não confirmado", "Verifique sua caixa de entrada e clique no link de confirmação.");
      } else {
        Alert.alert("Erro", error.message);
      }
      return;
    }

    if (data.user && !data.user.email_confirmed_at) {
      Alert.alert("Email não verificado", "Verifique sua caixa de entrada e clique no link de confirmação.");
      await supabase.auth.signOut();
      return;
    }

    if (data.session) {
      await registerExpoPushToken(data.session.user.id);

      if (biometricAvailable && !biometricEnabled) {
        Alert.alert(
          `Habilitar ${biometricType}?`,
          `Nas próximas vezes, entre com ${biometricType} sem digitar senha.`,
          [
            { text: 'Agora não', style: 'cancel' },
            {
              text: 'Habilitar',
              onPress: async () => {
                const success = await BiometricService.enable();
                if (success) setBiometricEnabled(true);
              },
            },
          ]
        );
      } else if (biometricEnabled) {
        await BiometricService.updateTokens(
          data.session.access_token,
          data.session.refresh_token
        );
      }
    }
  }

  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: 'easytennis://' },
      });
      if (error) throw error;
      if (data?.url) {
        await WebBrowser.openAuthSessionAsync(data.url, 'easytennis://');
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          await registerExpoPushToken(sessionData.session.user.id);
        }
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
        options: { redirectTo: 'easytennis://' },
      });
      if (error) throw error;
      if (data?.url) {
        await WebBrowser.openAuthSessionAsync(data.url, 'easytennis://');
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          await registerExpoPushToken(sessionData.session.user.id);
        }
      }
    } catch (error: any) {
      Alert.alert('Erro', error.message);
    } finally {
      setLoading(false);
    }
  }

  // ========== MODAL ESTILO LIVELO ==========
  const SessionExpiredModal = () => (
    <Modal
      visible={showSessionModal}
      transparent
      animationType="fade"
      onRequestClose={() => {
        setShowSessionModal(false);
        setScreen('login');
      }}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Ícone */}
          <View style={styles.modalIconContainer}>
            <Ionicons name="log-in-outline" size={48} color="#6D4AFF" />
          </View>

          <Text style={styles.modalTitle}>
            {biometricEnabled ? `Entrar com ${biometricType}` : 'Fazer login'}
          </Text>

          <Text style={styles.modalSubtitle}>
            {biometricEnabled
              ? `Quer acessar o app com ${biometricType}?`
              : 'Quer fazer login novamente?'}
          </Text>

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={styles.modalButtonNo}
              onPress={() => {
                setShowSessionModal(false);
                setScreen('login');
              }}
            >
              <Text style={styles.modalButtonNoText}>Não</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalButtonYes}
              onPress={handleBiometricFromModal}
            >
              <Text style={styles.modalButtonYesText}>Sim</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // ========== TELA DE BOAS-VINDAS ==========
  if (screen === 'welcome') {
    return (
      <View style={styles.container}>
        <SessionExpiredModal />

        <Animated.View
          style={[styles.welcomeContent, { opacity: fade, transform: [{ translateY }] }]}
        >
          <Image
            source={require("../../assets/logo.png")}
            style={styles.logoWelcome}
            resizeMode="contain"
          />

          <Text style={styles.subtitle}>
            Conecte-se com jogadores e empresas
          </Text>

          {/* Botão Jogador */}
          <TouchableOpacity
            style={[styles.button, styles.buttonJogador]}
            onPress={handleJogadorPress}
            disabled={loading}
            activeOpacity={0.8}
          >
            <View style={styles.buttonIconContainer}>
              {loading ? (
                <ActivityIndicator size="small" color="#6D4AFF" />
              ) : (
                <Ionicons name="tennisball" size={32} color="#6D4AFF" />
              )}
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>
                {loading ? 'Autenticando...' : 'Sou Jogador'}
              </Text>
              <Text style={styles.buttonDescription}>
                {biometricEnabled
                  ? `Acesso com ${biometricType} ou email/senha`
                  : 'Encontre parceiros, ganhe pontos e participe de torneios e rankings'}
              </Text>
            </View>
            {!loading && <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />}
          </TouchableOpacity>

          {/* Botão Empresa */}
          <TouchableOpacity
            style={[styles.button, styles.buttonEmpresa]}
            onPress={() => router.push("/empresa/login")}
            activeOpacity={0.8}
          >
            <View style={[styles.buttonIconContainer, styles.buttonIconContainerEmpresa]}>
              <Ionicons name="business" size={32} color="#27C46E" />
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>Sou Empresa</Text>
              <Text style={styles.buttonDescription}>
                Gerencie sua academia, loja, seus alunos e pacientes
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#27C46E" />
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  // ========== TELA DE LOGIN (email/senha) ==========
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => {
          setScreen('welcome');
          setEmail("");
          setPassword("");
        }}
      >
        <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
      </TouchableOpacity>

      <Animated.View
        style={[styles.loginContent, { opacity: fade, transform: [{ translateY }] }]}
      >
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logoLogin}
          resizeMode="contain"
        />

        <Text style={styles.subtitle}>Faça login na sua conta</Text>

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
  welcomeContent: {
    width: "100%",
    alignItems: "center",
  },
  loginContent: {
    width: "100%",
    alignItems: "center",
  },
  backButton: {
    position: "absolute",
    top: 100,
    left: 40,
    zIndex: 10,
  },
  logoWelcome: {
    width: 500,
    height: 300,
    marginBottom: -20,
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
  button: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    width: "100%",
    borderWidth: 2,
    backgroundColor: "#FFF",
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
  buttonIconContainerEmpresa: {
    backgroundColor: "#E8F8F3",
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
    padding: 12,
    borderRadius: 10,
    fontSize: 15,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginTop: 10,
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
    marginTop: 16,
  },
  socialTitle: {
    fontSize: 14,
    color: "#999",
    marginTop: 40,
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
  // ===== MODAL ESTILO LIVELO =====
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
    borderRadius: 50,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#6D4AFF',
  },
  modalButtonNoText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6D4AFF',
  },
  modalButtonYes: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: 'center',
    backgroundColor: '#6D4AFF',
  },
  modalButtonYesText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
});
