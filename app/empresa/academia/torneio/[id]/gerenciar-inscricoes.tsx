// app/empresa/academia/torneio/[id]/gerenciar-inscricoes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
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
  Modal,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";

type Inscricao = {
  id: string;
  categoria: string;
  tipo_inscricao: string;
  status: string;
  elo_no_momento: number;
  categoria_sugerida: string;
  observacoes?: string | null;
  created_at: string;
  jogador: {
    id: string;
    name: string;
    email: string;
  };
};

type Torneio = {
  id: string;
  nome: string;
  tipo_inscricao: string;
};

export default function GerenciarInscricoesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [torneio, setTorneio] = useState<Torneio | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<"todas" | "pendente" | "aprovada" | "rejeitada">("todas");
  const [showFiltroModal, setShowFiltroModal] = useState(false);

  useEffect(() => {
    loadData();
  }, [id, filtroStatus]);

  async function loadData() {
    try {
      setLoading(true);

      // Carregar torneio
      const { data: torneioData, error: torneioError } = await supabase
        .from("torneios")
        .select("id, nome, tipo_inscricao")
        .eq("id", id)
        .single();

      if (torneioError) throw torneioError;
      setTorneio(torneioData);

      // Carregar inscrições
      let query = supabase
        .from("torneio_inscricoes")
        .select(
          `
          *,
          jogador:profiles!jogador_id(id, name, email)
        `
        )
        .eq("torneio_id", id)
        .order("created_at", { ascending: false });

      if (filtroStatus !== "todas") {
        query = query.eq("status", filtroStatus);
      }

      const { data: inscricoesData, error: inscricoesError } = await query;

      if (inscricoesError) throw inscricoesError;

      const inscricoesFormatadas = (inscricoesData || []).map((i: any) => ({
        ...i,
        jogador: Array.isArray(i.jogador) ? i.jogador[0] : i.jogador,
      }));

      setInscricoes(inscricoesFormatadas);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as inscrições");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadData();
  }

  async function handleAprovar(inscricaoId: string) {
    try {
      const { error } = await supabase
        .from("torneio_inscricoes")
        .update({ status: "aprovada", updated_at: new Date().toISOString() })
        .eq("id", inscricaoId);

      if (error) throw error;

      Alert.alert("Sucesso", "Inscrição aprovada!");
      loadData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível aprovar a inscrição");
    }
  }

  async function handleRejeitar(inscricaoId: string) {
    Alert.alert(
      "Rejeitar Inscrição",
      "Tem certeza que deseja rejeitar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Rejeitar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("torneio_inscricoes")
                .update({ status: "rejeitada", updated_at: new Date().toISOString() })
                .eq("id", inscricaoId);

              if (error) throw error;

              Alert.alert("Sucesso", "Inscrição rejeitada");
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível rejeitar a inscrição");
            }
          },
        },
      ]
    );
  }

  function formatarCategoria(cat: string): string {
    if (cat.startsWith("custom_")) {
      const partes = cat.split("_");
      return partes.slice(2).join(" ");
    }

    const partes = cat.split("_");
    const generoMap: Record<string, string> = {
      masculino: "Masculino",
      feminino: "Feminino",
      misto: "Misto",
    };
    const tipoMap: Record<string, string> = {
      simples: "Simples",
      duplas: "Duplas",
    };
    const nivelMap: Record<string, string> = {
      avancado: "Avançado",
      intermediario_a: "Intermediário A",
      intermediario_b: "Intermediário B",
      intermediario_c: "Intermediário C",
      basico: "Básico",
      iniciante: "Iniciante",
    };

    return `${generoMap[partes[0]] || ""} ${tipoMap[partes[1]] || ""} ${nivelMap[partes[2]] || ""}`.trim();
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const ano = data.getFullYear();
    const hora = data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dia}/${mes}/${ano} às ${hora}`;
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "aprovada":
        return "#27C46E";
      case "pendente":
        return "#FFB800";
      case "rejeitada":
        return "#FF6B6B";
      case "cancelada":
        return "#999";
      default:
        return "#999";
    }
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "aprovada":
        return "Aprovada";
      case "pendente":
        return "Pendente";
      case "rejeitada":
        return "Rejeitada";
      case "cancelada":
        return "Cancelada";
      default:
        return status;
    }
  }

  function renderInscricao({ item }: { item: Inscricao }) {
    const isPendente = item.status === "pendente";
    const mostrarElo = torneio?.tipo_inscricao === "por_elo";

    return (
      <View style={styles.inscricaoCard}>
        <View style={styles.inscricaoHeader}>
          <TouchableOpacity 
            style={styles.jogadorInfo}
            onPress={() => router.push(`/atleta/${item.jogador?.id}` as any)}
            activeOpacity={0.7}
          >
            <Ionicons name="person-circle" size={40} color="#7D3CFF" />
            <View style={{ flex: 1 }}>
              <Text style={styles.jogadorNome}>
                {item.jogador?.name || "Sem nome"}
                <Text style={styles.verPerfilIcon}> 👁️</Text>
              </Text>
              <Text style={styles.jogadorEmail}>{item.jogador?.email}</Text>
            </View>
          </TouchableOpacity>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(item.status) },
            ]}
          >
            <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
          </View>
        </View>

        <View style={styles.inscricaoBody}>
          <View style={styles.infoRow}>
            <Ionicons name="trophy" size={16} color="#666" />
            <Text style={styles.infoText}>
              {formatarCategoria(item.categoria)} - {item.tipo_inscricao.charAt(0).toUpperCase() + item.tipo_inscricao.slice(1)}
            </Text>
          </View>

          {mostrarElo && (
            <>
              <View style={styles.infoRow}>
                <Ionicons name="stats-chart" size={16} color="#666" />
                <Text style={styles.infoText}>
                  ELO: {item.elo_no_momento} ({item.categoria_sugerida})
                </Text>
              </View>

              {item.categoria !== item.categoria_sugerida?.toLowerCase().replace(/ /g, "_") && (
                <View style={styles.alertaCategoria}>
                  <Ionicons name="warning" size={16} color="#FF9500" />
                  <Text style={styles.alertaCategoriaText}>
                    Inscrito em: {formatarCategoria(item.categoria)}{"\n"}
                    Sugerida: {item.categoria_sugerida}
                  </Text>
                </View>
              )}
            </>
          )}

          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#666" />
            <Text style={styles.infoText}>{formatarData(item.created_at)}</Text>
          </View>

          {item.observacoes && (
            <View style={styles.observacoesContainer}>
              <Ionicons name="chatbubble-outline" size={16} color="#7D3CFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.observacoesLabel}>Justificativa:</Text>
                <Text style={styles.observacoesText}>{item.observacoes}</Text>
              </View>
            </View>
          )}
        </View>

        {isPendente && (
          <View style={styles.inscricaoActions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.aprovarButton]}
              onPress={() => handleAprovar(item.id)}
            >
              <Ionicons name="checkmark-circle" size={20} color="#FFF" />
              <Text style={styles.actionButtonText}>Aprovar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.rejeitarButton]}
              onPress={() => handleRejeitar(item.id)}
            >
              <Ionicons name="close-circle" size={20} color="#FFF" />
              <Text style={styles.actionButtonText}>Rejeitar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  const estatisticas = {
    total: inscricoes.length,
    pendentes: inscricoes.filter((i) => i.status === "pendente").length,
    aprovadas: inscricoes.filter((i) => i.status === "aprovada").length,
    rejeitadas: inscricoes.filter((i) => i.status === "rejeitada").length,
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Gerenciar Inscrições"
          subtitle={torneio?.nome || "Carregando..."}
          showBack
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Gerenciar Inscrições"
        subtitle={torneio?.nome || ""}
        showBack
      />

      {/* Estatísticas */}
      <View style={styles.estatisticasContainer}>
        <View style={styles.estatisticaCard}>
          <Text style={styles.estatisticaValor}>{estatisticas.total}</Text>
          <Text style={styles.estatisticaLabel}>Total</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#FFF9E6" }]}>
          <Text style={[styles.estatisticaValor, { color: "#FFB800" }]}>
            {estatisticas.pendentes}
          </Text>
          <Text style={styles.estatisticaLabel}>Pendentes</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#E8F5E9" }]}>
          <Text style={[styles.estatisticaValor, { color: "#27C46E" }]}>
            {estatisticas.aprovadas}
          </Text>
          <Text style={styles.estatisticaLabel}>Aprovadas</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#FFEBEE" }]}>
          <Text style={[styles.estatisticaValor, { color: "#FF6B6B" }]}>
            {estatisticas.rejeitadas}
          </Text>
          <Text style={styles.estatisticaLabel}>Rejeitadas</Text>
        </View>
      </View>

      {/* Filtro */}
      <View style={styles.filtroContainer}>
        <TouchableOpacity
          style={styles.filtroButton}
          onPress={() => setShowFiltroModal(true)}
        >
          <Ionicons name="filter" size={20} color="#7D3CFF" />
          <Text style={styles.filtroButtonText}>
            {filtroStatus === "todas" ? "Todas" : getStatusLabel(filtroStatus)}
          </Text>
          <Ionicons name="chevron-down" size={20} color="#7D3CFF" />
        </TouchableOpacity>
      </View>

      {/* Lista de Inscrições */}
      {inscricoes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="clipboard-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhuma inscrição encontrada</Text>
          <Text style={styles.emptySubtext}>
            {filtroStatus === "todas"
              ? "Ainda não há inscrições neste torneio"
              : `Não há inscrições com status "${getStatusLabel(filtroStatus)}"`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={inscricoes}
          renderItem={renderInscricao}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        />
      )}

      {/* Modal de Filtro */}
      <Modal
        visible={showFiltroModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowFiltroModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowFiltroModal(false)}
        >
          <View style={styles.filtroModal}>
            <Text style={styles.filtroModalTitle}>Filtrar por status</Text>
            {["todas", "pendente", "aprovada", "rejeitada"].map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filtroOption,
                  filtroStatus === status && styles.filtroOptionSelected,
                ]}
                onPress={() => {
                  setFiltroStatus(status as any);
                  setShowFiltroModal(false);
                }}
              >
                <Text
                  style={[
                    styles.filtroOptionText,
                    filtroStatus === status && styles.filtroOptionTextSelected,
                  ]}
                >
                  {status === "todas" ? "Todas" : getStatusLabel(status)}
                </Text>
                {filtroStatus === status && (
                  <Ionicons name="checkmark" size={20} color="#7D3CFF" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>    </View>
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
  estatisticasContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
  },
  estatisticaCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  estatisticaValor: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
  },
  estatisticaLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  filtroContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  filtroButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filtroButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
  },
  inscricaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  inscricaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  jogadorInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  jogadorNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  verPerfilIcon: {
    fontSize: 14,
    opacity: 0.6,
  },
  jogadorEmail: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  inscricaoBody: {
    gap: 8,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#666",
  },
  alertaCategoria: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF9E6",
    padding: 8,
    borderRadius: 8,
  },
  alertaCategoriaText: {
    fontSize: 13,
    color: "#FF9500",
    flex: 1,
  },
  observacoesContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F0EBFF",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  observacoesLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7D3CFF",
    marginBottom: 4,
  },
  observacoesText: {
    fontSize: 13,
    color: "#333",
    lineHeight: 18,
  },
  inscricaoActions: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  aprovarButton: {
    backgroundColor: "#27C46E",
  },
  rejeitarButton: {
    backgroundColor: "#FF6B6B",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  filtroModal: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 300,
  },
  filtroModalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  filtroOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  filtroOptionSelected: {
    backgroundColor: "#F0EBFF",
  },
  filtroOptionText: {
    fontSize: 16,
    color: "#333",
  },
  filtroOptionTextSelected: {
    fontWeight: "600",
    color: "#7D3CFF",
  },
});
