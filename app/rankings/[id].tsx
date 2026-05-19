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
  losses: number;
  games: number;
  balance: number;
  winRate: number;
  category: string;
  id: string | null;
  isPlaceholder: boolean;
  isInativo: boolean;
  dataInscricao?: string;
};

type Ranking = {
  id: string;
  nome: string;
  formato: string; // "simples" | "atp"
  periodo: string;
  status: string;
  categorias: string[];
  maximo_jogadores: number;
  tipo_acesso?: string;
  profile_id?: string;
  config?: any;
};

const CATEGORIA_ATP = [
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
  const [waitlistPlayers, setWaitlistPlayers] = useState<Player[]>([]);
  const [jogosMes, setJogosMes] = useState<Record<string, number>>({});
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);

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
      if (rankingData.tipo_acesso === "privado") {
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

        // Verificar se está nos participantes (ativo ou inativo)
        const { data: participante } = await supabase
          .from("ranking_participantes")
          .select("*")
          .eq("ranking_id", id)
          .eq("jogador_id", user?.id)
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
            status,
            data_inscricao,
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

      const isSimples = rankingData.formato === "simples";

      if (isSimples) {
        // ── FORMATO SIMPLES: lista plana, sem categorias ──────────────────────
        const sorted = [...(participantesData || [])].sort((a: any, b: any) => {
          // Grupo comprometimento
          const grupoA = getGrupoComprometimento(a);
          const grupoB = getGrupoComprometimento(b);
          if (grupoA !== grupoB) return grupoA - grupoB;
          if (b.pontos !== a.pontos) return b.pontos - a.pontos;
          if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
          return b.saldo_games - a.saldo_games;
        });

        const simplePlayers: Player[] = sorted.map((p: any, idx: number) => {
          const profile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
          return {
            position: idx + 1,
            name: profile?.name || "Sem nome",
            points: p.pontos || 0,
            wins: p.vitorias || 0,
            losses: p.derrotas || 0,
            games: p.jogos_realizados || 0,
            balance: p.saldo_games || 0,
            winRate: p.percentual_vitorias || 0,
            category: "Simples",
            id: p.jogador_id,
            isPlaceholder: false,
            isInativo: p.status === "inativo",
            dataInscricao: p.data_inscricao,
          };
        });

        setPlayers(simplePlayers);
        setWaitlistPlayers([]);

      } else {
        // ── FORMATO ATP: categorias com blocos de 8 ───────────────────────────
        const tamanhoBloco: number = rankingData.config?.tamanho_bloco || 8;

        // Agrupar participantes por categoria
        const participantesPorCategoria: Record<string, any[]> = {};

        (participantesData || []).forEach((p: any) => {
          const cat = p.categoria || "Qualifying";
          if (!participantesPorCategoria[cat]) {
            participantesPorCategoria[cat] = [];
          }
          participantesPorCategoria[cat].push(p);
        });

        // Ordenar cada categoria
        Object.keys(participantesPorCategoria).forEach(cat => {
          participantesPorCategoria[cat].sort((a: any, b: any) => {
            const grupoA = getGrupoComprometimento(a);
            const grupoB = getGrupoComprometimento(b);
            if (grupoA !== grupoB) return grupoA - grupoB;
            if (b.pontos !== a.pontos) return b.pontos - a.pontos;
            if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
            return b.saldo_games - a.saldo_games;
          });
        });

        // Montar array final com posições sequenciais por categoria
        const allPlayers: Player[] = [];
        let currentPosition = 1;

        CATEGORIA_ATP.forEach(categoria => {
          const participantesCategoria = participantesPorCategoria[categoria] || [];

          for (let i = 0; i < tamanhoBloco; i++) {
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
                losses: participante.derrotas || 0,
                games: participante.jogos_realizados || 0,
                balance: participante.saldo_games || 0,
                winRate: participante.percentual_vitorias || 0,
                category: categoria,
                id: participante.jogador_id,
                isPlaceholder: false,
                isInativo: participante.status === "inativo",
                dataInscricao: participante.data_inscricao,
              });
            } else {
              allPlayers.push({
                position: currentPosition,
                name: `Jogador ${currentPosition}`,
                points: 0,
                wins: 0,
                losses: 0,
                games: 0,
                balance: 0,
                winRate: 0,
                category: categoria,
                id: null,
                isPlaceholder: true,
                isInativo: false,
              });
            }

            currentPosition++;
          }
        });

        setPlayers(allPlayers);

        // Montar lista de espera: participantes além do tamanhoBloco por categoria
        const waitlistRaw: any[] = [];
        CATEGORIA_ATP.forEach(categoria => {
          const participantesCategoria = participantesPorCategoria[categoria] || [];
          for (let i = tamanhoBloco; i < participantesCategoria.length; i++) {
            const participante = participantesCategoria[i];
            if (participante && participante.profiles) {
              const profile = Array.isArray(participante.profiles)
                ? participante.profiles[0]
                : participante.profiles;
              waitlistRaw.push({
                name: profile?.name || "Sem nome",
                points: participante.pontos || 0,
                wins: participante.vitorias || 0,
                losses: participante.derrotas || 0,
                games: participante.jogos_realizados || 0,
                balance: participante.saldo_games || 0,
                winRate: participante.percentual_vitorias || 0,
                category: categoria,
                id: participante.jogador_id,
                isPlaceholder: false,
                isInativo: participante.status === "inativo",
                dataInscricao: participante.data_inscricao,
                isWaitlist: true,
              });
            }
          }
        });
        waitlistRaw.sort((a, b) => {
          const da = a.dataInscricao ? new Date(a.dataInscricao).getTime() : 0;
          const db = b.dataInscricao ? new Date(b.dataInscricao).getTime() : 0;
          return da - db;
        });
        const waitlist: Player[] = waitlistRaw.map((p, idx) => ({ ...p, position: idx + 1 }));
        setWaitlistPlayers(waitlist);
      }

      // Buscar jogos do mês atual
      const agora = new Date();
      const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1).toISOString();
      const fimMes = new Date(agora.getFullYear(), agora.getMonth() + 1, 0, 23, 59, 59).toISOString();

      const { data: matchesMes } = await supabase
        .from("matches")
        .select("player1_id, player2_id")
        .eq("ranking_id", id)
        .gte("match_date", inicioMes)
        .lte("match_date", fimMes);

      if (matchesMes) {
        const contagem: Record<string, number> = {};
        matchesMes.forEach((m: any) => {
          if (m.player1_id) contagem[m.player1_id] = (contagem[m.player1_id] || 0) + 1;
          if (m.player2_id) contagem[m.player2_id] = (contagem[m.player2_id] || 0) + 1;
        });
        setJogosMes(contagem);
      }

    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar o ranking");
    } finally {
      setLoading(false);
    }
  }

  function getGrupoComprometimento(p: any): number {
    if ((p.pontos || 0) > 0) return 0;
    if ((p.jogos_realizados || 0) > 0) return 1;
    return 2;
  }

  async function handleSolicitarAcesso() {
    if (!ranking) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado para enviar uma solicitação.");
        return;
      }

      const { data: existente } = await supabase
        .from("ranking_solicitacoes")
        .select("id")
        .eq("ranking_id", id)
        .eq("jogador_id", user.id)
        .maybeSingle();

      let error;
      if (existente) {
        await supabase
          .from("ranking_solicitacoes")
          .delete()
          .eq("id", existente.id);

        const { error: insertError } = await supabase
          .from("ranking_solicitacoes")
          .insert({
            ranking_id: id,
            jogador_id: user.id,
            mensagem: mensagemSolicitacao.trim() || null,
            status: "pendente",
          });
        error = insertError;
      } else {
        const { error: insertError } = await supabase
          .from("ranking_solicitacoes")
          .insert({
            ranking_id: id,
            jogador_id: user.id,
            mensagem: mensagemSolicitacao.trim() || null,
            status: "pendente",
          });
        error = insertError;
      }

      if (error) throw error;

      setShowSolicitacaoModal(false);
      setShowAccessDeniedModal(false);
      setMensagemSolicitacao("");

      Alert.alert(
        "Solicitação Enviada!",
        "Sua solicitação foi enviada ao administrador do ranking. Você será notificado quando for aprovada.",
        [{ text: "OK", onPress: () => router.back() }]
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

      // Para formato simples, não há categoria; para ATP, entra em Qualifying
      const isSimples = ranking?.formato === "simples";

      const { error } = await supabase.from("ranking_participantes").insert({
        ranking_id: id,
        jogador_id: user.id,
        pontos: 0,
        vitorias: 0,
        derrotas: 0,
        jogos_realizados: 0,
        saldo_games: 0,
        percentual_vitorias: 0,
        categoria: isSimples ? null : "Qualifying",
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

  function isCurrentUser(playerId: string | null): boolean {
    return playerId === userId;
  }

  // Agrupar jogadores por categoria (usado apenas para ATP)
  const groupedPlayers = players.reduce((acc, player) => {
    if (!acc[player.category]) {
      acc[player.category] = [];
    }
    acc[player.category].push(player);
    return acc;
  }, {} as Record<string, Player[]>);

  const isSimples = ranking?.formato === "simples";
  const limiteJogosMes: number = ranking?.config?.limite_jogos_mes || 3;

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
                Este ranking é privado e você não tem permissão para visualizá-lo.
              </Text>

              <View style={styles.modalInfo}>
                <Ionicons name="information-circle" size={20} color="#6B7280" />
                <Text style={styles.modalInfoText}>
                  Apenas membros autorizados pelo administrador podem acessar.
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
          animationType="fade"
          onRequestClose={() => setShowSolicitacaoModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={{
                flex: 1,
                backgroundColor: "rgba(0,0,0,0.5)",
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 24,
              }}>
                <TouchableWithoutFeedback>
                  <View style={{
                    backgroundColor: "#FFF",
                    borderRadius: 20,
                    padding: 24,
                    width: "100%",
                    alignItems: "center",
                  }}>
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

  // ── RENDER PRINCIPAL ────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <AppHeader
        title={ranking?.nome || "Ranking"}
        subtitle={isSimples ? "Simples" : "ATP"}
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

      {/* ── FORMATO SIMPLES: lista plana ──────────────────────────────────── */}
      {isSimples ? (
        <FlatList
          data={players}
          keyExtractor={(item) => String(item.position)}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderText, styles.colPosition]}>Pos</Text>
              <Text style={[styles.tableHeaderText, styles.colName]}>Nome</Text>
              <Text style={[styles.tableHeaderText, styles.colPoints]}>Pts</Text>
              <Text style={[styles.tableHeaderText, styles.colWins]}>V</Text>
              <Text style={[styles.tableHeaderText, styles.colGames]}>J</Text>
              <Text style={[styles.tableHeaderText, styles.colBalance]}>SG</Text>
              <Text style={[styles.tableHeaderText, styles.colWinRate]}>%V</Text>
            </View>
          }
          renderItem={({ item: player, index }) => {
            const isUser = isCurrentUser(player.id);
            const shouldBlur = !isPremium && !isUser && !player.isPlaceholder;
            const isLesionado = player.isInativo && !player.isPlaceholder;

            return (
              <View
                style={[
                  styles.playerRow,
                  index < players.length - 1 && styles.playerRowBorder,
                  isUser && !isPremium && styles.playerRowHighlight,
                ]}
              >
                <View style={styles.colPosition}>
                  <Text style={[styles.playerText, shouldBlur && styles.blurredText]}>
                    {player.position}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.colName}
                  onPress={() => {
                    if (!player.isPlaceholder && player.id) {
                      setSelectedPlayer(player);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.playerText,
                      styles.playerNameText,
                      !player.isPlaceholder && player.id && styles.clickableName,
                      isLesionado && styles.playerNameLesionado,
                      shouldBlur && styles.blurredText,
                    ]}
                    numberOfLines={1}
                  >
                    {shouldBlur ? "••••••••" : player.name}
                    {isLesionado ? " ⚠" : ""}
                  </Text>
                </TouchableOpacity>

                <Text style={[styles.playerText, styles.colPoints, shouldBlur && styles.blurredText]}>
                  {shouldBlur ? "•••" : player.points}
                </Text>
                <Text style={[styles.playerText, styles.colWins, shouldBlur && styles.blurredText]}>
                  {shouldBlur ? "•" : player.wins}
                </Text>
                <Text style={[styles.playerText, styles.colGames, shouldBlur && styles.blurredText]}>
                  {shouldBlur ? "•" : player.games}
                </Text>
                <Text style={[
                  styles.playerText,
                  styles.colBalance,
                  player.balance > 0 ? styles.positiveBalance : player.balance < 0 ? styles.negativeBalance : null,
                  shouldBlur && styles.blurredText,
                ]}>
                  {shouldBlur ? "•" : player.balance > 0 ? `+${player.balance}` : player.balance}
                </Text>
                <Text style={[styles.playerText, styles.colWinRate, shouldBlur && styles.blurredText]}>
                  {shouldBlur ? "•" : `${Math.round(player.winRate)}%`}
                </Text>
              </View>
            );
          }}
        />
      ) : (
        /* ── FORMATO ATP: categorias com blocos ─────────────────────────────── */
        <>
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
            data={CATEGORIA_ATP}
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
                    const isLesionado = player.isInativo && !player.isPlaceholder;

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
                              setSelectedPlayer(player);
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.playerText,
                              styles.playerNameText,
                              !player.isPlaceholder && player.id && styles.clickableName,
                              isLesionado && styles.playerNameLesionado,
                              shouldBlur && styles.blurredText,
                            ]}
                            numberOfLines={1}
                          >
                            {shouldBlur ? "••••••••" : player.name}
                            {isLesionado ? " ⚠" : ""}
                          </Text>
                        </TouchableOpacity>

                        <Text style={[styles.playerText, styles.colPoints, shouldBlur && styles.blurredText]}>
                          {shouldBlur ? "•••" : player.points}
                        </Text>
                        <Text style={[styles.playerText, styles.colWins, shouldBlur && styles.blurredText]}>
                          {shouldBlur ? "•" : player.wins}
                        </Text>
                        <Text style={[styles.playerText, styles.colGames, shouldBlur && styles.blurredText]}>
                          {shouldBlur ? "•" : player.games}
                        </Text>
                        <Text style={[
                          styles.playerText,
                          styles.colBalance,
                          player.balance > 0 ? styles.positiveBalance : player.balance < 0 ? styles.negativeBalance : null,
                          shouldBlur && styles.blurredText,
                        ]}>
                          {shouldBlur ? "•" : player.balance > 0 ? `+${player.balance}` : player.balance}
                        </Text>
                        <Text style={[styles.playerText, styles.colWinRate, shouldBlur && styles.blurredText]}>
                          {shouldBlur ? "•" : `${Math.round(player.winRate)}%`}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              );
            }}
            ListFooterComponent={
              waitlistPlayers.length > 0 ? (
                <View style={styles.waitlistContainer}>
                  <View style={styles.waitlistHeader}>
                    <Ionicons name="time-outline" size={18} color="#6B7280" />
                    <Text style={styles.waitlistTitle}>Lista de Espera</Text>
                    <View style={styles.waitlistBadge}>
                      <Text style={styles.waitlistBadgeText}>{waitlistPlayers.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.waitlistSubtitle}>
                    Aguardando vaga em alguma categoria
                  </Text>
                  {waitlistPlayers.map((player, idx) => {
                    const isUser = isCurrentUser(player.id);
                    return (
                      <TouchableOpacity
                        key={player.id || idx}
                        style={[
                          styles.waitlistRow,
                          idx < waitlistPlayers.length - 1 && styles.waitlistRowBorder,
                          isUser && styles.waitlistRowUser,
                        ]}
                        onPress={() => {
                          if (player.id) setSelectedPlayer(player);
                        }}
                      >
                        <View style={styles.waitlistPosition}>
                          <Text style={styles.waitlistPositionText}>{idx + 1}º</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.waitlistName, isUser && styles.waitlistNameUser]}>
                            {player.name}
                          </Text>
                          <Text style={styles.waitlistCategory}>{player.category}</Text>
                        </View>
                        <Text style={styles.waitlistPoints}>{player.points} pts</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null
            }
          />
        </>
      )}

      {/* Modal do atleta selecionado */}
      <Modal
        visible={!!selectedPlayer}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedPlayer(null)}
      >
        <TouchableWithoutFeedback onPress={() => setSelectedPlayer(null)}>
          <View style={styles.atletaModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.atletaModalContent}>
                {selectedPlayer && (() => {
                  const jogosMesCount = jogosMes[selectedPlayer.id!] || 0;
                  const isMax = jogosMesCount >= limiteJogosMes;
                  return (
                    <>
                      {/* Header */}
                      <View style={styles.atletaModalHeader}>
                        <View style={styles.atletaModalAvatar}>
                          <Ionicons name="person" size={28} color="#7D3CFF" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.atletaModalName}>{selectedPlayer.name}</Text>
                          {!isSimples && (
                            <Text style={styles.atletaModalCategory}>{selectedPlayer.category}</Text>
                          )}
                        </View>
                        <TouchableOpacity onPress={() => setSelectedPlayer(null)}>
                          <Ionicons name="close" size={24} color="#9CA3AF" />
                        </TouchableOpacity>
                      </View>

                      {/* Stats */}
                      <View style={styles.atletaModalStats}>
                        <View style={styles.atletaModalStatItem}>
                          <Text style={styles.atletaModalStatValue}>{selectedPlayer.points}</Text>
                          <Text style={styles.atletaModalStatLabel}>Pontos</Text>
                        </View>
                        <View style={styles.atletaModalStatDivider} />
                        <View style={styles.atletaModalStatItem}>
                          <Text style={styles.atletaModalStatValue}>{selectedPlayer.wins}</Text>
                          <Text style={styles.atletaModalStatLabel}>Vitórias</Text>
                        </View>
                        <View style={styles.atletaModalStatDivider} />
                        <View style={styles.atletaModalStatItem}>
                          <Text style={styles.atletaModalStatValue}>{selectedPlayer.games}</Text>
                          <Text style={styles.atletaModalStatLabel}>Jogos</Text>
                        </View>
                        <View style={styles.atletaModalStatDivider} />
                        <View style={styles.atletaModalStatItem}>
                          <Text style={[
                            styles.atletaModalStatValue,
                            selectedPlayer.balance > 0 ? styles.positiveBalance : selectedPlayer.balance < 0 ? styles.negativeBalance : null,
                          ]}>
                            {selectedPlayer.balance > 0 ? `+${selectedPlayer.balance}` : selectedPlayer.balance}
                          </Text>
                          <Text style={styles.atletaModalStatLabel}>Saldo</Text>
                        </View>
                      </View>

                      {/* Jogos do mês */}
                      <View style={styles.atletaModalMesContainer}>
                        <Text style={styles.atletaModalMesTitle}>Jogos este mês</Text>
                        <View style={styles.atletaModalMesRow}>
                          <View style={styles.jogosMesDots}>
                            {Array.from({ length: limiteJogosMes }).map((_, i) => (
                              <View
                                key={i}
                                style={[
                                  styles.jogosMesDot,
                                  i < jogosMesCount
                                    ? isMax ? styles.jogosMesDotFull : styles.jogosMesDotDone
                                    : styles.jogosMesDotEmpty,
                                ]}
                              />
                            ))}
                          </View>
                          <Text style={[styles.atletaModalMesCount, isMax && styles.jogosMesCountMax]}>
                            {jogosMesCount}/{limiteJogosMes} {isMax ? "— limite atingido" : ""}
                          </Text>
                        </View>
                      </View>

                      {/* Botão Ver Perfil */}
                      <TouchableOpacity
                        style={styles.atletaModalProfileButton}
                        onPress={() => {
                          setSelectedPlayer(null);
                          router.push(`/atleta/${selectedPlayer.id}`);
                        }}
                      >
                        <Ionicons name="person-circle-outline" size={20} color="#FFF" />
                        <Text style={styles.atletaModalProfileButtonText}>Ver Perfil</Text>
                      </TouchableOpacity>
                    </>
                  );
                })()}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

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
    color: "#bdc1c7",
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
  },
  colWins: {
    width: 28,
  },
  colGames: {
    width: 28,
  },
  colBalance: {
    width: 38,
  },
  colWinRate: {
    width: 45,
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
  playerNameLesionado: {
    color: "#EF4444",
    fontWeight: "700",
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

  // LISTA DE ESPERA
  waitlistContainer: {
    marginHorizontal: 8,
    marginBottom: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  waitlistHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  waitlistTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    flex: 1,
  },
  waitlistBadge: {
    backgroundColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  waitlistBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
  },
  waitlistSubtitle: {
    fontSize: 12,
    color: "#9CA3AF",
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  waitlistRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFF",
    gap: 10,
  },
  waitlistRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  waitlistRowUser: {
    backgroundColor: "#F0EBFF",
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  waitlistPosition: {
    width: 28,
    alignItems: "center",
  },
  waitlistPositionText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  waitlistName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
    textDecorationLine: "underline",
  },
  waitlistNameUser: {
    color: "#5B21B6",
    fontWeight: "700",
  },
  waitlistCategory: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 1,
  },
  waitlistPoints: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },

  // JOGOS DO MÊS
  jogosMesToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginHorizontal: 8,
    marginBottom: 8,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E9E3FF",
  },
  jogosMesToggleText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  jogosMesPanel: {
    marginHorizontal: 8,
    marginBottom: 12,
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E9E3FF",
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  jogosMesPanelTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 8,
    textAlign: "center",
  },
  jogosMesRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    gap: 8,
  },
  jogosMesRowUser: {
    backgroundColor: "#F0EBFF",
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  jogosMesName: {
    flex: 1,
    fontSize: 13,
    color: "#374151",
  },
  jogosMesNameUser: {
    fontWeight: "700",
    color: "#5B21B6",
  },
  jogosMesDots: {
    flexDirection: "row",
    gap: 4,
  },
  jogosMesDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  jogosMesDotEmpty: {
    backgroundColor: "#E5E7EB",
  },
  jogosMesDotDone: {
    backgroundColor: "#7D3CFF",
  },
  jogosMesDotFull: {
    backgroundColor: "#EF4444",
  },
  jogosMesCount: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    width: 28,
    textAlign: "right",
  },
  jogosMesCountMax: {
    color: "#EF4444",
  },

  // MODAL DO ATLETA
  atletaModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  atletaModalContent: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 20,
    width: "100%",
  },
  atletaModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  atletaModalAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F0EBFF",
    justifyContent: "center",
    alignItems: "center",
  },
  atletaModalName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 2,
  },
  atletaModalCategory: {
    fontSize: 13,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  atletaModalStats: {
    flexDirection: "row",
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 16,
  },
  atletaModalStatItem: {
    flex: 1,
    alignItems: "center",
  },
  atletaModalStatValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  atletaModalStatLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
  },
  atletaModalStatDivider: {
    width: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 4,
  },
  atletaModalMesContainer: {
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  atletaModalMesTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  atletaModalMesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  atletaModalMesCount: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  atletaModalProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingVertical: 14,
    borderRadius: 12,
  },
  atletaModalProfileButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
});
