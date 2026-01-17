// app/gerar-qr.tsx
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import AppHeader from "../components/AppHeader";
import BottomTabBar from "../components/BottomTabBar";
import { supabase } from "../lib/supabase";

export default function GerarQRScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [qrData, setQrData] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        router.back();
        return;
      }

      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;

      // Verificar se é Premium (verifica ambos os campos por compatibilidade)
      const isPremium = profileData.plano === "premium" || profileData.plan_type === "premium";
      
      if (!isPremium) {
        Alert.alert(
          "Recurso Premium",
          "O QR Code para ganhar XP está disponível apenas para usuários Premium.\n\nFaça upgrade para começar a ganhar XP!",
          [
            { text: "Voltar", onPress: () => router.back() },
            { text: "Ver Premium", onPress: () => router.push("/premium" as any) },
          ]
        );
        return;
      }

      setProfile(profileData);

      // Gerar dados do QR Code
      const qrPayload = JSON.stringify({
        type: "player",
        id: user.id,
        name: profileData.name || "Jogador",
        timestamp: Date.now(),
      });

      setQrData(qrPayload);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar seu perfil");
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meu QR Code" showBack={true} showNotifications={false} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meu QR Code" showBack={true} showNotifications={false} />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header com gradiente */}
        <LinearGradient
          colors={["#6D4AFF", "#9333EA"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerContent}>
            <Ionicons name="qr-code" size={48} color="#FFF" />
            <Text style={styles.headerTitle}>Meu QR Code</Text>
            <Text style={styles.headerSubtitle}>
              Mostre este QR Code para ganhar XP
            </Text>
          </View>
        </LinearGradient>

        {/* Card do QR Code */}
        <View style={styles.qrContainer}>
          <View style={styles.qrCard}>
            <View style={styles.qrWrapper}>
              {qrData ? (
                <QRCode
                  value={qrData}
                  size={250}
                  backgroundColor="#FFF"
                  color="#1F2937"
                />
              ) : (
                <View style={styles.qrPlaceholder}>
                  <Ionicons name="alert-circle" size={48} color="#9CA3AF" />
                  <Text style={styles.qrPlaceholderText}>
                    Erro ao gerar QR Code
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.playerInfo}>
              <Text style={styles.playerName}>{profile?.name || "Jogador"}</Text>
              <Text style={styles.playerSubtitle}>Jogador Premium</Text>
            </View>
          </View>
        </View>

        {/* Instruções */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📱 Como usar</Text>

          <View style={styles.instructionCard}>
            <View style={styles.instructionRow}>
              <View style={styles.instructionIcon}>
                <Ionicons name="storefront" size={24} color="#6D4AFF" />
              </View>
              <View style={styles.instructionContent}>
                <Text style={styles.instructionTitle}>Lojas e Academias</Text>
                <Text style={styles.instructionText}>
                  Mostre este QR Code e ganhe <Text style={styles.xpHighlight}>50 XP</Text>
                </Text>
              </View>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.instructionIcon}>
                <Ionicons name="school" size={24} color="#10B981" />
              </View>
              <View style={styles.instructionContent}>
                <Text style={styles.instructionTitle}>Professores e Serviços</Text>
                <Text style={styles.instructionText}>
                  Mostre este QR Code e ganhe <Text style={styles.xpHighlight}>25 XP</Text>
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Dicas */}
        <View style={styles.section}>
          <View style={styles.tipsCard}>
            <Ionicons name="bulb" size={24} color="#F59E0B" />
            <View style={styles.tipsContent}>
              <Text style={styles.tipsTitle}>💡 Dica</Text>
              <Text style={styles.tipsText}>
                Você só ganha XP se for Premium! Faça upgrade para começar a acumular pontos.
              </Text>
            </View>
          </View>
        </View>

        {/* Botão Histórico */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.historyButton}
            onPress={() => router.push("/meu-historico-qr")}
          >
            <Ionicons name="time-outline" size={24} color="#6D4AFF" />
            <Text style={styles.historyButtonText}>Ver Histórico de Validações</Text>
            <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerGradient: {
    padding: 32,
    alignItems: "center",
  },
  headerContent: {
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFF",
    marginTop: 16,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    marginTop: 8,
    textAlign: "center",
  },
  qrContainer: {
    padding: 20,
    marginTop: -40,
  },
  qrCard: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  qrWrapper: {
    padding: 20,
    backgroundColor: "#FFF",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  qrPlaceholder: {
    width: 250,
    height: 250,
    justifyContent: "center",
    alignItems: "center",
  },
  qrPlaceholderText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 12,
  },
  playerInfo: {
    marginTop: 24,
    alignItems: "center",
  },
  playerName: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
  },
  playerSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  instructionCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    gap: 20,
  },
  instructionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  instructionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  instructionContent: {
    flex: 1,
  },
  instructionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  instructionText: {
    fontSize: 14,
    color: "#6B7280",
  },
  xpHighlight: {
    fontWeight: "700",
    color: "#6D4AFF",
  },
  tipsCard: {
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    gap: 12,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  tipsContent: {
    flex: 1,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#92400E",
    marginBottom: 4,
  },
  tipsText: {
    fontSize: 14,
    color: "#78350F",
    lineHeight: 20,
  },
  historyButton: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  historyButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
});
