// app/empresa/ranking/[id]/gerenciar.tsx
// ATUALIZADO: Inclui gerenciamento de solicitações de acesso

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
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";

interface Participante {
  id: string;
  jogador_id: string;
  nome: string;
  pontos: number;
  vitorias: number;
  derrotas: number;
  jogos_realizados: number;
  status: string;
  data_inscricao: string;
}

interface Solicitacao {
  id: string;
  jogador_id: string;
  jogador_nome: string;
  mensagem: string | null;
  created_at: string;
}

interface Ranking {
  id: string;
  nome: string;
  formato: string;
  status: string;
  tipo_acesso: string;
}

export default function GerenciarRankingScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<"participantes" | "solicitacoes">("participantes");

  useEffect(() => {
    loadData();
  }, [id]);

  async function loadData() {
    try {
      // Buscar dados do ranking
      const { data: rankingData, error: rankingError } = await supabase
        .from("rankings")
        .select("*")
        .eq("id", id)
        .single();

      if (rankingError) throw rankingError;
      setRanking(rankingData);

      // Buscar participantes
      const { data: participantesData, error: participantesError } =
        await supabase
          .from("ranking_participantes")
          .select(
            `
            id,
            jogador_id,
            pontos,
            vitorias,
            derrotas,
            jogos_realizados,
            status,
            data_inscricao,
            profiles:jogador_id (
              name
            )
          `
          )
          .eq("ranking_id", id)
          .order("pontos", { ascending: false });

      if (participantesError) throw participantesError;

      const participantesFormatados = participantesData.map((p: any) => ({
        id: p.id,
        jogador_id: p.jogador_id,
        nome: p.profiles?.name || "Jogador",
        pontos: p.pontos,
        vitorias: p.vitorias,
        derrotas: p.derrotas,
        jogos_realizados: p.jogos_realizados,
        status: p.status,
        data_inscricao: p.data_inscricao,
      }));

      setParticipantes(participantesFormatados);

      // Buscar solicitações pendentes (apenas se ranking for privado/por convite)
      if (rankingData.tipo_acesso === "privado" || rankingData.tipo_acesso === "por_convite") {
        const { data: solicitacoesData, error: solicitacoesError } = await supabase
          .from("ranking_solicitacoes")
          .select(`
            id,
            jogador_id,
            mensagem,
            created_at,
            profiles:jogador_id (
              name
            )
          `)
          .eq("ranking_id", id)
          .eq("status", "pendente")
          .order("created_at", { ascending: false });

        if (solicitacoesError) {
        } else {
          const solicitacoesFormatadas = (solicitacoesData || []).map((s: any) => ({
            id: s.id,
            jogador_id: s.jogador_id,
            jogador_nome: s.profiles?.name || "Jogador",
            mensagem: s.mensagem,
            created_at: s.created_at,
          }));
          setSolicitacoes(solicitacoesFormatadas);
        }
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleAprovarSolicitacao(solicitacaoId: string, jogadorNome: string) {
    Alert.alert(
      "Aprovar Solicitação",
      `Deseja aprovar a solicitação de ${jogadorNome}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aprovar",
          onPress: async () => {
            try {
              const { error } = await supabase.rpc("aprovar_solicitacao_ranking", {
                p_solicitacao_id: solicitacaoId,
                p_resposta_admin: null,
              });

              if (error) throw error;

              Alert.alert("Sucesso", `${jogadorNome} foi adicionado ao ranking!`);
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível aprovar a solicitação");
            }
          },
        },
      ]
    );
  }

  async function handleRecusarSolicitacao(solicitacaoId: string, jogadorNome: string) {
    Alert.alert(
      "Recusar Solicitação",
      `Deseja recusar a solicitação de ${jogadorNome}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Recusar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase.rpc("recusar_solicitacao_ranking", {
                p_solicitacao_id: solicitacaoId,
                p_resposta_admin: null,
              });

              if (error) throw error;

              Alert.alert("Solicitação recusada", `A solicitação de ${jogadorNome} foi recusada.`);
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível recusar a solicitação");
            }
          },
        },
      ]
    );
  }

  async function handleRemoverParticipante(participanteId: string, nome: string) {
    Alert.alert(
      "Remover Participante",
      `Tem certeza que deseja remover ${nome} do ranking?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("ranking_participantes")
                .update({ status: "inativo" })
                .eq("id", participanteId);

              if (error) throw error;

              Alert.alert("Sucesso", "Participante removido com sucesso");
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível remover o participante");
            }
          },
        },
      ]
    );
  }

  async function handleReativarParticipante(participanteId: string) {
    try {
      const { error } = await supabase
        .from("ranking_participantes")
        .update({ status: "ativo" })
        .eq("id", participanteId);

      if (error) throw error;

      Alert.alert("Sucesso", "Participante reativado com sucesso");
      loadData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível reativar o participante");
    }
  }

  async function handleZerarPontos() {
    Alert.alert(
      "Zerar Pontos",
      "Tem certeza que deseja zerar os pontos de TODOS os participantes? Esta ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Zerar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("ranking_participantes")
                .update({
                  pontos: 0,
                  vitorias: 0,
                  derrotas: 0,
                  jogos_realizados: 0,
                  saldo_games: 0,
                  percentual_vitorias: 0,
                })
                .eq("ranking_id", id);

              if (error) throw error;

              Alert.alert("Sucesso", "Pontos zerados com sucesso");
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível zerar os pontos");
            }
          },
        },
      ]
    );
  }

  function renderParticipante({ item, index }: { item: Participante; index: number }) {
    const isAtivo = item.status === "ativo";

    return (
      <View style={[styles.participanteCard, !isAtivo && styles.participanteCardInativo]}>
        <View style={styles.participanteLeft}>
          <View style={styles.posicaoBadge}>
            <Text style={styles.posicaoText}>{index + 1}</Text>
          </View>

          <View style={styles.participanteInfo}>
            <Text style={[styles.participanteNome, !isAtivo && styles.participanteNomeInativo]}>
              {item.nome}
              {!isAtivo && " (Inativo)"}
            </Text>
            <Text style={styles.participanteStats}>
              {item.pontos} pts • {item.vitorias}V - {item.derrotas}D
            </Text>
          </View>
        </View>

        <View style={styles.participanteActions}>
          {isAtivo ? (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleRemoverParticipante(item.id, item.nome)}
            >
              <Ionicons name="close-circle" size={24} color="#FF6B6B" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleReativarParticipante(item.id)}
            >
              <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  function renderSolicitacao({ item }: { item: Solicitacao }) {
    const dataFormatada = new Date(item.created_at).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    return (
      <View style={styles.solicitacaoCard}>
        <View style={styles.solicitacaoHeader}>
          <View style={styles.solicitacaoAvatar}>
            <Ionicons name="person" size={24} color="#7D3CFF" />
          </View>
          <View style={styles.solicitacaoInfo}>
            <Text style={styles.solicitacaoNome}>{item.jogador_nome}</Text>
            <Text style={styles.solicitacaoData}>{dataFormatada}</Text>
            {item.mensagem && (
              <Text style={styles.solicitacaoMensagem}>"{item.mensagem}"</Text>
            )}
          </View>
        </View>

        <View style={styles.solicitacaoActions}>
          <TouchableOpacity
            style={[styles.solicitacaoButton, styles.solicitacaoButtonRecusar]}
            onPress={() => handleRecusarSolicitacao(item.id, item.jogador_nome)}
          >
            <Ionicons name="close" size={20} color="#FFF" />
            <Text style={styles.solicitacaoButtonText}>Recusar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.solicitacaoButton, styles.solicitacaoButtonAprovar]}
            onPress={() => handleAprovarSolicitacao(item.id, item.jogador_nome)}
          >
            <Ionicons name="checkmark" size={20} color="#FFF" />
            <Text style={styles.solicitacaoButtonText}>Aprovar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Ranking" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  if (!ranking) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Ranking" showBack />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Ranking não encontrado</Text>
        </View>
      </View>
    );
  }

  const participantesAtivos = participantes.filter((p) => p.status === "ativo");
  const participantesInativos = participantes.filter((p) => p.status !== "ativo");
  const mostrarSolicitacoes = ranking.tipo_acesso === "privado" || ranking.tipo_acesso === "por_convite";

  return (
    <View style={styles.container}>
      <AppHeader title={ranking.nome} showBack />

      <View style={styles.content}>
        {/* Header com Estatísticas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{participantesAtivos.length}</Text>
            <Text style={styles.statLabel}>Participantes Ativos</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statValue}>{participantesInativos.length}</Text>
            <Text style={styles.statLabel}>Inativos</Text>
          </View>

          {mostrarSolicitacoes && (
            <View style={styles.statCard}>
              <Text style={[styles.statValue, solicitacoes.length > 0 && styles.statValueAlert]}>
                {solicitacoes.length}
              </Text>
              <Text style={styles.statLabel}>Solicitações</Text>
            </View>
          )}
        </View>

        {/* Abas (se tiver solicitações) */}
        {mostrarSolicitacoes && (
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tab, abaAtiva === "participantes" && styles.tabActive]}
              onPress={() => setAbaAtiva("participantes")}
            >
              <Text style={[styles.tabText, abaAtiva === "participantes" && styles.tabTextActive]}>
                Participantes ({participantesAtivos.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, abaAtiva === "solicitacoes" && styles.tabActive]}
              onPress={() => setAbaAtiva("solicitacoes")}
            >
              <Text style={[styles.tabText, abaAtiva === "solicitacoes" && styles.tabTextActive]}>
                Solicitações ({solicitacoes.length})
              </Text>
              {solicitacoes.length > 0 && <View style={styles.badge} />}
            </TouchableOpacity>
          </View>
        )}

        {/* Ações Rápidas */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity style={styles.actionCard} onPress={handleZerarPontos}>
            <Ionicons name="refresh" size={24} color="#7D3CFF" />
            <Text style={styles.actionCardText}>Zerar Pontos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push(`/empresa/ranking/${id}/editar` as any)}
          >
            <Ionicons name="create" size={24} color="#7D3CFF" />
            <Text style={styles.actionCardText}>Editar Ranking</Text>
          </TouchableOpacity>
        </View>

        {/* Conteúdo baseado na aba ativa */}
        {abaAtiva === "participantes" ? (
          // Lista de Participantes
          participantes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={80} color="#CCC" />
              <Text style={styles.emptyTitle}>Nenhum participante</Text>
              <Text style={styles.emptyText}>
                Aguarde jogadores se inscreverem no ranking
              </Text>
            </View>
          ) : (
            <FlatList
              data={participantes}
              renderItem={renderParticipante}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadData();
                  }}
                  colors={["#7D3CFF"]}
                />
              }
              ListHeaderComponent={
                <Text style={styles.sectionTitle}>Participantes</Text>
              }
            />
          )
        ) : (
          // Lista de Solicitações
          solicitacoes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="mail-open-outline" size={80} color="#CCC" />
              <Text style={styles.emptyTitle}>Nenhuma solicitação</Text>
              <Text style={styles.emptyText}>
                Não há solicitações de acesso pendentes
              </Text>
            </View>
          ) : (
            <FlatList
              data={solicitacoes}
              renderItem={renderSolicitacao}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadData();
                  }}
                  colors={["#7D3CFF"]}
                />
              }
              ListHeaderComponent={
                <Text style={styles.sectionTitle}>Solicitações Pendentes</Text>
              }
            />
          )
        )}
      </View>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  statsContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  statCard: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#7D3CFF",
    marginBottom: 4,
  },
  statValueAlert: {
    color: "#EF4444",
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  
  // ABAS
  tabsContainer: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    position: "relative",
  },
  tabActive: {
    borderBottomColor: "#7D3CFF",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  tabTextActive: {
    color: "#7D3CFF",
  },
  badge: {
    position: "absolute",
    top: 12,
    right: "30%",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },

  actionsContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  actionCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 8,
  },
  actionCardText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 16,
  },
  listContent: {
    padding: 16,
  },
  
  // PARTICIPANTES
  participanteCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  participanteCardInativo: {
    opacity: 0.5,
  },
  participanteLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  posicaoBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  posicaoText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  participanteInfo: {
    flex: 1,
  },
  participanteNome: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  participanteNomeInativo: {
    color: "#9CA3AF",
  },
  participanteStats: {
    fontSize: 14,
    color: "#6B7280",
  },
  participanteActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    padding: 4,
  },

  // SOLICITAÇÕES
  solicitacaoCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  solicitacaoHeader: {
    flexDirection: "row",
    marginBottom: 12,
  },
  solicitacaoAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  solicitacaoInfo: {
    flex: 1,
  },
  solicitacaoNome: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
  },
  solicitacaoData: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 4,
  },
  solicitacaoMensagem: {
    fontSize: 14,
    color: "#6B7280",
    fontStyle: "italic",
    marginTop: 4,
  },
  solicitacaoActions: {
    flexDirection: "row",
    gap: 8,
  },
  solicitacaoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  solicitacaoButtonAprovar: {
    backgroundColor: "#27C46E",
  },
  solicitacaoButtonRecusar: {
    backgroundColor: "#EF4444",
  },
  solicitacaoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
  },
});
