import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  AppState,
  AppStateStatus,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

interface UpgradeModalAcademiaProps {
  visible: boolean;
  onClose: () => void;
}

interface Beneficio {
  icone: string;
  texto: string;
  free: boolean;
  premium: boolean;
}

const BENEFICIOS: Beneficio[] = [
  {
    icone: "tennisball",
    texto: "Cadastro e gerenciamento de reserva de quadras",
    free: false,
    premium: true,
  },
  {
    icone: "trophy",
    texto: "Criação de torneios",
    free: false,
    premium: true,
  },
  {
    icone: "podium",
    texto: "Criação e gestão de rankings",
    free: false,
    premium: true,
  },
  {
    icone: "layers",
    texto: "Cadastrar planos de aulas",
    free: false,
    premium: true,
  },
  {
    icone: "qr-code",
    texto: "QR Code liberado",
    free: false,
    premium: true,
  },
  {
    icone: "star",
    texto: "Destaque na lista de academias",
    free: false,
    premium: true,
  },
  {
    icone: "megaphone",
    texto: "Envios de promoções",
    free: true,
    premium: true,
  },
];

export default function UpgradeModalAcademia({ visible, onClose }: UpgradeModalAcademiaProps) {
  const { user } = useAuth();
  const [isMonthly, setIsMonthly] = useState(true);
  const [loading, setLoading] = useState(false);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  const handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (appState.match(/inactive|background/) && nextAppState === "active") {
      // App voltou do background, fechar modal
      onClose();
    }
    setAppState(nextAppState);
  };

  async function handleUpgrade() {
    if (!user) return;

    setLoading(true);
    try {
      const paymentType = isMonthly ? "academia" : "academia_anual";
      const amount = isMonthly ? 5990 : 59900; // em centavos

      const response = await supabase.functions.invoke("create-payment", {
        body: {
          user_id: user.id,
          payment_type: paymentType,
          amount,
          description: isMonthly
            ? "Upgrade Academia Premium - Mensal"
            : "Upgrade Academia Premium - Anual",
        },
      });

      if (response.data?.payment_url) {
        // Abrir URL de pagamento
        // Você pode usar Linking.openURL(response.data.payment_url)
        console.log("Payment URL:", response.data.payment_url);
      } else {
        console.error("Erro ao criar pagamento:", response.error);
      }
    } catch (error) {
      console.error("Erro ao processar upgrade:", error);
    } finally {
      setLoading(false);
    }
  }

  const priceMonthly = 59.90;
  const priceAnnual = 599.00;
  const monthlySavings = ((priceMonthly * 12 - priceAnnual) / (priceMonthly * 12)) * 100;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={28} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Premium</Text>
          <View style={{ width: 28 }} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Título e Descrição */}
          <View style={styles.titleSection}>
            <Text style={styles.mainTitle}>Desbloqueie todo o potencial</Text>
            <Text style={styles.subtitle}>
              Acesse todas as funcionalidades premium para sua academia
            </Text>
          </View>

          {/* Toggle Mensal/Anual */}
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleBtn, isMonthly && styles.toggleBtnActive]}
              onPress={() => setIsMonthly(true)}
            >
              <Text
                style={[
                  styles.toggleBtnText,
                  isMonthly && styles.toggleBtnTextActive,
                ]}
              >
                Mensal
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, !isMonthly && styles.toggleBtnActive]}
              onPress={() => setIsMonthly(false)}
            >
              <Text
                style={[
                  styles.toggleBtnText,
                  !isMonthly && styles.toggleBtnTextActive,
                ]}
              >
                Anual
              </Text>
              {!isMonthly && (
                <View style={styles.savingsBadge}>
                  <Text style={styles.savingsText}>
                    Economize {monthlySavings.toFixed(0)}%
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Preço */}
          <View style={styles.priceSection}>
            <Text style={styles.price}>
              R$ {isMonthly ? priceMonthly.toFixed(2) : priceAnnual.toFixed(2)}
            </Text>
            <Text style={styles.priceLabel}>
              {isMonthly ? "por mês" : "por ano"}
            </Text>
          </View>

          {/* Tabela Comparativa */}
          <View style={styles.comparisonTable}>
            {/* Header */}
            <View style={styles.tableHeader}>
              <View style={[styles.tableCell, styles.featureCell]}>
                <Text style={styles.tableHeaderText}>Funcionalidade</Text>
              </View>
              <View style={[styles.tableCell, styles.planCell]}>
                <Text style={styles.tableHeaderText}>Free</Text>
              </View>
              <View style={[styles.tableCell, styles.planCell, styles.premiumCol]}>
                <Ionicons name="tennisball" size={20} color="#6D4AFF" />
              </View>
            </View>

            {/* Linhas */}
            {BENEFICIOS.map((beneficio, index) => (
              <View key={index} style={styles.tableRow}>
                <View style={[styles.tableCell, styles.featureCell]}>
                  <View style={styles.featureContent}>
                    <Ionicons
                      name={beneficio.icone as any}
                      size={18}
                      color="#6D4AFF"
                    />
                    <Text style={styles.featureText}>{beneficio.texto}</Text>
                  </View>
                </View>
                <View style={[styles.tableCell, styles.planCell]}>
                  {beneficio.free ? (
                    <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  ) : (
                    <Ionicons name="close-circle" size={20} color="#D1D5DB" />
                  )}
                </View>
                <View style={[styles.tableCell, styles.planCell, styles.premiumCol]}>
                  {beneficio.premium ? (
                    <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  ) : (
                    <Ionicons name="close-circle" size={20} color="#D1D5DB" />
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* Botão de Upgrade */}
          <TouchableOpacity
            style={styles.upgradeBtn}
            onPress={handleUpgrade}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="rocket" size={20} color="#FFF" />
                <Text style={styles.upgradeBtnText}>Assinar Premium Agora</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Nota */}
          <Text style={styles.noteText}>
            Você será redirecionado para o Mercado Pago para completar o pagamento
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
    paddingTop: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },

  titleSection: {
    marginVertical: 24,
    alignItems: "center",
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#6D4AFF",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },

  toggleContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
    alignItems: "center",
  },
  toggleBtnActive: {
    borderColor: "#6D4AFF",
    backgroundColor: "#EEF2FF",
  },
  toggleBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  toggleBtnTextActive: {
    color: "#6D4AFF",
  },
  savingsBadge: {
    position: "absolute",
    top: -12,
    right: 8,
    backgroundColor: "#10B981",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  savingsText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },

  priceSection: {
    alignItems: "center",
    marginBottom: 32,
    paddingVertical: 20,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  price: {
    fontSize: 40,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  priceLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
  },

  comparisonTable: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tableCell: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  featureCell: {
    flex: 2,
    alignItems: "flex-start",
  },
  planCell: {
    flex: 1,
  },
  premiumCol: {
    backgroundColor: "#EEF2FF",
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
  },
  featureContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  featureText: {
    fontSize: 12,
    color: "#374151",
    flex: 1,
  },

  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  upgradeBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },

  noteText: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 32,
  },
});
