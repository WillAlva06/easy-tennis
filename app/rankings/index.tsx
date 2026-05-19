// app/(tabs)/rankings.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Ranking {
  id: string;
  nome: string;
  descricao: string;
  formato: string;
  periodo: string;
  tipo_acesso: string;
  participantes_count: number;
  maximo_jogadores: number;
}

const FORMATO_LABELS: Record<string, string> = {
  atp: "ATP Style",
  maui: "Maui",
  vitorias: "Por Vitórias",
  elo: "ELO Rating",
};

const ACESSO_CONFIG: Record<string, { label: string; icon: string; color: string }> = {
  aberto: { label: "Aberto", icon: "earth", color: "#27C46E" },
  privado: { label: "Privado", icon: "lock-closed", color: "#EF4444" },
  por_convite: { label: "Por Convite", icon: "hand-left", color: "#F59E0B" },
};

type OrdenacaoType = "recentes" | "populares" | "alfabetica";

export default function RankingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [rankingsFiltrados, setRankingsFiltrados] = useState<Ranking[]>([]);
  const [filtro, setFiltro] = useState<"todos" | "abertos" | "meus">("todos");
  const [busca, setBusca] = useState("");
  const [ordenacao, setOrdenacao] = useState<OrdenacaoType>("recentes");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  useEffect(() => {
    loadRankings();
  }, [filtro]);

  useEffect(() => {
    aplicarFiltrosEOrdenacao();
  }, [rankings, busca, ordenacao]);

  async function loadRankings() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let query = supabase
        .from("rankings")
        .select(
          `
          id,
          nome,
          descricao,
          formato,
          periodo,
          tipo_acesso,
          maximo_jogadores,
          ranking_participantes (count)
        `
        )
        .eq("status", "ativo")
        .order("created_at", { ascending: false });

      // Aplicar filtros
      if (filtro === "abertos") {
        query = query.eq("tipo_acesso", "aberto");
      } else if (filtro === "meus" && user) {
        // Buscar IDs dos rankings que o usuário participa
        const { data: participacoes } = await supabase
          .from("ranking_participantes")
          .select("ranking_id")
          .eq("jogador_id", user.id)
          .eq("status", "ativo");

        if (participacoes && participacoes.length > 0) {
          const rankingIds = participacoes.map((p) => p.ranking_id);
          query = query.in("id", rankingIds);
        } else {
          // Se não participa de nenhum, retornar array vazio
          setRankings([]);
          setRankingsFiltrados([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
      }

      const { data, error } = await query;

      if (error) throw error;

      const rankingsFormatados = data.map((r: any) => ({
        ...r,
        participantes_count: r.ranking_participantes[0]?.count || 0,
      }));

      setRankings(rankingsFormatados);
    } catch (error) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function aplicarFiltrosEOrdenacao() {
    let resultado = [...rankings];

    // Aplicar busca
    if (busca.trim()) {
      const buscaLower = busca.toLowerCase();
      resultado = resultado.filter(
        (r) =>
          r.nome.toLowerCase().includes(buscaLower) ||
          r.descricao?.toLowerCase().includes(buscaLower)
      );
    }

    // Aplicar ordenação
    if (ordenacao === "populares") {
      resultado.sort((a, b) => b.participantes_count - a.participantes_count);
    } else if (ordenacao === "alfabetica") {
      resultado.sort((a, b) => a.nome.localeCompare(b.nome));
    }
    // "recentes" já vem ordenado do banco

    setRankingsFiltrados(resultado);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadRankings();
  }

  function renderRankingCard({ item }: { item: Ranking }) {
    const acessoConfig = ACESSO_CONFIG[item.tipo_acesso] || ACESSO_CONFIG.aberto;
    const vagas = item.maximo_jogadores > 0 ? item.maximo_jogadores - item.participantes_count : null;

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => router.push(`/rankings/${item.id}`)}
      >
        {/* Header do Card */}
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.nome}
            </Text>
            {/* Badge de Acesso */}
            <View style={[styles.acessoBadge, { backgroundColor: acessoConfig.color }]}>
              <Ionicons name={acessoConfig.icon as any} size={12} color="#FFF" />
              <Text style={styles.acessoBadgeText}>{acessoConfig.label}</Text>
            </View>
          </View>

          {item.descricao && (
            <Text style={styles.cardDescription} numberOfLines={2}>
              {item.descricao}
            </Text>
          )}
        </View>

        {/* Informações */}
        <View style={styles.cardInfo}>
          <View style={styles.infoItem}>
            <Ionicons name="trophy" size={16} color="#7D3CFF" />
            <Text style={styles.infoText}>{FORMATO_LABELS[item.formato]}</Text>
          </View>

          <View style={styles.infoItem}>
            <Ionicons name="calendar" size={16} color="#7D3CFF" />
            <Text style={styles.infoText}>{item.periodo}</Text>
          </View>

          <View style={styles.infoItem}>
            <Ionicons name="people" size={16} color="#7D3CFF" />
            <Text style={styles.infoText}>
              {item.participantes_count}
              {item.maximo_jogadores > 0 && ` / ${item.maximo_jogadores}`}
            </Text>
          </View>
        </View>

        {/* Vagas Disponíveis */}
        {vagas !== null && (
          <View style={[styles.vagasInfo, vagas === 0 && styles.vagasInfoFull]}>
            <Ionicons
              name={vagas > 0 ? "checkmark-circle" : "close-circle"}
              size={16}
              color={vagas > 0 ? "#27C46E" : "#EF4444"}
            />
            <Text style={[styles.vagasText, vagas === 0 && styles.vagasTextFull]}>
              {vagas > 0 ? `${vagas} vagas disponíveis` : "Ranking cheio"}
            </Text>
          </View>
        )}

        {/* Botão Ver Ranking - CORRIGIDO */}
        <TouchableOpacity
          style={styles.verButton}
          onPress={() => router.push(`/rankings/${item.id}`)}
        >
          <Text style={styles.verButtonText}>Ver Ranking</Text>
          <Ionicons name="arrow-forward" size={16} color="#7D3CFF" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Rankings" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando rankings...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Rankings" subtitle="Encontre rankings para jogar" showBack={true} showNotifications={true} />

      {/* Barra de Busca */}
      <View style={styles.buscaContainer}>
        <View style={styles.buscaInputContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.buscaInput}
            placeholder="Buscar rankings..."
            placeholderTextColor="#9CA3AF"
            value={busca}
            onChangeText={setBusca}
          />
          {busca.length > 0 && (
            <TouchableOpacity onPress={() => setBusca("")}>
              <Ionicons name="close-circle" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Botão de Filtros */}
        <TouchableOpacity
          style={[styles.filtroIconButton, mostrarFiltros && styles.filtroIconButtonActive]}
          onPress={() => setMostrarFiltros(!mostrarFiltros)}
        >
          <Ionicons
            name="options"
            size={20}
            color={mostrarFiltros ? "#FFF" : "#7D3CFF"}
          />
        </TouchableOpacity>
      </View>

      {/* Filtros de Ordenação (Dropdown) */}
      {mostrarFiltros && (
        <View style={styles.ordenacaoContainer}>
          <Text style={styles.ordenacaoLabel}>Ordenar por:</Text>
          <View style={styles.ordenacaoButtons}>
            <TouchableOpacity
              style={[
                styles.ordenacaoButton,
                ordenacao === "recentes" && styles.ordenacaoButtonActive,
              ]}
              onPress={() => setOrdenacao("recentes")}
            >
              <Ionicons
                name="time"
                size={16}
                color={ordenacao === "recentes" ? "#FFF" : "#6B7280"}
              />
              <Text
                style={[
                  styles.ordenacaoButtonText,
                  ordenacao === "recentes" && styles.ordenacaoButtonTextActive,
                ]}
              >
                Mais Recentes
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.ordenacaoButton,
                ordenacao === "populares" && styles.ordenacaoButtonActive,
              ]}
              onPress={() => setOrdenacao("populares")}
            >
              <Ionicons
                name="flame"
                size={16}
                color={ordenacao === "populares" ? "#FFF" : "#6B7280"}
              />
              <Text
                style={[
                  styles.ordenacaoButtonText,
                  ordenacao === "populares" && styles.ordenacaoButtonTextActive,
                ]}
              >
                Mais Populares
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.ordenacaoButton,
                ordenacao === "alfabetica" && styles.ordenacaoButtonActive,
              ]}
              onPress={() => setOrdenacao("alfabetica")}
            >
              <Ionicons
                name="text"
                size={16}
                color={ordenacao === "alfabetica" ? "#FFF" : "#6B7280"}
              />
              <Text
                style={[
                  styles.ordenacaoButtonText,
                  ordenacao === "alfabetica" && styles.ordenacaoButtonTextActive,
                ]}
              >
                A-Z
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Filtros de Tipo - MELHORADOS */}
      <View style={styles.filtrosContainer}>
        <TouchableOpacity
          style={[styles.filtroButton, filtro === "todos" && styles.filtroButtonActive]}
          onPress={() => setFiltro("todos")}
        >
          <Text style={[styles.filtroButtonText, filtro === "todos" && styles.filtroButtonTextActive]}>
            Todos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filtroButton, filtro === "abertos" && styles.filtroButtonActive]}
          onPress={() => setFiltro("abertos")}
        >
          <Text style={[styles.filtroButtonText, filtro === "abertos" && styles.filtroButtonTextActive]}>
            Abertos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filtroButton, filtro === "meus" && styles.filtroButtonActive]}
          onPress={() => setFiltro("meus")}
        >
          <Text style={[styles.filtroButtonText, filtro === "meus" && styles.filtroButtonTextActive]}>
            Meus Rankings
          </Text>
        </TouchableOpacity>
      </View>

      {/* Contador de Resultados */}
      {busca.length > 0 && (
        <View style={styles.resultadosContainer}>
          <Text style={styles.resultadosText}>
            {rankingsFiltrados.length} {rankingsFiltrados.length === 1 ? "resultado" : "resultados"}
          </Text>
        </View>
      )}

      <FlatList
        data={rankingsFiltrados}
        keyExtractor={(item) => item.id}
        renderItem={renderRankingCard}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>
              {busca.length > 0 ? "Nenhum resultado encontrado" : "Nenhum ranking encontrado"}
            </Text>
            <Text style={styles.emptyText}>
              {busca.length > 0
                ? "Tente buscar com outros termos"
                : filtro === "meus"
                ? "Você ainda não participa de nenhum ranking"
                : "Não há rankings disponíveis no momento"}
            </Text>
          </View>
        }
      />
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
  },

  // BARRA DE BUSCA
  buscaContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
  },
  buscaInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  buscaInput: {
    flex: 1,
    fontSize: 16,
    color: "#1F2937",
  },
  filtroIconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtroIconButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },

  // ORDENAÇÃO
  ordenacaoContainer: {
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  ordenacaoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 12,
  },
  ordenacaoButtons: {
    flexDirection: "row",
    gap: 8,
  },
  ordenacaoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  ordenacaoButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  ordenacaoButtonText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#6B7280",
  },
  ordenacaoButtonTextActive: {
    color: "#FFF",
  },

  // FILTROS DE TIPO - MELHORADOS
  filtrosContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filtroButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  filtroButtonActive: {
    backgroundColor: "#7D3CFF",
  },
  filtroButtonText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroButtonTextActive: {
    color: "#FFF",
  },

  // CONTADOR DE RESULTADOS
  resultadosContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#FFF",
  },
  resultadosText: {
    fontSize: 13,
    color: "#6B7280",
  },

  listContent: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    gap: 8,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  acessoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  acessoBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFF",
  },
  cardDescription: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  cardInfo: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  vagasInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F0FDF4",
    borderRadius: 8,
  },
  vagasInfoFull: {
    backgroundColor: "#FEF2F2",
  },
  vagasText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#15803D",
  },
  vagasTextFull: {
    color: "#DC2626",
  },
  verButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  verButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
