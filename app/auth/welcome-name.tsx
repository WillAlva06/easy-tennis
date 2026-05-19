import { router } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function WelcomeScreen() {
  const [loading, setLoading] = useState(false);

  function handleContinue() {
    router.replace("/auth/complete-profile");
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Logo +Tennis Oficial */}
      <Image
        source={require("../../assets/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      {/* Título */}
      <Text style={styles.title}>Bem-vindo ao +Tennis!</Text>

      {/* Subtítulo */}
      <Text style={styles.subtitle}>
        A maior comunidade de tenistas do Brasil 🇧🇷
      </Text>

      {/* Lista de benefícios */}
      <View style={styles.benefitsContainer}>
        <View style={styles.benefitItem}>
          <View style={styles.iconCircle}>
            <Ionicons name="people" size={28} color="#6D4AFF" />
          </View>
          <View style={styles.benefitTextContainer}>
            <Text style={styles.benefitTitle}>Encontre Parceiros</Text>
            <Text style={styles.benefitSubtitle}>
              Conecte-se com jogadores do seu nível
            </Text>
          </View>
        </View>

        <View style={styles.benefitItem}>
          <View style={styles.iconCircle}>
            <Ionicons name="trophy" size={28} color="#FFD700" />
          </View>
          <View style={styles.benefitTextContainer}>
            <Text style={styles.benefitTitle}>Participe de Torneios</Text>
            <Text style={styles.benefitSubtitle}>
              Jogue torneios e suba no ranking
            </Text>
          </View>
        </View>

        <View style={styles.benefitItem}>
          <View style={styles.iconCircle}>
            <Ionicons name="trending-up" size={28} color="#4CAF50" />
          </View>
          <View style={styles.benefitTextContainer}>
            <Text style={styles.benefitTitle}>Ganhe XP e Evolua</Text>
            <Text style={styles.benefitSubtitle}>
              Cada partida te deixa mais forte
            </Text>
          </View>
        </View>

        <View style={styles.benefitItem}>
          <View style={styles.iconCircle}>
            <Ionicons name="stats-chart" size={28} color="#FF6B6B" />
          </View>
          <View style={styles.benefitTextContainer}>
            <Text style={styles.benefitTitle}>Acompanhe seu Progresso</Text>
            <Text style={styles.benefitSubtitle}>
              Sistema de ranking ELO personalizado
            </Text>
          </View>
        </View>
      </View>

      {/* Botão continuar */}
      <TouchableOpacity
        style={styles.button}
        onPress={handleContinue}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Carregando..." : "Completar Perfil"}
        </Text>
        <Ionicons name="arrow-forward" size={20} color="#FFF" style={styles.buttonIcon} />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: "center",
  },
  logo: {
    width: 280,
    height: 160,
    marginBottom: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    color: "#666",
    textAlign: "center",
    marginBottom: 48,
    lineHeight: 24,
  },
  benefitsContainer: {
    width: "100%",
    marginBottom: 40,
  },
  benefitItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  benefitTextContainer: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 4,
  },
  benefitSubtitle: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
  button: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginBottom: 20,
  },
  buttonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
    marginRight: 8,
  },
  buttonIcon: {
    marginLeft: 4,
  },
});
