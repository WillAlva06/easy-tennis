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
import { notifyRankingApproved } from "../../../../../lib/notifications";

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

// Função auxiliar para limitar nome a 3 palavras
function limitarNome(nome: string): string {
  const palavras = nome.split(" ");
  if (palavras.length > 3) {
    return palavras.slice(0, 3).join(" ") + "...";
  }
  return nome;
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

              // ✅ Enviar push para o atleta aprovado
              const solicitacao = solicitacoes.find(s => s.id === solicitacaoId);
              if (solicitacao) {
                notifyRankingApproved(
                  solicitacao.jogador_id,
                  ranking?.nome || 'Ranking',
                  id as string
                );
              }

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

  async function handleMarcarInativo(participanteId: string, nome: string) {
    Alert.alert(
      "Marcar como Inativo (Lesionado)",
      `Marcar ${nome} como inativo? O nome aparecerá em vermelho no ranking até ser reativado.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Marcar Inativo",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("ranking_participantes")
                .update({ status: "inativo" })
                .eq("id", participanteId);

              if (error) throw error;

              Alert.alert("Sucesso", `${nome} marcado como inativo. O nome aparecerá em vermelho no ranking.`);
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível alterar o status do participante");
            }
          },
        },
      ]
    );
  }

  async function handleExcluirParticipante(participanteId: string, nome: string) {
    Alert.alert(
      "Excluir do Ranking",
      `Tem certeza que deseja EXCLUIR ${nome} do ranking permanentemente? Todos os dados do jogador serão removidos e esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("ranking_participantes")
                .delete()
                .eq("id", participanteId);

              if (error) throw error;

              Alert.alert("Excluído", `${nome} foi removido do ranking.`);
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível excluir o participante");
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
            <Text
              style={[styles.participanteNome, !isAtivo && styles.participanteNomeLesionado]}
              numberOfLines={1}
            >
              {limitarNome(item.nome)}
            </Text>
            <Text style={styles.participanteStats}>
              {item.pontos} pts • {item.vitorias}V - {item.derrotas}D
            </Text>
          </View>
        </View>

        <View style={styles.participanteActions}>
          {isAtivo ? (
            <>
              {/* Botão Inativo (lesionado) */}
              <TouchableOpacity
                style={[styles.actionButton, styles.actionButtonInativo]}
                onPress={() => handleMarcarInativo(item.id, item.nome)}
              >
                <Ionicons name="bandage" size={12} color="#9b09b8" />
                <Text style={styles.actionButtonInativoText}>Inativo</Text>
              </TouchableOpacity>

              {/* Botão Excluir */}
              <TouchableOpacity
                style={[styles.actionButton, styles.actionButtonExcluir]}
                onPress={() => handleExcluirParticipante(item.id, item.nome)}
              >
                <Ionicons name="trash" size={12} color="#EF4444" />
                <Text style={styles.actionButtonExcluirText}>Excluir</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Botão Reativar */}
              <TouchableOpacity
                style={[styles.actionButton, styles.actionButtonReativar]}
                onPress={() => handleReativarParticipante(item.id)}
              >
                <Ionicons name="checkmark-circle" size={12} color="#27C46E" />
                <Text style={styles.actionButtonReativarText}>Reativar</Text>
              </TouchableOpacity>

              {/* Botão Excluir */}
              <TouchableOpacity
                style={[styles.actionButton, styles.actionButtonExcluir]}
                onPress={() => handleExcluirParticipante(item.id, item.nome)}
              >
                <Ionicons name="trash" size={14} color="#EF4444" />
                <Text style={styles.actionButtonExcluirText}>Excluir</Text>
              </TouchableOpacity>
            </>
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

  return (
    <View style={styles.container}>
      <AppHeader title="Gerenciar Ranking" showBack />

      {/* Abas */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, abaAtiva === "participantes" && styles.tabAtivo]}
          onPress={() => setAbaAtiva("participantes")}
        >
          <Text style={[styles.tabText, abaAtiva === "participantes" && styles.tabTextAtivo]}>
            Participantes ({participantes.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, abaAtiva === "solicitacoes" && styles.tabAtivo]}
          onPress={() => setAbaAtiva("solicitacoes")}
        >
          <Text style={[styles.tabText, abaAtiva === "solicitacoes" && styles.tabTextAtivo]}>
            Solicitações ({solicitacoes.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Conteúdo */}
      <View style={styles.content}>
        {abaAtiva === "participantes" ? (
          <>
            {/* Botões de ação */}
            <View style={styles.actionsHeader}>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => router.push(`/empresa/academia/ranking/${id}/editar`)}
              >
                <Ionicons name="create-outline" size={20} color="#7D3CFF" />
                <Text style={styles.headerButtonText}>Editar Ranking</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerButton}
                onPress={handleZerarPontos}
              >
                <Ionicons name="refresh-outline" size={20} color="#FF6B6B" />
                <Text style={[styles.headerButtonText, { color: "#FF6B6B" }]}>Zerar Pontos</Text>
              </TouchableOpacity>
            </View>

            {/* Lista de participantes */}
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
            />
          </>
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
          />
        )}
      </View>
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
  },
  tabsContainer: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tabAtivo: {
    borderBottomWidth: 3,
    borderBottomColor: "#7D3CFF",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6B7280",
  },
  tabTextAtivo: {
    color: "#7D3CFF",
    fontWeight: "600",
  },
  content: {
    flex: 1,
  },
  actionsHeader: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  headerButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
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
    borderLeftWidth: 3,
    borderLeftColor: "#EF4444",
  },
  participanteLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  posicaoBadge: {
    width: 30,
    height: 30,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  posicaoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
  },
  participanteInfo: {
    flex: 1,
  },
  participanteNome: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  participanteNomeLesionado: {
    color: "#EF4444",
  },
  participanteStats: {
    fontSize: 12,
    color: "#6B7280",
  },
  participanteActions: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionButtonInativo: {
    borderColor: "#9b09b8",
    backgroundColor: "#F3E8FF",
  },
  actionButtonInativoText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#9b09b8",
  },
  actionButtonReativar: {
    borderColor: "#27C46E",
    backgroundColor: "#F0FDF4",
  },
  actionButtonReativarText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#27C46E",
  },
  actionButtonExcluir: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
  },
  actionButtonExcluirText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#EF4444",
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
    alignItems: "flex-start",
    marginBottom: 16,
  },
  solicitacaoAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3E8FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  solicitacaoInfo: {
    flex: 1,
  },
  solicitacaoNome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  solicitacaoData: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  solicitacaoMensagem: {
    fontSize: 12,
    color: "#6B7280",
    fontStyle: "italic",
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
  solicitacaoButtonRecusar: {
    backgroundColor: "#EF4444",
  },
  solicitacaoButtonAprovar: {
    backgroundColor: "#27C46E",
  },
  solicitacaoButtonText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
});
