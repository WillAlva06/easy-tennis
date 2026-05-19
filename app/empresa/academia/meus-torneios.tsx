// app/empresa/academia/meus-torneios.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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
  // campos calculados
  total_inscritos?: number;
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

      if (error) return;

      // Buscar contagem de inscritos para cada torneio
      const torneiosComInscritos = await Promise.all(
        (data || []).map(async (t) => {
          const { count } = await supabase
            .from("torneio_inscricoes")
            .select("id", { count: "exact", head: true })
            .eq("torneio_id", t.id)
            .eq("status", "aprovada");
          return { ...t, total_inscritos: count ?? 0 };
        })
      );

      setTorneios(torneiosComInscritos);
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
    if (!dateString) return "--";
    // Pegar apenas a parte da data (YYYY-MM-DD) para evitar conversão de fuso
    const parts = dateString.substring(0, 10).split("-");
    const day = parts[2];
    const month = parts[1];
    return `${day}/${month}`;
  }

  function getStatusTorneio(item: Torneio): { label: string; color: string } {
    const agora = new Date();
    const inicio = new Date(item.data_inicio);
    const fim = new Date(item.data_fim);

    if (item.status === "cancelado") return { label: "Cancelado", color: "#FF6B6B" };
    if (item.status === "finalizado" || agora > fim) return { label: "Finalizado", color: "#9CA3AF" };
    if (item.status === "em_andamento" || (agora >= inicio && agora <= fim))
      return { label: "Em Andamento", color: "#F59E0B" };

    return { label: "Em Breve", color: "#3B82F6" };
  }

  function getStatusInscricoes(item: Torneio): { label: string; color: string } {
    const agora = new Date();
    const inicioInsc = item.config?.data_inicio_inscricoes
      ? new Date(item.config.data_inicio_inscricoes)
      : null;
    const fimInsc = item.config?.data_fim_inscricoes
      ? new Date(item.config.data_fim_inscricoes)
      : null;

    if (!item.inscricoes_abertas) return { label: "Inscrições Fechadas", color: "#FF6B6B" };
    if (inicioInsc && agora < inicioInsc) return { label: "Inscrições em Breve", color: "#3B82F6" };
    if (fimInsc && agora > fimInsc) return { label: "Inscrições Encerradas", color: "#9CA3AF" };
    return { label: "Inscrições Abertas", color: "#27C46E" };
  }

  async function handleDeleteTorneio(torneioId: string, torneioNome: string) {
    Alert.alert(
      "Excluir Torneio",
      `Tem certeza que deseja excluir "${torneioNome}"? Esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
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
            } catch {
              Alert.alert("Erro", "Ocorreu um erro ao excluir o torneio.");
            }
          },
        },
      ]
    );
  }

  function renderTorneio({ item }: { item: Torneio }) {
    const statusTorneio = getStatusTorneio(item);
    const statusInsc = getStatusInscricoes(item);
    const numCategorias = item.categorias_aceitas?.length ?? 0;

    return (
      <View style={styles.card}>
        {/* Linha de ícone + título */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.trophyIcon}>
            <Ionicons name="trophy" size={20} color="#FFB800" />
          </View>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.nome}
          </Text>
        </View>

        {/* Badges: status torneio + inscrições + privacidade + ELO */}
        <View style={styles.badgesRow}>
          <View style={[styles.badge, { backgroundColor: statusInsc.color + "22", borderColor: statusInsc.color }]}>
            <View style={[styles.badgeDot, { backgroundColor: statusInsc.color }]} />
            <Text style={[styles.badgeText, { color: statusInsc.color }]}>{statusInsc.label}</Text>
          </View>

          <View style={[styles.badge, { backgroundColor: statusTorneio.color + "22", borderColor: statusTorneio.color }]}>
            <Text style={[styles.badgeText, { color: statusTorneio.color }]}>{statusTorneio.label}</Text>
          </View>

          {item.visibilidade === "privado" && (
            <View style={[styles.badge, { backgroundColor: "#7D3CFF22", borderColor: "#7D3CFF" }]}>
              <Ionicons name="lock-closed" size={10} color="#7D3CFF" />
              <Text style={[styles.badgeText, { color: "#7D3CFF" }]}>Privado</Text>
            </View>
          )}

          {item.tipo_inscricao === "por_elo" && (
            <View style={[styles.badge, { backgroundColor: "#FF6B6B22", borderColor: "#FF6B6B" }]}>
              <Text style={[styles.badgeText, { color: "#FF6B6B" }]}>Por ELO</Text>
            </View>
          )}
        </View>

        {/* Divisor */}
        <View style={styles.divider} />

        {/* Informações em grade 2 colunas */}
        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Ionicons name="calendar-outline" size={14} color="#7D3CFF" />
            <View>
              <Text style={styles.infoLabel}>Período</Text>
              <Text style={styles.infoValue}>
                {formatDate(item.data_inicio)} – {formatDate(item.data_fim)}
              </Text>
            </View>
          </View>

          <View style={styles.infoItem}>
            <Ionicons name="location-outline" size={14} color="#7D3CFF" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Local</Text>
              <Text style={styles.infoValue} numberOfLines={1}>{item.local || "—"}</Text>
            </View>
          </View>

          <View style={styles.infoItem}>
            <Ionicons name="grid-outline" size={14} color="#7D3CFF" />
            <View>
              <Text style={styles.infoLabel}>Categorias</Text>
              <Text style={styles.infoValue}>{numCategorias}</Text>
            </View>
          </View>

          <View style={styles.infoItem}>
            <Ionicons name="people-outline" size={14} color="#7D3CFF" />
            <View>
              <Text style={styles.infoLabel}>Inscritos</Text>
              <Text style={styles.infoValue}>{item.total_inscritos ?? 0}</Text>
            </View>
          </View>
        </View>

        {/* Botões de Ação */}
        <View style={styles.actionsGrid}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.gridButton, styles.primaryButton]}
              onPress={() =>
                router.push(`/empresa/academia/torneio/${item.id}/gerenciar-inscricoes` as any)
              }
            >
              <Ionicons name="people" size={22} color="#FFF" />
              <Text style={styles.gridButtonText}>Inscrições</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.successButton]}
              onPress={() =>
                router.push(`/empresa/academia/torneio/${item.id}/gerenciar-chaves` as any)
              }
            >
              <Ionicons name="git-network" size={22} color="#FFF" />
              <Text style={styles.gridButtonText}>Chaves</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, { backgroundColor: "#0EA5E9" }]}
              onPress={() =>
                router.push(`/empresa/academia/torneio/${item.id}/montar-chave-manual` as any)
              }
            >
              <Ionicons name="construct" size={22} color="#FFF" />
              <Text style={styles.gridButtonText}>Montar Manual</Text>
            </TouchableOpacity>

            {item.visibilidade === "privado" ? (
              <TouchableOpacity
                style={[styles.gridButton, styles.warningButton]}
                onPress={() =>
                  router.push(`/empresa/academia/torneio/${item.id}/gerenciar-solicitacoes` as any)
                }
              >
                <Ionicons name="mail" size={22} color="#FFF" />
                <Text style={styles.gridButtonText}>Solicitações</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.gridButtonEmpty} />
            )}
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.gridButton, styles.secondaryButton]}
              onPress={() =>
                router.push(`/empresa/academia/editar-torneio/${item.id}` as any)
              }
            >
              <Ionicons name="create" size={22} color="#7D3CFF" />
              <Text style={[styles.gridButtonText, { color: "#7D3CFF" }]}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.secondaryButton]}
              onPress={() => router.push(`/torneios/${item.id}` as any)}
            >
              <Ionicons name="eye" size={22} color="#7D3CFF" />
              <Text style={[styles.gridButtonText, { color: "#7D3CFF" }]}>Visualizar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridButton, styles.dangerButton]}
              onPress={() => handleDeleteTorneio(item.id, item.nome)}
            >
              <Ionicons name="trash" size={22} color="#FFF" />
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
      <AppHeader title="Meus Torneios" subtitle="Gerenciar torneios" showBack={true} />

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

      {torneios.length > 0 && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push("/empresa/academia/criar-torneio")}
        >
          <Ionicons name="add" size={32} color="#FFF" />
        </TouchableOpacity>
      )}
    </View>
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
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  trophyIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FFF9E6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FFE082",
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    lineHeight: 22,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginBottom: 12,
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 14,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    width: "46%",
  },
  infoLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 13,
    color: "#111827",
    fontWeight: "600",
    marginTop: 1,
  },
  actionsGrid: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 14,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  gridButton: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 12,
    gap: 5,
    minHeight: 64,
  },
  gridButtonEmpty: {
    flex: 1,
  },
  gridButtonText: {
    fontSize: 11,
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
    borderWidth: 1,
    borderColor: "#DDD6FE",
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
