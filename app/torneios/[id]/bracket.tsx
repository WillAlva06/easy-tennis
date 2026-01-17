// app/torneio/[id]/bracket.tsx
// Visualização das chaves (bracket) do torneio

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type Partida = {
  id: string;
  jogador1_id: string | null;
  jogador1_nome: string;
  jogador2_id: string | null;
  jogador2_nome: string;
  vencedor_id: string | null;
  placar: string | null;
  rodada: number;
  posicao: number;
  status: string;
};

type Chave = {
  id: string;
  categoria: string;
  total_jogadores: number;
  total_rodadas: number;
  status: string;
  vencedor_nome: string | null;
};

export default function TorneioBracketScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useAuth();

  const [chaves, setChaves] = useState<Chave[]>([]);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string | null>(null);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadChaves();
  }, []);

  useEffect(() => {
    if (categoriaSelecionada) {
      loadPartidas();
    }
  }, [categoriaSelecionada]);

  async function loadChaves() {
    try {
      const { data, error } = await supabase
        .from("torneio_chaves")
        .select(`
          *,
          vencedor:profiles!torneio_chaves_vencedor_id_fkey(name)
        `)
        .eq("torneio_id", id)
        .order("categoria");

      if (error) throw error;

      const formattedChaves = (data || []).map((chave: any) => ({
        id: chave.id,
        categoria: chave.categoria,
        total_jogadores: chave.total_jogadores,
        total_rodadas: chave.total_rodadas,
        status: chave.status,
        vencedor_nome: chave.vencedor?.name || null,
      }));

      setChaves(formattedChaves);

      // Selecionar primeira categoria por padrão
      if (formattedChaves.length > 0 && !categoriaSelecionada) {
        setCategoriaSelecionada(formattedChaves[0].categoria);
      }
    } catch (error) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadPartidas() {
    if (!categoriaSelecionada) return;

    try {
      // Buscar chave da categoria
      const chave = chaves.find((c) => c.categoria === categoriaSelecionada);
      if (!chave) return;

      const { data, error } = await supabase
        .from("torneio_partidas")
        .select(`
          *,
          jogador1:profiles!torneio_partidas_jogador1_id_fkey(name),
          jogador2:profiles!torneio_partidas_jogador2_id_fkey(name),
          vencedor:profiles!torneio_partidas_vencedor_id_fkey(name)
        `)
        .eq("chave_id", chave.id)
        .order("rodada")
        .order("posicao");

      if (error) throw error;

      const formattedPartidas = (data || []).map((partida: any) => ({
        id: partida.id,
        jogador1_id: partida.jogador1_id,
        jogador1_nome: partida.jogador1?.name || "A definir",
        jogador2_id: partida.jogador2_id,
        jogador2_nome: partida.jogador2?.name || "A definir",
        vencedor_id: partida.vencedor_id,
        placar: partida.placar,
        rodada: partida.rodada,
        posicao: partida.posicao,
        status: partida.status,
      }));

      setPartidas(formattedPartidas);
    } catch (error) {
    }
  }

  function getRodadaNome(rodada: number, totalRodadas: number): string {
    const diferenca = totalRodadas - rodada;
    
    if (diferenca === 0) return "Final";
    if (diferenca === 1) return "Semifinal";
    if (diferenca === 2) return "Quartas";
    if (diferenca === 3) return "Oitavas";
    
    return `Rodada ${rodada}`;
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "finalizada":
        return "#10B981";
      case "pronta":
      case "em_andamento":
        return "#3B82F6";
      case "wo":
        return "#9CA3AF";
      default:
        return "#F59E0B";
    }
  }

  function renderPartida(partida: Partida, totalRodadas: number) {
    const isJogador1Vencedor = partida.vencedor_id === partida.jogador1_id;
    const isJogador2Vencedor = partida.vencedor_id === partida.jogador2_id;

    return (
      <View key={partida.id} style={styles.partidaCard}>
        {/* Jogador 1 */}
        <View
          style={[
            styles.jogadorRow,
            isJogador1Vencedor && styles.jogadorVencedor,
            isJogador2Vencedor && styles.jogadorPerdedor,
          ]}
        >
          <Text
            style={[
              styles.jogadorNome,
              !partida.jogador1_id && styles.jogadorPendente,
              isJogador1Vencedor && styles.jogadorNomeVencedor,
            ]}
            numberOfLines={1}
          >
            {partida.jogador1_nome}
          </Text>
          {isJogador1Vencedor && (
            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
          )}
        </View>

        {/* Divisor */}
        <View style={styles.divisor} />

        {/* Jogador 2 */}
        <View
          style={[
            styles.jogadorRow,
            isJogador2Vencedor && styles.jogadorVencedor,
            isJogador1Vencedor && styles.jogadorPerdedor,
          ]}
        >
          <Text
            style={[
              styles.jogadorNome,
              !partida.jogador2_id && styles.jogadorPendente,
              isJogador2Vencedor && styles.jogadorNomeVencedor,
            ]}
            numberOfLines={1}
          >
            {partida.jogador2_nome}
          </Text>
          {isJogador2Vencedor && (
            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
          )}
        </View>

        {/* Status/Placar */}
        {partida.placar && (
          <Text style={styles.placar}>{partida.placar}</Text>
        )}
        {partida.status === "wo" && (
          <Text style={styles.statusWO}>W.O.</Text>
        )}
        {partida.status === "aguardando" && (
          <Text style={styles.statusAguardando}>Aguardando</Text>
        )}
      </View>
    );
  }

  function renderRodada(rodada: number, totalRodadas: number) {
    const partidasDaRodada = partidas.filter((p) => p.rodada === rodada);

    if (partidasDaRodada.length === 0) return null;

    return (
      <View key={rodada} style={styles.rodadaContainer}>
        <Text style={styles.rodadaTitulo}>
          {getRodadaNome(rodada, totalRodadas)}
        </Text>
        <View style={styles.partidasContainer}>
          {partidasDaRodada.map((partida) => renderPartida(partida, totalRodadas))}
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Carregando chaves...</Text>
        </View>
      </View>
    );
  }

  if (chaves.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chaves do Torneio</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.emptyContainer}>
          <Ionicons name="git-network-outline" size={60} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Chaves não geradas</Text>
          <Text style={styles.emptyText}>
            As chaves do torneio ainda não foram montadas
          </Text>
        </View>
      </View>
    );
  }

  const chaveAtual = chaves.find((c) => c.categoria === categoriaSelecionada);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chaves do Torneio</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Seletor de Categoria */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriasScroll}
        contentContainerStyle={styles.categoriasContainer}
      >
        {chaves.map((chave) => (
          <TouchableOpacity
            key={chave.id}
            style={[
              styles.categoriaButton,
              categoriaSelecionada === chave.categoria && styles.categoriaButtonActive,
            ]}
            onPress={() => setCategoriaSelecionada(chave.categoria)}
          >
            <Text
              style={[
                styles.categoriaText,
                categoriaSelecionada === chave.categoria && styles.categoriaTextActive,
              ]}
            >
              {chave.categoria}
            </Text>
            <Text
              style={[
                styles.categoriaCount,
                categoriaSelecionada === chave.categoria && styles.categoriaCountActive,
              ]}
            >
              {chave.total_jogadores} jogadores
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Campeão (se finalizado) */}
      {chaveAtual?.vencedor_nome && (
        <View style={styles.campeaoContainer}>
          <Ionicons name="trophy" size={24} color="#FFD700" />
          <Text style={styles.campeaoLabel}>Campeão:</Text>
          <Text style={styles.campeaoNome}>{chaveAtual.vencedor_nome}</Text>
        </View>
      )}

      {/* Bracket (Chaves) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bracketScroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadChaves();
            }}
            tintColor="#6D4AFF"
          />
        }
      >
        <View style={styles.bracketContainer}>
          {chaveAtual &&
            Array.from({ length: chaveAtual.total_rodadas }, (_, i) => i + 1).map((rodada) =>
              renderRodada(rodada, chaveAtual.total_rodadas)
            )}
        </View>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    paddingBottom: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  categoriasScroll: {
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  categoriasContainer: {
    padding: 16,
    gap: 12,
  },
  categoriaButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    borderWidth: 2,
    borderColor: "transparent",
  },
  categoriaButtonActive: {
    backgroundColor: "#EEF2FF",
    borderColor: "#6D4AFF",
  },
  categoriaText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 2,
  },
  categoriaTextActive: {
    color: "#6D4AFF",
  },
  categoriaCount: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  categoriaCountActive: {
    color: "#8B5CF6",
  },
  campeaoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFBEB",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#FEF3C7",
  },
  campeaoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#92400E",
    marginLeft: 8,
  },
  campeaoNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#78350F",
    marginLeft: 8,
  },
  bracketScroll: {
    flex: 1,
  },
  bracketContainer: {
    flexDirection: "row",
    padding: 20,
    gap: 24,
  },
  rodadaContainer: {
    minWidth: 200,
  },
  rodadaTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
    textAlign: "center",
  },
  partidasContainer: {
    gap: 24,
  },
  partidaCard: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  jogadorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    minHeight: 44,
  },
  jogadorVencedor: {
    backgroundColor: "#F0FDF4",
  },
  jogadorPerdedor: {
    opacity: 0.6,
  },
  jogadorNome: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: "#1F2937",
  },
  jogadorNomeVencedor: {
    fontWeight: "700",
    color: "#059669",
  },
  jogadorPendente: {
    color: "#9CA3AF",
    fontStyle: "italic",
  },
  divisor: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  placar: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
    paddingVertical: 6,
    backgroundColor: "#F9FAFB",
  },
  statusWO: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 6,
    backgroundColor: "#F3F4F6",
  },
  statusAguardando: {
    fontSize: 11,
    color: "#F59E0B",
    textAlign: "center",
    paddingVertical: 6,
    backgroundColor: "#FFFBEB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
});
