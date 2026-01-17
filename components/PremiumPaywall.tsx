// components/PremiumPaywall.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface PremiumPaywallProps {
  visible: boolean;
  onClose: () => void;
  recurso: string;
  descricao?: string;
}

export default function PremiumPaywall({
  visible,
  onClose,
  recurso,
  descricao,
}: PremiumPaywallProps) {
  const router = useRouter();

  function irParaUpgrade() {
    onClose();
    router.push("/upgrade-premium" as any);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={28} color="#6B7280" />
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="lock-closed" size={48} color="#7D3CFF" />
            </View>
          </View>

          <Text style={styles.title}>Recurso Premium</Text>
          <Text style={styles.subtitle}>{recurso}</Text>

          {descricao && (
            <Text style={styles.description}>{descricao}</Text>
          )}

          <View style={styles.benefitsContainer}>
            <Text style={styles.benefitsTitle}>
              Com o Premium você também tem:
            </Text>

            <View style={styles.benefitsList}>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Rankings ilimitados
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Torneios ilimitados
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Promoções ilimitadas
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Estatísticas avançadas
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Destaque nas listagens
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Suporte prioritário
                </Text>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
                <Text style={styles.benefitText}>
                  Badge Premium no perfil
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>A partir de</Text>
            <Text style={styles.price}>R$ 49,90/mês</Text>
          </View>

          <TouchableOpacity
            style={styles.upgradeButton}
            onPress={irParaUpgrade}
          >
            <Ionicons name="rocket" size={24} color="#FFF" />
            <Text style={styles.upgradeButtonText}>Fazer Upgrade</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>Agora não</Text>
          </TouchableOpacity>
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
    paddingTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 24,
    maxHeight: "90%",
  },
  closeButton: {
    alignSelf: "flex-end",
    padding: 4,
  },
  iconContainer: {
    alignItems: "center",
    marginVertical: 20,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#F5F3FF",
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#7D3CFF",
    textAlign: "center",
    marginBottom: 16,
  },
  description: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  benefitsContainer: {
    marginBottom: 24,
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 16,
  },
  benefitsList: {
    gap: 12,
  },
  benefitItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  benefitText: {
    fontSize: 14,
    color: "#374151",
  },
  priceContainer: {
    alignItems: "center",
    marginBottom: 24,
    paddingVertical: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  priceLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  price: {
    fontSize: 32,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  upgradeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#7D3CFF",
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  upgradeButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 14,
    color: "#6B7280",
  },
});
