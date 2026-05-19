// app/planos/index.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type PlanFeature = {
  name: string;
  free: boolean | string;
  premium: boolean | string;
};

const FEATURES: PlanFeature[] = [
  { name: "Registrar partidas", free: true, premium: true },
  { name: "Ver estatísticas completas", free: false, premium: true },
  { name: "Participar de rankings", free: false, premium: true },
  { name: "Ver chaves de torneios", free: false, premium: true },
  { name: "Marcar adversários free", free: false, premium: true },
  { name: "Acessar lojas parceiras", free: false, premium: true },
  { name: "Acessar professores", free: false, premium: true },
  { name: "Acessar academias", free: false, premium: true },
  { name: "Acessar serviços", free: false, premium: true },
  { name: "Descontos com QR Code", free: false, premium: "Até 20%" },
  { name: "Suporte prioritário", free: false, premium: true },
];

export default function PlanosScreen() {
  const router = useRouter();
  const { planoInfo, isPremium, refreshPlano } = usePlano();
  const [loading, setLoading] = useState(false);

  async function handleUpgrade() {
    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // Simular upgrade (sem pagamento real)
      const { error } = await supabase
        .from("profiles")
        .update({ plan_type: "premium" })
        .eq("id", user.id);

      if (error) {
        Alert.alert("Erro", "Não foi possível fazer o upgrade");
        return;
      }

      // Recarregar dados do plano
      await refreshPlano();

      Alert.alert(
        "🎉 Upgrade Realizado!",
        "Agora você é Premium! Aproveite todos os benefícios.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro ao fazer o upgrade");
    } finally {
      setLoading(false);
    }
  }

  async function handleDowngrade() {
    Alert.alert(
      "Cancelar Premium",
      "Tem certeza que deseja voltar para o plano Free? Você perderá acesso a todos os benefícios Premium.",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true);

              const {
                data: { user },
              } = await supabase.auth.getUser();

              if (!user) return;

              const { error } = await supabase
                .from("profiles")
                .update({ plan_type: "free" })
                .eq("id", user.id);

              if (error) {
                Alert.alert("Erro", "Não foi possível cancelar o plano");
                return;
              }

              await refreshPlano();

              Alert.alert("Plano Cancelado", "Você voltou para o plano Free.", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (err) {
              Alert.alert("Erro", "Ocorreu um erro ao cancelar o plano");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }

  function renderFeature(feature: PlanFeature) {
    return (
      <View key={feature.name} style={styles.featureRow}>
        <Text style={styles.featureName}>{feature.name}</Text>
        <View style={styles.featureValues}>
          <View style={styles.featureValue}>
            {feature.free === true ? (
              <Ionicons name="checkmark-circle" size={20} color="#27C46E" />
            ) : feature.free === false ? (
              <Ionicons name="close-circle" size={20} color="#CCC" />
            ) : (
              <Text style={styles.featureText}>{feature.free}</Text>
            )}
          </View>
          <View style={styles.featureValue}>
            {feature.premium === true ? (
              <Ionicons name="checkmark-circle" size={20} color="#7D3CFF" />
            ) : feature.premium === false ? (
              <Ionicons name="close-circle" size={20} color="#CCC" />
            ) : (
              <Text style={styles.featureText}>{feature.premium}</Text>
            )}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Planos" subtitle="Escolha o melhor para você" showBack />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Plano Atual */}
        <View style={styles.currentPlanCard}>
          <View style={styles.currentPlanHeader}>
            <Ionicons
              name={isPremium ? "star" : "person"}
              size={32}
              color={isPremium ? "#FFD700" : "#999"}
            />
            <View style={styles.currentPlanInfo}>
              <Text style={styles.currentPlanLabel}>Plano Atual</Text>
              <Text style={styles.currentPlanName}>
                {isPremium ? "Premium" : "Free"}
              </Text>
            </View>
          </View>
          {isPremium && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleDowngrade}
              disabled={loading}
            >
              <Text style={styles.cancelButtonText}>Cancelar Premium</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Comparação de Planos */}
        <View style={styles.comparisonCard}>
          {/* Header */}
          <View style={styles.comparisonHeader}>
            <Text style={styles.comparisonTitle}>Comparação de Planos</Text>
            <View style={styles.planHeaders}>
              <View style={styles.planHeader}>
                <Ionicons name="person" size={20} color="#999" />
                <Text style={styles.planHeaderText}>Free</Text>
              </View>
              <View style={styles.planHeader}>
                <Ionicons name="star" size={20} color="#7D3CFF" />
                <Text style={[styles.planHeaderText, styles.premiumText]}>
                  Premium
                </Text>
              </View>
            </View>
          </View>

          {/* Features */}
          <View style={styles.featuresContainer}>
            {FEATURES.map((feature) => renderFeature(feature))}
          </View>
        </View>

        {/* Botão de Upgrade */}
        {!isPremium && (
          <TouchableOpacity
            style={styles.upgradeButton}
            onPress={handleUpgrade}
            disabled={loading}
          >
            <Ionicons name="star" size={24} color="#FFF" />
            <Text style={styles.upgradeButtonText}>
              {loading ? "Processando..." : "Fazer Upgrade para Premium"}
            </Text>
          </TouchableOpacity>
        )}

        {/* Informações */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#7D3CFF" />
          <Text style={styles.infoText}>
            {isPremium
              ? "Você tem acesso a todos os recursos Premium! Aproveite descontos exclusivos, estatísticas completas e muito mais."
              : "Upgrade para Premium e desbloqueie todos os recursos do +Tennis! Descontos em lojas, acesso a professores, estatísticas completas e muito mais."}
          </Text>
        </View>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  currentPlanCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  currentPlanHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  currentPlanInfo: {
    flex: 1,
  },
  currentPlanLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  currentPlanName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
  },
  cancelButton: {
    backgroundColor: "#FF6B6B",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  comparisonCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    overflow: "hidden",
    marginBottom: 24,
  },
  comparisonHeader: {
    backgroundColor: "#F8F9FA",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  comparisonTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  planHeaders: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  planHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  planHeaderText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  premiumText: {
    color: "#7D3CFF",
  },
  featuresContainer: {
    padding: 20,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  featureName: {
    fontSize: 14,
    color: "#333",
    flex: 1,
  },
  featureValues: {
    flexDirection: "row",
    gap: 40,
  },
  featureValue: {
    width: 60,
    alignItems: "center",
  },
  featureText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  upgradeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    paddingVertical: 18,
    borderRadius: 16,
    gap: 12,
    marginBottom: 24,
    shadowColor: "#7D3CFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  upgradeButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
  infoCard: {
    flexDirection: "row",
    backgroundColor: "#F5F0FF",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
});
