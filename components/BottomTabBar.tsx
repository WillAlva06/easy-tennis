// components/BottomTabBar.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter, usePathname } from "expo-router";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function BottomTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  // Determinar qual aba está ativa
  const isActive = (route: string) => {
    if (route === "/(tabs)/menu") {
      return pathname === "/" || pathname.includes("/menu");
    }
    return pathname.includes(route.replace("/(tabs)/", ""));
  };

  const getColor = (route: string) => {
    return isActive(route) ? "#6D4AFF" : "#999";
  };

  // Ajustar padding por plataforma
  const getPaddingBottom = () => {
    if (Platform.OS === 'ios') {
      return insets.bottom > 0 ? insets.bottom - 20 : 8; // iOS: reduz 10px do insets ou 8px fixo
    } else {
      return insets.bottom > 0 ? insets.bottom : 12; // Android: mantém original
    }
  };

  return (
    <View
      style={[
        styles.tabBar,
        { paddingBottom: getPaddingBottom() },
      ]}
    >
      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => router.push("/(tabs)/menu" as any)}
      >
        <Ionicons
          name={isActive("/(tabs)/menu") ? "home" : "home-outline"}
          size={22}
          color={getColor("/(tabs)/menu")}
        />
        <Text style={[styles.tabLabel, { color: getColor("/(tabs)/menu") }]}>
          Início
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => router.push("/(tabs)/amistoso" as any)}
      >
        <Ionicons
          name={isActive("/(tabs)/amistoso") ? "tennisball" : "tennisball-outline"}
          size={22}
          color={getColor("/(tabs)/amistoso")}
        />
        <Text style={[styles.tabLabel, { color: getColor("/(tabs)/amistoso") }]}>
          Amistoso
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => router.push("/(tabs)/conquistas" as any)}
      >
        <Ionicons
          name={isActive("/(tabs)/conquistas") ? "trophy" : "trophy-outline"}
          size={22}
          color={getColor("/(tabs)/conquistas")}
        />
        <Text style={[styles.tabLabel, { color: getColor("/(tabs)/conquistas") }]}>
          Conquistas
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => router.push("/(tabs)/eventos" as any)}
      >
        <Ionicons
          name={isActive("/(tabs)/eventos") ? "calendar" : "calendar-outline"}
          size={22}
          color={getColor("/(tabs)/eventos")}
        />
        <Text style={[styles.tabLabel, { color: getColor("/(tabs)/eventos") }]}>
          Eventos
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => router.push("/(tabs)/profile" as any)}
      >
        <Ionicons
          name={isActive("/(tabs)/profile") ? "person" : "person-outline"}
          size={22}
          color={getColor("/(tabs)/profile")}
        />
        <Text style={[styles.tabLabel, { color: getColor("/(tabs)/profile") }]}>
          Perfil
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 8,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  tabLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: "500",
  },
});
