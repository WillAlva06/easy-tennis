// app/subscription/index.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import AppHeader from "@/components/AppHeader";

interface SubscriptionData {
  id: string;
  plan_type: string;
  plano_expira_em: string | null;
  plano_renovacao_automatica: boolean;
  created_at: string;
  updated_at: string;
  preco_sessao?: number;
}

const PLAN_BENEFITS = {
  free: [
    "Sem acesso a academias, lojas, professores e serviços",
    "Sem reserva de quadra",
    "Sem acesso aos perfis de outros atletas",
    "Sem ver o Head to Head",
    "2 convites de amistoso por mês",
    "Sem estatísticas e histórico de jogos no perfil",
    "Sem QR code para promoções",
    "Sem acesso antecipado a inscrições em torneios",
  ],
  premium: [
    "Acesso completo a academias, lojas, professores e serviços",
    "Reserva de quadra disponível",
    "Acesso aos perfis de todos os atletas",
    "Ver Head to Head com outros jogadores",
    "Convites ilimitados de amistoso",
    "Estatísticas completas e histórico de jogos no perfil",
    "QR code para promoções de academias e lojas",
    "Acesso antecipado a inscrições em torneios",
  ],
};

export default function SubscriptionPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSubscription();
  }, [user]);

  async function loadSubscription() {
    try {
      if (!user?.id) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("id, plan_type, plano_expira_em, plano_renovacao_automatica, created_at, updated_at, preco_sessao")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setSubscription(data);
    } catch (err) {
      console.error("Erro ao carregar assinatura:", err);
      Alert.alert("Erro", "Erro ao carregar informações de assinatura");
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return date.toLocaleDateString("pt-BR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const getPlanColor = () => {
    return subscription?.plan_type === "premium" ? "#6D4AFF" : "#9CA3AF";
  };

  const daysUntilExpiration = () => {
    if (!subscription?.plano_expira_em) return null;
    const expirationDate = new Date(subscription.plano_expira_em);
    const today = new Date();
    const diffTime = expirationDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const benefits = PLAN_BENEFITS[subscription?.plan_type as keyof typeof PLAN_BENEFITS] || PLAN_BENEFITS.free;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AppHeader
        title="Assinatura"
        subtitle="Gerenciar seu plano"
        showBack={true}
        showNotifications={false}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* PLAN CARD */}
        <View style={[styles.planCard, { borderLeftColor: getPlanColor() }]}>
          <View style={styles.planCardHeader}>
            <View>
              <Text style={styles.planLabel}>Plano Atual</Text>
              <Text style={[styles.planName, { color: getPlanColor() }]}>
                {subscription?.plan_type === "premium" ? "Premium" : "Gratuito"}
              </Text>
            </View>
            <View style={[styles.planBadge, { backgroundColor: getPlanColor() }]}>
              <Ionicons
                name={subscription?.plan_type === "premium" ? "tennisball" : "tennisball"}
                size={30}
                color="#FFF"
              />
            </View>
          </View>

          {subscription?.plano_expira_em && (
            <View style={styles.expirationInfo}>
              <Ionicons name="calendar" size={16} color="#6B7280" />
              <View style={styles.expirationText}>
                <Text style={styles.expirationLabel}>Expira em</Text>
                <Text style={styles.expirationDate}>
                  {formatDate(subscription.plano_expira_em)}
                </Text>
                {daysUntilExpiration() !== null && daysUntilExpiration()! > 0 && (
                  <Text style={styles.daysRemaining}>
                    {daysUntilExpiration()} dias restantes
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>

        {/* SUBSCRIPTION DETAILS */}
        <View style={styles.detailsSection}>
          <Text style={styles.sectionTitle}>Detalhes da Assinatura</Text>

          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Tipo de Plano</Text>
              <Text style={styles.detailValue}>
                {subscription?.plan_type === "premium" ? "Premium" : "Gratuito"}
              </Text>
            </View>

            {subscription?.preco_sessao && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Valor Mensal</Text>
                <Text style={styles.detailValue}>
                  R$ {subscription.preco_sessao.toFixed(2)}
                </Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Data de Início</Text>
              <Text style={styles.detailValue}>
                {formatDate(subscription?.created_at || null)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Última Atualização</Text>
              <Text style={styles.detailValue}>
                {formatDate(subscription?.updated_at || null)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Renovação Automática</Text>
              <View style={styles.renewalBadge}>
                <Ionicons
                  name={subscription?.plano_renovacao_automatica ? "checkmark-circle" : "close-circle"}
                  size={16}
                  color={subscription?.plano_renovacao_automatica ? "#10B981" : "#EF4444"}
                />
                <Text style={[
                  styles.renewalText,
                  { color: subscription?.plano_renovacao_automatica ? "#10B981" : "#EF4444" }
                ]}>
                  {subscription?.plano_renovacao_automatica ? "Ativada" : "Desativada"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* BENEFITS */}
        <View style={styles.benefitsSection}>
          <Text style={styles.sectionTitle}>Benefícios do Plano</Text>

          <View style={styles.benefitsList}>
            {benefits.map((benefit, index) => (
              <View key={index} style={styles.benefitItem}>
                <View style={styles.benefitCheckmark}>
                  <Ionicons name="checkmark" size={16} color="#6D4AFF" />
                </View>
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* UPGRADE BUTTON */}
        {subscription?.plan_type !== "premium" && (
          <TouchableOpacity
            style={styles.upgradeButton}
            onPress={() => {
              Alert.alert("Upgrade", "Redirecionando para página de upgrade...");
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="tennisball" size={18} color="#FFF" />
            <Text style={styles.upgradeButtonText}>Fazer Upgrade para Premium</Text>
          </TouchableOpacity>
        )}

        {/* CANCEL SUBSCRIPTION */}
        {subscription?.plan_type === "premium" && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => {
              Alert.alert(
                "Cancelar Assinatura",
                "Tem certeza que deseja cancelar sua assinatura Premium?",
                [
                  { text: "Não", style: "cancel" },
                  {
                    text: "Sim, Cancelar",
                    style: "destructive",
                    onPress: () => {
                      Alert.alert("Sucesso", "Sua assinatura será cancelada no final do período");
                    },
                  },
                ]
              );
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancelar Assinatura</Text>
          </TouchableOpacity>
        )}

        <View style={styles.spacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  // ============ PLAN CARD ============
  planCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 16,
    marginBottom: 24,
  },
  planCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  planLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 4,
  },
  planName: {
    fontSize: 24,
    fontWeight: "700",
  },
  planBadge: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  expirationInfo: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  expirationText: {
    flex: 1,
  },
  expirationLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 2,
  },
  expirationDate: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  daysRemaining: {
    fontSize: 11,
    fontWeight: "500",
    color: "#10B981",
    marginTop: 2,
  },
  // ============ DETAILS SECTION ============
  detailsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  detailCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  detailValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
  },
  renewalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  renewalText: {
    fontSize: 13,
    fontWeight: "600",
  },
  // ============ BENEFITS SECTION ============
  benefitsSection: {
    marginBottom: 24,
  },
  benefitsList: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  benefitItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  benefitCheckmark: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: "#EDE9FE",
    justifyContent: "center",
    alignItems: "center",
    minWidth: 24,
    minHeight: 24,
  },
  benefitText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#111827",
    flex: 1,
    lineHeight: 18,
  },
  // ============ BUTTONS ============
  upgradeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 12,
  },
  upgradeButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 12,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#EF4444",
  },
  spacer: {
    height: 40,
  },
});
