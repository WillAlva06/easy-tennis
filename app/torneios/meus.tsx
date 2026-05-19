// app/torneios/meus.tsx - VERSÃO MELHORADA
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

type Inscricao = {
  id: string;
  categoria: string;
  status: string;
  valor_pago: number;
  data_inscricao: string;
  tipo_inscricao: string;
  torneio: {
    id: string;
    nome: string;
    data_inicio: string;
    data_fim: string;
    local: string;
    config: {
      foto?: string;
    };
    status: string;
    empresa: {
      nome: string;
    };
  };
};

type FiltroStatus = "todos" | "pendente" | "aprovado" | "recusado";
type FiltroTempo = "proximos" | "em_andamento" | "finalizados";

export default function MeusTorneiosScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("todos");
  const [filtroTempo, setFiltroTempo] = useState<FiltroTempo>("proximos");

  useEffect(() => {
    carregarInscricoes();
  }, [filtroStatus, filtroTempo]);

  async function carregarInscricoes() {
    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setInscricoes([]);
        return;
      }

      let query = supabase
        .from("torneio_inscricoes")
        .select(
          `
          *,
          torneio:torneios(
            id,
            nome,
            data_inicio,
            data_fim,
            local,
            config,
            status,
            empresa:empresas!empresa_id(nome)
          )
        `
        )
        .eq("jogador_id", user.id)
        .order("data_inscricao", { ascending: false });

      if (filtroStatus !== "todos") {
        query = query.eq("status", filtroStatus);
      }

      const { data, error } = await query;

      if (error) {
        return;
      }

      // Processar dados e filtrar por tempo
      let inscricoesProcessadas = (data || []).map((i: any) => ({
        ...i,
        torneio: {
          ...i.torneio,
          empresa: Array.isArray(i.torneio.empresa)
            ? i.torneio.empresa[0]
            : i.torneio.empresa,
        },
      }));

      // Filtrar por tempo
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      inscricoesProcessadas = inscricoesProcessadas.filter((i) => {
        const dataInicio = new Date(i.torneio.data_inicio);
        const dataFim = new Date(i.torneio.data_fim);

        if (filtroTempo === "proximos") {
          return dataInicio >= hoje;
        } else if (filtroTempo === "em_andamento") {
          return dataInicio <= hoje && dataFim >= hoje;
        } else if (filtroTempo === "finalizados") {
          return dataFim < hoje;
        }
        return true;
      });

      setInscricoes(inscricoesProcessadas);
    } catch (error) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    carregarInscricoes();
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    return `${dia}/${mes}`;
  }

  function formatarCategoria(cat: string): string {
    if (cat.startsWith("custom_")) {
      const partes = cat.split("_");
      return partes.slice(2).join(" ");
    }

    const partes = cat.split("_");
    const generoMap: Record<string, string> = {
      masculino: "Masc",
      feminino: "Fem",
      misto: "Misto",
    };
    const tipoMap: Record<string, string> = {
      simples: "Simples",
      duplas: "Duplas",
    };
    const nivelMap: Record<string, string> = {
      avancado: "Avançado",
      intermediario_a: "Inter A",
      intermediario_b: "Inter B",
      intermediario_c: "Inter C",
      basico: "Básico",
      iniciante: "Iniciante",
    };

    return `${generoMap[partes[0]] || partes[0]} ${tipoMap[partes[1]] || partes[1]} ${nivelMap[partes[2]] || partes[2]}`;
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "aprovada":
        return "#34C759";
      case "pendente":
        return "#FF9500";
      case "recusada":
        return "#FF3B30";
      default:
        return "#999";
    }
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "aprovada":
        return "✓ Aprovado";
      case "pendente":
        return "⏳ Pendente";
      case "recusada":
        return "✕ Recusado";
      default:
        return status;
    }
  }

  function getStatusIcon(status: string): string {
    switch (status) {
      case "aprovada":
        return "checkmark-circle";
      case "pendente":
        return "time-outline";
      case "recusada":
        return "close-circle";
      default:
        return "help-circle";
    }
  }

  function getTipoInscricaoLabel(tipo: string): string {
    switch (tipo) {
      case "simples":
        return "Simples";
      case "duplas":
        return "Duplas";
      case "ambos":
        return "Ambos";
      default:
        return tipo;
    }
  }

  function renderInscricao({ item }: { item: Inscricao }) {
    const dataInicio = new Date(item.torneio.data_inicio);
    const dataFim = new Date(item.torneio.data_fim);
    const hoje = new Date();
    
    let statusTempo = "Próximo";
    if (dataInicio <= hoje && dataFim >= hoje) {
      statusTempo = "Em andamento";
    } else if (dataFim < hoje) {
      statusTempo = "Finalizado";
    }

    return (
      <TouchableOpacity
        style={styles.inscricaoCard}
        onPress={() => router.push(`/torneios/${item.torneio.id}` as any)}
        activeOpacity={0.7}
      >
        {item.torneio.config?.foto ? (
          <Image
            source={{ uri: normalizeImageUrl(item.torneio.config.foto, "fotos")! }}
            style={styles.torneioFoto}
          />
        ) : (
          <View style={[styles.torneioFoto, styles.torneioFotoPlaceholder]}>
            <Ionicons name="trophy" size={32} color="#999" />
          </View>
        )}

        {/* Status Badge */}
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(item.status) },
          ]}
        >
          <Ionicons
            name={getStatusIcon(item.status) as any}
            size={14}
            color="#FFF"
          />
          <Text style={styles.statusBadgeText}>
            {getStatusLabel(item.status)}
          </Text>
        </View>

        <View style={styles.inscricaoInfo}>
          <View style={styles.inscricaoHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.torneioNome} numberOfLines={2}>
                {item.torneio.nome}
              </Text>
              <Text style={styles.empresaNome} numberOfLines={1}>
                {item.torneio.empresa?.nome}
              </Text>
            </View>
          </View>

          {/* Informações principais */}
          <View style={styles.metasContainer}>
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={14} color="#666" />
              <Text style={styles.metaText} numberOfLines={1}>
                {item.torneio.local}
              </Text>
            </View>

            <View style={styles.metaItem}>
              <Ionicons name="calendar-outline" size={14} color="#666" />
              <Text style={styles.metaText}>
                {formatarData(item.torneio.data_inicio)} - {formatarData(item.torneio.data_fim)}
              </Text>
            </View>
          </View>

          {/* Footer com categoria e tipo */}
          <View style={styles.inscricaoFooter}>
            <View style={styles.tagsContainer}>
              <View style={styles.categoriaChip}>
                <Text style={styles.categoriaChipText}>
                  {formatarCategoria(item.categoria)}
                </Text>
              </View>
              <View style={styles.tipoChip}>
                <Text style={styles.tipoChipText}>
                  {getTipoInscricaoLabel(item.tipo_inscricao)}
                </Text>
              </View>
            </View>
            <View style={styles.precoContainer}>
              <Text style={styles.precoLabel}>Pago:</Text>
              <Text style={styles.precoValor}>R$ {item.valor_pago.toFixed(2)}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Torneios" subtitle="Suas inscrições" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Torneios" subtitle="Suas inscrições" showBack />

      <View style={styles.content}>
        {/* Filtros de Status */}
        <View style={styles.filtrosContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtrosContent}
          >
            {[
              { id: "todos" as FiltroStatus, label: "Todos", icon: "list-outline" },
              { id: "aprovado" as FiltroStatus, label: "Aprovados", icon: "checkmark-circle-outline" },
              { id: "pendente" as FiltroStatus, label: "Pendentes", icon: "time-outline" },
              { id: "recusado" as FiltroStatus, label: "Recusados", icon: "close-circle-outline" },
            ].map((filtro) => (
              <TouchableOpacity
                key={filtro.id}
                style={[
                  styles.filtroChip,
                  filtroStatus === filtro.id && styles.filtroChipActive,
                ]}
                onPress={() => setFiltroStatus(filtro.id)}
              >
                <Ionicons
                  name={filtro.icon as any}
                  size={14}
                  color={filtroStatus === filtro.id ? "#7D3CFF" : "#999"}
                />
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroStatus === filtro.id && styles.filtroChipTextActive,
                  ]}
                >
                  {filtro.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Filtros de Tempo */}
        <View style={styles.tempoFiltrosContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tempoFiltrosContent}
          >
            {[
              { id: "proximos" as FiltroTempo, label: "Próximos", icon: "arrow-forward-outline" },
              { id: "em_andamento" as FiltroTempo, label: "Em Andamento", icon: "play-circle-outline" },
              { id: "finalizados" as FiltroTempo, label: "Finalizados", icon: "checkmark-done-outline" },
            ].map((filtro) => (
              <TouchableOpacity
                key={filtro.id}
                style={[
                  styles.tempoFiltroChip,
                  filtroTempo === filtro.id && styles.tempoFiltroChipActive,
                ]}
                onPress={() => setFiltroTempo(filtro.id)}
              >
                <Ionicons
                  name={filtro.icon as any}
                  size={14}
                  color={filtroTempo === filtro.id ? "#7D3CFF" : "#999"}
                />
                <Text
                  style={[
                    styles.tempoFiltroChipText,
                    filtroTempo === filtro.id && styles.tempoFiltroChipTextActive,
                  ]}
                >
                  {filtro.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Lista de Inscrições */}
        {inscricoes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={64} color="#CCC" />
            <Text style={styles.emptyTitle}>Nenhuma inscrição</Text>
            <Text style={styles.emptyText}>
              Você ainda não se inscreveu em nenhum torneio
            </Text>
            <TouchableOpacity
              style={styles.buscarButton}
              onPress={() => router.push("/torneios")}
            >
              <Ionicons name="search" size={18} color="#FFF" />
              <Text style={styles.buscarButtonText}>Buscar Torneios</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={inscricoes}
            renderItem={renderInscricao}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl 
                refreshing={refreshing} 
                onRefresh={onRefresh}
                tintColor="#7D3CFF"
              />
            }
          />
        )}
      </View>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#666",
  },
  filtrosContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  filtrosContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filtroChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filtroChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  filtroChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  filtroChipTextActive: {
    color: "#7D3CFF",
  },
  tempoFiltrosContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
    backgroundColor: "#F8F9FA",
  },
  tempoFiltrosContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  tempoFiltroChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  tempoFiltroChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  tempoFiltroChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  tempoFiltroChipTextActive: {
    color: "#7D3CFF",
  },
  listContent: {
    padding: 20,
    gap: 16,
  },
  inscricaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  torneioFoto: {
    width: "100%",
    height: 140,
    backgroundColor: "#F8F9FA",
  },
  torneioFotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  statusBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  inscricaoInfo: {
    padding: 16,
    gap: 8,
  },
  inscricaoHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  torneioNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  empresaNome: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },
  metasContainer: {
    gap: 6,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: "#666",
    flex: 1,
  },
  inscricaoFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  tagsContainer: {
    flexDirection: "row",
    gap: 6,
    flex: 1,
  },
  categoriaChip: {
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#7D3CFF",
  },
  categoriaChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  tipoChip: {
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#007AFF",
  },
  tipoChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#007AFF",
  },
  precoContainer: {
    alignItems: "flex-end",
  },
  precoLabel: {
    fontSize: 11,
    color: "#999",
  },
  precoValor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  buscarButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  buscarButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
});
