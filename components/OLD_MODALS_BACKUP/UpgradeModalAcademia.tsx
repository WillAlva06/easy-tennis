import { Ionicons } from "@expo/vector-icons";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { usePayment } from "../hooks/usePayment";

interface UpgradeModalAcademiaProps {
  visible: boolean;
  onClose: () => void;
  onUpgrade?: (plan: "basico" | "premium") => void;
  currentPlan?: "trial" | "basico" | "premium" | null;
}

export default function UpgradeModalAcademia({
  visible,
  onClose,
  onUpgrade,
  currentPlan = null,
}: UpgradeModalAcademiaProps) {
  const { loading, createPayment, openPayment } = usePayment();
  const [processingPayment, setProcessingPayment] = useState(false);

  async function handleSubscribe(planType: "basico" | "premium") {
    try {
      setProcessingPayment(true);

      // Para teste, usar R$ 2,99 para empresas
      const amount = 2.99;

      const result = await createPayment({
        planType: "academia",
        amount,
      });

      if (result && result.init_point) {
        await openPayment(result.init_point);

        Alert.alert(
          "Pagamento Iniciado",
          "Você será redirecionado para o Mercado Pago. Após o pagamento, seu plano será ativado automaticamente.",
          [
            {
              text: "OK",
              onPress: () => {
                onClose();
                if (onUpgrade) {
                  onUpgrade(planType);
                }
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error("Erro ao processar pagamento:", error);
    } finally {
      setProcessingPayment(false);
    }
  }

  const features = {
    basico: [
      { icon: "checkmark-circle", text: "Aparecer na lista de academias", included: true },
      { icon: "checkmark-circle", text: "Perfil completo com fotos (até 3)", included: true },
      { icon: "checkmark-circle", text: "2 alertas de promoção por mês", included: true },
      { icon: "checkmark-circle", text: "Gerar QR Code da loja", included: true },
      { icon: "close-circle", text: "Produtos em destaque", included: false },
      { icon: "close-circle", text: "Estatísticas avançadas", included: false },
      { icon: "close-circle", text: "Responder avaliações", included: false },
      { icon: "close-circle", text: "Badge Premium", included: false },
    ],
    premium: [
      { icon: "checkmark-circle", text: "Tudo do plano Básico", included: true },
      { icon: "checkmark-circle", text: "Alertas de promoção ilimitados", included: true },
      { icon: "checkmark-circle", text: "Produtos em destaque (até 10)", included: true },
      { icon: "checkmark-circle", text: "Galeria de fotos (até 10)", included: true },
      { icon: "checkmark-circle", text: "Estatísticas detalhadas com gráficos", included: true },
      { icon: "checkmark-circle", text: "Responder avaliações dos clientes", included: true },
      { icon: "checkmark-circle", text: "Badge Premium ⭐", included: true },
      { icon: "checkmark-circle", text: "Aparecer primeiro na lista", included: true },
      { icon: "checkmark-circle", text: "Cupons personalizados ilimitados", included: true },
    ],
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={28} color="#666" />
          </TouchableOpacity>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>Escolha seu Plano</Text>
            <Text style={styles.modalSubtitle}>
              Aumente a visibilidade da sua academia e atraia mais alunos!
            </Text>

            {/* Plano Básico */}
            <View style={styles.planCard}>
              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planName}>Plano Básico</Text>
                  <View style={styles.priceContainer}>
                    <Text style={styles.priceSymbol}>R$</Text>
                    <Text style={styles.priceValue}>2</Text>
                    <Text style={styles.priceCents}>,99</Text>
                    <Text style={styles.priceFrequency}>/mês</Text>
                  </View>
                  <Text style={styles.testPrice}>Preço de teste</Text>
                </View>
                <Ionicons name="fitness" size={40} color="#6D4AFF" />
              </View>

              <View style={styles.featuresContainer}>
                {features.basico.map((feature, index) => (
                  <View key={index} style={styles.featureRow}>
                    <Ionicons
                      name={feature.icon as any}
                      size={20}
                      color={feature.included ? "#10B981" : "#E5E7EB"}
                    />
                    <Text
                      style={[
                        styles.featureText,
                        !feature.included && styles.featureTextDisabled,
                      ]}
                    >
                      {feature.text}
                    </Text>
                  </View>
                ))}
              </View>

              {currentPlan !== "basico" && currentPlan !== "premium" && (
                <TouchableOpacity
                  style={styles.selectButton}
                  onPress={() => handleSubscribe("basico")}
                  disabled={processingPayment}
                >
                  {processingPayment ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.selectButtonText}>Escolher Básico</Text>
                  )}
                </TouchableOpacity>
              )}
              {currentPlan === "basico" && (
                <View style={styles.currentPlanBadge}>
                  <Text style={styles.currentPlanText}>Plano Atual</Text>
                </View>
              )}
            </View>

            {/* Plano Premium */}
            <LinearGradient colors={["#6D4AFF", "#5936CC"]} style={styles.planCardPremium}>
              <View style={styles.premiumBadge}>
                <Ionicons name="star" size={16} color="#FFD700" />
                <Text style={styles.premiumBadgeText}>MAIS POPULAR</Text>
              </View>

              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planNamePremium}>Plano Premium</Text>
                  <View style={styles.priceContainer}>
                    <Text style={styles.priceSymbolPremium}>R$</Text>
                    <Text style={styles.priceValuePremium}>2</Text>
                    <Text style={styles.priceCentsPremium}>,99</Text>
                    <Text style={styles.priceFrequencyPremium}>/mês</Text>
                  </View>
                  <Text style={styles.testPricePremium}>Preço de teste</Text>
                </View>
                <Ionicons name="diamond" size={40} color="#FFD700" />
              </View>

              <View style={styles.featuresContainer}>
                {features.premium.map((feature, index) => (
                  <View key={index} style={styles.featureRow}>
                    <Ionicons name={feature.icon as any} size={20} color="#FFD700" />
                    <Text style={styles.featureTextPremium}>{feature.text}</Text>
                  </View>
                ))}
              </View>

              {currentPlan !== "premium" && (
                <TouchableOpacity
                  style={styles.selectButtonPremium}
                  onPress={() => handleSubscribe("premium")}
                  disabled={processingPayment}
                >
                  {processingPayment ? (
                    <ActivityIndicator color="#6D4AFF" />
                  ) : (
                    <>
                      <Text style={styles.selectButtonTextPremium}>
                        {currentPlan === "basico" ? "Fazer Upgrade" : "Escolher Premium"}
                      </Text>
                      <Ionicons name="arrow-forward" size={20} color="#6D4AFF" />
                    </>
                  )}
                </TouchableOpacity>
              )}
              {currentPlan === "premium" && (
                <View style={styles.currentPlanBadgePremium}>
                  <Text style={styles.currentPlanTextPremium}>Plano Atual</Text>
                </View>
              )}
            </LinearGradient>

            <Text style={styles.disclaimer}>
              * Pagamento mensal via cartão de crédito ou PIX
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: "90%",
  },
  closeButton: {
    alignSelf: "flex-end",
    padding: 8,
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1A1A1A",
    marginTop: 10,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 24,
  },
  planCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  planCardPremium: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 215, 0, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
    gap: 6,
  },
  premiumBadgeText: {
    color: "#FFD700",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  planHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  planName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 8,
  },
  planNamePremium: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  priceSymbol: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1A1A1A",
    marginTop: 4,
  },
  priceSymbolPremium: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFF",
    marginTop: 4,
  },
  priceValue: {
    fontSize: 40,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  priceValuePremium: {
    fontSize: 40,
    fontWeight: "700",
    color: "#FFF",
  },
  priceCents: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1A1A1A",
    marginTop: 4,
  },
  priceCentsPremium: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
    marginTop: 4,
  },
  priceFrequency: {
    fontSize: 16,
    color: "#666",
    marginLeft: 4,
    marginTop: 18,
  },
  priceFrequencyPremium: {
    fontSize: 16,
    color: "#E5E7EB",
    marginLeft: 4,
    marginTop: 18,
  },
  testPrice: {
    fontSize: 11,
    color: "#666",
    fontStyle: "italic",
    marginTop: 4,
  },
  testPricePremium: {
    fontSize: 11,
    color: "#E5E7EB",
    fontStyle: "italic",
    marginTop: 4,
  },
  featuresContainer: {
    gap: 12,
    marginBottom: 20,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  featureText: {
    fontSize: 14,
    color: "#1A1A1A",
    flex: 1,
  },
  featureTextDisabled: {
    color: "#9CA3AF",
  },
  featureTextPremium: {
    fontSize: 14,
    color: "#FFF",
    flex: 1,
  },
  selectButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  selectButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  selectButtonPremium: {
    backgroundColor: "#FFF",
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  selectButtonTextPremium: {
    color: "#6D4AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  currentPlanBadge: {
    backgroundColor: "#E5E7EB",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  currentPlanText: {
    color: "#666",
    fontSize: 14,
    fontWeight: "600",
  },
  currentPlanBadgePremium: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  currentPlanTextPremium: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "600",
  },
  disclaimer: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
  },
});
