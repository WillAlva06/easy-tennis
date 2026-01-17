// components/AppHeader.tsx - VERSÃO ORIGINAL RESTAURADA
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import NotificationBell from "./NotificationBell";

interface Props {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  showNotifications?: boolean;
  rightIcon?: React.ReactNode;
}

export default function AppHeader({ 
  title, 
  subtitle, 
  showBack = false, 
  showNotifications = true,
  rightIcon 
}: Props) {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {showBack ? (
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={26} color="#6D4AFF" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 26 }} />
        )}

        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        {rightIcon ? (
          rightIcon
        ) : showNotifications ? (
          <NotificationBell />
        ) : (
          <View style={{ width: 26 }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 55,            // AUMENTADO → deixa o header mais grosso
    paddingBottom: 18,         // Aumentado também
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    paddingRight: 10,
    paddingVertical: 4,
  },
  textContainer: {
    flex: 1,
    alignItems: "center",
  },
  title: {
    fontSize: 22,              // Maior
    color: "#6D4AFF",
    fontWeight: "700",
    marginBottom: 2,           // Empurra o texto um pouco para baixo
  },
  subtitle: {
    fontSize: 13,
    color: "#777",
    marginTop: 2,
  },
});
