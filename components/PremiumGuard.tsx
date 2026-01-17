// components/PremiumGuard.tsx
// Componente para bloquear funcionalidades premium

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ReactNode } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface PremiumGuardProps {
  isPremium: boolean;
  children: ReactNode;
  featureName: string;
}

export default function PremiumGuard({
  isPremium,
  children,
  featureName,
}: PremiumGuardProps) {
  if (isPremium) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.overlay}>
        <View style={styles.lockIcon}>
          <Ionicons name="lock-closed" size={48} color="#FFD700" />
        </View>
        <Text style={styles.title}>Recurso Premium</Text>
        <Text style={styles.description}>
          {featureName} está disponível apenas para usuários Premium
        </Text>
        <TouchableOpacity
          style={styles.upgradeButton}
          onPress={() => router.push("/premium")}
        >
          <Ionicons name="star" size={20} color="#FFF" />
          <Text style={styles.upgradeButtonText}>Assinar Premium</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  overlay: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    maxWidth: 320,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  lockIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#FFF9E6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 24,
  },
  upgradeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFD700",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  upgradeButtonText: {
    color: "#1F2937",
    fontSize: 16,
    fontWeight: "700",
  },
});
