// app/rankings/[id]/registrar-partida.tsx - VERSÃO CORRIGIDA
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Participante {
  id: string;
  jogador_id: string;
  categoria: string;
  profiles: {
    name: string;
    username?: string;
    foto_url?: string;
  };
}

interface RankingInfo {
  id: string;
  nome: string;
  formato: string;
}

export default function RegistrarPartidaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [adversarioSelecionado, setAdversarioSelecionado] = useState<Participante | null>(null);
  const [showOpponentModal, setShowOpponentModal] = useState(false);
  const [gamesJogador, setGamesJogador] = useState<string>("");
  const [gamesAdversario, setGamesAdversario] = useState<string>("");
  const [tiebreak, setTiebreak] = useState<boolean>(false);
  const [pontosTiebreakJogador, setPontosTiebreakJogador] = useState<string>("");
  const [pontosTiebreakAdversario, setPontosTiebreakAdversario] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [minhaCategoria, setMinhaCategoria] = useState<string>("");
  const [jogosNoMes, setJogosNoMes] = useState<number>(0);
  const [rankingInfo, setRankingInfo] = useState<RankingInfo | null>(null);
  const [partidasComAdversario, setPartidosComAdversario] = useState<Map<string, number>>(new Map());
  const [partidasPendentesComAdversario, setPartidasPendentesComAdversario] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");
      setUserId(user.id);

      const { data: ranking, error: rankingError } = await supabase
        .from("rankings")
        .select("id, nome, formato")
        .eq("id", id)
        .single();

      if (rankingError) throw rankingError;
      setRankingInfo(ranking);

      const { data: minhaParticipacao, error: participacaoError } = await supabase
        .from("ranking_participantes")
        .select("categoria")
        .eq("ranking_id", id)
        .eq("jogador_id", user.id)
        .single();

      if (participacaoError) throw participacaoError;
      setMinhaCategoria(minhaParticipacao.categoria);

      const primeiroDiaDoMes = new Date();
      primeiroDiaDoMes.setDate(1);
      primeiroDiaDoMes.setHours(0, 0, 0, 0);

      const { count, error: countError } = await supabase
        .from("ranking_partidas")
        .select("*", { count: "exact", head: true })
        .eq("ranking_id", id)
        .or(`jogador1_id.eq.${user.id},jogador2_id.eq.${user.id}`)
        .gte("data_partida", primeiroDiaDoMes.toISOString());

      if (countError) throw countError;
      setJogosNoMes(count || 0);

      const { data: partidasComCadaAdversario, error: partidasError } = await supabase
        .from("ranking_partidas")
        .select("jogador1_id, jogador2_id")
        .eq("ranking_id", id)
        .or(`jogador1_id.eq.${user.id},jogador2_id.eq.${user.id}`)
        .gte("data_partida", primeiroDiaDoMes.toISOString())
        .in("status", ["confirmed", "pending", "validada"]);

      if (partidasError) throw partidasError;

      const mapaPartidas = new Map<string, number>();
      if (partidasComCadaAdversario) {
        for (const partida of partidasComCadaAdversario) {
          const adversarioId = partida.jogador1_id === user.id ? partida.jogador2_id : partida.jogador1_id;
          mapaPartidas.set(adversarioId, (mapaPartidas.get(adversarioId) || 0) + 1);
        }
      }
      setPartidosComAdversario(mapaPartidas);

      const { data: partidasPendentes, error: pendentesError } = await supabase
        .from("ranking_partidas")
        .select("jogador1_id, jogador2_id")
        .eq("ranking_id", id)
        .or(`jogador1_id.eq.${user.id},jogador2_id.eq.${user.id}`)
        .eq("status", "pending");

      if (pendentesError) throw pendentesError;

      const mapaPartidasPendentes = new Map<string, boolean>();
      if (partidasPendentes) {
        for (const partida of partidasPendentes) {
          const adversarioId = partida.jogador1_id === user.id ? partida.jogador2_id : partida.jogador1_id;
          mapaPartidasPendentes.set(adversarioId, true);
        }
      }
      setPartidasPendentesComAdversario(mapaPartidasPendentes);

      const { data, error } = await supabase
        .from("ranking_participantes")
        .select(`
          id,
          jogador_id,
          categoria,
          profiles:jogador_id(name, username, foto_url)
        `)
        .eq("ranking_id", id)
        .eq("categoria", minhaParticipacao.categoria)
        .neq("jogador_id", user.id);

      if (error) throw error;

      setParticipantes((data as any) || []);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os participantes");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectOpponent(participante: Participante) {
    const vezesCom = partidasComAdversario.get(participante.jogador_id) || 0;
    const temPendente = partidasPendentesComAdversario.get(participante.jogador_id) || false;

    if (vezesCom >= 2) {
      Alert.alert(
        "⚠️ Limite Atingido",
        `Você já jogou 1 partida com ${participante.profiles.name} este mês. Máximo permitido é 1 partida por adversário por mês.`,
        [{ text: "OK" }]
      );
      return;
    }

    if (temPendente) {
      Alert.alert(
        "⚠️ Partida Pendente",
        `Você tem uma partida pendente de confirmação com ${participante.profiles.name}. Confirme ou conteste antes de registrar uma nova.`,
        [{ text: "OK" }]
      );
      return;
    }

    setAdversarioSelecionado(participante);
    setShowOpponentModal(false);
  }

  async function registrarPartida() {
    try {
      if (jogosNoMes >= 3) {
        Alert.alert(
          "Limite atingido",
          "Você já jogou 3 partidas este mês. Aguarde o próximo mês para jogar novamente."
        );
        return;
      }

      if (!adversarioSelecionado) {
        Alert.alert("Erro", "Selecione um adversário");
        return;
      }

      const vezesCom = partidasComAdversario.get(adversarioSelecionado.jogador_id) || 0;
      const temPendente = partidasPendentesComAdversario.get(adversarioSelecionado.jogador_id) || false;

      if (vezesCom >= 2) {
        Alert.alert(
          "❌ Não Permitido",
          `Você já jogou 2 partidas com ${adversarioSelecionado.profiles.name} este mês. Limite é 2 partidas por adversário.`
        );
        return;
      }

      if (temPendente) {
        Alert.alert(
          "❌ Partida Pendente",
          `Você tem uma partida pendente com ${adversarioSelecionado.profiles.name}. Confirme ou conteste primeiro.`
        );
        return;
      }

      const g1 = parseInt(gamesJogador) || 0;
      const g2 = parseInt(gamesAdversario) || 0;

      if (isNaN(g1) || isNaN(g2)) {
        Alert.alert("Erro", "Preencha o placar com valores válidos");
        return;
      }

      if (g1 < 0 || g2 < 0 || g1 > 7 || g2 > 7) {
        Alert.alert("Erro", "Games devem estar entre 0 e 7");
        return;
      }

      let vencedorId = "";
      let placarFinal = "";

      const isTiebreakScore = (g1 === 6 && g2 === 6) || (g1 === 7 && g2 === 6) || (g1 === 6 && g2 === 7);

      if (isTiebreakScore) {
        const tb1 = parseInt(pontosTiebreakJogador) || 0;
        const tb2 = parseInt(pontosTiebreakAdversario) || 0;

        if (!pontosTiebreakJogador || !pontosTiebreakAdversario) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak");
          return;
        }

        const tbMax = Math.max(tb1, tb2);
        const tbMin = Math.min(tb1, tb2);
        if (tbMax < 10 || (tbMax - tbMin) < 2) {
          Alert.alert("Erro", "Tiebreak inválido. O vencedor deve ter pelo menos 10 pontos e vencer por 2 de diferença (ex: 10-8, 10-7, 12-10)");
          return;
        }

        vencedorId = tb1 > tb2 ? userId : adversarioSelecionado.jogador_id;
        // ✅ CORRIGIDO: Se o tiebreak foi 6-6, o vencedor fica com 7 games
        const finalG1 = tb1 > tb2 ? 7 : 6;
        const finalG2 = tb1 > tb2 ? 6 : 7;
        placarFinal = `${finalG1}-${finalG2} (${tb1}-${tb2})`;
      } else {
        if ((g1 === 6 && g2 > 4) || (g2 === 6 && g1 > 4)) {
          Alert.alert("Erro", "Placar inválido. Em 6x5 ou mais, deve ir para o tiebreak");
          return;
        }

        if (g1 === 7 && g2 !== 5 && g2 !== 6) {
          Alert.alert("Erro", "7 games só é válido em 7-5 ou 7-6");
          return;
        }

        if (g2 === 7 && g1 !== 5 && g1 !== 6) {
          Alert.alert("Erro", "7 games só é válido em 7-5 ou 7-6");
          return;
        }

        if (g1 !== 6 && g1 !== 7 && g2 !== 6 && g2 !== 7) {
          Alert.alert("Erro", "Alguém deve ter vencido com 6 ou 7 games");
          return;
        }

        vencedorId = g1 > g2 ? userId : adversarioSelecionado.jogador_id;
        placarFinal = `${g1}-${g2}`;
      }

      setSubmitting(true);

      const tb1Final = isTiebreakScore ? (parseInt(pontosTiebreakJogador) || 0) : undefined;
      const tb2Final = isTiebreakScore ? (parseInt(pontosTiebreakAdversario) || 0) : undefined;
      const placarArr1 = isTiebreakScore ? [g1, tb1Final] : [g1];
      const placarArr2 = isTiebreakScore ? [g2, tb2Final] : [g2];

      const { error: rankingError } = await supabase.from("ranking_partidas").insert({
        ranking_id: id,
        jogador1_id: userId,
        jogador2_id: adversarioSelecionado.jogador_id,
        placar_jogador1: placarArr1,
        placar_jogador2: placarArr2,
        vencedor_id: vencedorId,
        status: "pending",
        data_partida: new Date().toISOString(),
      });

      if (rankingError) throw rankingError;

      const { data: player1Data } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", userId)
        .single();

      const { data: player2Data } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", adversarioSelecionado.jogador_id)
        .single();

      const player1Name = player1Data?.name || "Jogador 1";
      const player2Name = player2Data?.name || "Jogador 2";
      const winnerName = vencedorId === userId ? player1Name : player2Name;

      const { error: matchError } = await supabase.from("matches").insert({
        player1_id: userId,
        player1_name: player1Name,
        player2_id: adversarioSelecionado.jogador_id,
        player2_name: player2Name,
        score: placarFinal,
        winner_id: vencedorId,
        winner_name: winnerName,
        match_type: "ranking",
        tipo: "ranking",
        game_format: "melhor_de_1",
        status: "pending",
        ranking_id: id,
        match_date: new Date().toISOString(),
        date: new Date().toISOString(),
        modalidade: "simples",
        tipo_jogo: "simples",
        resultado_lancado_por: userId,
      });

      if (matchError) throw matchError;

      Alert.alert("Sucesso", "Partida registrada! Aguardando confirmação do adversário.", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error: any) {
      console.error("❌ Erro ao registrar partida:", error);
      Alert.alert("Erro", error.message || "Não foi possível registrar a partida");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Registrar Partida" subtitle="Ranking" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
        <BottomTabBar />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Registrar Partida" subtitle="Ranking" showBack />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {jogosNoMes >= 3 ? (
          <View style={styles.limiteAtingido}>
            <Ionicons name="alert-circle" size={64} color="#FFB800" />
            <Text style={styles.limiteTitle}>Limite Atingido</Text>
            <Text style={styles.limiteText}>
              Você já jogou 3 partidas este mês. Aguarde o próximo mês para jogar novamente.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={24} color="#7D3CFF" />
              <Text style={styles.infoText}>
                Você pode jogar até 3 partidas por mês. Jogos realizados: {jogosNoMes}/3
              </Text>
            </View>

            <View style={styles.regrasBox}>
              <View style={styles.regrasHeader}>
                <Ionicons name="document-text" size={20} color="#7D3CFF" />
                <Text style={styles.regrasTitle}>Regras do Ranking Maui</Text>
              </View>

              <View style={styles.regraItem}>
                <View style={styles.regraCheckmark}>
                  <Ionicons name="checkmark" size={14} color="#10B981" />
                </View>
                <Text style={styles.regraText}>Melhor de 1 set com Advantage</Text>
              </View>

              <View style={styles.regraItem}>
                <View style={styles.regraCheckmark}>
                  <Ionicons name="checkmark" size={14} color="#10B981" />
                </View>
                <Text style={styles.regraText}>Tiebreak de 10 pontos em 6x6</Text>
              </View>

              <View style={styles.regraItem}>
                <View style={styles.regraCheckmark}>
                  <Ionicons name="checkmark" size={14} color="#10B981" />
                </View>
                <Text style={styles.regraText}>Máximo 1 partida com o mesmo adversário por mês</Text>
              </View>

              <View style={styles.regraItem}>
                <View style={styles.regraCheckmark}>
                  <Ionicons name="checkmark" size={14} color="#10B981" />
                </View>
                <Text style={styles.regraText}>Vencedor: 7 pontos | Perdedor: games vencidos</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Adversário</Text>
              <Text style={styles.sectionSubtitle}>Selecione um jogador da sua categoria</Text>

              {adversarioSelecionado ? (
                <View style={styles.opponentCard}>
                  {adversarioSelecionado.profiles.foto_url ? (
                    <Image
                      source={{ uri: adversarioSelecionado.profiles.foto_url }}
                      style={styles.opponentPhoto}
                    />
                  ) : (
                    <View style={styles.opponentPhotoPlaceholder}>
                      <Ionicons name="person" size={28} color="rgba(255,255,255,0.9)" />
                    </View>
                  )}
                  <View style={styles.opponentInfo}>
                    <Text style={styles.opponentName}>{adversarioSelecionado.profiles.name}</Text>
                    {adversarioSelecionado.profiles.username && (
                      <Text style={styles.opponentUsername}>@{adversarioSelecionado.profiles.username}</Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => setShowOpponentModal(true)}>
                    <Ionicons name="pencil" size={20} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.opponentCard}
                  onPress={() => setShowOpponentModal(true)}
                >
                  <Ionicons name="person-add" size={24} color="#7D3CFF" />
                  <Text style={styles.opponentPlaceholder}>Selecionar adversário</Text>
                </TouchableOpacity>
              )}
            </View>

            {adversarioSelecionado && (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Placar</Text>
                  <Text style={styles.sectionSubtitle}>Insira o resultado da partida</Text>

                  {/* Texto explicativo sobre tiebreak */}
                  <View style={styles.tiebreakInfoBox}>
                    <Ionicons name="information-circle" size={20} color="#7D3CFF" />
                    <Text style={styles.tiebreakInfoText}>
                      Se houve tiebreak, preencha 7-6 ou 6-7 para abrir os campos de pontos do tiebreak
                    </Text>
                  </View>

                  <View style={styles.setCard}>
                    <Text style={styles.setLabel}>1º SET</Text>

                    {/* Labels centralizados acima dos inputs — visíveis em qualquer tema */}
                    <View style={styles.scoreLabelsRow}>
                      <Text style={styles.scoreInputLabelCentered}>Você</Text>
                      <View style={styles.scoreSeparatorSpacer} />
                      <Text style={styles.scoreInputLabelCentered}>Adversário</Text>
                    </View>

                    <View style={styles.setInputs}>
                      <View style={styles.scoreInputContainer}>
                        <TextInput
                          style={styles.scoreInput}
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          value={gamesJogador}
                          onChangeText={setGamesJogador}
                          maxLength={1}
                        />
                      </View>
                      <Text style={styles.scoreSeparator}>×</Text>
                      <View style={styles.scoreInputContainer}>
                        <TextInput
                          style={styles.scoreInput}
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          value={gamesAdversario}
                          onChangeText={setGamesAdversario}
                          maxLength={1}
                        />
                      </View>
                    </View>

                    {/* Tiebreak - Só mostra para 7-6 ou 6-7 */}
                    {((parseInt(gamesJogador) === 7 && parseInt(gamesAdversario) === 6) ||
                      (parseInt(gamesJogador) === 6 && parseInt(gamesAdversario) === 7)) && (
                      <>
                        <View style={styles.tiebreakExplanation}>
                          <Ionicons name="alert-circle" size={20} color="#7D3CFF" />
                          <Text style={styles.tiebreakExplanationText}>
                            Placar empatado em 6x6. Tiebreak obrigatório!
                          </Text>
                        </View>

                        {/* Labels do tiebreak também centralizados */}
                        <View style={styles.scoreLabelsRow}>
                          <Text style={styles.scoreInputLabelCentered}>Você</Text>
                          <View style={styles.scoreSeparatorSpacer} />
                          <Text style={styles.scoreInputLabelCentered}>Adversário</Text>
                        </View>

                        <View style={styles.tiebreakInputs}>
                          <TextInput
                            style={styles.tiebreakInput}
                            placeholder="0"
                            placeholderTextColor="#9CA3AF"
                            keyboardType="numeric"
                            value={pontosTiebreakJogador}
                            onChangeText={setPontosTiebreakJogador}
                          />
                          <Text style={styles.scoreSeparator}>×</Text>
                          <TextInput
                            style={styles.tiebreakInput}
                            placeholder="0"
                            placeholderTextColor="#9CA3AF"
                            keyboardType="numeric"
                            value={pontosTiebreakAdversario}
                            onChangeText={setPontosTiebreakAdversario}
                          />
                        </View>
                      </>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                  onPress={registrarPartida}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                      <Text style={styles.submitButtonText}>Registrar Partida</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Modal de seleção de adversário ── */}
      <Modal
        visible={showOpponentModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowOpponentModal(false)}
      >
        <View style={styles.modalContainer}>
          {/* Header descido do safe area, xizinho roxo à esquerda, título roxo centralizado */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowOpponentModal(false)}
            >
              <Ionicons name="close" size={26} color="#7D3CFF" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Selecionar Adversário</Text>
            <View style={{ width: 44 }} />
          </View>

          {participantes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color="#CCC" />
              <Text style={styles.emptyText}>
                Não há outros participantes na sua categoria ainda.
              </Text>
            </View>
          ) : (
            <FlatList
              data={participantes}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const vezesCom = partidasComAdversario.get(item.jogador_id) || 0;
                const temPendente = partidasPendentesComAdversario.get(item.jogador_id) || false;
                const bloqueado = vezesCom >= 2;

                return (
                  <TouchableOpacity
                    style={[styles.participantItem, bloqueado && styles.participantItemDisabled]}
                    onPress={() => !bloqueado && handleSelectOpponent(item)}
                    disabled={bloqueado}
                  >
                    {item.profiles.foto_url ? (
                      <Image
                        source={{ uri: item.profiles.foto_url }}
                        style={styles.participantPhoto}
                      />
                    ) : (
                      <View style={styles.participantPhotoPlaceholder}>
                        <Ionicons name="person" size={28} color="rgba(255,255,255,0.9)" />
                      </View>
                    )}
                    <View style={styles.participantInfo}>
                      <Text style={styles.participantName}>{item.profiles.name}</Text>
                      {item.profiles.username && (
                        <Text style={styles.participantUsername}>@{item.profiles.username}</Text>
                      )}
                      {(vezesCom > 0 || temPendente) && (
                        <Text style={styles.participantStatus}>
                          {temPendente ? "⏳ Partida pendente" : `${vezesCom} partida${vezesCom > 1 ? "s" : ""} este mês`}
                        </Text>
                      )}
                    </View>
                    {bloqueado && (
                      <Ionicons name="lock-closed" size={20} color="#CCC" />
                    )}
                  </TouchableOpacity>
                );
              }}
              scrollEnabled={true}
            />
          )}
        </View>
      </Modal>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  limiteAtingido: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  limiteTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
  },
  limiteText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginVertical: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#EEF2FF",
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  regrasBox: {
    marginHorizontal: 16,
    marginBottom: 24,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#FFFBEB",
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#F59E0B",
  },
  regrasHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  regrasTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  regraItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  regraCheckmark: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#ECFDF5",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
    flexShrink: 0,
  },
  regraText: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "500",
    flex: 1,
    lineHeight: 18,
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "#9CA3AF",
    marginBottom: 12,
  },
  opponentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  opponentPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  opponentPhotoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  opponentInfo: {
    flex: 1,
  },
  opponentName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  opponentUsername: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  opponentPlaceholder: {
    flex: 1,
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  setCard: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  setLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  // ── Labels centralizados acima dos inputs ──────────────────────────────────
  scoreLabelsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    gap: 8,
  },
  scoreInputLabelCentered: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  scoreSeparatorSpacer: {
    width: 36,
  },
  // ─────────────────────────────────────────────────────────────────────────────
  setInputs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  scoreInputContainer: {
    flex: 1,
  },
  scoreInput: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    textAlign: "center",
  },
  scoreSeparator: {
    fontSize: 20,
    fontWeight: "700",
    color: "#D1D5DB",
    width: 36,
    textAlign: "center",
  },
  tiebreakInfoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#F0F9FF",
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#0EA5E9",
  },
  tiebreakInfoText: {
    flex: 1,
    fontSize: 13,
    color: "#1F2937",
    fontWeight: "500",
  },
  tiebreakExplanation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#EEF2FF",
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#7D3CFF",
  },
  tiebreakExplanationText: {
    flex: 1,
    fontSize: 13,
    color: "#1F2937",
    fontWeight: "500",
  },
  tiebreakInputs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tiebreakInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    textAlign: "center",
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 14,
    backgroundColor: "#7D3CFF",
    borderRadius: 12,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  // ── Modal de adversário ──────────────────────────────────────────────────────
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: Platform.OS === "ios" ? 60 : 40, // desce do safe area
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalCloseButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#7D3CFF", // título roxo centralizado
    flex: 1,
    textAlign: "center",
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 12,
  },
  participantItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  participantItemDisabled: {
    opacity: 0.5,
  },
  participantPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  participantPhotoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  participantInfo: {
    flex: 1,
  },
  participantName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  participantUsername: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  participantStatus: {
    fontSize: 11,
    color: "#F59E0B",
    fontWeight: "500",
    marginTop: 4,
  },
});
