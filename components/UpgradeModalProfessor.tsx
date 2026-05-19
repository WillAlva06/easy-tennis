// components/UpgradeModalProfessor.tsx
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
  monthly: 29.90,
  yearly: 299.00,
};

const COMPARISON_FEATURES = [
  ["2 convites de aula por mês", true, false],
  ["10 convites de aula por mês", false, true],
  ["Até 3 alunos cadastrados", true, false],
  ["Alunos ilimitados", false, true],
  ["Agenda (limitada aos 3 alunos)", true, false],
  ["Agenda e controle completo", false, true],
  ["Comissão de 10%", true, false],
  ["Comissão de 20%", false, true],
  ["Criação de clínicas", false, true],
  ["Até 2 clínicas por mês", false, true],
  ["Destaque na lista de professores", false, true],
  ["Suporte prioritário 24/7", false, true],
];

export default function UpgradeModalProfessor({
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
  }, []);

  const monthlyPrice = PRICING.monthly;
  const yearlyPrice = PRICING.yearly;
  const yearlySavings = (
    ((monthlyPrice * 12 - yearlyPrice) / (monthlyPrice * 12)) *
    100
  ).toFixed(0);

  async function handleSubscribe() {
    if (!user) return;

    try {
      setProcessingPayment(true);

      const amount = selectedPeriod === "monthly" ? monthlyPrice : yearlyPrice;
      const tipo = selectedPeriod === "monthly" ? "premium" : "premium_anual";

      const { data: paymentData, error: paymentError } = await supabase.functions.invoke(
        "create-payment",
        {
          body: {
            usuario_id: user.id,
            tipo: tipo,
            quantidade: 1,
            valor: amount,
            descricao: `Plano Premium Professor - ${selectedPeriod === "monthly" ? "Mensal" : "Anual"}`,
          },
        }
      );

      if (paymentError || !paymentData?.payment_url) {
        throw new Error("Erro ao gerar link de pagamento");
      }

      paymentInProgress.current = true;
      await Linking.openURL(paymentData.payment_url);

      Alert.alert(
        "Pagamento Iniciado",
        "Complete o pagamento e volte ao app!",
        [{ text: "OK" }]
      );
    } catch (error: any) {
      console.error("❌ Erro ao processar pagamento:", error);
      Alert.alert("Erro", error.message || "Ocorreu um erro ao processar o pagamento.", [
        { text: "OK" },
      ]);
      paymentInProgress.current = false;
    } finally {
      setProcessingPayment(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Header */}
            <LinearGradient
              colors={["#6D4AFF", "#5A3DD9"]}
              style={styles.header}
            >
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Ionicons name="close" size={28} color="#FFF" />
              </TouchableOpacity>

              <Text style={styles.headerTitle}>Escolha seu Plano</Text>
              <Text style={styles.headerSubtitle}>
                {feature
                  ? `Desbloqueie ${feature} e muito mais!`
                  : `Maximize seus ganhos e alcance`}
              </Text>
            </LinearGradient>

            {/* Toggle Mensal/Anual */}
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  selectedPeriod === "monthly" && styles.toggleButtonActive,
                ]}
                onPress={() => setSelectedPeriod("monthly")}
              >
                <Text
                  style={[
                    styles.toggleText,
                    selectedPeriod === "monthly" && styles.toggleTextActive,
                  ]}
                >
                  Mensal
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  selectedPeriod === "yearly" && styles.toggleButtonActive,
                ]}
                onPress={() => setSelectedPeriod("yearly")}
              >
                <View>
                  <Text
                    style={[
                      styles.toggleText,
                      selectedPeriod === "yearly" && styles.toggleTextActive,
                    ]}
                  >
                    Anual
                  </Text>
                  <View style={styles.savingsBadge}>
                    <Text style={styles.savingsText}>
                      Economize {yearlySavings}%
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* Cabeçalho da Tabela */}
            <View style={styles.tableHeader}>
              <View style={styles.columnFeature}>
                <Text style={styles.tableHeaderText}>Funcionalidades</Text>
              </View>
              <View style={styles.columnPlan}>
                <Text style={styles.tableHeaderText}>Free</Text>
                <Text style={styles.planPrice}>R$ 0</Text>
              </View>
              <View style={styles.columnPlan}>
                <View style={styles.popularBadge}>
                  <Ionicons name="tennisball" size={10} color="#FFF" />
                  <Text style={styles.popularText}>Popular</Text>
                </View>
                <Text style={styles.tableHeaderTextPremium}>Premium</Text>
                <Text style={styles.planPricePremium}>
                  R$ {selectedPeriod === "monthly" ? monthlyPrice.toFixed(2) : yearlyPrice.toFixed(2)}
                </Text>
                <Text style={styles.planPeriod}>
                  /{selectedPeriod === "monthly" ? "mês" : "ano"}
                </Text>
              </View>
            </View>

            {/* Linhas da Tabela */}
            {COMPARISON_FEATURES.map((feature, index) => {
              const [name, hasFree, hasPremium] = feature;
              return (
                <View
                  key={index}
                  style={[
                    styles.tableRow,
                    index % 2 === 0 && styles.tableRowEven,
                  ]}
                >
                  <View style={styles.columnFeature}>
                    <Text style={styles.featureName}>{name}</Text>
                  </View>
                  <View style={styles.columnPlan}>
                    <Ionicons
                      name={hasFree ? "checkmark-circle" : "close-circle"}
                      size={24}
                      color={hasFree ? "#4CAF50" : "#F44336"}
                    />
                  </View>
                  <View style={styles.columnPlan}>
                    <Ionicons
                      name={hasPremium ? "checkmark-circle" : "close-circle"}
                      size={24}
                      color={hasPremium ? "#4CAF50" : "#F44336"}
                    />
                  </View>
                </View>
              );
            })}

            {/* Botão de Assinar */}
            <TouchableOpacity
              style={styles.subscribeButton}
              onPress={handleSubscribe}
              disabled={processingPayment}
            >
              <LinearGradient
                colors={["#6D4AFF", "#5A3DD9"]}
                style={styles.subscribeGradient}
              >
                {processingPayment ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="tennisball" size={20} color="#FFF" />
                    <Text style={styles.subscribeButtonText}>
                      Assinar Premium
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Footer */}
            <Text style={styles.footerText}>
              Cancele quando quiser. Sem compromisso.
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
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.9,
    paddingBottom: 20,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  header: {
    paddingTop: 20,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 10,
    padding: 5,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 8,
    marginTop: 10,
  },
  headerSubtitle: {
    fontSize: 15,
    color: "#E0E0FF",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 4,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 20,
    gap: 8,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleButtonActive: {
    backgroundColor: "#FFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#666",
  },
  toggleTextActive: {
    color: "#6D4AFF",
  },
  savingsBadge: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 4,
  },
  savingsText: {
    fontSize: 10,
    color: "#FFF",
    fontWeight: "bold",
  },
  tableHeader: {
    flexDirection: "row",
    paddingVertical: 15,
    paddingHorizontal: 15,
    backgroundColor: "#F8F9FA",
    borderBottomWidth: 2,
    borderBottomColor: "#E0E0E0",
  },
  columnFeature: {
    flex: 2,
    justifyContent: "center",
  },
  columnPlan: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tableHeaderText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#333",
    textAlign: "center",
  },
  tableHeaderTextPremium: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#6D4AFF",
    textAlign: "center",
  },
  planPrice: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  planPricePremium: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#6D4AFF",
    marginTop: 4,
  },
  planPeriod: {
    fontSize: 11,
    color: "#999",
  },
  popularBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginBottom: 5,
    gap: 3,
  },
  popularText: {
    fontSize: 8,
    color: "#FFF",
    fontWeight: "bold",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  tableRowEven: {
    backgroundColor: "#FAFAFA",
  },
  featureName: {
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
  },
  subscribeButton: {
    marginHorizontal: 20,
    marginTop: 25,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  subscribeGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  subscribeButtonText: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#FFF",
  },
  footerText: {
    textAlign: "center",
    fontSize: 13,
    color: "#999",
    marginTop: 15,
    paddingHorizontal: 20,
  },
});
