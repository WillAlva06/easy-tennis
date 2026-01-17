// app/torneios/meus.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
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
  torneio: {
    id: string;
    nome: string;
    data_inicio: string;
    data_fim: string;
    local: string;
    foto: string | null;
    status: string;
    empresa: {
      nome: string;
    };
  };
};

export default function MeusTorneiosScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [filtro, setFiltro] = useState<"todos" | "pendente" | "aprovado">("todos");

  useEffect(() => {
    carregarInscricoes();
  }, [filtro]);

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
        .from("inscricoes_torneios")
        .select(
          `
          *,
          torneio:torneios(
            id,
            nome,
            data_inicio,
            data_fim,
            local,
            foto,
            status,
            empresa:profiles!empresa_id(nome)
          )
        `
        )
        .eq("jogador_id", user.id)
        .order("data_inscricao", { ascending: false });

      if (filtro !== "todos") {
        query = query.eq("status", filtro);
      }

      const { data, error } = await query;

      if (error) {
        return;
      }

      // Processar dados
      const inscricoesProcessadas = (data || []).map((i: any) => ({
        ...i,
        torneio: {
          ...i.torneio,
          empresa: Array.isArray(i.torneio.empresa)
            ? i.torneio.empresa[0]
            : i.torneio.empresa,
        },
      }));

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
    // Formato: genero_tipo_nivel ou custom_id_nome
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
      case "aprovado":
        return "#34C759";
      case "pendente":
        return "#FF9500";
      case "recusado":
        return "#FF3B30";
      default:
        return "#999";
    }
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "aprovado":
        return "Aprovado";
      case "pendente":
        return "Pendente";
      case "recusado":
        return "Recusado";
      default:
        return status;
    }
  }

  function renderInscricao({ item }: { item: Inscricao }) {
    return (
      <TouchableOpacity
        style={styles.inscricaoCard}
        onPress={() => router.push(`/torneios/${item.torneio.id}` as any)}
      >
        {item.torneio.foto ? (
          <Image
            source={{ uri: normalizeImageUrl(item.torneio.foto)! }}
            style={styles.torneioFoto}
          />
        ) : (
          <View style={[styles.torneioFoto, styles.torneioFotoPlaceholder]}>
            <Ionicons name="trophy" size={32} color="#999" />
          </View>
        )}

        <View style={styles.inscricaoInfo}>
          <View style={styles.inscricaoHeader}>
            <Text style={styles.torneioNome} numberOfLines={1}>
              {item.torneio.nome}
            </Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(item.status) },
              ]}
            >
              <Text style={styles.statusBadgeText}>
                {getStatusLabel(item.status)}
              </Text>
            </View>
          </View>

          <View style={styles.inscricaoMeta}>
            <Ionicons name="business-outline" size={14} color="#666" />
            <Text style={styles.inscricaoMetaText} numberOfLines={1}>
              {item.torneio.empresa?.nome}
            </Text>
          </View>

          <View style={styles.inscricaoMeta}>
            <Ionicons name="location-outline" size={14} color="#666" />
            <Text style={styles.inscricaoMetaText} numberOfLines={1}>
              {item.torneio.local}
            </Text>
          </View>

          <View style={styles.inscricaoMeta}>
            <Ionicons name="calendar-outline" size={14} color="#666" />
            <Text style={styles.inscricaoMetaText}>
              {formatarData(item.torneio.data_inicio)} a{" "}
              {formatarData(item.torneio.data_fim)}
            </Text>
          </View>

          <View style={styles.inscricaoFooter}>
            <View style={styles.categoriaChip}>
              <Text style={styles.categoriaChipText}>
                {formatarCategoria(item.categoria)}
              </Text>
            </View>
            <Text style={styles.valorText}>R$ {item.valor_pago.toFixed(2)}</Text>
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
        {/* Filtros */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[
              styles.filtroChip,
              filtro === "todos" && styles.filtroChipActive,
            ]}
            onPress={() => setFiltro("todos")}
          >
            <Text
              style={[
                styles.filtroChipText,
                filtro === "todos" && styles.filtroChipTextActive,
              ]}
            >
              Todos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filtroChip,
              filtro === "pendente" && styles.filtroChipActive,
            ]}
            onPress={() => setFiltro("pendente")}
          >
            <Text
              style={[
                styles.filtroChipText,
                filtro === "pendente" && styles.filtroChipTextActive,
              ]}
            >
              Pendentes
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filtroChip,
              filtro === "aprovado" && styles.filtroChipActive,
            ]}
            onPress={() => setFiltro("aprovado")}
          >
            <Text
              style={[
                styles.filtroChipText,
                filtro === "aprovado" && styles.filtroChipTextActive,
              ]}
            >
              Aprovados
            </Text>
          </TouchableOpacity>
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
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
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
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  filtroChip: {
    paddingHorizontal: 16,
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
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  filtroChipTextActive: {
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
  },
  torneioFoto: {
    width: "100%",
    height: 120,
    backgroundColor: "#F8F9FA",
  },
  torneioFotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  inscricaoInfo: {
    padding: 16,
    gap: 8,
  },
  inscricaoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  torneioNome: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFF",
  },
  inscricaoMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inscricaoMetaText: {
    flex: 1,
    fontSize: 13,
    color: "#666",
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
  categoriaChip: {
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  categoriaChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  valorText: {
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
    marginTop: 16,
    backgroundColor: "#7D3CFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  buscarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
});
