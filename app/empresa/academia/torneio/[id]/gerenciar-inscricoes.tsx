// app/empresa/academia/torneio/[id]/gerenciar-inscricoes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";
import { notifyTournamentInscriptionConfirmed } from "../../../../../lib/notifications";

const SUPABASE_URL = "https://xkdvzqzqzqzqzqzqzqzq.supabase.co"; // será sobrescrito pelo normalizeImageUrl

function normalizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("avatar_")) return null;
  if (url.startsWith("http")) return url;
  // Caminho relativo no bucket avatars
  const { data } = supabase.storage.from("avatars").getPublicUrl(url);
  return data?.publicUrl ?? null;
}

type Inscricao = {
  id: string;
  categoria: string;
  tipo_inscricao: string;
  status: string;
  elo_no_momento: number;
  categoria_sugerida: string;
  observacoes?: string | null;
  tamanho_camiseta?: string | null;
  tamanho_camiseta_parceiro?: string | null;
  parceiro_id?: string | null;
  created_at: string;
  jogador: {
    id: string;
    name: string;
    email: string;
    foto_url?: string | null;
  };
  parceiro?: {
    id: string;
    name: string;
  } | null;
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

      const { data: torneioData, error: torneioError } = await supabase
        .from("torneios")
        .select("id, nome, tipo_inscricao")
        .eq("id", id)
        .single();

      if (torneioError) throw torneioError;
      setTorneio(torneioData);

      let query = supabase
        .from("torneio_inscricoes")
        .select(
          `
          id, categoria, tipo_inscricao, status, elo_no_momento,
          categoria_sugerida, observacoes, tamanho_camiseta,
          tamanho_camiseta_parceiro, parceiro_id, created_at,
          jogador:profiles!jogador_id(id, name, email, foto_url),
          parceiro:profiles!parceiro_id(id, name)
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
        parceiro: Array.isArray(i.parceiro) ? i.parceiro[0] : (i.parceiro ?? null),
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
      const { data: inscricaoData } = await supabase
        .from("torneio_inscricoes")
        .select("jogador_id, torneio_id")
        .eq("id", inscricaoId)
        .single();

      const { error } = await supabase
        .from("torneio_inscricoes")
        .update({ status: "aprovada", updated_at: new Date().toISOString() })
        .eq("id", inscricaoId);

      if (error) throw error;

      if (inscricaoData?.jogador_id && torneio?.nome) {
        notifyTournamentInscriptionConfirmed(
          inscricaoData.jogador_id,
          torneio.nome,
          inscricaoData.torneio_id
        ).catch(console.error);
      }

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
    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `${dia}/${mes}/${ano} às ${hora}`;
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "aprovada": return "#27C46E";
      case "pendente": return "#FFB800";
      case "rejeitada": return "#FF6B6B";
      case "cancelada": return "#999";
      default: return "#999";
    }
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "aprovada": return "Aprovada";
      case "pendente": return "Pendente";
      case "rejeitada": return "Rejeitada";
      case "cancelada": return "Cancelada";
      default: return status;
    }
  }

  function getTipoInscricaoLabel(tipo: string): string {
    switch (tipo) {
      case "simples": return "Simples";
      case "duplas": return "Duplas";
      case "ambos": return "Simples + Duplas";
      default: return tipo;
    }
  }

  function getTipoInscricaoColor(tipo: string): string {
    switch (tipo) {
      case "simples": return "#3B82F6";
      case "duplas": return "#8B5CF6";
      case "ambos": return "#059669";
      default: return "#6B7280";
    }
  }

  function renderInscricao({ item }: { item: Inscricao }) {
    const isPendente = item.status === "pendente";
    const mostrarElo = torneio?.tipo_inscricao === "por_elo";
    const fotoUrl = normalizeImageUrl(item.jogador?.foto_url);

    return (
      <View style={styles.inscricaoCard}>
        {/* Header: foto + nome + status */}
        <View style={styles.inscricaoHeader}>
          <TouchableOpacity
            style={styles.jogadorInfo}
            onPress={() => router.push(`/atleta/${item.jogador?.id}` as any)}
            activeOpacity={0.7}
          >
            {fotoUrl ? (
              <Image source={{ uri: fotoUrl }} style={styles.jogadorFoto} />
            ) : (
              <View style={styles.jogadorFotoPlaceholder}>
                <Ionicons name="person" size={22} color="#9CA3AF" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.jogadorNome}>{item.jogador?.name || "Sem nome"}</Text>
              <Text style={styles.jogadorEmail}>{item.jogador?.email}</Text>
            </View>
          </TouchableOpacity>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
          </View>
        </View>

        {/* Corpo: informações detalhadas */}
        <View style={styles.inscricaoBody}>

          {/* Categoria + Tipo de Inscrição */}
          <View style={styles.infoRow}>
            <Ionicons name="trophy" size={15} color="#6D4AFF" />
            <Text style={styles.infoText}>{formatarCategoria(item.categoria)}</Text>
            <View style={[styles.tipoBadge, { backgroundColor: getTipoInscricaoColor(item.tipo_inscricao) }]}>
              <Text style={styles.tipoBadgeText}>{getTipoInscricaoLabel(item.tipo_inscricao)}</Text>
            </View>
          </View>

          {/* Parceiro (quando duplas) */}
          {(item.tipo_inscricao === "duplas" || item.tipo_inscricao === "ambos") && item.parceiro && (
            <View style={styles.infoRow}>
              <Ionicons name="people" size={15} color="#8B5CF6" />
              <Text style={styles.infoText}>
                Parceiro: <Text style={{ fontWeight: "600", color: "#333" }}>{item.parceiro.name}</Text>
              </Text>
            </View>
          )}

          {/* Camiseta do jogador */}
          {item.tamanho_camiseta && (
            <View style={styles.infoRow}>
              <Ionicons name="shirt" size={15} color="#0EA5E9" />
              <Text style={styles.infoText}>
                Camiseta: <Text style={{ fontWeight: "600", color: "#333" }}>{item.tamanho_camiseta.toUpperCase()}</Text>
              </Text>
            </View>
          )}

          {/* Camiseta do parceiro */}
          {item.tamanho_camiseta_parceiro && (
            <View style={styles.infoRow}>
              <Ionicons name="shirt-outline" size={15} color="#0EA5E9" />
              <Text style={styles.infoText}>
                Camiseta parceiro: <Text style={{ fontWeight: "600", color: "#333" }}>{item.tamanho_camiseta_parceiro.toUpperCase()}</Text>
              </Text>
            </View>
          )}

          {/* ELO (quando torneio por ELO) */}
          {mostrarElo && (
            <>
              <View style={styles.infoRow}>
                <Ionicons name="stats-chart" size={15} color="#F59E0B" />
                <Text style={styles.infoText}>
                  ELO: <Text style={{ fontWeight: "600", color: "#333" }}>{item.elo_no_momento}</Text>
                  {item.categoria_sugerida ? ` · Sugerida: ${item.categoria_sugerida}` : ""}
                </Text>
              </View>

              {item.categoria !== item.categoria_sugerida?.toLowerCase().replace(/ /g, "_") && (
                <View style={styles.alertaCategoria}>
                  <Ionicons name="warning" size={15} color="#FF9500" />
                  <Text style={styles.alertaCategoriaText}>
                    Inscrito em {formatarCategoria(item.categoria)}, mas ELO sugere {item.categoria_sugerida}
                  </Text>
                </View>
              )}
            </>
          )}

          {/* Data de inscrição */}
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={15} color="#9CA3AF" />
            <Text style={[styles.infoText, { color: "#9CA3AF" }]}>Inscrito em {formatarData(item.created_at)}</Text>
          </View>
        </View>

        {/* Botões de aprovação/rejeição */}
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
        <AppHeader title="Gerenciar Inscrições" subtitle={torneio?.nome || "Carregando..."} showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Gerenciar Inscrições" subtitle={torneio?.nome || ""} showBack />

      {/* Estatísticas */}
      <View style={styles.estatisticasContainer}>
        <View style={styles.estatisticaCard}>
          <Text style={styles.estatisticaValor}>{estatisticas.total}</Text>
          <Text style={styles.estatisticaLabel}>Total</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#FFF9E6" }]}>
          <Text style={[styles.estatisticaValor, { color: "#FFB800" }]}>{estatisticas.pendentes}</Text>
          <Text style={styles.estatisticaLabel}>Pendentes</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#E8F5E9" }]}>
          <Text style={[styles.estatisticaValor, { color: "#27C46E" }]}>{estatisticas.aprovadas}</Text>
          <Text style={styles.estatisticaLabel}>Aprovadas</Text>
        </View>
        <View style={[styles.estatisticaCard, { backgroundColor: "#FFEBEE" }]}>
          <Text style={[styles.estatisticaValor, { color: "#FF6B6B" }]}>{estatisticas.rejeitadas}</Text>
          <Text style={styles.estatisticaLabel}>Rejeitadas</Text>
        </View>
      </View>

      {/* Filtro */}
      <View style={styles.filtroContainer}>
        <TouchableOpacity style={styles.filtroButton} onPress={() => setShowFiltroModal(true)}>
          <Ionicons name="filter" size={20} color="#7D3CFF" />
          <Text style={styles.filtroButtonText}>
            {filtroStatus === "todas" ? "Todas" : getStatusLabel(filtroStatus)}
          </Text>
          <Ionicons name="chevron-down" size={20} color="#7D3CFF" />
        </TouchableOpacity>
      </View>

      {/* Lista */}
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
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
                style={[styles.filtroOption, filtroStatus === status && styles.filtroOptionSelected]}
                onPress={() => {
                  setFiltroStatus(status as any);
                  setShowFiltroModal(false);
                }}
              >
                <Text style={[styles.filtroOptionText, filtroStatus === status && styles.filtroOptionTextSelected]}>
                  {status === "todas" ? "Todas" : getStatusLabel(status)}
                </Text>
                {filtroStatus === status && <Ionicons name="checkmark" size={20} color="#7D3CFF" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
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
  estatisticasContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 10,
  },
  estatisticaCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  estatisticaValor: {
    fontSize: 22,
    fontWeight: "700",
    color: "#333",
  },
  estatisticaLabel: {
    fontSize: 11,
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
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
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
  jogadorFoto: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "#E8E0FF",
  },
  jogadorFotoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  jogadorNome: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  jogadorEmail: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  inscricaoBody: {
    gap: 7,
    marginBottom: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexWrap: "wrap",
  },
  infoText: {
    fontSize: 13,
    color: "#4B5563",
    flex: 1,
  },
  tipoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tipoBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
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
    fontSize: 12,
    color: "#B45309",
    flex: 1,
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
