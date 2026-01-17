// app/torneios/index.tsx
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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

type Torneio = {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  descricao: string;
  categorias_aceitas: string[];
  max_inscritos_por_categoria: number;
  status: string;
  inscricoes_abertas: boolean;
  visibilidade: "publico" | "privado";
  tipo_inscricao: "livre" | "por_elo";
  config: {
    foto?: string;
    taxa_inscricao?: number;
    taxa_inscricao_simples?: number;
    taxa_inscricao_duplas?: number;
    taxa_inscricao_ambos?: number;
    formato_jogo?: string;
    periodo_inscricao_inicio?: string;
    periodo_inscricao_fim?: string;
    maximo_inscritos?: number;
  };
  empresa: {
    nome: string;
    logo_url: string | null;
  };
};

export default function TorneiosScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [torneios, setTorneios] = useState<Torneio[]>([]);
  const [filtro, setFiltro] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<"todos" | "aberto" | "em_andamento">("todos");

  useEffect(() => {
    carregarTorneios();
  }, [filtroStatus]);

  async function carregarTorneios() {
    try {
      setLoading(true);

      let query = supabase
        .from("torneios")
        .select(
          `
          *,
          empresa:empresas!empresa_id(nome, logo_url)
        `
        )
        .order("data_inicio", { ascending: true });

      if (filtroStatus !== "todos") {
        query = query.eq("status", filtroStatus);
      }

      const { data, error } = await query;

      if (error) {
        return;
      }

      // Processar dados
      const torneiosProcessados = (data || []).map((t: any) => ({
        ...t,
        empresa: Array.isArray(t.empresa) ? t.empresa[0] : t.empresa,
      }));

      setTorneios(torneiosProcessados);
    } catch (error) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    carregarTorneios();
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    return `${dia}/${mes}`;
  }

  function calcularDiasRestantes(dataFim: string): number {
    const hoje = new Date();
    const fim = new Date(dataFim);
    const diff = fim.getTime() - hoje.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  const torneiosFiltrados = torneios.filter((t) =>
    t.nome.toLowerCase().includes(filtro.toLowerCase()) ||
    t.local.toLowerCase().includes(filtro.toLowerCase())
  );

  function renderTorneio({ item }: { item: Torneio }) {
    const diasRestantes = calcularDiasRestantes(item.config?.periodo_inscricao_fim || item.data_inicio);
    const inscricoesAbertas = item.inscricoes_abertas && diasRestantes > 0;

    return (
      <TouchableOpacity
        style={styles.torneioCard}
        onPress={() => router.push(`/torneios/${item.id}` as any)}
      >
        {item.config?.foto ? (
          <Image
            source={{ uri: normalizeImageUrl(item.config.foto, "fotos")! }}
            style={styles.torneioFoto}
          />
        ) : (
          <View style={[styles.torneioFoto, styles.torneioFotoPlaceholder]}>
            <Ionicons name="trophy" size={40} color="#999" />
          </View>
        )}

        <View style={styles.torneioInfo}>
          <View style={styles.torneioHeader}>
            <Text style={styles.torneioNome} numberOfLines={1}>
              {item.nome}
            </Text>
            <View style={styles.badgesContainer}>
              {inscricoesAbertas && (
                <View style={styles.badgeAberto}>
                  <Text style={styles.badgeAbertoText}>Inscrições Abertas</Text>
                </View>
              )}
            </View>
          </View>

          {/* Tags de Visibilidade e Tipo */}
          <View style={styles.tagsRow}>
            <View style={[
              styles.tag,
              item.visibilidade === "publico" ? styles.tagPublico : styles.tagPrivado
            ]}>
              <Ionicons
                name={item.visibilidade === "publico" ? "globe-outline" : "lock-closed-outline"}
                size={12}
                color={item.visibilidade === "publico" ? "#34C759" : "#FF9500"}
              />
              <Text style={[
                styles.tagText,
                item.visibilidade === "publico" ? styles.tagTextoPublico : styles.tagTextoPrivado
              ]}>
                {item.visibilidade === "publico" ? "Público" : "Privado"}
              </Text>
            </View>
            <View style={[
              styles.tag,
              item.tipo_inscricao === "livre" ? styles.tagLivre : styles.tagElo
            ]}>
              <Ionicons
                name={item.tipo_inscricao === "livre" ? "hand-left-outline" : "stats-chart-outline"}
                size={12}
                color={item.tipo_inscricao === "livre" ? "#007AFF" : "#7D3CFF"}
              />
              <Text style={[
                styles.tagText,
                item.tipo_inscricao === "livre" ? styles.tagTextoLivre : styles.tagTextoElo
              ]}>
                {item.tipo_inscricao === "livre" ? "Inscrição Livre" : "Por ELO"}
              </Text>
            </View>
          </View>

          <View style={styles.torneioMeta}>
            <Ionicons name="business-outline" size={14} color="#666" />
            <Text style={styles.torneioMetaText} numberOfLines={1}>
              {item.empresa?.nome || "Academia"}
            </Text>
          </View>

          <View style={styles.torneioMeta}>
            <Ionicons name="location-outline" size={14} color="#666" />
            <Text style={styles.torneioMetaText} numberOfLines={1}>
              {item.local}
            </Text>
          </View>

          {/* Data de início do torneio */}
          <View style={styles.torneioMeta}>
            <Ionicons name="calendar-outline" size={14} color="#666" />
            <View style={{ flex: 1 }}>
              <Text style={styles.torneioMetaLabel}>Data de início:</Text>
              <Text style={styles.torneioMetaText}>
                {formatarData(item.data_inicio)} a {formatarData(item.data_fim)}
              </Text>
            </View>
          </View>

          {/* Período de inscrição */}
          {item.config?.periodo_inscricao_inicio && item.config?.periodo_inscricao_fim && (
            <View style={styles.torneioMeta}>
              <Ionicons name="clipboard-outline" size={14} color="#666" />
              <View style={{ flex: 1 }}>
                <Text style={styles.torneioMetaLabel}>Período de inscrição:</Text>
                <Text style={styles.torneioMetaText}>
                  {formatarData(item.config.periodo_inscricao_inicio)} a {formatarData(item.config.periodo_inscricao_fim)}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.torneioFooter}>
            <View style={styles.torneioPreco}>
              <Text style={styles.torneioPrecoLabel}>A partir de</Text>
              <Text style={styles.torneioPrecoValor}>
                R$ {Math.min(
                  item.config?.taxa_inscricao_simples || item.config?.taxa_inscricao || 0,
                  item.config?.taxa_inscricao_duplas || item.config?.taxa_inscricao || 0,
                  item.config?.taxa_inscricao_ambos || item.config?.taxa_inscricao || 0
                ).toFixed(2)}
              </Text>
            </View>

            {inscricoesAbertas && (
              <View style={styles.torneioInscricoes}>
                <Ionicons name="time-outline" size={14} color="#FF9500" />
                <Text style={styles.torneioInscricoesText}>
                  {diasRestantes} {diasRestantes === 1 ? "dia" : "dias"}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Torneios" subtitle="Encontre competições" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando torneios...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Torneios" subtitle="Encontre competições" showBack />

      <View style={styles.content}>
        {/* Busca */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar torneios..."
            value={filtro}
            onChangeText={setFiltro}
          />
        </View>

        {/* Filtros */}
        <View style={styles.filtrosWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtrosContent}
          >
            <TouchableOpacity
              style={[
                styles.filtroChip,
                filtroStatus === "todos" && styles.filtroChipActive,
              ]}
              onPress={() => setFiltroStatus("todos")}
            >
              <Text
                style={[
                  styles.filtroChipText,
                  filtroStatus === "todos" && styles.filtroChipTextActive,
                ]}
              >
                Todos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filtroChip,
                filtroStatus === "aberto" && styles.filtroChipActive,
              ]}
              onPress={() => setFiltroStatus("aberto")}
            >
              <Text
                style={[
                  styles.filtroChipText,
                  filtroStatus === "aberto" && styles.filtroChipTextActive,
                ]}
              >
                Inscrições Abertas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filtroChip,
                filtroStatus === "em_andamento" && styles.filtroChipActive,
              ]}
              onPress={() => setFiltroStatus("em_andamento")}
            >
              <Text
                style={[
                  styles.filtroChipText,
                  filtroStatus === "em_andamento" && styles.filtroChipTextActive,
                ]}
              >
                Em Andamento
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Lista de Torneios */}
        {torneiosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={64} color="#CCC" />
            <Text style={styles.emptyTitle}>Nenhum torneio encontrado</Text>
            <Text style={styles.emptyText}>
              {filtro
                ? "Tente ajustar sua busca"
                : "Novos torneios serão exibidos aqui"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={torneiosFiltrados}
            renderItem={renderTorneio}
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#F8F9FA",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#333",
  },
  filtrosWrapper: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  filtrosContent: {
    paddingHorizontal: 20,
    gap: 8,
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
  torneioCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  torneioFoto: {
    width: "100%",
    height: 160,
    backgroundColor: "#F8F9FA",
  },
  torneioFotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  torneioInfo: {
    padding: 16,
    gap: 8,
  },
  torneioHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  torneioNome: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  badgeAberto: {
    backgroundColor: "#34C759",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeAbertoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  badgesContainer: {
    flexDirection: "row",
    gap: 6,
  },
  tagsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  tagPublico: {
    backgroundColor: "#E8F5E9",
    borderColor: "#34C759",
  },
  tagPrivado: {
    backgroundColor: "#FFF3E0",
    borderColor: "#FF9500",
  },
  tagLivre: {
    backgroundColor: "#E3F2FD",
    borderColor: "#007AFF",
  },
  tagElo: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
  },
  tagTextoPublico: {
    color: "#34C759",
  },
  tagTextoPrivado: {
    color: "#FF9500",
  },
  tagTextoLivre: {
    color: "#007AFF",
  },
  tagTextoElo: {
    color: "#7D3CFF",
  },
  torneioMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  torneioMetaLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#999",
    marginBottom: 2,
  },
  torneioMetaText: {
    fontSize: 14,
    color: "#666",
  },
  torneioFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  torneioPreco: {
    gap: 2,
  },
  torneioPrecoLabel: {
    fontSize: 12,
    color: "#999",
  },
  torneioPrecoValor: {
    fontSize: 18,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  torneioInscricoes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  torneioInscricoesText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FF9500",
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
});
