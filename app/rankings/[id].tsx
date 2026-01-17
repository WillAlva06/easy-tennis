import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import Svg, { Text as SvgText } from "react-native-svg";
import AppHeader from "../../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type Player = {
  position: number;
  name: string;
  points: number;
  wins: number;
  games: number;
  balance: number;
  winRate: number;
  category: string;
  id: string | null;
  isPlaceholder: boolean;
};

type Ranking = {
  id: string;
  nome: string;
  formato: string;
  periodo: string;
  status: string;
  categorias: string[];
  maximo_jogadores: number;
  tipo_acesso?: string;
  profile_id?: string;
};

const CATEGORIA_MAUI = [
  "Grand Slam",
  "Master 1000",
  "ATP 500",
  "ATP 250",
  "Challenger",
  "Qualifying",
];

export default function RankingDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { isPremium } = usePlano();
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [isParticipating, setIsParticipating] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showAccessDeniedModal, setShowAccessDeniedModal] = useState(false);
  const [showSolicitacaoModal, setShowSolicitacaoModal] = useState(false);
  const [mensagemSolicitacao, setMensagemSolicitacao] = useState("");
  const [hasAccess, setHasAccess] = useState(true);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);

  useEffect(() => {
    loadRankingData();
  }, [id]);

  async function loadRankingData() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setUserId(user.id);
      }

      const { data: rankingData, error: rankingError } = await supabase
        .from("rankings")
        .select("*")
        .eq("id", id)
        .single();

      if (rankingError) throw rankingError;
      setRanking(rankingData);

      // VERIFICAR ACESSO A RANKINGS PRIVADOS
      let userHasAccess = true;
      if (rankingData.tipo_acesso === "privado" || rankingData.tipo_acesso === "por_convite") {
        // Verificar se já tem solicitação pendente
        const { data: solicitacao } = await supabase
          .from("ranking_solicitacoes")
          .select("*")
          .eq("ranking_id", id)
          .eq("jogador_id", user?.id)
          .eq("status", "pendente")
          .single();

        if (solicitacao) {
          setHasPendingRequest(true);
        }

        // Verificar se está nos participantes
        const { data: participante } = await supabase
          .from("ranking_participantes")
          .select("*")
          .eq("ranking_id", id)
          .eq("jogador_id", user?.id)
          .eq("status", "ativo")
          .single();

        // Criador sempre tem acesso
        if (participante || rankingData.profile_id === user?.id) {
          userHasAccess = true;
        } else {
          userHasAccess = false;
        }
      }

      setHasAccess(userHasAccess);

      if (!userHasAccess) {
        setShowAccessDeniedModal(true);
        setLoading(false);
        return;
      }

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
            saldo_games,
            percentual_vitorias,
            categoria,
            profiles:jogador_id (
              name
            )
          `
          )
          .eq("ranking_id", id);

      if (participantesError) throw participantesError;

      const userParticipating = participantesData?.some(
        (p: any) => p.jogador_id === user?.id
      );
      setIsParticipating(userParticipating || false);

      // Agrupar participantes por categoria
      const participantesPorCategoria: Record<string, any[]> = {};
      
      (participantesData || []).forEach((p: any) => {
        const cat = p.categoria || "Qualifying";
        if (!participantesPorCategoria[cat]) {
          participantesPorCategoria[cat] = [];
        }
        participantesPorCategoria[cat].push(p);
      });

      // Ordenar cada categoria separadamente
      Object.keys(participantesPorCategoria).forEach(cat => {
        participantesPorCategoria[cat].sort((a: any, b: any) => {
          if (b.pontos !== a.pontos) return b.pontos - a.pontos;
          if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
          if (a.jogos_realizados !== b.jogos_realizados) return a.jogos_realizados - b.jogos_realizados;
          return b.saldo_games - a.saldo_games;
        });
      });

      // Montar array final com posições sequenciais por categoria
      const allPlayers: Player[] = [];
      let currentPosition = 1;

      // Iterar sobre categorias na ordem correta
      CATEGORIA_MAUI.forEach(categoria => {
        const participantesCategoria = participantesPorCategoria[categoria] || [];
        const maxPosCategoria = currentPosition + 7; // 8 jogadores por categoria

        for (let i = 0; i < 8; i++) {
          const participante = participantesCategoria[i];

          if (participante && participante.profiles) {
            const profile = Array.isArray(participante.profiles)
              ? participante.profiles[0]
              : participante.profiles;

            allPlayers.push({
              position: currentPosition,
              name: profile?.name || "Sem nome",
              points: participante.pontos || 0,
              wins: participante.vitorias || 0,
              games: participante.jogos_realizados || 0,
              balance: participante.saldo_games || 0,
              winRate: participante.percentual_vitorias || 0,
              category: categoria,
              id: participante.jogador_id,
              isPlaceholder: false,
            });
          } else {
            allPlayers.push({
              position: currentPosition,
              name: `Jogador ${currentPosition}`,
              points: 0,
              wins: 0,
              games: 0,
              balance: 0,
              winRate: 0,
              category: categoria,
              id: null,
              isPlaceholder: true,
            });
          }

          currentPosition++;
        }
      });

      setPlayers(allPlayers);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar o ranking");
    } finally {
      setLoading(false);
    }
  }

  function getCategoryForPosition(position: number): string {
    if (position <= 8) return "Grand Slam";
    if (position <= 16) return "Master 1000";
    if (position <= 24) return "ATP 500";
    if (position <= 32) return "ATP 250";
    if (position <= 40) return "Challenger";
    return "Qualifying";
  }

  async function handleSolicitarAcesso() {
    if (!userId || !ranking) return;

    try {
      const { error } = await supabase
        .from("ranking_solicitacoes")
        .insert({
          ranking_id: id,
          jogador_id: userId,
          mensagem: mensagemSolicitacao.trim() || null,
          status: "pendente",
        });

      if (error) {
        if (error.code === "23505") {
          Alert.alert("Aviso", "Você já enviou uma solicitação para este ranking.");
        } else {
          throw error;
        }
        return;
      }

      setShowSolicitacaoModal(false);
      setShowAccessDeniedModal(false);
      setMensagemSolicitacao("");
      
      Alert.alert(
        "Solicitação Enviada!",
        "Sua solicitação foi enviada ao administrador do ranking. Você será notificado quando for aprovada.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível enviar a solicitação. Tente novamente.");
    }
  }

  async function handleJoinRanking() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      const { data: existing } = await supabase
        .from("ranking_participantes")
        .select("id")
        .eq("ranking_id", id)
        .eq("jogador_id", user.id)
        .single();

      if (existing) {
        Alert.alert("Aviso", "Você já está participando deste ranking");
        return;
      }

      const { error } = await supabase.from("ranking_participantes").insert({
        ranking_id: id,
        jogador_id: user.id,
        pontos: 0,
        vitorias: 0,
        derrotas: 0,
        jogos_realizados: 0,
        saldo_games: 0,
        percentual_vitorias: 0,
        categoria: "Qualifying",
      });

      if (error) throw error;

      Alert.alert("Sucesso", "Você entrou no ranking!");
      loadRankingData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível entrar no ranking");
    }
  }

  function getCategoryColor(categoryIndex: number): string {
    return categoryIndex % 2 === 0 ? "#6D4AFF" : "#4B5563";
  }

  // Verificar se o jogador é o usuário atual
  function isCurrentUser(playerId: string | null): boolean {
    return playerId === userId;
  }

  // Agrupar jogadores por categoria
  const groupedPlayers = players.reduce((acc, player) => {
    if (!acc[player.category]) {
      acc[player.category] = [];
    }
    acc[player.category].push(player);
    return acc;
  }, {} as Record<string, Player[]>);

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Ranking" subtitle={ranking?.nome || ""} showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  // Se não tiver acesso, mostrar apenas header + modais
  if (!hasAccess) {
    return (
      <View style={styles.container}>
        <AppHeader
          title={ranking?.nome || "Ranking"}
          subtitle={ranking?.formato || ""}
          showBack
        />

        {/* Modal de Acesso Negado */}
        <Modal
          visible={showAccessDeniedModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            setShowAccessDeniedModal(false);
            router.back();
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalIconContainer}>
                <Ionicons name="lock-closed" size={48} color="#EF4444" />
              </View>
              
              <Text style={styles.modalTitle}>Acesso Negado</Text>
              <Text style={styles.modalDescription}>
                Este ranking é {ranking?.tipo_acesso === "privado" ? "privado" : "por convite"} e você não tem permissão para visualizá-lo.
              </Text>

              <View style={styles.modalInfo}>
                <Ionicons name="information-circle" size={20} color="#6B7280" />
                <Text style={styles.modalInfoText}>
                  {ranking?.tipo_acesso === "privado" 
                    ? "Apenas membros autorizados pelo administrador podem acessar."
                    : "Solicite um convite ao administrador do ranking."}
                </Text>
              </View>

              {hasPendingRequest ? (
                <View style={styles.pendingRequestBanner}>
                  <Ionicons name="time" size={20} color="#F59E0B" />
                  <Text style={styles.pendingRequestText}>
                    Solicitação pendente de aprovação
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.modalSolicitarButton}
                  onPress={() => {
                    setShowAccessDeniedModal(false);
                    setShowSolicitacaoModal(true);
                  }}
                >
                  <Ionicons name="mail" size={20} color="#FFF" />
                  <Text style={styles.modalSolicitarButtonText}>Solicitar Acesso</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.modalBackButton}
                onPress={() => {
                  setShowAccessDeniedModal(false);
                  router.back();
                }}
              >
                <Text style={styles.modalBackButtonText}>Voltar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Modal de Solicitação */}
        <Modal
          visible={showSolicitacaoModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowSolicitacaoModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={styles.modalOverlay}>
                <TouchableWithoutFeedback>
                  <ScrollView
                    contentContainerStyle={styles.modalScrollContent}
                    keyboardShouldPersistTaps="handled"
                  >
                    <View style={styles.modalContent}>
                      <View style={[styles.modalIconContainer, { backgroundColor: "#EEF2FF" }]}>
                        <Ionicons name="mail" size={48} color="#7D3CFF" />
                      </View>
                      
                      <Text style={styles.modalTitle}>Solicitar Acesso</Text>
                      <Text style={styles.modalDescription}>
                        Envie uma mensagem ao administrador explicando por que deseja participar deste ranking.
                      </Text>

                      <TextInput
                        style={styles.textInput}
                        placeholder="Mensagem (opcional)"
                        placeholderTextColor="#9CA3AF"
                        multiline
                        numberOfLines={4}
                        value={mensagemSolicitacao}
                        onChangeText={setMensagemSolicitacao}
                        maxLength={200}
                        returnKeyType="done"
                        blurOnSubmit={true}
                      />

                      <View style={styles.modalButtonsRow}>
                        <TouchableOpacity
                          style={[styles.modalButton, styles.modalButtonSecondary]}
                          onPress={() => {
                            Keyboard.dismiss();
                            setShowSolicitacaoModal(false);
                            setShowAccessDeniedModal(true);
                            setMensagemSolicitacao("");
                          }}
                        >
                          <Text style={styles.modalButtonSecondaryText}>Cancelar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.modalButton, styles.modalButtonPrimary]}
                          onPress={() => {
                            Keyboard.dismiss();
                            handleSolicitarAcesso();
                          }}
                        >
                          <Text style={styles.modalButtonPrimaryText}>Enviar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </ScrollView>
                </TouchableWithoutFeedback>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </Modal>

        <View style={styles.emptyContainer}>
          <Ionicons name="lock-closed" size={64} color="#E0E0E0" />
          <Text style={styles.emptyText}>Ranking Privado</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title={ranking?.nome || "Ranking"}
        subtitle={ranking?.formato || ""}
        showBack
      />

      <View style={styles.actionContainer}>
        {!isParticipating ? (
          <TouchableOpacity
            style={styles.joinButton}
            onPress={handleJoinRanking}
          >
            <Ionicons name="add-circle" size={20} color="#FFF" />
            <Text style={styles.joinButtonText}>Entrar no Ranking</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.registerMatchButton}
            onPress={() => router.push(`/rankings/${id}/registrar-partida`)}
          >
            <Ionicons name="tennisball" size={20} color="#FFF" />
            <Text style={styles.registerMatchButtonText}>Registrar Partida</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Banner Premium para Free */}
      {!isPremium && (
        <TouchableOpacity
          style={styles.premiumBanner}
          onPress={() => setShowUpgradeModal(true)}
        >
          <Ionicons name="lock-closed" size={20} color="#7D3CFF" />
          <Text style={styles.premiumBannerText}>
            ⭐ Upgrade para Premium para ver estatísticas completas
          </Text>
          <Ionicons name="chevron-forward" size={20} color="#7D3CFF" />
        </TouchableOpacity>
      )}

      {/* Header da tabela */}
      <View style={styles.tableHeader}>
        <View style={styles.categoryColumn} />
        <Text style={[styles.tableHeaderText, styles.colPosition]}>Pos</Text>
        <Text style={[styles.tableHeaderText, styles.colName]}>Nome</Text>
        <Text style={[styles.tableHeaderText, styles.colPoints]}>Pts</Text>
        <Text style={[styles.tableHeaderText, styles.colWins]}>V</Text>
        <Text style={[styles.tableHeaderText, styles.colGames]}>J</Text>
        <Text style={[styles.tableHeaderText, styles.colBalance]}>SG</Text>
        <Text style={[styles.tableHeaderText, styles.colWinRate]}>%V</Text>
      </View>

      <FlatList
        data={CATEGORIA_MAUI}
        keyExtractor={(item) => item}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: category, index: categoryIndex }) => {
          const categoryPlayers = groupedPlayers[category] || [];
          const categoryColor = getCategoryColor(categoryIndex);

          return (
            <View style={styles.categoryGroupContainer}>
              {/* CATEGORIA VERTICAL */}
              <View
                style={[
                  styles.categoryLabelVertical,
                  { backgroundColor: categoryColor },
                ]}
              >
                <Svg height="100%" width="32" viewBox="0 0 32 200">
                  <SvgText
                    fill="#FFF"
                    fontSize="11"
                    fontWeight="bold"
                    x="18"
                    y="100"
                    textAnchor="middle"
                    transform="rotate(-90 18 100)"
                    letterSpacing="1.5"
                  >
                    {category.toUpperCase()}
                  </SvgText>
                </Svg>
              </View>

              {/* JOGADORES DA CATEGORIA */}
              {categoryPlayers.map((player, playerIndex) => {
                const isUser = isCurrentUser(player.id);
                const shouldBlur = !isPremium && !isUser && !player.isPlaceholder;

                return (
                  <View
                    key={player.position}
                    style={[
                      styles.playerRow,
                      playerIndex < categoryPlayers.length - 1 && styles.playerRowBorder,
                      isUser && !isPremium && styles.playerRowHighlight,
                    ]}
                  >
                    <View style={styles.colPosition}>
                      <Text
                        style={[
                          styles.playerText,
                          shouldBlur && styles.blurredText,
                        ]}
                      >
                        {player.position}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.colName}
                      onPress={() => {
                        if (!player.isPlaceholder && player.id) {
                          router.push(`/atleta/${player.id}`);
                        }
                      }}
                      disabled={player.isPlaceholder}
                    >
                      <Text
                        style={[
                          styles.playerText,
                          styles.playerNameText,
                          !player.isPlaceholder && styles.clickableName,
                        ]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {player.name}
                      </Text>
                    </TouchableOpacity>
                    <Text
                      style={[
                        styles.playerText,
                        styles.colPoints,
                      ]}
                    >
                      {player.points}
                    </Text>
                    <Text
                      style={[
                        styles.playerText,
                        styles.colWins,
                        shouldBlur && styles.blurredText,
                      ]}
                    >
                      {shouldBlur ? "██" : player.wins}
                    </Text>
                    <Text
                      style={[
                        styles.playerText,
                        styles.colGames,
                        shouldBlur && styles.blurredText,
                      ]}
                    >
                      {shouldBlur ? "██" : player.games}
                    </Text>
                    <Text
                      style={[
                        styles.playerText,
                        styles.colBalance,
                        !shouldBlur && player.balance > 0 && styles.positiveBalance,
                        !shouldBlur && player.balance < 0 && styles.negativeBalance,
                        shouldBlur && styles.blurredText,
                      ]}
                    >
                      {shouldBlur ? "███" : (player.balance > 0 ? "+" : "") + player.balance}
                    </Text>
                    <Text
                      style={[
                        styles.playerText,
                        styles.colWinRate,
                        shouldBlur && styles.blurredText,
                      ]}
                    >
                      {shouldBlur ? "███" : `${Math.round(player.winRate)}%`}
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        }}
      />

      {/* Modal de Upgrade */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Ranking Completo"
      />
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF",
  },

  actionContainer: {
    padding: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  joinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  joinButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  registerMatchButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6D4AFF",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  registerMatchButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F8F9FA",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
  },

  categoryGroupContainer: {
    marginBottom: 16,
    marginHorizontal: 8,
    backgroundColor: "#FAFAFA",
    borderRadius: 12,
    paddingLeft: 32,
    position: "relative",
    overflow: "hidden",
  },

  categoryColumn: {
    width: 32,
  },
  categoryLabelVertical: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 32,
    justifyContent: "center",
    alignItems: "center",
  },

  playerRow: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    backgroundColor: "#FFF",
  },
  playerRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  playerRowHighlight: {
    backgroundColor: "#F0EBFF",
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F3FF",
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 10,
    gap: 8,
    borderWidth: 2,
    borderColor: "#E9E3FF",
  },
  premiumBannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
    textAlign: "center",
  },
  blurredText: {
    color: "#D1D5DB",
  },
  colPosition: {
    width: 32,
    alignItems: "center",
  },
  colName: {
    flex: 1.5,
    paddingHorizontal: 4,
    minWidth: 110,
  },
  colPoints: {
    width: 42,
    textAlign: "center",
  },
  colWins: {
    width: 28,
    textAlign: "center",
  },
  colGames: {
    width: 28,
    textAlign: "center",
  },
  colBalance: {
    width: 38,
    textAlign: "center",
  },
  colWinRate: {
    width: 45,
    textAlign: "center",
  },

  playerText: {
    fontSize: 14,
    color: "#333",
  },
  playerNameText: {
    fontWeight: "600",
  },
  clickableName: {
    color: "#7D3CFF",
    textDecorationLine: "underline",
  },
  positiveBalance: {
    color: "#27C46E",
    fontWeight: "600",
  },
  negativeBalance: {
    color: "#FF4444",
    fontWeight: "600",
  },

  // MODALS
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  modalDescription: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 24,
  },
  modalInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#F3F4F6",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    width: "100%",
  },
  modalInfoText: {
    flex: 1,
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  pendingRequestBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3C7",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    width: "100%",
  },
  pendingRequestText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#92400E",
  },
  modalSolicitarButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: "100%",
    justifyContent: "center",
    marginBottom: 12,
  },
  modalSolicitarButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalBackButton: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  modalBackButtonText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
  },
  textInput: {
    width: "100%",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1F2937",
    textAlignVertical: "top",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  modalButtonsRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  modalButtonPrimary: {
    backgroundColor: "#7D3CFF",
  },
  modalButtonPrimaryText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalButtonSecondary: {
    backgroundColor: "#F3F4F6",
  },
  modalButtonSecondaryText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
  },
});
