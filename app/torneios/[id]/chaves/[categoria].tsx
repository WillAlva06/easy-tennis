import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import AppHeader from "../../../../components/AppHeader";
import { supabase } from "../../../../lib/supabase";
import { useAuth } from "../../../../context/AuthContext";
import { formatarFase } from "../../../../utils/gerador-chaves-utils";
import BottomTabBar from '@/components/BottomTabBar';

type Partida = {
  id: string;
  fase: string;
  rodada: number;
  posicao_chave: number;
  player1_id: string | null;
  player2_id: string | null;
  player1?: { name: string };
  player2?: { name: string };
  data_hora: string;
  status: string;
  placar: string | null;
  vencedor_id: string | null;
  resultado_confirmado: boolean | null;
  resultado_contestado: boolean | null;
};

export default function VisualizarChavesScreen() {
  const router = useRouter();
  const { id, categoria } = useLocalSearchParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [torneio, setTorneio] = useState<any>(null);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [faseSelecionada, setFaseSelecionada] = useState<string>("todas");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string>(categoria as string);

  useEffect(() => {
    loadData();
  }, [id, categoriaSelecionada]);

  async function loadData() {
    try {
      setLoading(true);

      // Busca torneio
      const { data: torneioData, error: torneioError } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", id)
        .single();

      if (torneioError) throw torneioError;
      setTorneio(torneioData);

      // Buscar categorias disponíveis
      const { data: categoriasData } = await supabase
        .from("partidas_torneio")
        .select("categoria")
        .eq("torneio_id", id)
        .eq("tipo_partida", "chave");
      
      const categoriasUnicas = [...new Set(categoriasData?.map(p => p.categoria) || [])];
      setCategorias(categoriasUnicas);

      // Busca partidas de chave
      const { data: partidasData, error: partidasError } = await supabase
        .from("partidas_torneio")
        .select(`
          *,
          player1:profiles!player1_id(name),
          player2:profiles!player2_id(name)
        `)
        .eq("torneio_id", id)
        .eq("categoria", categoriaSelecionada)
        .eq("tipo_partida", "chave")
        .order("rodada", { ascending: true })
        .order("posicao_chave", { ascending: true });

      if (partidasError) throw partidasError;

      const partidasFormatadas = (partidasData || []).map((p: any) => ({
        ...p,
        player1: Array.isArray(p.player1) ? p.player1[0] : p.player1,
        player2: Array.isArray(p.player2) ? p.player2[0] : p.player2,
      }));

      setPartidas(partidasFormatadas);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as chaves");
    } finally {
      setLoading(false);
    }
  }

  function formatarCategoria(cat: string): string {
    return cat
      .split("_")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(" ");
  }

  function formatarDataHora(dataHora: string): string {
    const data = new Date(dataHora);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const hora = data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dia}/${mes} às ${hora}`;
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "finalizada":
        return "#7D3CFF";
      case "em_andamento":
        return "#FFB800";
      case "aguardando":
        return "#999";
      case "wo":
        return "#FF6B6B";
      default:
        return "#999";
    }
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "finalizada":
        return "Finalizada";
      case "em_andamento":
        return "Em andamento";
      case "aguardando":
        return "Aguardando";
      case "wo":
        return "W.O.";
      default:
        return status;
    }
  }

  function isMinhaPartida(partida: Partida): boolean {
    return partida.player1_id === user?.id || partida.player2_id === user?.id;
  }

  function possoLancarResultado(partida: Partida): boolean {
  return (
    isMinhaPartida(partida) &&
    partida.status !== "finalizada" &&
    !!partida.player1_id &&
    !!partida.player2_id &&
    partida.resultado_confirmado !== true
  );
}

  function abrirLancamentoResultado(partida: Partida) {
    router.push(`/torneios/${id}/adicionar-partida?partidaId=${partida.id}` as any);
  }

  const fases = ["todas", ...new Set(partidas.map((p) => p.fase))];
  const partidasFiltradas =
    faseSelecionada === "todas"
      ? partidas
      : partidas.filter((p) => p.fase === faseSelecionada);

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Chaves"
          subtitle={formatarCategoria(categoria as string)}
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
        title="Chaves"
        subtitle="Confira as chaves do torneio"
        showBack
      />

      {/* Select de Categoria */}
      {categorias.length > 1 && (
        <View style={styles.selectContainer}>
          <Text style={styles.selectLabel}>Escolha uma categoria para ver a chave</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectScroll}>
            {categorias.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.selectButton,
                  categoriaSelecionada === cat && styles.selectButtonActive,
                ]}
                onPress={() => setCategoriaSelecionada(cat)}
              >
                <Text
                  style={[
                    styles.selectButtonText,
                    categoriaSelecionada === cat && styles.selectButtonTextActive,
                  ]}
                >
                  {formatarCategoria(cat)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Filtro de Fase */}
      <View style={styles.filtroContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {fases.map((fase) => (
            <TouchableOpacity
              key={fase}
              style={[
                styles.filtroButton,
                faseSelecionada === fase && styles.filtroButtonActive,
              ]}
              onPress={() => setFaseSelecionada(fase)}
            >
              <Text
                style={[
                  styles.filtroButtonText,
                  faseSelecionada === fase && styles.filtroButtonTextActive,
                ]}
              >
                {fase === "todas" ? "Todas" : formatarFase(fase)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.content}>
        {partidasFiltradas.map((partida) => {
          const minhaPartida = isMinhaPartida(partida);
          const possoLancar = possoLancarResultado(partida);

          return (
            <View
              key={partida.id}
              style={[
                styles.partidaCard,
                minhaPartida && styles.minhaPartidaCard,
              ]}
            >
              {/* Header */}
              <View style={styles.partidaHeader}>
                <View style={styles.faseInfo}>
                  <Text style={styles.faseText}>{formatarFase(partida.fase)}</Text>
                  <Text style={styles.dataText}>
                    {formatarDataHora(partida.data_hora)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(partida.status) },
                  ]}
                >
                  <Text style={styles.statusText}>
                    {getStatusLabel(partida.status)}
                  </Text>
                </View>
              </View>

              {/* Jogadores */}
              <View style={styles.jogadoresContainer}>
                <View style={styles.jogadorRow}>
                  <View style={styles.jogadorInfo}>
                    <Ionicons
                      name="person"
                      size={20}
                      color={
                        partida.vencedor_id === partida.player1_id
                          ? "#7D3CFF"
                          : "#666"
                      }
                    />
                    {partida.player1_id ? (
                      <TouchableOpacity
                        onPress={() => router.push(`/atleta/${partida.player1_id}` as any)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.jogadorNome,
                            styles.jogadorNomeClicavel,
                            partida.vencedor_id === partida.player1_id &&
                              styles.vencedorNome,
                            partida.player1_id === user?.id && styles.meuNome,
                          ]}
                        >
                          {partida.player1?.name || "Aguardando..."}
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.jogadorNome, { color: "#999" }]}>
                        Aguardando...
                      </Text>
                    )}
                  </View>
                  {partida.placar && (
                    <View style={styles.placarHorizontal}>
                      {partida.placar.split(', ').map((set, idx) => {
                        const [score1] = set.split('-');
                        return (
                          <Text 
                            key={idx} 
                            style={[
                              styles.placarSet,
                              partida.vencedor_id === partida.player1_id 
                                ? styles.placarVencedor 
                                : styles.placarPerdedor
                            ]}
                          >
                            {score1}
                          </Text>
                        );
                      })}
                    </View>
                  )}
                </View>

                <View style={styles.divider} />

                <View style={styles.jogadorRow}>
                  <View style={styles.jogadorInfo}>
                    <Ionicons
                      name="person"
                      size={20}
                      color={
                        partida.vencedor_id === partida.player2_id
                          ? "#7D3CFF"
                          : "#666"
                      }
                    />
                    {partida.player2_id ? (
                      <TouchableOpacity
                        onPress={() => router.push(`/atleta/${partida.player2_id}` as any)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.jogadorNome,
                            styles.jogadorNomeClicavel,
                            partida.vencedor_id === partida.player2_id &&
                              styles.vencedorNome,
                            partida.player2_id === user?.id && styles.meuNome,
                          ]}
                        >
                          {partida.player2?.name || "Aguardando..."}
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.jogadorNome, { color: "#999" }]}>
                        Aguardando...
                      </Text>
                    )}
                  </View>
                  {partida.placar && (
                    <View style={styles.placarHorizontal}>
                      {partida.placar.split(', ').map((set, idx) => {
                        const [, score2] = set.split('-');
                        return (
                          <Text 
                            key={idx} 
                            style={[
                              styles.placarSet,
                              partida.vencedor_id === partida.player2_id 
                                ? styles.placarVencedor 
                                : styles.placarPerdedor
                            ]}
                          >
                            {score2}
                          </Text>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>

              {/* Avisos */}
              {partida.resultado_contestado && (
                <View style={styles.contestadoContainer}>
                  <Ionicons name="warning" size={16} color="#FF6B6B" />
                  <Text style={styles.contestadoText}>Resultado contestado</Text>
                </View>
              )}

              {partida.resultado_confirmado !== true &&
                partida.placar && (
                  <View style={styles.aguardandoContainer}>
                    <Ionicons name="time" size={16} color="#FFB800" />
                    <Text style={styles.aguardandoText}>
                      Aguardando confirmação
                    </Text>
                  </View>
                )}

              {/* Botão de Lançar Resultado */}
              {possoLancar && (
                <TouchableOpacity
                  style={styles.lancarButton}
                  onPress={() => abrirLancamentoResultado(partida)}
                >
                  <Ionicons name="create" size={20} color="#FFF" />
                  <Text style={styles.lancarButtonText}>Lançar Resultado</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {partidasFiltradas.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="git-network-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>Nenhuma partida encontrada</Text>
          </View>
        )}
      </ScrollView>
      <BottomTabBar />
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
  selectContainer: {
    padding: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  selectLabel: {
    fontSize: 14,
    color: "#999",
    marginBottom: 12,
    textAlign: "center",
  },
  selectScroll: {
    flexGrow: 0,
  },
  selectButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: "#F0F0F0",
    marginRight: 8,
  },
  selectButtonActive: {
    backgroundColor: "#7D3CFF",
  },
  selectButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  selectButtonTextActive: {
    color: "#FFF",
  },
  filtroContainer: {
    padding: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  filtroButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F0F0F0",
    marginRight: 8,
  },
  filtroButtonActive: {
    backgroundColor: "#7D3CFF",
  },
  filtroButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  filtroButtonTextActive: {
    color: "#FFF",
  },
  content: {
    flex: 1,
    padding: 16,
  },
  partidaCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F0F0F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  minhaPartidaCard: {
    borderColor: "#E8DEFF",
    borderWidth: 2,
    backgroundColor: "#FAFBFF",
  },
  partidaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  faseInfo: {
    flex: 1,
  },
  faseText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  dataText: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  jogadoresContainer: {
    gap: 12,
  },
  jogadorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  jogadorInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  jogadorNome: {
    fontSize: 15,
    color: "#333",
  },
  jogadorNomeClicavel: {
  },
  vencedorNome: {
    fontWeight: "700",
    color: "#666",
  },
  meuNome: {
    fontWeight: "700",
    color: "#7D3CFF",
  },
  placarContainer: {
    alignItems: "flex-end",
  },
  placarColumn: {
    gap: 4,
  },
  placar: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    textAlign: "right",
  },
  placarHorizontal: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  placarSet: {
    fontSize: 16,
    fontWeight: "700",
    minWidth: 24,
    textAlign: "center",
  },
  placarVencedor: {
    color: "#7D3CFF",
  },
  placarPerdedor: {
    color: "#999",
  },
  divider: {
    height: 1,
    backgroundColor: "#F5F5F5",
    marginVertical: 4,
  },
  contestadoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFE8E8",
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginTop: 12,
  },
  contestadoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FF6B6B",
  },
  aguardandoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginTop: 12,
  },
  aguardandoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFB800",
  },
  lancarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginTop: 12,
  },
  lancarButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    marginTop: 16,
  },
});
