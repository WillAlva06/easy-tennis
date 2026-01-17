import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getCategoriaByElo } from "@/utils/eloCategory";

interface EloBadgeProps {
  elo: number;
  size?: "small" | "medium" | "large";
  showIcon?: boolean;
  showCategory?: boolean;
  colorScheme?: "purple" | "blue" | "green" | "gold" | "gradient";
}

export default function EloBadge({
  elo,
  size = "medium",
  showIcon = true,
  showCategory = false,
  colorScheme = "purple",
}: EloBadgeProps) {
  const categoria = getCategoriaByElo(elo);

  // Esquemas de cores
  const colors = {
    purple: {
      primary: "#6D4AFF",
      secondary: "#5A3DD9",
      light: "#8B6FFF",
    },
    blue: {
      primary: "#3B82F6",
      secondary: "#2563EB",
      light: "#60A5FA",
    },
    green: {
      primary: "#10B981",
      secondary: "#059669",
      light: "#34D399",
    },
    gold: {
      primary: "#F59E0B",
      secondary: "#D97706",
      light: "#FBBF24",
    },
    gradient: {
      primary: "#6D4AFF",
      secondary: "#8B6FFF",
      light: "#A78BFA",
    },
  };

  const currentColor = colors[colorScheme];

  const sizeStyles = {
    small: {
      container: styles.containerSmall,
      eloText: styles.eloTextSmall,
      categoryText: styles.categoryTextSmall,
      icon: 18,
    },
    medium: {
      container: styles.containerMedium,
      eloText: styles.eloTextMedium,
      categoryText: styles.categoryTextMedium,
      icon: 24,
    },
    large: {
      container: styles.containerLarge,
      eloText: styles.eloTextLarge,
      categoryText: styles.categoryTextLarge,
      icon: 25,
    },
  };

  const currentSize = sizeStyles[size];

  return (
    <View
      style={[
        styles.container,
        currentSize.container,
        {
          backgroundColor: currentColor.primary,
          borderColor: currentColor.light,
        },
      ]}
    >
      {showIcon && (
        <View style={styles.iconContainer}>
          <Ionicons name="trending-up" size={currentSize.icon} color="#FFF" />
        </View>
      )}
      <View style={styles.textContainer}>
        <View style={styles.eloRow}>
          <Text style={[styles.eloText, currentSize.eloText]}>{elo}</Text>
          <Text style={[styles.eloLabel, currentSize.categoryText]}>ELO</Text>
        </View>
        {showCategory && (
          <Text style={[styles.categoryText, currentSize.categoryText]}>
            {categoria}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 2,
  },
  containerSmall: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderRadius: 12,
  },
  containerMedium: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderRadius: 16,
  },
  containerLarge: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderRadius: 20,
  },
  iconContainer: {
    opacity: 0.9,
  },
  textContainer: {
    alignItems: "flex-start",
  },
  eloRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
  },
  eloText: {
    color: "#FFF",
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  eloTextSmall: {
    fontSize: 18,
  },
  eloTextMedium: {
    fontSize: 28,
  },
  eloTextLarge: {
    fontSize: 25,
  },
  eloLabel: {
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "600",
  },
  categoryText: {
    color: "rgba(255, 255, 255, 0.95)",
    fontWeight: "600",
    marginTop: 2,
  },
  categoryTextSmall: {
    fontSize: 10,
  },
  categoryTextMedium: {
    fontSize: 12,
  },
  categoryTextLarge: {
    fontSize: 14,
  },
});
