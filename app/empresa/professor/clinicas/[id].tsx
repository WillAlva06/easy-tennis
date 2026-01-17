// app/empresa/professor/clinicas/[id].tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import AppHeader from "@/components/AppHeader";

interface Inscricao {
  id: string;
  status: string;
  pagamento_status: string;
  created_at: string;
  profiles: {
    id: string;
    name: string;
    foto_url?: string;
    categoria?: string;
    category?: string;
  };
}

interface Clinica {
  id: string;
  titulo: string;
  descricao?: string;
  data_hora: string;
  duracao_minutos: number;
  localizacao?: string;
  preco: number;
  vagas_total: number;
  vagas_disponiveis: number;
  nivel_minimo?: string;
  nivel_maximo?: string;
  status: string;
}

export default function VerInscritosClinicaScreen() {
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clinica, setClinica] = useState<Clinica | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<"todos" | "pendente" | "aprovado">("todos");

  useEffect(() => {
    carregarDados();
  }, [id]);

  async function carregarDados() {
    try {
      // Buscar clínica
      const { data: clinicaData, error: clinicaError } = await supabase
        .from("clinicas")
        .select("*")
        .eq("id", id)
        .single();

      if (clinicaError) throw clinicaError;
      setClinica(clinicaData);

      // Buscar inscrições com dados dos alunos
      const { data: inscricoesData, error: inscricoesError } = await supabase
        .from("clinica_inscricoes")
        .select(`
          id,
          status,
          pagamento_status,
          created_at,
          profiles!aluno_id (
            id,
            name,
            foto_url,
            categoria,
            category
          )
        `)
        .eq("clinica_id", id)
        .order("created_at", { ascending: false });

      if (inscricoesError) throw inscricoesError;
      
      // Transformar dados: garantir que profiles seja objeto único, não array
      const inscricoesTransformadas = (inscricoesData || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      }));
      
      setInscricoes(inscricoesTransformadas);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os inscritos");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function aprovarInscricao(inscricaoId: string) {
    Alert.alert(
      "Aprovar Inscrição",
      "Deseja aprovar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aprovar",
          onPress: async () => {
            const { data, error } = await supabase
              .from("clinica_inscricoes")
              .update({ status: "aprovado" })
              .eq("id", inscricaoId)
              .select();


            if (error) {
              Alert.alert("Erro", `Não foi possível aprovar: ${error.message}`);
            } else {
              Alert.alert("Sucesso", "Inscrição aprovada!");
              carregarDados();
            }
          },
        },
      ]
    );
  }

  async function recusarInscricao(inscricaoId: string) {
    Alert.alert(
      "Recusar Inscrição",
      "Deseja recusar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Recusar",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase
              .from("clinica_inscricoes")
              .update({ status: "recusado" })
              .eq("id", inscricaoId);

            if (error) {
              Alert.alert("Erro", "Não foi possível recusar a inscrição");
            } else {
              Alert.alert("Sucesso", "Inscrição recusada");
              carregarDados();
            }
          },
        },
      ]
    );
  }

  async function removerInscricao(inscricaoId: string) {
    Alert.alert(
      "Remover Inscrito",
      "Deseja remover este inscrito? Esta ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase
              .from("clinica_inscricoes")
              .delete()
              .eq("id", inscricaoId);

            if (error) {
              Alert.alert("Erro", "Não foi possível remover o inscrito");
            } else {
              Alert.alert("Sucesso", "Inscrito removido");
              carregarDados();
            }
          },
        },
      ]
    );
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "pendente": return "#F59E0B";
      case "aprovado": return "#10B981";
      case "recusado": return "#EF4444";
      default: return "#6B7280";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "pendente": return "Pendente";
      case "aprovado": return "Aprovado";
      case "recusado": return "Recusado";
      default: return status;
    }
  }

  function formatarData(dataString: string) {
    const data = new Date(dataString);
    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const inscricoesFiltradas = inscricoes.filter((i) => {
    if (filtroStatus === "todos") return true;
    return i.status === filtroStatus;
  });

  const totalInscritos = inscricoes.length;
  const aprovados = inscricoes.filter((i) => i.status === "aprovado").length;
  const pendentes = inscricoes.filter((i) => i.status === "pendente").length;

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Inscritos" subtitle="Carregando..." showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!clinica) {
    return (
      <View style={styles.container}>
        <AppHeader title="Inscritos" subtitle="Clínica não encontrada" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyText}>Clínica não encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title={clinica.titulo}
        subtitle={`${aprovados}/${clinica.vagas_total} inscritos aprovados`}
        showBack
      />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarDados();
            }}
            colors={["#6D4AFF"]}
          />
        }
      >
        {/* Info da clínica */}
        <View style={styles.clinicaInfo}>
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={20} color="#6B7280" />
            <Text style={styles.infoText}>{formatarData(clinica.data_hora)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={20} color="#6B7280" />
            <Text style={styles.infoText}>{clinica.duracao_minutos} minutos</Text>
          </View>
          {clinica.localizacao && (
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={20} color="#6B7280" />
              <Text style={styles.infoText}>{clinica.localizacao}</Text>
            </View>
          )}
        </View>

        {/* Estatísticas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalInscritos}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#F59E0B" }]}>{pendentes}</Text>
            <Text style={styles.statLabel}>Pendentes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#10B981" }]}>{aprovados}</Text>
            <Text style={styles.statLabel}>Aprovados</Text>
          </View>
        </View>

        {/* Filtros */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[styles.filtroChip, filtroStatus === "todos" && styles.filtroChipAtivo]}
            onPress={() => setFiltroStatus("todos")}
          >
            <Text style={[styles.filtroChipText, filtroStatus === "todos" && styles.filtroChipTextAtivo]}>
              Todos ({totalInscritos})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filtroChip, filtroStatus === "pendente" && styles.filtroChipAtivo]}
            onPress={() => setFiltroStatus("pendente")}
          >
            <Text style={[styles.filtroChipText, filtroStatus === "pendente" && styles.filtroChipTextAtivo]}>
              Pendentes ({pendentes})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filtroChip, filtroStatus === "aprovado" && styles.filtroChipAtivo]}
            onPress={() => setFiltroStatus("aprovado")}
          >
            <Text style={[styles.filtroChipText, filtroStatus === "aprovado" && styles.filtroChipTextAtivo]}>
              Aprovados ({aprovados})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Lista de inscritos */}
        {inscricoesFiltradas.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={80} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Nenhum inscrito</Text>
            <Text style={styles.emptyText}>
              {filtroStatus === "todos"
                ? "Ainda não há inscritos nesta clínica"
                : `Não há inscritos ${filtroStatus === "pendente" ? "pendentes" : "aprovados"}`}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {inscricoesFiltradas.map((inscricao) => (
              <View key={inscricao.id} style={styles.inscritoCard}>
                <View style={styles.inscritoHeader}>
                  <Image
                    source={{
                      uri: inscricao.profiles.foto_url || "https://via.placeholder.com/60",
                    }}
                    style={styles.inscritoFoto}
                  />
                  <View style={styles.inscritoInfo}>
                    <Text style={styles.inscritoNome}>{inscricao.profiles.name}</Text>
                    <Text style={styles.inscritoCategoria}>
                      {inscricao.profiles.categoria || inscricao.profiles.category || "Sem categoria"}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(inscricao.status) + "20" }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(inscricao.status) }]}>
                        {getStatusLabel(inscricao.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Botões de ação */}
                {inscricao.status === "pendente" && (
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.aprovarButton]}
                      onPress={() => aprovarInscricao(inscricao.id)}
                    >
                      <Ionicons name="checkmark-circle-outline" size={20} color="#10B981" />
                      <Text style={[styles.actionButtonText, { color: "#10B981" }]}>Aprovar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.recusarButton]}
                      onPress={() => recusarInscricao(inscricao.id)}
                    >
                      <Ionicons name="close-circle-outline" size={20} color="#EF4444" />
                      <Text style={[styles.actionButtonText, { color: "#EF4444" }]}>Recusar</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {inscricao.status === "aprovado" && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.removerButton]}
                    onPress={() => removerInscricao(inscricao.id)}
                  >
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    <Text style={[styles.actionButtonText, { color: "#EF4444" }]}>Remover</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  clinicaInfo: {
    backgroundColor: "#FFF",
    padding: 16,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  statsContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    padding: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
  },
  filtrosContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 8,
    backgroundColor: "#FFF",
    marginBottom: 8,
  },
  filtroChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  filtroChipAtivo: {
    backgroundColor: "#6D4AFF20",
    borderColor: "#6D4AFF",
  },
  filtroChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroChipTextAtivo: {
    color: "#6D4AFF",
  },
  listContainer: {
    padding: 16,
  },
  inscritoCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  inscritoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  inscritoFoto: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  inscritoInfo: {
    flex: 1,
  },
  inscritoNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  inscritoCategoria: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 6,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  actionsContainer: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  aprovarButton: {
    backgroundColor: "#10B98120",
    borderColor: "#10B981",
  },
  recusarButton: {
    backgroundColor: "#EF444420",
    borderColor: "#EF4444",
  },
  removerButton: {
    backgroundColor: "#EF444420",
    borderColor: "#EF4444",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
});
