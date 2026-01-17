// app/rankings/[id]/registrar-partida.tsx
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

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      // Buscar usuário atual
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");
      setUserId(user.id);

      // Buscar informações do ranking
      const { data: ranking, error: rankingError } = await supabase
        .from("rankings")
        .select("id, nome, formato")
        .eq("id", id)
        .single();

      if (rankingError) throw rankingError;
      setRankingInfo(ranking);

      // Buscar minha participação e categoria
      const { data: minhaParticipacao, error: participacaoError } = await supabase
        .from("ranking_participantes")
        .select("categoria")
        .eq("ranking_id", id)
        .eq("jogador_id", user.id)
        .single();

      if (participacaoError) throw participacaoError;
      setMinhaCategoria(minhaParticipacao.categoria);

      // Contar quantos jogos já fiz este mês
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

      // Buscar participantes da MESMA categoria (exceto eu)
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
    setAdversarioSelecionado(participante);
    setShowOpponentModal(false);
  }

  async function registrarPartida() {
    try {
      // Validação: limite de 3 jogos por mês
      if (jogosNoMes >= 3) {
        Alert.alert(
          "Limite atingido",
          "Você já jogou 3 partidas este mês. Aguarde o próximo mês para jogar novamente."
        );
        return;
      }

      // Validações básicas
      if (!adversarioSelecionado) {
        Alert.alert("Erro", "Selecione um adversário");
        return;
      }

      const g1 = parseInt(gamesJogador) || 0;
      const g2 = parseInt(gamesAdversario) || 0;

      if (isNaN(g1) || isNaN(g2)) {
        Alert.alert("Erro", "Preencha o placar com valores válidos");
        return;
      }

      // Validar placar do Ranking Maui (melhor de 1 set)
      if (g1 < 0 || g2 < 0 || g1 > 7 || g2 > 7) {
        Alert.alert("Erro", "Games devem estar entre 0 e 7");
        return;
      }

      // Validar vencedor
      let vencedorId = "";
      let placarFinal = "";

      if (g1 === 6 && g2 === 6) {
        // Tiebreak obrigatório em 6x6
        if (!tiebreak) {
          Alert.alert("Erro", "Em 6x6 é obrigatório jogar o tiebreak");
          return;
        }

        const tb1 = parseInt(pontosTiebreakJogador) || 0;
        const tb2 = parseInt(pontosTiebreakAdversario) || 0;

        if (isNaN(tb1) || isNaN(tb2)) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak");
          return;
        }

        if (Math.abs(tb1 - tb2) < 2 || (tb1 < 10 && tb2 < 10)) {
          Alert.alert("Erro", "Tiebreak deve ter diferença mínima de 2 pontos e pelo menos um jogador com 10 pontos");
          return;
        }

        vencedorId = tb1 > tb2 ? userId : adversarioSelecionado.jogador_id;
        placarFinal = `7-6 (${tb1}-${tb2})`;
      } else {
        // Validar placar normal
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

      // Calcular pontos segundo regras do Ranking Maui
      // Vencedor: 7 pontos
      // Perdedor: quantidade de games que fez
      const pontosJogador = vencedorId === userId ? 7 : g1;
      const pontosAdversario = vencedorId === adversarioSelecionado.jogador_id ? 7 : g2;

      setSubmitting(true);

      // Buscar nomes dos jogadores
      const { data: jogador1Data } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", userId)
        .single();

      const { data: jogador2Data } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", adversarioSelecionado.jogador_id)
        .single();

      const nomeJogador1 = jogador1Data?.name || "Jogador 1";
      const nomeJogador2 = jogador2Data?.name || "Jogador 2";
      const nomeVencedor = vencedorId === userId ? nomeJogador1 : nomeJogador2;

      // Inserir partida na tabela ranking_partidas
      const { error: partidaError } = await supabase
        .from("ranking_partidas")
        .insert({
          ranking_id: id,
          jogador1_id: userId,
          jogador2_id: adversarioSelecionado.jogador_id,
          placar_jogador1: [g1],
          placar_jogador2: [g2],
          vencedor_id: vencedorId,
          pontos_jogador1: pontosJogador,
          pontos_jogador2: pontosAdversario,
          data_partida: new Date().toISOString(),
          status: "pending",
          resultado_lancado_por: userId, // ✅ Quem lançou
        });

      if (partidaError) throw partidaError;

      // Inserir também na tabela matches para aparecer no feed
      const { error: matchError } = await supabase
        .from("matches")
        .insert({
          player1_id: userId,
          player1_name: nomeJogador1,
          player2_id: adversarioSelecionado.jogador_id,
          player2_name: nomeJogador2,
          winner_id: vencedorId,
          winner_name: nomeVencedor,
          score: placarFinal,
          match_type: "ranking",
          game_format: "Melhor de 1 set",
          location: rankingInfo?.nome || "Ranking Maui",
          match_date: new Date().toISOString(),
          status: "pending",
          resultado_lancado_por: userId, // ✅ Quem lançou
        });

      if (matchError) {
        // Não bloqueia, só loga o erro
      }

      // Notificar adversário sobre partida pendente
      await supabase.rpc("create_notification", {
        p_user_id: adversarioSelecionado.jogador_id,
        p_tipo: "partida_pendente",
        p_titulo: "🎾 Nova Partida Registrada",
        p_mensagem: `${nomeJogador1} registrou uma partida contra você no ${rankingInfo?.nome || "ranking"}. Placar: ${placarFinal}. Confirme ou conteste.`
      });
      
      // XP será creditado apenas após confirmação

      Alert.alert(
        "Sucesso!",
        `Partida registrada! Aguardando confirmação do adversário.\n\nOs pontos serão creditados após a confirmação.\n\nJogos no mês: ${jogosNoMes + 1}/3`,
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível registrar a partida");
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
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Registrar Partida" subtitle="Ranking" showBack />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Aviso de jogos restantes */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color="#7D3CFF" />
          <Text style={styles.infoText}>
            Você jogou {jogosNoMes}/3 partidas este mês. {3 - jogosNoMes > 0 ? `Restam ${3 - jogosNoMes} partidas.` : "Limite atingido!"}
          </Text>
        </View>

        {jogosNoMes >= 3 ? (
          <View style={styles.limiteAtingido}>
            <Ionicons name="close-circle" size={64} color="#FF6B6B" />
            <Text style={styles.limiteTitle}>Limite de jogos atingido</Text>
            <Text style={styles.limiteText}>
              Você já jogou 3 partidas este mês. Aguarde o próximo mês para jogar novamente.
            </Text>
          </View>
        ) : (
          <>
            {/* Adversário */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Adversário</Text>
              <Text style={styles.sectionSubtitle}>Categoria: {minhaCategoria}</Text>
              <TouchableOpacity
                style={styles.opponentCard}
                onPress={() => setShowOpponentModal(true)}
              >
                {adversarioSelecionado ? (
                  <>
                    <Image
                      source={{ 
                        uri: adversarioSelecionado.profiles.foto_url || 
                        "https://via.placeholder.com/150/7D3CFF/FFFFFF?text=" + 
                        (adversarioSelecionado.profiles.name?.[0] || "?")
                      }}
                      style={styles.opponentPhoto}
                    />
                    <View style={styles.opponentInfo}>
                      <Text style={styles.opponentName}>{adversarioSelecionado.profiles.name}</Text>
                      {adversarioSelecionado.profiles.username && (
                        <Text style={styles.opponentUsername}>
                          @{adversarioSelecionado.profiles.username}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="checkmark-circle" size={24} color="#7D3CFF" />
                  </>
                ) : (
                  <>
                    <Ionicons name="person-add" size={24} color="#7D3CFF" />
                    <Text style={styles.opponentPlaceholder}>
                      Selecionar adversário
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Placar */}
            {adversarioSelecionado && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Placar</Text>
                <Text style={styles.sectionSubtitle}>
                  Melhor de 1 set • Tiebreak em 6x6
                </Text>

                <View style={styles.setCard}>
                  <Text style={styles.setLabel}>Set Único</Text>
                  <View style={styles.setInputs}>
                    <TextInput
                      style={styles.scoreInput}
                      value={gamesJogador}
                      onChangeText={(text) => {
                        setGamesJogador(text);
                        const g1 = parseInt(text) || 0;
                        const g2 = parseInt(gamesAdversario) || 0;
                        // Detecta tiebreak em 6x6, 7x6 ou 6x7
                        setTiebreak(
                          (g1 === 6 && g2 === 6) ||
                          (g1 === 7 && g2 === 6) ||
                          (g1 === 6 && g2 === 7)
                        );
                      }}
                      keyboardType="numeric"
                      maxLength={1}
                      placeholder="0"
                      placeholderTextColor="#999"
                    />
                    <Text style={styles.scoreSeparator}>×</Text>
                    <TextInput
                      style={styles.scoreInput}
                      value={gamesAdversario}
                      onChangeText={(text) => {
                        setGamesAdversario(text);
                        const g1 = parseInt(gamesJogador) || 0;
                        const g2 = parseInt(text) || 0;
                        // Detecta tiebreak em 6x6, 7x6 ou 6x7
                        setTiebreak(
                          (g1 === 6 && g2 === 6) ||
                          (g1 === 7 && g2 === 6) ||
                          (g1 === 6 && g2 === 7)
                        );
                      }}
                      keyboardType="numeric"
                      maxLength={1}
                      placeholder="0"
                      placeholderTextColor="#999"
                    />
                  </View>

                  {tiebreak && (
                    <View style={styles.tiebreakInputs}>
                      <Text style={styles.tiebreakLabel}>Tiebreak:</Text>
                      <TextInput
                        style={styles.tiebreakInput}
                        value={pontosTiebreakJogador}
                        onChangeText={setPontosTiebreakJogador}
                        keyboardType="numeric"
                        maxLength={2}
                        placeholder="10"
                        placeholderTextColor="#999"
                      />
                      <Text style={styles.tiebreakLabel}>×</Text>
                      <TextInput
                        style={styles.tiebreakInput}
                        value={pontosTiebreakAdversario}
                        onChangeText={setPontosTiebreakAdversario}
                        keyboardType="numeric"
                        maxLength={2}
                        placeholder="8"
                        placeholderTextColor="#999"
                      />
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Regras */}
            {adversarioSelecionado && (
              <View style={styles.regrasBox}>
                <Text style={styles.regrasTitle}>📋 Regras do Ranking</Text>
                <Text style={styles.regrasText}>• Vencedor: 7 pontos</Text>
                <Text style={styles.regrasText}>• Perdedor: games que fez no jogo</Text>
                <Text style={styles.regrasText}>• Máximo 3 jogos por mês</Text>
                <Text style={styles.regrasText}>• Tiebreak obrigatório em 6x6</Text>
              </View>
            )}

            {/* Botão Registrar */}
            {adversarioSelecionado && (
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
            )}
          </>
        )}
      </ScrollView>

      {/* Modal de Seleção de Adversário */}
      <Modal
        visible={showOpponentModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowOpponentModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowOpponentModal(false)}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Selecionar Adversário</Text>
            <View style={{ width: 28 }} />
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
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.opponentItem}
                  onPress={() => handleSelectOpponent(item)}
                >
                  <Image 
                    source={{ 
                      uri: item.profiles.foto_url || 
                      "https://via.placeholder.com/150/7D3CFF/FFFFFF?text=" + 
                      (item.profiles.name?.[0] || "?")
                    }} 
                    style={styles.opponentItemPhoto} 
                  />
                  <View style={styles.opponentItemInfo}>
                    <Text style={styles.opponentItemName}>{item.profiles.name}</Text>
                    {item.profiles.username && (
                      <Text style={styles.opponentItemUsername}>@{item.profiles.username}</Text>
                    )}
                  </View>
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.opponentList}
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
    backgroundColor: "#FFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
  },
  opponentCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  opponentPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  opponentInfo: {
    flex: 1,
  },
  opponentName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  opponentUsername: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  opponentPlaceholder: {
    fontSize: 16,
    color: "#7D3CFF",
    marginLeft: 12,
  },
  setCard: {
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
  },
  setLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
    marginBottom: 12,
  },
  setInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  scoreInput: {
    backgroundColor: "#FFF",
    width: 80,
    height: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    color: "#333",
  },
  scoreSeparator: {
    fontSize: 24,
    fontWeight: "700",
    color: "#999",
    marginHorizontal: 16,
  },
  tiebreakInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  tiebreakLabel: {
    fontSize: 14,
    color: "#666",
    marginRight: 8,
  },
  tiebreakInput: {
    backgroundColor: "#FFF",
    width: 60,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#7D3CFF",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    color: "#333",
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F5F3FF",
    padding: 16,
    marginBottom: 24,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#666",
  },
  regrasBox: {
    backgroundColor: "#FFF9E6",
    padding: 16,
    marginBottom: 24,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#FFB800",
  },
  regrasTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 12,
  },
  regrasText: {
    fontSize: 14,
    color: "#666",
    marginBottom: 6,
  },
  limiteAtingido: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  limiteTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginTop: 16,
    marginBottom: 8,
  },
  limiteText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    marginTop: 16,
  },
  opponentList: {
    paddingHorizontal: 20,
  },
  opponentItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  opponentItemPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  opponentItemInfo: {
    flex: 1,
  },
  opponentItemName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  opponentItemUsername: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
});
