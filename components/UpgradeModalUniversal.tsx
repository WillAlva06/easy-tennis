// components/UpgradeModalUniversal.tsx
// Modal universal com comparação lado a lado Free vs Premium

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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { usePayment } from "@/hooks/usePayment";
import { usePlano } from "@/hooks/usePlano";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

const { width, height } = Dimensions.get("window");

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  feature?: string;
  userType?: "jogador" | "loja" | "academia" | "professor" | "servico";
}

type PlanPeriod = "monthly" | "yearly";
type UserType = "jogador" | "loja" | "academia" | "professor" | "servico";

// Configuração de preços (ATUALIZADO - Preços de teste)
const PRICING = {
  jogador: { monthly: 1.99, yearly: 19.99, name: "Jogador Premium" },
  loja: { monthly: 1.99, yearly: 19.99, name: "Loja Premium" },
  academia: { monthly: 1.99, yearly: 19.99, name: "Academia Premium" },
  professor: { monthly: 1.99, yearly: 19.99, name: "Professor Premium" },
  servico: { monthly: 1.99, yearly: 19.99, name: "Serviço Premium" },
};

// Funcionalidades para comparação (formato: [nome, temNoFree, temNoPremium])
const COMPARISON_FEATURES = {
  jogador: [
    ["Lançar resultados de partidas", true, true],
    ["Participar de rankings", true, true],
    ["Enviar até 2 convites", true, false],
    ["Aceitar até 2 convites", true, false],
    ["Enviar ilimitados", false, true],
    ["Aceitar ilimitados", false, true],
    ["Sistema ELO completo", false, true],
    ["Estatísticas avançadas", false, true],
    ["Participar de torneios", false, true],
    ["Reservar quadras", false, true],
    ["Acesso a lojas e academias", false, true],
    ["Receber promoções", false, true],
    ["Alertas de professores", false, true],
    ["Badge Premium no perfil", false, true],
  ],
  loja: [
    ["Cadastro básico no app", true, true],
    ["Aparecer no mapa", true, true],
    ["Até 2 produtos em destaque", true, false],
    ["Sem telefone e horário", true, false],
    ["Não recebe avaliações", true, false],
    ["Sem fotos dos produtos", true, false],
    ["Produtos ilimitados com fotos", false, true],
    ["Telefone e horário visíveis", false, true],
    ["Avaliações ilimitadas", false, true],
    ["Galeria de fotos (10 fotos)", false, true],
    ["20 promoções/mês + pacotes", false, true],
    ["Notificações push", false, true],
    ["Cupons QR Code", false, true],
    ["Estatísticas detalhadas", false, true],
    ["Badge Premium", false, true],
    ["Prioridade na busca", false, true],
  ],
  academia: [
    ["Cadastro básico no app", true, true],
    ["Aparecer no mapa", true, true],
    ["1 foto apenas", true, false],
    ["Sem telefone e horário", true, false],
    ["Não recebe avaliações", true, false],
    ["Sem gestão de reservas", true, false],
    ["Sem criação de rankings", true, false],
    ["Sem criação de torneios", true, false],
    ["Telefone e horário visíveis", false, true],
    ["Avaliações ilimitadas", false, true],
    ["Galeria de fotos ilimitada", false, true],
    ["Gestão de reservas", false, true],
    ["Criação de rankings", false, true],
    ["Criação de torneios", false, true],
    ["Alertas promocionais ilimitados", false, true],
    ["Estatísticas detalhadas", false, true],
    ["Badge Premium", false, true],
    ["Prioridade na busca", false, true],
  ],
  professor: [
    ["Cadastro básico no app", true, true],
    ["Aparecer no mapa", true, true],
    ["Sem telefone para contato", true, false],
    ["Não recebe avaliações", true, false],
    ["Não envia convites", true, false],
    ["Não cria clínicas", true, false],
    ["Alunos não ganham XP", true, false],
    ["Telefone visível", false, true],
    ["Avaliações ilimitadas", false, true],
    ["10 convites/mês + pacotes", false, true],
    ["Criação de clínicas", false, true],
    ["Alunos ganham XP (50 XP/aula)", false, true],
    ["Estatísticas detalhadas", false, true],
    ["Badge Professor Premium", false, true],
    ["Prioridade na busca", false, true],
  ],
  servico: [
    ["Cadastro básico no app", true, true],
    ["Aparecer no mapa", true, true],
    ["Sem telefone para contato", true, false],
    ["Não recebe avaliações", true, false],
    ["Pacientes não ganham XP", true, false],
    ["Telefone visível", false, true],
    ["Botão 'Falar com profissional'", false, true],
    ["Avaliações ilimitadas", false, true],
    ["10 alertas/mês + pacotes", false, true],
    ["Pacientes ganham XP", false, true],
    ["Notificações push", false, true],
    ["Estatísticas detalhadas", false, true],
    ["Badge Premium", false, true],
    ["Prioridade na busca", false, true],
  ],
};

export default function UpgradeModalUniversal({
  visible,
  onClose,
  feature,
  userType: propUserType,
}: UpgradeModalProps) {
  const [processingPayment, setProcessingPayment] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<PlanPeriod>("monthly");
  const [detectedUserType, setDetectedUserType] = useState<UserType>("jogador");
  const { createPayment, openPayment, loading, error } = usePayment();
  const { refreshPlano: reloadPlano } = usePlano();
  const { user } = useAuth();

  const appState = useRef<AppStateStatus>(AppState.currentState);
  const paymentInProgress = useRef(false);

  // Detectar tipo de usuário
  useEffect(() => {
    async function detectUserType() {
      if (propUserType) {
        setDetectedUserType(propUserType);
        return;
      }

      if (!user?.id) return;

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("type")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        const tipo = data?.type || "jogador";
        setDetectedUserType(tipo as UserType);
      } catch (err) {
        console.error("Erro ao detectar tipo de usuário:", err);
        setDetectedUserType("jogador");
      }
    }

    if (visible) {
      detectUserType();
    }
  }, [visible, user?.id, propUserType]);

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
          await reloadPlano();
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

  const pricing = PRICING[detectedUserType];
  const features = COMPARISON_FEATURES[detectedUserType];
  const monthlyPrice = pricing.monthly;
  const yearlyPrice = pricing.yearly;
  const yearlySavings = (
    ((monthlyPrice * 12 - yearlyPrice) / (monthlyPrice * 12)) *
    100
  ).toFixed(0);

  async function handleSubscribe() {
    try {
      setProcessingPayment(true);

      const amount = selectedPeriod === "monthly" ? monthlyPrice : yearlyPrice;
      // Mapear tipo de usuário para tipo de plano
      // Para jogadores, o plano se chama "premium", não "jogador"
      const planTypeMap: Record<UserType, string> = {
        jogador: "premium",
        loja: "loja",
        academia: "academia",
        professor: "professor",
        servico: "servico"
      };

      const basePlanType = planTypeMap[detectedUserType];
      const planType = selectedPeriod === "monthly" 
        ? basePlanType 
        : `${basePlanType}_anual`;

      const result = await createPayment({ planType: planType as any, amount });

      if (result?.init_point) {
        paymentInProgress.current = true;
        await openPayment(result.init_point);
        Alert.alert(
          "Pagamento Iniciado",
          "Complete o pagamento e volte ao app!",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("❌ Erro ao processar pagamento:", error);
      Alert.alert("Erro", "Ocorreu um erro ao processar o pagamento.", [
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
                  : `Compare os planos e escolha o melhor para você`}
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
                  <Ionicons name="star" size={10} color="#FFD700" />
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
            {features.map((feature, index) => {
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
              disabled={processingPayment || loading}
            >
              <LinearGradient
                colors={["#6D4AFF", "#5A3DD9"]}
                style={styles.subscribeGradient}
              >
                {processingPayment || loading ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="rocket" size={20} color="#FFF" />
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
