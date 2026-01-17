// app/empresa/academia/torneios.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";

export default function TorneiosMenuScreen() {
  const router = useRouter();

  const opcoes = [
    {
      id: "criar",
      titulo: "Criar Torneio",
      subtitulo: "Organize um novo torneio na sua academia",
      icone: "add-circle",
      cor: "#EC4899",
      rota: "/empresa/academia/criar-torneio",
    },
    {
      id: "meus",
      titulo: "Meus Torneios",
      subtitulo: "Gerencie, edite e exclua seus torneios",
      icone: "list",
      cor: "#8B5CF6",
      rota: "/empresa/academia/meus-torneios",
    },
  ];

  return (
    <View style={styles.container}>
      <AppHeader title="Torneios" showBack />

      <ScrollView style={styles.scrollView}>
        <View style={styles.header}>
          <Ionicons name="trophy" size={48} color="#EC4899" />
          <Text style={styles.headerTitle}>Gestão de Torneios</Text>
          <Text style={styles.headerSubtitle}>
            Crie e gerencie torneios da sua academia
          </Text>
        </View>

        <View style={styles.cardsContainer}>
          {opcoes.map((opcao) => (
            <TouchableOpacity
              key={opcao.id}
              style={styles.card}
              onPress={() => router.push(opcao.rota as any)}
            >
              <View style={[styles.iconContainer, { backgroundColor: opcao.cor + "20" }]}>
                <Ionicons name={opcao.icone as any} size={32} color={opcao.cor} />
              </View>

              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{opcao.titulo}</Text>
                <Text style={styles.cardSubtitle}>{opcao.subtitulo}</Text>
              </View>

              <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  scrollView: {
    flex: 1,
  },
  header: {
    backgroundColor: "#FFF",
    padding: 32,
    alignItems: "center",
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
  },
  cardsContainer: {
    padding: 16,
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 16,
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
});
