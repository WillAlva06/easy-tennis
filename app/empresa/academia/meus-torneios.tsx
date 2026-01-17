import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

interface Torneio {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  status: string;
  categorias_aceitas: string[];
  max_inscritos_por_categoria: number;
  visibilidade: string;
  tipo_inscricao: string;
  inscricoes_abertas: boolean;
  config: {
    taxa_inscricao?: number;
    data_inicio_inscricoes?: string;
    data_fim_inscricoes?: string;
  };
  created_at: string;
}

export default function MeusTorneiosScreen() {
  const { user } = useAuth();
  const [torneios, setTorneios] = useState<Torneio[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadTorneios();
  }, []);

  async function loadTorneios() {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      // Buscar empresa do usuário
      const { data: empresa } = await supabase
        .from("empresas")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!empresa) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const { data, error } = await supabase
        .from("torneios")
        .select("*")
        .eq("empresa_id", empresa.id)
        .order("created_at", { ascending: false });

      if (error) {
        return;
      }

      setTorneios(data || []);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadTorneios();
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "aberto":
        return "#27C46E";
      case "em_andamento":
        return "#FFB800";
      case "finalizado":
        return "#999";
      case "cancelado":
        return "#FF6B6B";
      default:
        return "#999";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "aberto":
        return "Aberto";
      case "em_andamento":
        return "Em Andamento";
      case "finalizado":
        return "Finalizado";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  }

  async function handleDeleteTorneio(torneioId: string, torneioNome: string) {
    Alert.alert(
      "Excluir Torneio",
      `Tem certeza que deseja excluir o torneio "${torneioNome}"? Esta ação não pode ser desfeita.`,
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("torneios")
                .delete()
                .eq("id", torneioId);

              if (error) {
                Alert.alert("Erro", "Não foi possível excluir o torneio.");
                return;
              }

              Alert.alert("Sucesso", "Torneio excluído com sucesso!");
              loadTorneios();
            } catch (err) {
              Alert.alert("Erro", "Ocorreu um erro ao excluir o torneio.");
            }
          },
        },
      ]
    );
  }

  function renderTorneio({ item }: { item: Torneio }) {
    return (
      <View style={styles.card}>
        {/* Header do Card */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="trophy" size={24} color="#FFB800" />
            <View style={styles.titleContainer}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.nome}
              </Text>
              <View style={styles.badgesRow}>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(item.status) },
                  ]}
                >
                  <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
                </View>
                {item.visibilidade === "privado" && (
                  <View style={[styles.statusBadge, { backgroundColor: "#7D3CFF" }]}>
                    <Text style={styles.statusText}>Privado</Text>
                  </View>
                )}
                {item.tipo_inscricao === "por_elo" && (
                  <View style={[styles.statusBadge, { backgroundColor: "#FF6B6B" }]}>
                    <Text style={styles.statusText}>Por ELO</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Informações do Torneio */}
        <View style={styles.cardBody}>
          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#666" />
            <Text style={styles.infoText}>
              {formatDate(item.data_inicio)} - {formatDate(item.data_fim)}
            </Text>
          </View>

          {item.config?.data_inicio_inscricoes && item.config?.data_fim_inscricoes && (
            <View style={styles.infoRow}>
              <Ionicons name="clipboard" size={16} color="#666" />
              <Text style={styles.infoText}>
                Inscrições: {formatDate(item.config.data_inicio_inscricoes)} -{" "}
                {formatDate(item.config.data_fim_inscricoes)}
              </Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color="#666" />
            <Text style={styles.infoText}>{item.local}</Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="people" size={16} color="#666" />
            <Text style={styles.infoText}>
              {item.max_inscritos_por_categoria} vagas por categoria
            </Text>
          </View>

          {(item.config?.taxa_inscricao || 0) > 0 && (
            <View style={styles.infoRow}>
              <Ionicons name="cash" size={16} color="#666" />
              <Text style={styles.infoText}>
                R$ {(item.config?.taxa_inscricao || 0).toFixed(2)}
              </Text>
            </View>
          )}
        </View>

        {/* Botões de Ação - Grid 2x3 */}
        <View style={styles.actionsGrid}>
          {/* Linha 1 */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.gridButton, styles.primaryButton]}
              onPress={() =>
                router.push(
                  `/empresa/academia/torneio/${item.id}/gerenciar-inscricoes` as any
                )
              }
            >
              <Ionicons name="people" size={24} color="#FFF" />
              <Text style={styles.gridButtonText}>Inscrições</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.successButton]}
              onPress={() =>
                router.push(
                  `/empresa/academia/torneio/${item.id}/gerenciar-chaves` as any
                )
              }
            >
              <Ionicons name="git-network" size={24} color="#FFF" />
              <Text style={styles.gridButtonText}>Chaves</Text>
            </TouchableOpacity>

            {item.visibilidade === "privado" ? (
              <TouchableOpacity
                style={[styles.gridButton, styles.warningButton]}
                onPress={() =>
                  router.push(
                    `/empresa/academia/torneio/${item.id}/gerenciar-solicitacoes` as any
                  )
                }
              >
                <Ionicons name="mail" size={24} color="#FFF" />
                <Text style={styles.gridButtonText}>Solicitações</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.gridButtonEmpty} />
            )}
          </View>

          {/* Linha 2 */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.gridButton, styles.secondaryButton]}
              onPress={() =>
                router.push(`/empresa/academia/editar-torneio/${item.id}` as any)
              }
            >
              <Ionicons name="create" size={24} color="#7D3CFF" />
              <Text style={[styles.gridButtonText, { color: "#7D3CFF" }]}>
                Editar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.secondaryButton]}
              onPress={() => router.push(`/torneios/${item.id}` as any)}
            >
              <Ionicons name="eye" size={24} color="#7D3CFF" />
              <Text style={[styles.gridButtonText, { color: "#7D3CFF" }]}>
                Visualizar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.dangerButton]}
              onPress={() => handleDeleteTorneio(item.id, item.nome)}
            >
              <Ionicons name="trash" size={24} color="#FFF" />
              <Text style={styles.gridButtonText}>Excluir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Torneios" subtitle="Gerenciar torneios" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Torneios" subtitle="Gerenciar torneios" showBack />

      {torneios.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="trophy-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhum torneio criado</Text>
          <Text style={styles.emptySubtext}>
            Crie seu primeiro torneio e comece a organizar competições!
          </Text>
          <TouchableOpacity
            style={styles.createButtonEmpty}
            onPress={() => router.push("/empresa/academia/criar-torneio")}
          >
            <Ionicons name="add-circle" size={24} color="#FFF" />
            <Text style={styles.createButtonText}>Criar Primeiro Torneio</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={torneios}
          renderItem={renderTorneio}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        />
      )}

      {/* FAB - Floating Action Button */}
      {torneios.length > 0 && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push("/empresa/academia/criar-torneio")}
        >
          <Ionicons name="add" size={32} color="#FFF" />
        </TouchableOpacity>
      )}    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 20,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    flex: 1,
  },
  titleContainer: {
    flex: 1,
    gap: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "600",
  },
  cardBody: {
    gap: 8,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    fontSize: 13,
    color: "#666",
    flex: 1,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 12,
    marginBottom: 12,
  },
  categoriasList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
  },
  categoriaChip: {
    backgroundColor: "#E8E0FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoriaText: {
    fontSize: 11,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  moreText: {
    fontSize: 11,
    color: "#999",
    fontWeight: "600",
  },
  actionsGrid: {
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 16,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  gridButton: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 6,
    minHeight: 70,
  },
  gridButtonEmpty: {
    flex: 1,
  },
  gridButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: "#7D3CFF",
  },
  successButton: {
    backgroundColor: "#27C46E",
  },
  warningButton: {
    backgroundColor: "#FF9500",
  },
  secondaryButton: {
    backgroundColor: "#F0EBFF",
  },
  dangerButton: {
    backgroundColor: "#FF6B6B",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#999",
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#CCC",
    marginTop: 8,
    textAlign: "center",
  },
  createButtonEmpty: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    marginTop: 24,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
