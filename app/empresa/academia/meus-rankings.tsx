// app/empresa/academia/meus-rankings.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Ranking {
  id: string;
  nome: string;
  formato: string;
  periodo: string;
  status: string;
  categorias: string[];
  maximo_jogadores: number;
  created_at: string;
  participantes_count?: number;
}

const FORMATO_LABELS: Record<string, string> = {
  atp: "ATP Style",
  maui: "Maui",
  vitorias: "Por Vitórias",
  elo: "ELO",
};

const FORMATO_ICONS: Record<string, any> = {
  atp: "trophy",
  maui: "podium",
  vitorias: "checkmark-circle",
  elo: "analytics",
};

const FORMATO_COLORS: Record<string, string> = {
  atp: "#FFB800",
  maui: "#7D3CFF",
  vitorias: "#27C46E",
  elo: "#4A90E2",
};

export default function MeusRankingsScreen() {
  const router = useRouter();
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadRankings();
  }, []);

  async function loadRankings() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // Buscar rankings da empresa
      const { data: rankingsData, error } = await supabase
        .from("rankings")
        .select("*")
        .eq("profile_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Buscar contagem de participantes para cada ranking
      if (rankingsData) {
        const rankingsComContagem = await Promise.all(
          rankingsData.map(async (ranking) => {
            const { count } = await supabase
              .from("ranking_participantes")
              .select("*", { count: "exact", head: true })
              .eq("ranking_id", ranking.id)
              .eq("status", "ativo");

            return {
              ...ranking,
              participantes_count: count || 0,
            };
          })
        );

        setRankings(rankingsComContagem);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os rankings");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleDeleteRanking(rankingId: string, nome: string) {
    Alert.alert(
      "Excluir Ranking",
      `Tem certeza que deseja excluir o ranking "${nome}"? Esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("rankings")
                .delete()
                .eq("id", rankingId);

              if (error) throw error;

              Alert.alert("Sucesso", "Ranking excluído com sucesso!");
              loadRankings();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível excluir o ranking");
            }
          },
        },
      ]
    );
  }

  async function handleToggleStatus(rankingId: string, statusAtual: string) {
    const novoStatus = statusAtual === "ativo" ? "inativo" : "ativo";

    try {
      const { error } = await supabase
        .from("rankings")
        .update({ status: novoStatus })
        .eq("id", rankingId);

      if (error) throw error;

      Alert.alert(
        "Sucesso",
        `Ranking ${novoStatus === "ativo" ? "reativado" : "desativado"} com sucesso!`
      );
      loadRankings();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível alterar o status do ranking");
    }
  }

  function renderRankingCard({ item }: { item: Ranking }) {
    const formatoColor = FORMATO_COLORS[item.formato] || "#999";
    const formatoIcon = FORMATO_ICONS[item.formato] || "trophy";
    const formatoLabel = FORMATO_LABELS[item.formato] || item.formato;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.formatoIcon,
                { backgroundColor: formatoColor + "20" },
              ]}
            >
              <Ionicons name={formatoIcon} size={24} color={formatoColor} />
            </View>
            <View style={styles.cardHeaderInfo}>
              <Text style={styles.cardTitle}>{item.nome}</Text>
              <Text style={styles.cardSubtitle}>{formatoLabel}</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusBadge,
              item.status === "ativo"
                ? styles.statusBadgeAtivo
                : styles.statusBadgeInativo,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                item.status === "ativo"
                  ? styles.statusBadgeTextAtivo
                  : styles.statusBadgeTextInativo,
              ]}
            >
              {item.status === "ativo" ? "Ativo" : "Inativo"}
            </Text>
          </View>
        </View>

        <View style={styles.cardStats}>
          <View style={styles.stat}>
            <Ionicons name="people" size={20} color="#666" />
            <Text style={styles.statText}>
              {item.participantes_count || 0} jogadores
            </Text>
          </View>

          <View style={styles.stat}>
            <Ionicons name="calendar" size={20} color="#666" />
            <Text style={styles.statText}>{item.periodo}</Text>
          </View>

          <View style={styles.stat}>
            <Ionicons name="ribbon" size={20} color="#666" />
            <Text style={styles.statText}>
              {item.categorias.length} categorias
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() =>
              router.push(`/rankings/${item.id}` as any)
            }
          >
            <Ionicons name="list-outline" size={18} color="#7D3CFF" />
            <Text style={styles.actionButtonText}>Ver Tabela</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() =>
              router.push(`/empresa/academia/ranking/${item.id}/gerenciar` as any)
            }
          >
            <Ionicons name="settings-outline" size={16} color="#7D3CFF" />
            <Text style={styles.actionButtonText}>Gerenciar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleToggleStatus(item.id, item.status)}
          >
            <Ionicons
              name={item.status === "ativo" ? "pause-circle-outline" : "play-circle-outline"}
              size={18}
              color="#FF6B6B"
            />
            <Text style={styles.actionButtonText}>
              {item.status === "ativo" ? "Desativar" : "Ativar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleDeleteRanking(item.id, item.nome)}
          >
            <Ionicons name="trash-outline" size={16} color="#FF6B6B" />
            <Text style={[styles.actionButtonText, { color: "#FF6B6B" }]}>
              Excluir
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Rankings" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Rankings" />

      <View style={styles.content}>
        {rankings.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={80} color="#CCC" />
            <Text style={styles.emptyTitle}>Nenhum ranking criado</Text>
            <Text style={styles.emptyText}>
              Crie seu primeiro ranking para começar a gerenciar competições!
            </Text>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => router.push("/empresa/criar-ranking")}
            >
              <Ionicons name="add-circle" size={24} color="#FFF" />
              <Text style={styles.createButtonText}>Criar Ranking</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              data={rankings}
              renderItem={renderRankingCard}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadRankings();
                  }}
                  colors={["#7D3CFF"]}
                />
              }
            />

            <TouchableOpacity
              style={styles.fab}
              onPress={() => router.push("/empresa/criar-ranking")}
            >
              <Ionicons name="add" size={32} color="#FFF" />
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 16,
    paddingBottom: 80,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  formatoIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  cardHeaderInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#6B7280",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusBadgeAtivo: {
    backgroundColor: "#D1FAE5",
  },
  statusBadgeInativo: {
    backgroundColor: "#FEE2E2",
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusBadgeTextAtivo: {
    color: "#065F46",
  },
  statusBadgeTextInativo: {
    color: "#991B1B",
  },
  cardStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: "#6B7280",
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  actionButtonText: {
    fontSize: 12,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  createButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});
