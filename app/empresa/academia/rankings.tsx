// app/empresa/academia/rankings.tsx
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

export default function RankingsMenuScreen() {
  const router = useRouter();

  const opcoes = [
    {
      id: "criar",
      titulo: "Criar Ranking",
      subtitulo: "Configure um novo sistema de pontuação",
      icone: "add-circle",
      cor: "#06B6D4",
      rota: "/empresa/criar-ranking",
    },
    {
      id: "meus",
      titulo: "Meus Rankings",
      subtitulo: "Gerencie e valide partidas dos rankings",
      icone: "list",
      cor: "#7D3CFF",
      rota: "/empresa/academia/meus-rankings",
    },
  ];

  return (
    <View style={styles.container}>
      <AppHeader title="Rankings" showBack />

      <ScrollView style={styles.scrollView}>
        <View style={styles.header}>
          <Ionicons name="podium" size={48} color="#06B6D4" />
          <Text style={styles.headerTitle}>Gestão de Rankings</Text>
          <Text style={styles.headerSubtitle}>
            Crie e gerencie rankings da sua academia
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
