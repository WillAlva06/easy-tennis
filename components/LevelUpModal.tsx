import React, { useEffect, useRef } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

interface LevelUpModalProps {
  visible: boolean;
  nivel: number;
  onClose: () => void;
}

const { width } = Dimensions.get("window");

export default function LevelUpModal({
  visible,
  nivel,
  onClose,
}: LevelUpModalProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Resetar animações
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
      fadeAnim.setValue(0);

      // Animação de entrada
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Mensagens especiais para níveis importantes
  const getMensagemEspecial = (nivel: number): string => {
    if (nivel === 5) return "Você está pegando o jeito! 🎾";
    if (nivel === 10) return "Primeira dezena conquistada! 🏆";
    if (nivel === 15) return "Você está evoluindo rápido! 🌟";
    if (nivel === 20) return "Jogador dedicado! 🔥";
    if (nivel === 25) return "Um quarto do caminho! ⭐";
    if (nivel === 30) return "Veterano do Easy Tennis! 💎";
    if (nivel === 40) return "Quase lá! Continue firme! 👑";
    if (nivel === 50) return "MASTER LEVEL! Você é incrível! 🏅";
    return "Continue jogando e evoluindo! 🚀";
  };

  // Cor do gradiente baseado no nível
  const getGradientColors = (nivel: number): [string, string] => {
    if (nivel >= 50) return ["#FFD700", "#FFA500"]; // Dourado
    if (nivel >= 40) return ["#C0C0C0", "#808080"]; // Prata
    if (nivel >= 30) return ["#CD7F32", "#8B4513"]; // Bronze
    if (nivel >= 20) return ["#9333EA", "#6D28D9"]; // Roxo
    if (nivel >= 10) return ["#10B981", "#059669"]; // Verde
    return ["#3B82F6", "#2563EB"]; // Azul
  };

  const gradientColors = getGradientColors(nivel);

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            {/* Ícone animado */}
            <Animated.View
              style={[
                styles.iconContainer,
                {
                  transform: [{ rotate }],
                },
              ]}
            >
              <Ionicons name="trophy" size={80} color="#FFF" />
            </Animated.View>

            {/* Título */}
            <Text style={styles.titulo}>NÍVEL {nivel}!</Text>

            {/* Mensagem */}
            <Text style={styles.mensagem}>{getMensagemEspecial(nivel)}</Text>

            {/* Estrelas decorativas */}
            <View style={styles.estrelas}>
              <Ionicons name="star" size={24} color="#FFF" />
              <Ionicons name="star" size={32} color="#FFF" />
              <Ionicons name="star" size={24} color="#FFF" />
            </View>

            {/* Botão */}
            <TouchableOpacity style={styles.botao} onPress={onClose}>
              <Text style={styles.botaoTexto}>Continuar</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    width: width * 0.85,
    maxWidth: 400,
  },
  card: {
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  titulo: {
    fontSize: 48,
    fontWeight: "900",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 12,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  mensagem: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 24,
    opacity: 0.95,
  },
  estrelas: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 32,
  },
  botao: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.4)",
  },
  botaoTexto: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
});
