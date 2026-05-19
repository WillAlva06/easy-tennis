import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../../../components/AppHeader";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type GameFormat = "melhor_de_1" | "melhor_de_3" | "match_tiebreak";

const GAME_FORMATS = [
  { label: "Melhor de 1 set", value: "melhor_de_1" },
  { label: "Melhor de 3 sets", value: "melhor_de_3" },
  { label: "3º set com match tiebreak", value: "match_tiebreak" },
];

type Partida = {
  id: string;
  torneio_id: string;
  categoria: string;
  fase: string;
  rodada: number;
  player1_id: string;
  player1_name: string;
  player2_id: string;
  player2_name: string;
  data_hora: string;
  status: string;
  placar: string | null;
  vencedor_id: string | null;
  torneios?: {
    nome: string;
  };
};

// ── Formata categoria removendo underscores e capitalizando ──────────────────
function formatarCategoria(categoria: string): string {
  if (!categoria) return "";
  return categoria
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export default function AdicionarPartidaTorneioScreen() {
  const router = useRouter();
  const { id: torneioId, partida: partidaIdParam } = useLocalSearchParams();
  const { user } = useAuth();

  const partidaId = Array.isArray(partidaIdParam) ? partidaIdParam[0] : partidaIdParam;

  const [loading, setLoading] = useState(true);
  const [partida, setPartida] = useState<Partida | null>(null);

  const [gameFormat, setGameFormat] = useState<GameFormat>("melhor_de_3");

  const [matchDate, setMatchDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [mySet1, setMySet1] = useState("");
  const [opponentSet1, setOpponentSet1] = useState("");
  const [mySet1Tiebreak, setMySet1Tiebreak] = useState("");
  const [opponentSet1Tiebreak, setOpponentSet1Tiebreak] = useState("");

  const [mySet2, setMySet2] = useState("");
  const [opponentSet2, setOpponentSet2] = useState("");
  const [mySet2Tiebreak, setMySet2Tiebreak] = useState("");
  const [opponentSet2Tiebreak, setOpponentSet2Tiebreak] = useState("");

  const [mySet3, setMySet3] = useState("");
  const [opponentSet3, setOpponentSet3] = useState("");
  const [myMatchTiebreak, setMyMatchTiebreak] = useState("");
  const [opponentMatchTiebreak, setOpponentMatchTiebreak] = useState("");

  useEffect(() => {
    loadPartida();
  }, [partidaId, router]);

  async function loadPartida() {
    try {
      setLoading(true);

      if (!partidaId) {
        Alert.alert("Erro", "ID da partida não fornecido");
        router.back();
        return;
      }

      const { data, error } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("id", partidaId as string)
        .single();

      if (error) throw error;

      if (!data) {
        Alert.alert("Erro", "Partida não encontrada");
        router.back();
        return;
      }

      setPartida(data);

      if (data.placar) {
        preencherPlacarExistente(data.placar);
      }

      if (data.data_hora) {
        setMatchDate(new Date(data.data_hora));
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar a partida");
      router.back();
    } finally {
      setLoading(false);
    }
  }

  function preencherPlacarExistente(placar: string) {
    const sets = placar.split(", ");

    if (sets[0]) {
      const [s1p1, s1p2] = sets[0].split("-");
      setMySet1(s1p1);
      setOpponentSet1(s1p2?.split(" ")[0] || s1p2);
      const tiebreakMatch = sets[0].match(/\((\d+)-(\d+)\)/);
      if (tiebreakMatch) {
        setMySet1Tiebreak(tiebreakMatch[1]);
        setOpponentSet1Tiebreak(tiebreakMatch[2]);
      }
    }

    if (sets[1]) {
      const [s2p1, s2p2] = sets[1].split("-");
      setMySet2(s2p1);
      setOpponentSet2(s2p2?.split(" ")[0] || s2p2);
      const tiebreakMatch = sets[1].match(/\((\d+)-(\d+)\)/);
      if (tiebreakMatch) {
        setMySet2Tiebreak(tiebreakMatch[1]);
        setOpponentSet2Tiebreak(tiebreakMatch[2]);
      }
    }

    if (sets[2]) {
      const [s3p1, s3p2] = sets[2].split("-");
      setMySet3(s3p1);
      setOpponentSet3(s3p2);
    }
  }

  function formatDate(date: Date): string {
    return date.toLocaleDateString("pt-BR");
  }

  function determineWinner(): "Você" | "Adversário" | null {
    let mySets = 0;
    let opponentSets = 0;

    if (gameFormat === "melhor_de_1") {
      if (parseInt(mySet1) > parseInt(opponentSet1)) return "Você";
      if (parseInt(opponentSet1) > parseInt(mySet1)) return "Adversário";
    } else if (gameFormat === "melhor_de_3") {
      if (parseInt(mySet1) > parseInt(opponentSet1)) mySets++;
      else opponentSets++;

      if (parseInt(mySet2) > parseInt(opponentSet2)) mySets++;
      else opponentSets++;

      if (mySet3 && opponentSet3) {
        if (parseInt(mySet3) > parseInt(opponentSet3)) mySets++;
        else opponentSets++;
      }

      if (mySets > opponentSets) return "Você";
      if (opponentSets > mySets) return "Adversário";
    } else if (gameFormat === "match_tiebreak") {
      if (parseInt(mySet1) > parseInt(opponentSet1)) mySets++;
      else opponentSets++;

      if (parseInt(mySet2) > parseInt(opponentSet2)) mySets++;
      else opponentSets++;

      if (mySets === 1 && opponentSets === 1) {
        if (parseInt(myMatchTiebreak) > parseInt(opponentMatchTiebreak)) return "Você";
        if (parseInt(opponentMatchTiebreak) > parseInt(myMatchTiebreak)) return "Adversário";
      } else {
        if (mySets > opponentSets) return "Você";
        if (opponentSets > mySets) return "Adversário";
      }
    }

    return null;
  }

  async function validateAndSubmit() {
    if (!partida) return;

    // ✅ VALIDAÇÃO DE TIEBREAK - Só permite tiebreak para 7-6 ou 6-7
    if (gameFormat === "melhor_de_1") {
      if (!mySet1 || !opponentSet1) {
        Alert.alert("Erro", "Preencha o placar do set");
        return;
      }
      // Validar tiebreak
      if ((mySet1 === "7" && opponentSet1 === "6") || (mySet1 === "6" && opponentSet1 === "7")) {
        if (!mySet1Tiebreak || !opponentSet1Tiebreak) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak");
          return;
        }
      } else if (mySet1Tiebreak || opponentSet1Tiebreak) {
        Alert.alert("Erro", "Tiebreak só é permitido para 7-6 ou 6-7");
        return;
      }
    } else if (gameFormat === "melhor_de_3") {
      if (!mySet1 || !opponentSet1) {
        Alert.alert("Erro", "Preencha o placar do 1º set");
        return;
      }
      if (!mySet2 || !opponentSet2) {
        Alert.alert("Erro", "Preencha o placar do 2º set");
        return;
      }
      // Validar tiebreak do 1º set
      if ((mySet1 === "7" && opponentSet1 === "6") || (mySet1 === "6" && opponentSet1 === "7")) {
        if (!mySet1Tiebreak || !opponentSet1Tiebreak) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak do 1º set");
          return;
        }
      } else if (mySet1Tiebreak || opponentSet1Tiebreak) {
        Alert.alert("Erro", "Tiebreak só é permitido para 7-6 ou 6-7");
        return;
      }
      // Validar tiebreak do 2º set
      if ((mySet2 === "7" && opponentSet2 === "6") || (mySet2 === "6" && opponentSet2 === "7")) {
        if (!mySet2Tiebreak || !opponentSet2Tiebreak) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak do 2º set");
          return;
        }
      } else if (mySet2Tiebreak || opponentSet2Tiebreak) {
        Alert.alert("Erro", "Tiebreak só é permitido para 7-6 ou 6-7");
        return;
      }
    } else if (gameFormat === "match_tiebreak") {
      if (!mySet1 || !opponentSet1) {
        Alert.alert("Erro", "Preencha o placar do 1º set");
        return;
      }
      if (!mySet2 || !opponentSet2) {
        Alert.alert("Erro", "Preencha o placar do 2º set");
        return;
      }
      // Validar tiebreak do 1º set
      if ((mySet1 === "7" && opponentSet1 === "6") || (mySet1 === "6" && opponentSet1 === "7")) {
        if (!mySet1Tiebreak || !opponentSet1Tiebreak) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak do 1º set");
          return;
        }
      } else if (mySet1Tiebreak || opponentSet1Tiebreak) {
        Alert.alert("Erro", "Tiebreak só é permitido para 7-6 ou 6-7");
        return;
      }
      // Validar tiebreak do 2º set
      if ((mySet2 === "7" && opponentSet2 === "6") || (mySet2 === "6" && opponentSet2 === "7")) {
        if (!mySet2Tiebreak || !opponentSet2Tiebreak) {
          Alert.alert("Erro", "Preencha os pontos do tiebreak do 2º set");
          return;
        }
      } else if (mySet2Tiebreak || opponentSet2Tiebreak) {
        Alert.alert("Erro", "Tiebreak só é permitido para 7-6 ou 6-7");
        return;
      }
    }

    let placarTexto = "";

    if (gameFormat === "melhor_de_1") {
      placarTexto = `${mySet1}-${opponentSet1}`;
      if (mySet1Tiebreak && opponentSet1Tiebreak) {
        placarTexto += ` (${mySet1Tiebreak}-${opponentSet1Tiebreak})`;
      }
    } else if (gameFormat === "melhor_de_3") {
      placarTexto = `${mySet1}-${opponentSet1}`;
      if (mySet1Tiebreak && opponentSet1Tiebreak) {
        placarTexto += ` (${mySet1Tiebreak}-${opponentSet1Tiebreak})`;
      }
      placarTexto += `, ${mySet2}-${opponentSet2}`;
      if (mySet2Tiebreak && opponentSet2Tiebreak) {
        placarTexto += ` (${mySet2Tiebreak}-${opponentSet2Tiebreak})`;
      }
      if (mySet3 && opponentSet3) {
        placarTexto += `, ${mySet3}-${opponentSet3}`;
      }
    } else if (gameFormat === "match_tiebreak") {
      placarTexto = `${mySet1}-${opponentSet1}`;
      if (mySet1Tiebreak && opponentSet1Tiebreak) {
        placarTexto += ` (${mySet1Tiebreak}-${opponentSet1Tiebreak})`;
      }
      placarTexto += `, ${mySet2}-${opponentSet2}`;
      if (mySet2Tiebreak && opponentSet2Tiebreak) {
        placarTexto += ` (${mySet2Tiebreak}-${opponentSet2Tiebreak})`;
      }
      if (myMatchTiebreak && opponentMatchTiebreak) {
        placarTexto += `, Match TB: ${myMatchTiebreak}-${opponentMatchTiebreak}`;
      }
    }

    const winner = determineWinner();
    if (!winner) {
      Alert.alert("Erro", "Não foi possível determinar o vencedor");
      return;
    }

    const vencedorId = winner === "Você" ? user?.id :
      (user?.id === partida.player1_id ? partida.player2_id : partida.player1_id);

    let placarFinal = placarTexto;
    const souPlayer2 = user?.id === partida.player2_id;

    if (souPlayer2) {
      placarFinal = placarTexto
        .split(", ")
        .map(set => {
          const tiebreakMatch = set.match(/^(\d+)-(\d+) \((\d+)-(\d+)\)$/);
          if (tiebreakMatch) {
            return `${tiebreakMatch[2]}-${tiebreakMatch[1]} (${tiebreakMatch[4]}-${tiebreakMatch[3]})`;
          }
          if (set.startsWith("Match TB:")) {
            const scores = set.replace("Match TB: ", "").split("-");
            return `Match TB: ${scores[1]}-${scores[0]}`;
          }
          const [score1, score2] = set.split("-");
          return `${score2}-${score1}`;
        })
        .join(", ");
    }

    try {
      const torneioIdString = Array.isArray(torneioId) ? torneioId[0] : torneioId;

      const { error } = await supabase
        .from("partidas_torneio")
        .update({
          placar: placarFinal,
          vencedor_id: vencedorId,
          status: "finalizada",
          resultado_lancado_por: user?.id,
          resultado_confirmado: false,
          data_finalizacao: new Date().toISOString(),
        })
        .eq("id", partidaId);

      if (error) throw error;

      const winnerName = vencedorId === partida.player1_id ? partida.player1_name : partida.player2_name;

      const { data: torneioData } = await supabase
        .from("torneios")
        .select("nome")
        .eq("id", torneioIdString)
        .single();

      const nomeTorneio = torneioData?.nome || "Torneio";
      const gameFormatTorneio = nomeTorneio;

      const matchData = {
        player1_id: partida.player1_id,
        player1_name: partida.player1_name,
        player2_id: partida.player2_id,
        player2_name: partida.player2_name,
        score: placarFinal,
        winner_id: vencedorId,
        winner_name: winnerName,
        match_type: "torneio",
        tipo: "torneio",
        game_format: gameFormatTorneio,
        status: "pending",
        tournament_id: torneioIdString,
        match_date: matchDate.toISOString(),
        date: new Date().toISOString(),
        modalidade: "simples",
        tipo_jogo: "simples",
        resultado_lancado_por: user?.id,
      };

      const { error: matchError } = await supabase.from("matches").insert(matchData);
      if (matchError) throw matchError;

      const adversarioId = user?.id === partida.player1_id ? partida.player2_id : partida.player1_id;
      const meuNome = user?.id === partida.player1_id ? partida.player1_name : partida.player2_name;

      await supabase.from("notificacoes").insert({
        user_id: adversarioId,
        tipo: "partida_torneio",
        titulo: "Resultado de Torneio Lançado",
        mensagem: `${meuNome} lançou o resultado da partida. Confirme ou conteste!`,
        data: {
          partida_id: partidaId,
          placar: placarFinal,
          vencedor: winner === "Você" ? meuNome : (user?.id === partida.player1_id ? partida.player2_name : partida.player1_name)
        },
        lida: false
      });

      Alert.alert(
        "Resultado Lançado!",
        `Vencedor: ${winner}\nPlacar: ${placarFinal}\n\n✅ Resultado salvo e enviado para o feed!\n⏳ Aguardando confirmação do adversário.`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (error: any) {
      Alert.alert("Erro", error?.message || "Não foi possível salvar o resultado");
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Lançar Resultado" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  if (!partida) {
    return (
      <View style={styles.container}>
        <AppHeader title="Lançar Resultado" showBack />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>Partida não encontrada</Text>
        </View>
      </View>
    );
  }

  const isPlayer1 = user?.id === partida.player1_id;
  const myName = isPlayer1 ? partida.player1_name : partida.player2_name;
  const opponentName = isPlayer1 ? partida.player2_name : partida.player1_name;

  // ── Renderiza um set card com labels centralizados acima dos inputs ──────────
  function renderSetCard(
    label: string,
    myValue: string,
    setMyValue: (v: string) => void,
    oppValue: string,
    setOppValue: (v: string) => void,
    myTiebreak?: string,
    setMyTiebreak?: (v: string) => void,
    oppTiebreak?: string,
    setOppTiebreak?: (v: string) => void,
    showTiebreak?: boolean
  ) {
    return (
      <View style={styles.setCard}>
        <Text style={styles.setLabel}>{label}</Text>

        {/* Labels centralizados acima dos inputs */}
        <View style={styles.scoreLabelsRow}>
          <Text style={styles.scoreInputLabel}>Você</Text>
          <View style={styles.scoreSeparatorSpacer} />
          <Text style={styles.scoreInputLabel}>Adversário</Text>
        </View>

        <View style={styles.setInputs}>
          <TextInput
            style={styles.scoreInput}
            placeholder="0"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            maxLength={2}
            value={myValue}
            onChangeText={setMyValue}
          />
          <Text style={styles.scoreSeparator}>-</Text>
          <TextInput
            style={styles.scoreInput}
            placeholder="0"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            maxLength={2}
            value={oppValue}
            onChangeText={setOppValue}
          />
        </View>

        {showTiebreak && setMyTiebreak && setOppTiebreak && (
          <View style={styles.tiebreakInputs}>
            <Text style={styles.tiebreakLabel}>Tiebreak:</Text>
            <TextInput
              style={styles.tiebreakInput}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              maxLength={2}
              value={myTiebreak}
              onChangeText={setMyTiebreak}
            />
            <Text style={styles.scoreSeparator}>-</Text>
            <TextInput
              style={styles.tiebreakInput}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              maxLength={2}
              value={oppTiebreak}
              onChangeText={setOppTiebreak}
            />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Lançar Resultado" showBack />

      <ScrollView style={styles.content}>
        {/* Informações da Partida */}
        <View style={styles.matchInfoCard}>
          <View style={styles.matchInfoRow}>
            <Ionicons name="trophy" size={20} color="#7D3CFF" />
            <Text style={styles.matchInfoLabel}>Fase:</Text>
            <Text style={styles.matchInfoValue}>{partida.fase}</Text>
          </View>
          <View style={styles.matchInfoRow}>
            <Ionicons name="people" size={20} color="#7D3CFF" />
            <Text style={styles.matchInfoLabel}>Categoria:</Text>
            <Text style={styles.matchInfoValue}>{formatarCategoria(partida.categoria)}</Text>
          </View>
        </View>

        {/* Adversário */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Adversário</Text>
          <View style={styles.opponentCard}>
            <Ionicons name="person-circle" size={40} color="#7D3CFF" />
            <Text style={styles.opponentName}>{opponentName}</Text>
          </View>
        </View>

        {/* Formato do Jogo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Formato do Jogo</Text>
          <Dropdown
            style={styles.dropdown}
            data={GAME_FORMATS}
            labelField="label"
            valueField="value"
            value={gameFormat}
            onChange={(item) => setGameFormat(item.value as GameFormat)}
            placeholder="Selecione o formato"
          />
        </View>

        {/* Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data da Partida</Text>
          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Ionicons name="calendar" size={20} color="#7D3CFF" />
            <Text style={styles.dateButtonText}>{formatDate(matchDate)}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={matchDate}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) setMatchDate(selectedDate);
              }}
              maximumDate={new Date()}
            />
          )}
        </View>

        {/* Placar */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Placar</Text>

          {/* ✅ TEXTO EXPLICATIVO */}
          <View style={styles.tiebreakInfoBox}>
            <Ionicons name="information-circle" size={20} color="#0EA5E9" />
            <Text style={styles.tiebreakInfoText}>
              Se houve tiebreak, preencha 7-6 ou 6-7 para abrir os campos de pontos do tiebreak
            </Text>
          </View>

          {renderSetCard(
            "1º Set",
            mySet1, setMySet1,
            opponentSet1, setOpponentSet1,
            mySet1Tiebreak, setMySet1Tiebreak,
            opponentSet1Tiebreak, setOpponentSet1Tiebreak,
            (mySet1 === "7" && opponentSet1 === "6") || (mySet1 === "6" && opponentSet1 === "7")
          )}

          {(gameFormat === "melhor_de_3" || gameFormat === "match_tiebreak") &&
            renderSetCard(
              "2º Set",
              mySet2, setMySet2,
              opponentSet2, setOpponentSet2,
              mySet2Tiebreak, setMySet2Tiebreak,
              opponentSet2Tiebreak, setOpponentSet2Tiebreak,
              (mySet2 === "7" && opponentSet2 === "6") || (mySet2 === "6" && opponentSet2 === "7")
            )
          }

          {gameFormat === "melhor_de_3" &&
            mySet1 && opponentSet1 && mySet2 && opponentSet2 &&
            ((parseInt(mySet1) > parseInt(opponentSet1) && parseInt(mySet2) < parseInt(opponentSet2)) ||
             (parseInt(mySet1) < parseInt(opponentSet1) && parseInt(mySet2) > parseInt(opponentSet2))) &&
            renderSetCard("3º Set", mySet3, setMySet3, opponentSet3, setOpponentSet3)
          }

          {gameFormat === "match_tiebreak" &&
            mySet1 && opponentSet1 && mySet2 && opponentSet2 &&
            ((parseInt(mySet1) > parseInt(opponentSet1) && parseInt(mySet2) < parseInt(opponentSet2)) ||
             (parseInt(mySet1) < parseInt(opponentSet1) && parseInt(mySet2) > parseInt(opponentSet2))) &&
            renderSetCard("Match Tiebreak", myMatchTiebreak, setMyMatchTiebreak, opponentMatchTiebreak, setOpponentMatchTiebreak)
          }
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity style={styles.submitButton} onPress={validateAndSubmit}>
          <Ionicons name="checkmark-circle" size={24} color="#FFF" />
          <Text style={styles.submitButtonText}>Lançar Resultado</Text>
        </TouchableOpacity>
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
  errorText: {
    fontSize: 16,
    color: "#999",
  },
  content: {
    flex: 1,
    padding: 16,
  },
  matchInfoCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  matchInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  matchInfoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  matchInfoValue: {
    fontSize: 14,
    color: "#333",
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 12,
  },
  opponentCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  opponentName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  dropdown: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  dateButton: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  dateButtonText: {
    fontSize: 15,
    color: "#333",
  },
  // ✅ NOVO: Caixa de informação sobre tiebreak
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
  setCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  setLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
    marginBottom: 8,
  },
  // ── Labels centralizados acima dos inputs ──────────────────────────────────
  scoreLabelsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    gap: 12,
  },
  scoreInputLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  scoreSeparatorSpacer: {
    width: 30,
  },
  // ──────────────────────────────────────────────────────────────────────────
  setInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  scoreInput: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    textAlignVertical: "center",
    flex: 1,
    height: 54,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    color: "#1F2937",
    includeFontPadding: false,
  },
  scoreSeparator: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
    width: 30,
    textAlign: "center",
  },
  tiebreakInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  tiebreakLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  tiebreakInput: {
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    width: 60,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    color: "#1F2937",
  },
  submitButton: {
    backgroundColor: "#7D3CFF",
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginTop: 8,
    marginBottom: 32,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFF",
  },
});
