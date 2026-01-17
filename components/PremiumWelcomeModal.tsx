// components/PremiumWelcomeModal.tsx
import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get("window");

interface PremiumWelcomeModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function PremiumWelcomeModal({
  visible,
  onClose,
}: PremiumWelcomeModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <LinearGradient
            colors={["#6D4AFF", "#5A3DD9", "#4730B3"]}
            style={styles.gradient}
          >
            {/* Ícone de Celebração */}
            <View style={styles.iconContainer}>
              <Ionicons name="star" size={80} color="#FFD700" />
            </View>

            {/* Título */}
            <Text style={styles.title}>🎉 Bem-vindo ao Premium! 🎉</Text>

            {/* Subtítulo */}
            <Text style={styles.subtitle}>
              Agora você tem acesso a recursos exclusivos!
            </Text>

            {/* Lista de Benefícios */}
            <View style={styles.benefitsContainer}>
              <BenefitItem
                icon="trophy"
                text="Sistema ELO completo"
              />
              <BenefitItem
                icon="stats-chart"
                text="Estatísticas avançadas"
              />
              <BenefitItem
                icon="people"
                text="Aceitar convites ilimitados"
              />
              <BenefitItem
                icon="calendar"
                text="Participar de torneios"
              />
              <BenefitItem
                icon="ribbon"
                text="Badge Premium no perfil"
              />
              <BenefitItem
                icon="flash"
                text="Novos recursos em breve!"
              />
            </View>

            {/* Botão Fechar */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.closeButtonText}>Começar a Usar</Text>
            </TouchableOpacity>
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
      <View style={styles.benefitIconContainer}>
        <Ionicons name={icon} size={24} color="#FFD700" />
      </View>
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
    marginBottom: 15,
  },
  benefitIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  benefitText: {
    fontSize: 16,
    color: "#FFF",
    flex: 1,
  },
  closeButton: {
    backgroundColor: "#FFD700",
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 25,
    width: "100%",
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4730B3",
    textAlign: "center",
  },
});
