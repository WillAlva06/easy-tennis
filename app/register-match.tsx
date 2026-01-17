import { Ionicons } from "@expo/vector-icons";
import DatePickerModal from "../components/DatePickerModal";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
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
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useAuth } from "../context/AuthContext";
import { usePlano } from "../hooks/usePlano";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type Opponent = {
  id: string;
  name: string;
  username: string;
  photo: string;
  plano: "free" | "premium";
};

type GameFormat = "melhor_de_1" | "melhor_de_3" | "match_tiebreak";
type MatchType = "amistoso" | "torneio" | "ranking";
type CourtType = "saibro" | "rapida" | "grama";

const GAME_FORMATS = [
  { label: "Melhor de 1 set", value: "melhor_de_1" },
  { label: "Melhor de 3 sets", value: "melhor_de_3" },
  { label: "3º set com match tiebreak", value: "match_tiebreak" },
];

const MATCH_TYPES = [
  { label: "Amistoso", value: "amistoso" },
  { label: "Torneio", value: "torneio" },
  { label: "Ranking", value: "ranking" },
];

const COURT_TYPES = [
  { label: "Saibro", value: "saibro" },
  { label: "Rápida", value: "rapida" },
  { label: "Grama", value: "grama" },
];

export default function RegisterMatchScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { canBeTaggedInMatch, isPremium } = usePlano();

  const [selectedOpponent, setSelectedOpponent] = useState<Opponent | null>(null);
  const [showOpponentModal, setShowOpponentModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [opponents, setOpponents] = useState<Opponent[]>([]);
  const [loadingOpponents, setLoadingOpponents] = useState(false);

  // Formato do jogo e tipo de partida
  const [gameFormat, setGameFormat] = useState<GameFormat>("melhor_de_3");
  const matchType: MatchType = "amistoso"; // Sempre amistoso nesta tela
  const [courtType, setCourtType] = useState<CourtType>("rapida");

  // Data da partida
  const [matchDate, setMatchDate] = useState(new Date());
  const [showDateTimeModal, setShowDateTimeModal] = useState(false);

  // Placar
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

  // Local e observações
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    // Só busca se tiver texto digitado
    if (showOpponentModal && searchQuery.trim().length >= 2) {
      searchOpponents();
    } else if (showOpponentModal && searchQuery.trim().length === 0) {
      setOpponents([]); // Limpa lista se apagar busca
    }
  }, [searchQuery, showOpponentModal]);

  async function searchOpponents() {
    if (!user?.id) return;

    setLoadingOpponents(true);

    try {
      let query = supabase
        .from("profiles")
        .select("id, name, username, plano")
        .neq("id", user.id)
        .or("tipo_conta.is.null,tipo_conta.neq.empresa") // Filtrar empresas
        .limit(20);

      if (searchQuery.trim()) {
        query = query.or(
          `name.ilike.%${searchQuery}%,username.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query;

      if (error) {
        return;
      }

      const formattedOpponents: Opponent[] = (data || []).map((p) => ({
        id: p.id,
        name: p.name || "Sem nome",
        username: p.username || "@usuario",
        photo: `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.name}`,
        plano: p.plano || "free",
      }));

      setOpponents(formattedOpponents);
    } catch (err) {
    } finally {
      setLoadingOpponents(false);
    }
  }

  function handleSelectOpponent(opponent: Opponent) {
    // Bloqueio de plano removido - qualquer jogador pode ser marcado
    setSelectedOpponent(opponent);
    setShowOpponentModal(false);
  }

  function formatDate(date: Date) {
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  async function saveMatch(winner: string, placar: string) {
    if (!user?.id || !selectedOpponent) return;

    try {
      // Buscar nome do usuário atual
      const { data: currentUser } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .single();

      // Salvar partida no banco como PENDING (aguardando confirmação)
      const { data: matchData, error: matchError } = await supabase
        .from("matches")
        .insert({
          player1_id: user.id,
          player1_name: currentUser?.name || user.email || "Jogador",
          player2_id: selectedOpponent.id,
          player2_name: selectedOpponent.name,
          winner_id: winner === "Você" ? user.id : selectedOpponent.id,
          winner_name: winner === "Você" ? (currentUser?.name || user.email || "Jogador") : selectedOpponent.name,
          score: placar,
          match_date: matchDate.toISOString(),
          location: location,
          notes: notes,
          match_type: matchType,
          tipo: matchType,
          game_format: gameFormat,
          status: "pending", // AGUARDANDO CONFIRMAÇÃO
          resultado_lancado_por: user.id, // Quem lançou o resultado
        })
        .select()
        .single();

      if (matchError) {
        Alert.alert("Erro", "Não foi possível salvar a partida.");
        return;
      }

      // Criar notificação para o adversário confirmar
      if (matchData && matchData.id) {
        await supabase.from("notificacoes").insert({
          user_id: selectedOpponent.id,
          tipo: "partida_pendente",
          titulo: "Nova partida para confirmar! 🎾",
          mensagem: `${currentUser?.name || user.email} registrou uma partida contra você. Confirme o resultado!`,
          data: { 
            match_id: matchData.id,
            score: placar,
            winner: winner === "Você" ? (currentUser?.name || user.email || "Jogador") : selectedOpponent.name
          },
        });
      }

      // Calcular XP baseado no tipo e plano
      let xpVitoriaFree = 10; // Padrão: amistoso free
      let xpDerrotaFree = 5;
      
      if (matchType === "ranking") {
        xpVitoriaFree = 20;
      } else if (matchType === "torneio") {
        xpVitoriaFree = 35; // Torneio só premium acessa
      }
      
      // Calcular valores premium (1.5x do free)
      const xpVitoriaPremium = Math.floor(xpVitoriaFree * 1.5);
      const xpDerrotaPremium = Math.floor(xpDerrotaFree * 1.5);
      
      // Mensagem baseada no plano do usuário
      let xpMessage = "";
      
      if (isPremium) {
        xpMessage = `⚡ Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaPremium} XP para o vencedor\n⭐ +${xpDerrotaPremium} XP para o perdedor\n\n💎 Bônus Premium ativo! (50% mais rápido)`;
      } else {
        xpMessage = `💡 Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaFree} XP para o vencedor\n⭐ +${xpDerrotaFree} XP para o perdedor\n\n💎 Premium ganharia +${xpVitoriaPremium} XP (50% mais rápido!)`;
      }

      Alert.alert(
        "Partida Registrada!",
        `Tipo: ${matchType.charAt(0).toUpperCase() + matchType.slice(1)}\nVencedor: ${winner}\nPlacar: ${placar}\n\n⏳ Aguardando confirmação do adversário.\n\n${xpMessage}`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível registrar a partida.");
    }
  }

  async function validateAndSubmit() {
    if (!selectedOpponent) {
      Alert.alert("Erro", "Selecione um adversário");
      return;
    }

    // Validação por formato
    if (gameFormat === "melhor_de_1") {
      if (!mySet1 || !opponentSet1) {
        Alert.alert("Erro", "Preencha o placar do set");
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
    } else if (gameFormat === "match_tiebreak") {
      if (!mySet1 || !opponentSet1) {
        Alert.alert("Erro", "Preencha o placar do 1º set");
        return;
      }
      if (!mySet2 || !opponentSet2) {
        Alert.alert("Erro", "Preencha o placar do 2º set");
        return;
      }
    }

    if (!location) {
      Alert.alert("Erro", "Informe o local da partida");
      return;
    }

    // Montar placar formatado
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

    // Determinar vencedor
    let mySets = 0;
    let opponentSets = 0;

    if (gameFormat === "melhor_de_1") {
        const winner = parseInt(mySet1) > parseInt(opponentSet1) ? "Você" : selectedOpponent.name;
      await saveMatch(winner, placarTexto);
      return;
    }

    if (gameFormat === "match_tiebreak") {
      if (parseInt(mySet1) > parseInt(opponentSet1)) mySets++;
      else opponentSets++;

      if (parseInt(mySet2) > parseInt(opponentSet2)) mySets++;
      else opponentSets++;

      if (mySets === 1 && opponentSets === 1) {
        // Match tiebreak decide
        const winner =
          parseInt(myMatchTiebreak) > parseInt(opponentMatchTiebreak)
            ? "Você"
            : selectedOpponent.name;
        await saveMatch(winner, placarTexto);
        return;
      }
    }

    // Melhor de 3
    if (parseInt(mySet1) > parseInt(opponentSet1)) mySets++;
    else opponentSets++;

    if (parseInt(mySet2) > parseInt(opponentSet2)) mySets++;
    else opponentSets++;

    if (mySet3 && opponentSet3) {
      if (parseInt(mySet3) > parseInt(opponentSet3)) mySets++;
      else opponentSets++;
    }

    const winner = mySets > opponentSets ? "Você" : selectedOpponent.name;
    await saveMatch(winner, placarTexto);
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Registrar Partida" subtitle="Informe o resultado" showBack />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Adversário */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Adversário</Text>
          <TouchableOpacity
            style={styles.opponentCard}
            onPress={() => setShowOpponentModal(true)}
          >
            {selectedOpponent ? (
              <>
                <Image
                  source={{ uri: selectedOpponent.photo }}
                  style={styles.opponentPhoto}
                />
                <View style={styles.opponentInfo}>
                  <Text style={styles.opponentName}>{selectedOpponent.name}</Text>
                  <Text style={styles.opponentUsername}>
                    {selectedOpponent.username}
                  </Text>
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

        {/* Tipo de Quadra */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tipo de Quadra</Text>
          <Dropdown
            style={styles.dropdown}
            data={COURT_TYPES}
            labelField="label"
            valueField="value"
            value={courtType}
            onChange={(item) => setCourtType(item.value as CourtType)}
            placeholder="Selecione o tipo de quadra"
          />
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
            onPress={() => setShowDateTimeModal(true)}
          >
            <Ionicons name="calendar" size={20} color="#7D3CFF" />
            <Text style={styles.dateButtonText}>{formatDate(matchDate)}</Text>
            <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Modal de Seleção de Data */}
        <DatePickerModal
          visible={showDateTimeModal}
          onClose={() => setShowDateTimeModal(false)}
          onConfirm={(date) => setMatchDate(date)}
          initialDate={matchDate}
          minimumDate={new Date(2020, 0, 1)}
        />

        {/* Placar */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Placar</Text>

          {/* Set 1 (sempre presente) */}
          <View style={styles.setCard}>
            <Text style={styles.setLabel}>1º Set</Text>
            <View style={styles.setInputs}>
              <TextInput
                style={styles.scoreInput}
                placeholder="Você"
                keyboardType="numeric"
                maxLength={2}
                value={mySet1}
                onChangeText={setMySet1}
              />
              <Text style={styles.scoreSeparator}>-</Text>
              <TextInput
                style={styles.scoreInput}
                placeholder="Adv"
                keyboardType="numeric"
                maxLength={2}
                value={opponentSet1}
                onChangeText={setOpponentSet1}
              />
            </View>
            {/* Tiebreak Set 1 */}
            {(mySet1 === "7" && opponentSet1 === "6") ||
            (mySet1 === "6" && opponentSet1 === "7") ? (
              <View style={styles.tiebreakInputs}>
                <Text style={styles.tiebreakLabel}>Tiebreak:</Text>
                <TextInput
                  style={styles.tiebreakInput}
                  placeholder="Você"
                  keyboardType="numeric"
                  maxLength={2}
                  value={mySet1Tiebreak}
                  onChangeText={setMySet1Tiebreak}
                />
                <Text style={styles.scoreSeparator}>-</Text>
                <TextInput
                  style={styles.tiebreakInput}
                  placeholder="Adv"
                  keyboardType="numeric"
                  maxLength={2}
                  value={opponentSet1Tiebreak}
                  onChangeText={setOpponentSet1Tiebreak}
                />
              </View>
            ) : null}
          </View>

          {/* Set 2 (melhor de 3 ou match tiebreak) */}
          {(gameFormat === "melhor_de_3" || gameFormat === "match_tiebreak") && (
            <View style={styles.setCard}>
              <Text style={styles.setLabel}>2º Set</Text>
              <View style={styles.setInputs}>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Você"
                  keyboardType="numeric"
                  maxLength={2}
                  value={mySet2}
                  onChangeText={setMySet2}
                />
                <Text style={styles.scoreSeparator}>-</Text>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Adv"
                  keyboardType="numeric"
                  maxLength={2}
                  value={opponentSet2}
                  onChangeText={setOpponentSet2}
                />
              </View>
              {/* Tiebreak Set 2 */}
              {(mySet2 === "7" && opponentSet2 === "6") ||
              (mySet2 === "6" && opponentSet2 === "7") ? (
                <View style={styles.tiebreakInputs}>
                  <Text style={styles.tiebreakLabel}>Tiebreak:</Text>
                  <TextInput
                    style={styles.tiebreakInput}
                    placeholder="Você"
                    keyboardType="numeric"
                    maxLength={2}
                    value={mySet2Tiebreak}
                    onChangeText={setMySet2Tiebreak}
                  />
                  <Text style={styles.scoreSeparator}>-</Text>
                  <TextInput
                    style={styles.tiebreakInput}
                    placeholder="Adv"
                    keyboardType="numeric"
                    maxLength={2}
                    value={opponentSet2Tiebreak}
                    onChangeText={setOpponentSet2Tiebreak}
                  />
                </View>
              ) : null}
            </View>
          )}

          {/* Set 3 ou Match Tiebreak */}
          {gameFormat === "melhor_de_3" && (
            <View style={styles.setCard}>
              <Text style={styles.setLabel}>3º Set (opcional)</Text>
              <View style={styles.setInputs}>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Você"
                  keyboardType="numeric"
                  maxLength={2}
                  value={mySet3}
                  onChangeText={setMySet3}
                />
                <Text style={styles.scoreSeparator}>-</Text>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Adv"
                  keyboardType="numeric"
                  maxLength={2}
                  value={opponentSet3}
                  onChangeText={setOpponentSet3}
                />
              </View>
            </View>
          )}

          {gameFormat === "match_tiebreak" && (
            <View style={styles.setCard}>
              <Text style={styles.setLabel}>Match Tiebreak (até 10 pontos)</Text>
              <View style={styles.setInputs}>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Você"
                  keyboardType="numeric"
                  maxLength={2}
                  value={myMatchTiebreak}
                  onChangeText={setMyMatchTiebreak}
                />
                <Text style={styles.scoreSeparator}>-</Text>
                <TextInput
                  style={styles.scoreInput}
                  placeholder="Adv"
                  keyboardType="numeric"
                  maxLength={2}
                  value={opponentMatchTiebreak}
                  onChangeText={setOpponentMatchTiebreak}
                />
              </View>
            </View>
          )}
        </View>

        {/* Local */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Clube Paineiras"
            value={location}
            onChangeText={setLocation}
          />
        </View>

        {/* Observações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Observações (opcional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Adicione observações sobre a partida"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Botão Registrar */}
        <TouchableOpacity style={styles.submitButton} onPress={validateAndSubmit}>
          <Ionicons name="checkmark-circle" size={24} color="#FFF" />
          <Text style={styles.submitButtonText}>Registrar Partida</Text>
        </TouchableOpacity>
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
              <Ionicons name="close" size={28} color="#6D4AFF" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Selecionar Adversário</Text>
            <View style={{ width: 28 }} />
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nome ou @username"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
          </View>

          {loadingOpponents ? (
            <View style={styles.loadingContainer}>
              <Text>Buscando jogadores...</Text>
            </View>
          ) : opponents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color="#CCC" />
              <Text style={styles.emptyText}>
                {searchQuery.trim().length >= 2 
                  ? "Nenhum jogador encontrado" 
                  : "Digite pelo menos 2 letras para buscar"}
              </Text>
            </View>
          ) : (
            <FlatList
              data={opponents}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.opponentItem}
                  onPress={() => handleSelectOpponent(item)}
                >
                  <Image source={{ uri: item.photo }} style={styles.opponentItemPhoto} />
                  <View style={styles.opponentItemInfo}>
                    <Text style={styles.opponentItemName}>{item.name}</Text>
                    <Text style={styles.opponentItemUsername}>{item.username}</Text>
                  </View>
                  {item.plano === "premium" && (
                    <View style={styles.premiumBadge}>
                      <Ionicons name="star" size={12} color="#FFD700" />
                      <Text style={styles.premiumText}>Premium</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.opponentList}
            />
          )}
        </View>
      </Modal>

      {/* Modal de Upgrade */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Registrar partidas"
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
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
  dropdown: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  dropdownPlaceholder: {
    fontSize: 16,
    color: "#999",
  },
  dropdownSelectedText: {
    fontSize: 16,
    color: "#333",
  },
  dropdownIcon: {
    width: 20,
    height: 20,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    gap: 10,
  },
  dateButtonText: {
    fontSize: 16,
    color: "#333",
  },
  setCard: {
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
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
  input: {
    backgroundColor: "#F8F9FA",
    padding: 14,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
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
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    margin: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#333",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  premiumText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFD700",
  },
});
