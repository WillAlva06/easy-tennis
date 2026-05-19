// app/empresa/professor/ganhos.tsx
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { ProfessorPlanService, Commission } from "../../../services/ProfessorPlanService";

interface ComissaoComDetalhes extends Commission {
  data_formatada: string;
}

export default function GanhosScreen() {
  const [loading, setLoading] = useState(true);
  const [saldoTotal, setSaldoTotal] = useState(0);
  const [comissoes, setComissoes] = useState<ComissaoComDetalhes[]>([]);
  const [totalComissoes, setTotalComissoes] = useState(0);
  const [filtro, setFiltro] = useState<"todas" | "pendentes" | "pagas">("todas");

  useEffect(() => {
    carregarDados();
  }, [filtro]);

  async function carregarDados() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // Obter saldo total
      const saldo = await ProfessorPlanService.getSaldoComissoes(user.id);
      setSaldoTotal(saldo);

      // Obter comissões
      const comissoesData = await ProfessorPlanService.getCommissions(user.id);

      // Filtrar por status
      let comissoesFiltradas = comissoesData;
      if (filtro === "pendentes") {
        comissoesFiltradas = comissoesData.filter((c) => c.status === "pendente");
      } else if (filtro === "pagas") {
        comissoesFiltradas = comissoesData.filter((c) => c.status === "pago");
      }

      // Formatar datas
      const comissoesFormatadas = comissoesFiltradas.map((c) => ({
        ...c,
        data_formatada: c.created_at ? new Date(c.created_at).toLocaleDateString("pt-BR") : new Date().toLocaleDateString("pt-BR"),
      }));

      setComissoes(comissoesFormatadas);

      // Calcular total
      const total = comissoesFiltradas.reduce((sum, c) => sum + (c.valor_comissao || 0), 0);
      setTotalComissoes(total);
    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  function formatarMoeda(valor: number) {
    return `R$ ${valor.toFixed(2).replace(".", ",")}`;
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "pendente":
        return "#F59E0B";
      case "pago":
        return "#10B981";
      case "cancelado":
        return "#EF4444";
      default:
        return "#6B7280";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "pendente":
        return "Pendente";
      case "pago":
        return "Pago";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Ganhos" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Ganhos" subtitle="Acompanhe suas comissões" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Card de Saldo Total */}
        <View style={styles.saldoCard}>
          <View style={styles.saldoHeader}>
            <Text style={styles.saldoLabel}>Saldo Disponível</Text>
            <Ionicons name="wallet-outline" size={24} color="#6D4AFF" />
          </View>
          <Text style={styles.saldoValor}>{formatarMoeda(saldoTotal)}</Text>
          <Text style={styles.saldoDescricao}>Comissões pendentes de recebimento</Text>
          <TouchableOpacity style={styles.btnSacar}>
            <Ionicons name="arrow-down-outline" size={18} color="#FFF" />
            <Text style={styles.btnSacarText}>Sacar Agora</Text>
          </TouchableOpacity>
        </View>

        {/* Estatísticas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="cash-outline" size={24} color="#10B981" />
            </View>
            <Text style={styles.statLabel}>Total Recebido</Text>
            <Text style={styles.statValor}>R$ 0,00</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="people-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.statLabel}>Alunos Trazidos</Text>
            <Text style={styles.statValor}>{comissoes.length}</Text>
          </View>
        </View>

        {/* Filtros */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[
              styles.filtroBtn,
              filtro === "todas" && styles.filtroBtnActive,
            ]}
            onPress={() => setFiltro("todas")}
          >
            <Text
              style={[
                styles.filtroBtnText,
                filtro === "todas" && styles.filtroBtnTextActive,
              ]}
            >
              Todas
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filtroBtn,
              filtro === "pendentes" && styles.filtroBtnActive,
            ]}
            onPress={() => setFiltro("pendentes")}
          >
            <Text
              style={[
                styles.filtroBtnText,
                filtro === "pendentes" && styles.filtroBtnTextActive,
              ]}
            >
              Pendentes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filtroBtn,
              filtro === "pagas" && styles.filtroBtnActive,
            ]}
            onPress={() => setFiltro("pagas")}
          >
            <Text
              style={[
                styles.filtroBtnText,
                filtro === "pagas" && styles.filtroBtnTextActive,
              ]}
            >
              Pagas
            </Text>
          </TouchableOpacity>
        </View>

        {/* Lista de Comissões */}
        <View style={styles.comissoesContainer}>
          <Text style={styles.comissoesTitle}>
            Comissões ({comissoes.length})
          </Text>

          {comissoes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="gift-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Nenhuma comissão</Text>
              <Text style={styles.emptyText}>
                {filtro === "pendentes"
                  ? "Você não tem comissões pendentes"
                  : filtro === "pagas"
                  ? "Você não recebeu comissões ainda"
                  : "Traga alunos Premium para ganhar comissões!"}
              </Text>
            </View>
          ) : (
            comissoes.map((comissao) => (
              <View key={comissao.id} style={styles.comissaoCard}>
                <View style={styles.comissaoHeader}>
                  <View style={styles.comissaoInfo}>
                    <Text style={styles.comissaoAluno}>Aluno #{comissao.usuario_id?.substring(0, 8)}</Text>
                    <Text style={styles.comissaoData}>{comissao.data_formatada}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(comissao.status) },
                    ]}
                  >
                    <Text style={styles.statusText}>
                      {getStatusLabel(comissao.status)}
                    </Text>
                  </View>
                </View>

                <View style={styles.comissaoFooter}>
                  <View>
                    <Text style={styles.comissaoLabel}>Comissão</Text>
                    <Text style={styles.comissaoValor}>
                      {formatarMoeda(comissao.valor_comissao || 0)}
                    </Text>
                  </View>
                  <View style={styles.comissaoDivisor} />
                  <View>
                    <Text style={styles.comissaoLabel}>Percentual</Text>
                    <Text style={styles.comissaoPercentual}>
                      {comissao.percentual_comissao || 0}%
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}

          {comissoes.length > 0 && (
            <View style={styles.totalContainer}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValor}>{formatarMoeda(totalComissoes)}</Text>
            </View>
          )}
        </View>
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  saldoCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  saldoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  saldoLabel: {
    fontSize: 14,
    color: "#E0D4FF",
    fontWeight: "500",
  },
  saldoValor: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 4,
  },
  saldoDescricao: {
    fontSize: 13,
    color: "#E0D4FF",
    marginBottom: 16,
  },
  btnSacar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 8,
    paddingVertical: 10,
    gap: 6,
  },
  btnSacarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  statsContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  statIcon: {
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  statValor: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  filtrosContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  filtroBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtroBtnActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filtroBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    textAlign: "center",
  },
  filtroBtnTextActive: {
    color: "#FFF",
  },
  comissoesContainer: {
    marginBottom: 20,
  },
  comissoesTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 12,
  },
  emptyText: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  comissaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  comissaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  comissaoInfo: {
    flex: 1,
  },
  comissaoAluno: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
  },
  comissaoData: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFF",
  },
  comissaoFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  comissaoLabel: {
    fontSize: 11,
    color: "#6B7280",
    marginBottom: 2,
  },
  comissaoValor: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  comissaoDivisor: {
    width: 1,
    height: 40,
    backgroundColor: "#E5E7EB",
  },
  comissaoPercentual: {
    fontSize: 16,
    fontWeight: "700",
    color: "#10B981",
  },
  totalContainer: {
    backgroundColor: "#F3E8FF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  totalValor: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
  },
});
