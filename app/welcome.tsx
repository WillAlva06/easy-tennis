// app/welcome.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function WelcomeScreen() {
  // Animações
  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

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
        {/* LOGO/ÍCONE */}
        <Ionicons name="tennisball-outline" size={80} color="#6D4AFF" style={{ marginBottom: 20 }} />

        {/* TÍTULO */}
        <Text style={styles.title}>123 TESTE FUNCIONOU</Text>

        {/* SUBTÍTULO */}
        <Text style={styles.subtitle}>
          Conecte-se com jogadores, participe de torneios e acompanhe rankings
          de tênis
        </Text>

        {/* BOTÃO JOGADOR */}
        <TouchableOpacity
          style={[styles.button, styles.buttonJogador]}
          onPress={() => router.push("/auth/login")}
          activeOpacity={0.8}
        >
          <View style={styles.buttonIconContainer}>
            <Ionicons name="tennisball" size={32} color="#6D4AFF" />
          </View>
          <View style={styles.buttonContent}>
            <Text style={styles.buttonTitle}>Sou Jogador</Text>
            <Text style={styles.buttonDescription}>
              Encontre parceiros, participe de torneios e acompanhe seu ranking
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
              Loja, Professor, Academia ou Prestador de Serviços
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#27C46E" />
        </TouchableOpacity>

        {/* RODAPÉ */}
        <Text style={styles.footer}>
          Ao continuar, você concorda com nossos{" "}
          <Text style={styles.footerLink}>Termos de Uso</Text> e{" "}
          <Text style={styles.footerLink}>Política de Privacidade</Text>
        </Text>
      </Animated.View>
    </View>
  );
}

/* ==================== ESTILOS ==================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },

  content: {
    flex: 1,
    alignItems: "center",
  },

  title: {
    fontSize: 36,
    fontWeight: "800",
    color: "#333",
    marginBottom: 12,
  },

  subtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 40,
    paddingHorizontal: 10,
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

  footer: {
    fontSize: 12,
    color: "#999",
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 20,
  },

  footerLink: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
