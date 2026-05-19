import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Alert,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  ScrollView,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

const { width, height } = Dimensions.get("window");

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  feature?: string;
}

type PlanPeriod = "monthly" | "yearly";

const PRICING = {
  monthly: 1.90,
  yearly: 199.00,
};

const COMPARISON_FEATURES = [
  ["3 promoções por mês", true, false],
  ["15 promoções por mês", false, true],
  ["2 produtos em destaque", true, false],
  ["10 produtos em destaque", false, true],
  ["Sem destaque na lista", true, false],
  ["Destaque na lista de lojas", false, true],
  ["Sem suporte prioritário", true, false],
  ["Suporte prioritário 24/7", false, true],
];

export default function UpgradeModalLoja({
  visible,
  onClose,
  feature,
}: UpgradeModalProps) {
  const [processingPayment, setProcessingPayment] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<PlanPeriod>("monthly");
  const { user } = useAuth();

  const appState = useRef<AppStateStatus>(AppState.currentState);
  const paymentInProgress = useRef(false);

  // Listener para quando o app voltar ao foco
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (
          appState.current.match(/inactive|background/) &&
          nextAppState === "active" &&
          paymentInProgress.current
        ) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          paymentInProgress.current = false;
          onClose();
          Alert.alert(
            "🎉 Bem-vindo ao Premium!",
            "Seu plano foi ativado com sucesso!",
            [{ text: "Começar a Usar" }]
          );
        }
        appState.current = nextAppState;
      }
    );

    return () => {
      subscription.remove();
    };
  }, [onClose]);

  async function handleSubscribe() {
    if (!user) {
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    try {
      setProcessingPayment(true);
      paymentInProgress.current = true;

      const valor = selectedPeriod === "monthly" ? PRICING.monthly : PRICING.yearly;
      const tipo = selectedPeriod === "monthly" ? "loja" : "loja_anual";

      const { data, error } = await supabase.functions.invoke("create-payment", {
        body: {
          usuario_id: user.id,
          tipo: tipo,
          quantidade: 1,
          valor: valor,
          descricao: `Upgrade para ${selectedPeriod === "monthly" ? "Premium Mensal" : "Premium Anual"}`,
        },
      });

      if (error) {
        throw new Error(error.message || "Erro ao criar pagamento");
      }

      if (!data?.payment_url) {
        throw new Error("URL de pagamento não recebida");
      }

      const canOpen = await Linking.canOpenURL(data.payment_url);
      if (canOpen) {
        await Linking.openURL(data.payment_url);
      } else {
        throw new Error("Não foi possível abrir o link de pagamento");
      }
    } catch (error) {
      paymentInProgress.current = false;
      setProcessingPayment(false);
      Alert.alert(
        "Erro ao processar",
        error instanceof Error ? error.message : "Erro desconhecido"
      );
    }
  }

  const economiaPercentual = Math.round(
    ((PRICING.monthly * 12 - PRICING.yearly) / (PRICING.monthly * 12)) * 100
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <LinearGradient
            colors={["#6D4AFF", "#8B5CF6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Upgrade para Premium</Text>
              <Text style={styles.headerSubtitle}>
                Desbloqueie todo o potencial da sua loja
              </Text>
            </View>
          </LinearGradient>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Toggle Mensal/Anual */}
            <View style={styles.periodToggle}>
              <TouchableOpacity
                style={[
                  styles.periodBtn,
                  selectedPeriod === "monthly" && styles.periodBtnActive,
                ]}
                onPress={() => setSelectedPeriod("monthly")}
              >
                <Text
                  style={[
                    styles.periodBtnText,
                    selectedPeriod === "monthly" && styles.periodBtnTextActive,
                  ]}
                >
                  Mensal
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.periodBtn,
                  selectedPeriod === "yearly" && styles.periodBtnActive,
                ]}
                onPress={() => setSelectedPeriod("yearly")}
              >
                <Text
                  style={[
                    styles.periodBtnText,
                    selectedPeriod === "yearly" && styles.periodBtnTextActive,
                  ]}
                >
                  Anual
                </Text>
                {selectedPeriod === "yearly" && (
                  <View style={styles.economiaTag}>
                    <Text style={styles.economiaText}>-{economiaPercentual}%</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Preços */}
            <View style={styles.pricesContainer}>
              <View style={styles.priceCard}>
                <Text style={styles.priceLabel}>Free</Text>
                <Text style={styles.priceValue}>Grátis</Text>
              </View>

              <View style={[styles.priceCard, styles.priceCardPremium]}>
                <View style={styles.premiumBadge}>
                  <Ionicons name="tennisball" size={12} color="#FFF" />
                  <Text style={styles.premiumBadgeText}>Popular</Text>
                </View>
                <Text style={styles.priceLabel}>Premium</Text>
                <Text style={styles.priceValue}>
                  R$ {selectedPeriod === "monthly" ? "1,90" : "199,00"}
                </Text>
                <Text style={styles.priceFrequency}>
                  {selectedPeriod === "monthly" ? "por mês" : "por ano"}
                </Text>
              </View>
            </View>

            {/* Tabela Comparativa */}
            <View style={styles.comparisonContainer}>
              <Text style={styles.comparisonTitle}>Compare os Planos</Text>

              <View style={styles.comparisonTable}>
                {COMPARISON_FEATURES.map((feature, index) => (
                  <View
                    key={index}
                    style={[
                      styles.comparisonRow,
                      index % 2 === 0 && styles.comparisonRowEven,
                    ]}
                  >
                    <Text style={styles.featureName}>{feature[0]}</Text>
                    <View style={styles.featureCheck}>
                      {feature[1] ? (
                        <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                      ) : (
                        <Ionicons name="close-circle" size={20} color="#dbd1d1" />
                      )}
                    </View>
                    <View style={styles.featureCheck}>
                      {feature[2] ? (
                        <Ionicons name="checkmark-circle" size={20} color="#6D4AFF" />
                      ) : (
                        <Ionicons name="close-circle" size={20} color="#D1D5DB" />
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Botão de Assinar */}
            <TouchableOpacity
              style={styles.subscribeButton}
              onPress={handleSubscribe}
              disabled={processingPayment}
            >
              <LinearGradient
                colors={["#6D4AFF", "#8B5CF6"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.subscribeGradient}
              >
                {processingPayment ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="tennisball" size={20} color="#FFF" />
                    <Text style={styles.subscribeButtonText}>
                      Assinar Premium Agora
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <Text style={styles.footerText}>
              Você será redirecionado para o Mercado Pago para completar o pagamento.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.9,
    overflow: "hidden",
  },
  header: {
    paddingTop: 16,
    paddingBottom: 24,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  closeBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerContent: {
    flex: 1,
    marginTop: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFF",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.8)",
    marginTop: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  periodToggle: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  periodBtnActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  periodBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  periodBtnTextActive: {
    color: "#FFF",
  },
  economiaTag: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#10B981",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  economiaText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  pricesContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  priceCard: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  priceCardPremium: {
    backgroundColor: "#F0E6FF",
    borderColor: "#6D4AFF",
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
  },
  premiumBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  priceLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  priceFrequency: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
  },
  comparisonContainer: {
    marginBottom: 24,
  },
  comparisonTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  comparisonTable: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  comparisonRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    alignItems: "center",
  },
  comparisonRowEven: {
    backgroundColor: "#FAFAFA",
  },
  featureName: {
    fontSize: 13,
    color: "#374151",
    flex: 1,
  },
  featureCheck: {
    width: 40,
    alignItems: "center",
  },
  subscribeButton: {
    marginHorizontal: 0,
    marginBottom: 16,
    borderRadius: 12,
    overflow: "hidden",
  },
  subscribeGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  subscribeButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  footerText: {
    textAlign: "center",
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 20,
  },
});
