// components/UpgradeModal.tsx
// Versão com recarga automática do plano após pagamento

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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { usePayment } from "@/hooks/usePayment";
import { usePlano } from "@/hooks/usePlano";

const { width } = Dimensions.get("window");

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  feature?: string; // Funcionalidade que está bloqueada (opcional)
}

export default function UpgradeModal({ visible, onClose, feature }: UpgradeModalProps) {
  const [processingPayment, setProcessingPayment] = useState(false);
  const { createPayment, openPayment, loading, error } = usePayment();
  const { reload: reloadPlano } = usePlano();
  
  // Ref para controlar o estado do app
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const paymentInProgress = useRef(false);

  // Listener para quando o app voltar ao foco (após pagamento)
  useEffect(() => {
    const subscription = AppState.addEventListener("change", async (nextAppState) => {
      // Se estava em background e voltou para ativo
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === "active" &&
        paymentInProgress.current
      ) {
        console.log("🔵 App voltou ao foco após pagamento");
        
        // Aguardar 2 segundos para dar tempo do webhook processar
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Recarregar plano
        console.log("🔵 Recarregando plano...");
        await reloadPlano();
        
        // Resetar flag
        paymentInProgress.current = false;
        
        // Fechar modal
        onClose();
        
        // Mostrar mensagem de sucesso
        Alert.alert(
          "🎉 Bem-vindo ao Premium!",
          "Seu plano foi ativado com sucesso! Aproveite todos os recursos exclusivos.",
          [{ text: "Começar a Usar" }]
        );
      }

      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  async function handleSubscribe() {
    try {
      setProcessingPayment(true);
      
      console.log("🔵 Iniciando criação de pagamento...");
      
      const result = await createPayment({
        planType: "jogador",
        amount: 1.99, // Valor de teste
      });

      if (result?.init_point) {
        console.log("✅ Pagamento criado, abrindo checkout...");
        
        // Marcar que tem pagamento em andamento
        paymentInProgress.current = true;
        
        // Abrir pagamento no navegador
        await openPayment(result.init_point);
        
        // Informar usuário
        Alert.alert(
          "Pagamento Iniciado",
          "Complete o pagamento e volte ao app. Seu plano será atualizado automaticamente!",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("❌ Erro ao processar pagamento:", error);
      Alert.alert(
        "Erro",
        "Ocorreu um erro ao processar o pagamento. Tente novamente.",
        [{ text: "OK" }]
      );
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
          <LinearGradient
            colors={["#6D4AFF", "#5A3DD9", "#4730B3"]}
            style={styles.gradient}
          >
            {/* Botão Fechar */}
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#FFF" />
            </TouchableOpacity>

            {/* Ícone */}
            <View style={styles.iconContainer}>
              <Ionicons name="star" size={60} color="#FFD700" />
            </View>

            {/* Título */}
            <Text style={styles.title}>Upgrade para Premium</Text>

            {/* Subtítulo */}
            <Text style={styles.subtitle}>
              {feature 
                ? `Desbloqueie ${feature} e muito mais com o plano Premium!`
                : "Desbloqueie recursos exclusivos e leve seu jogo para o próximo nível!"
              }
            </Text>

            {/* Benefícios */}
            <View style={styles.benefitsContainer}>
              <BenefitItem icon="trophy" text="Sistema ELO completo" />
              <BenefitItem icon="stats-chart" text="Estatísticas avançadas" />
              <BenefitItem icon="people" text="Convites ilimitados" />
              <BenefitItem icon="calendar" text="Participar de torneios" />
            </View>

            {/* Preço */}
            <View style={styles.priceContainer}>
              <Text style={styles.priceLabel}>Apenas</Text>
              <Text style={styles.price}>R$ 1,99</Text>
              <Text style={styles.pricePeriod}>/mês</Text>
            </View>

            {/* Botão Assinar */}
            <TouchableOpacity
              style={[
                styles.subscribeButton,
                (processingPayment || loading) && styles.subscribeButtonDisabled,
              ]}
              onPress={handleSubscribe}
              disabled={processingPayment || loading}
              activeOpacity={0.8}
            >
              {processingPayment || loading ? (
                <ActivityIndicator color="#4730B3" />
              ) : (
                <Text style={styles.subscribeButtonText}>Assinar Agora</Text>
              )}
            </TouchableOpacity>

            {/* Mensagem de Erro */}
            {error && (
              <Text style={styles.errorText}>
                {error}
              </Text>
            )}
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

interface BenefitItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}

function BenefitItem({ icon, text }: BenefitItemProps) {
  return (
    <View style={styles.benefitItem}>
      <Ionicons name={icon} size={20} color="#FFD700" />
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: width * 0.9,
    maxWidth: 400,
    borderRadius: 20,
    overflow: "hidden",
  },
  gradient: {
    padding: 30,
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 10,
  },
  iconContainer: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 30,
  },
  benefitsContainer: {
    width: "100%",
    marginBottom: 30,
  },
  benefitItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  benefitText: {
    fontSize: 16,
    color: "#FFF",
    marginLeft: 12,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 30,
  },
  priceLabel: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    marginRight: 8,
  },
  price: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#FFD700",
  },
  pricePeriod: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    marginLeft: 4,
  },
  subscribeButton: {
    backgroundColor: "#FFD700",
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 25,
    width: "100%",
    alignItems: "center",
  },
  subscribeButtonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4730B3",
  },
  errorText: {
    marginTop: 15,
    fontSize: 14,
    color: "#FF6B6B",
    textAlign: "center",
  },
});
