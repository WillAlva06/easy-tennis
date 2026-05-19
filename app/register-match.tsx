import { Ionicons } from "@expo/vector-icons";
import DatePickerModal from "../components/DatePickerModal";
import { normalizeImageUrl } from "../lib/imageUtils";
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
import { aplicarFormulaEloDuplas } from "../lib/integracao-elo-duplas-amistosos";

type Opponent = {
  id: string;
  name: string;
  username: string;
  photo: string | null;
  plano: string;
  plan_type?: string;
  elo_rating?: number | null;
};

function isPlanoAtivoPremium(plan_type: string | null | undefined): boolean {
  if (!plan_type) return false;
  const p = plan_type.toLowerCase();
  return p === "premium" || p === "premium_anual" || p === "pro" || p === "elite";
}

const AVATARES_BUSCA = [
  { icon: "tennisball", color: "#6D4AFF", bg: "#F5F0FF" },
  { icon: "trophy", color: "#10B981", bg: "#ECFDF5" },
  { icon: "star", color: "#EF4444", bg: "#FEF2F2" },
  { icon: "heart", color: "#EC4899", bg: "#FDF2F8" },
  { icon: "flash", color: "#3B82F6", bg: "#EFF6FF" },
  { icon: "flame", color: "#F59E0B", bg: "#FFFBEB" },
  { icon: "rocket", color: "#8B5CF6", bg: "#FAF5FF" },
  { icon: "diamond", color: "#14B8A6", bg: "#F0FDFA" },
  { icon: "shield-checkmark", color: "#06B6D4", bg: "#ECFEFF" },
  { icon: "medal", color: "#F97316", bg: "#FFF7ED" },
  { icon: "sparkles", color: "#A855F7", bg: "#FAF5FF" },
  { icon: "planet", color: "#6366F1", bg: "#EEF2FF" },
];

function AvatarBusca({ photo, size = 48 }: { photo: string | null; nome?: string; size?: number }) {
  if (photo && photo.startsWith("avatar_")) {
    const index = parseInt(photo.replace("avatar_", ""));
    const av = AVATARES_BUSCA[index];
    if (av) {
      return (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: av.bg, justifyContent: "center", alignItems: "center", marginRight: 12 }}>
          <Ionicons name={av.icon as any} size={size * 0.5} color={av.color} />
        </View>
      );
    }
  }
  if (photo && (photo.startsWith("http") || photo.includes("supabase"))) {
    return <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2, marginRight: 12 }} />;
  }
  // ── Avatar padrão: fundo roxo + ícone person branco ──
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#7D3CFF", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
      <Ionicons name="person" size={size * 0.55} color="rgba(255,255,255,0.9)" />
    </View>
  );
}

type GameFormat = "melhor_de_1" | "melhor_de_3" | "match_tiebreak";
type MatchType = "amistoso" | "torneio" | "ranking";
type CourtType = "saibro" | "rapida" | "grama";
type MatchMode = "simples" | "duplas";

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

const MATCH_MODES = [
  { label: "Simples", value: "simples" },
  { label: "Duplas", value: "duplas" },
];

export default function RegisterMatchScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { canBeTaggedInMatch, isPremium } = usePlano();

  const [matchMode, setMatchMode] = useState<MatchMode>("simples");

  const [selectedOpponent, setSelectedOpponent] = useState<Opponent | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Opponent | null>(null);
  const [selectedOpponent1, setSelectedOpponent1] = useState<Opponent | null>(null);
  const [selectedOpponent2, setSelectedOpponent2] = useState<Opponent | null>(null);

  const [showOpponentModal, setShowOpponentModal] = useState(false);
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [showOpponent1Modal, setShowOpponent1Modal] = useState(false);
  const [showOpponent2Modal, setShowOpponent2Modal] = useState(false);
  
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [opponents, setOpponents] = useState<Opponent[]>([]);
  const [loadingOpponents, setLoadingOpponents] = useState(false);

  const [gameFormat, setGameFormat] = useState<GameFormat>("melhor_de_3");
  const matchType: MatchType = "amistoso";
  const [courtType, setCourtType] = useState<CourtType>("rapida");

  const [matchDate, setMatchDate] = useState(new Date());
  const [showDateTimeModal, setShowDateTimeModal] = useState(false);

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

  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const anyModalOpen = showOpponentModal || showPartnerModal || showOpponent1Modal || showOpponent2Modal;

  useEffect(() => {
    if (anyModalOpen && searchQuery.trim().length >= 2) {
      searchOpponents();
    } else if (anyModalOpen && searchQuery.trim().length === 0) {
      setOpponents([]);
    }
  }, [searchQuery, anyModalOpen]);

  async function searchOpponents() {
    if (!user?.id) return;

    setLoadingOpponents(true);

    try {
      const excludeIds = [user.id];
      if (selectedPartner) excludeIds.push(selectedPartner.id);
      if (selectedOpponent) excludeIds.push(selectedOpponent.id);
      if (selectedOpponent1) excludeIds.push(selectedOpponent1.id);
      if (selectedOpponent2) excludeIds.push(selectedOpponent2.id);

      let query = supabase
        .from("profiles")
        .select("id, name, username, plan_type, foto_url, elo_rating")
        .not("id", "in", `(${excludeIds.join(",")})`)
        .or("tipo_conta.is.null,tipo_conta.neq.empresa")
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
        photo: normalizeImageUrl(p.foto_url),
        plano: p.plan_type || "free",
        plan_type: p.plan_type || "free",
        elo_rating: p.elo_rating || null,
      }));

      setOpponents(formattedOpponents);
    } catch (err) {
    } finally {
      setLoadingOpponents(false);
    }
  }

  function handleSelectOpponent(opponent: Opponent) {
    setSelectedOpponent(opponent);
    setShowOpponentModal(false);
    setSearchQuery("");
  }

  function handleSelectPartner(opponent: Opponent) {
    setSelectedPartner(opponent);
    setShowPartnerModal(false);
    setSearchQuery("");
  }

  function handleSelectOpponent1(opponent: Opponent) {
    setSelectedOpponent1(opponent);
    setShowOpponent1Modal(false);
    setSearchQuery("");
  }

  function handleSelectOpponent2(opponent: Opponent) {
    setSelectedOpponent2(opponent);
    setShowOpponent2Modal(false);
    setSearchQuery("");
  }

  function formatDate(date: Date) {
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  async function saveMatch(winner: string, placar: string) {
    if (!user?.id) return;

    if (matchMode === "simples" && !selectedOpponent) {
      Alert.alert("Erro", "Selecione um adversário");
      return;
    }

    if (matchMode === "duplas") {
      if (!selectedPartner) {
        Alert.alert("Erro", "Selecione seu parceiro");
        return;
      }
      if (!selectedOpponent1 || !selectedOpponent2) {
        Alert.alert("Erro", "Selecione os 2 adversários");
        return;
      }
    }

    try {
      const { data: currentUser } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .single();

      const currentUserName = currentUser?.name || user.email || "Jogador";

      let matchData: any = {
        player1_id: user.id,
        player1_name: currentUserName,
        score: placar,
        match_type: matchType,
        game_format: gameFormat,
        location: location,
        match_date: matchDate.toISOString(),
        status: "pending",
        modalidade: matchMode,
        resultado_lancado_por: user.id,
        result_submitted_by: user.id,
      };

      if (matchMode === "simples") {
        matchData.player2_id = selectedOpponent!.id;
        matchData.player2_name = selectedOpponent!.name;
        matchData.winner_id = winner === "Você" ? user.id : selectedOpponent!.id;
        matchData.winner_name = winner === "Você" ? currentUserName : selectedOpponent!.name;
      } else {
        matchData.parceiro_id = selectedPartner!.id;
        matchData.parceiro_nome = selectedPartner!.name;
        matchData.player2_id = selectedOpponent1!.id;
        matchData.player2_name = selectedOpponent1!.name;
        matchData.jogador4_id = selectedOpponent2!.id;
        matchData.jogador4_nome = selectedOpponent2!.name;
        matchData.winner_id = winner === "Você" ? user.id : selectedOpponent1!.id;
        matchData.winner_name = winner === "Você" ? currentUserName : selectedOpponent1!.name;
      }

      // ✅ SALVAR PARTIDA
      const { data: savedMatch, error: matchError } = await supabase
        .from("matches")
        .insert(matchData)
        .select()
        .single();

      if (matchError) {
        console.error("Erro ao salvar partida:", matchError);
        Alert.alert("Erro", "Não foi possível salvar a partida.");
        return;
      }

      // ✅ CRIAR NOTIFICAÇÕES
      const notifications = [];

      if (matchMode === "simples") {
        notifications.push({
          user_id: selectedOpponent!.id,
          tipo: "partida_pendente",
          titulo: "Nova partida para confirmar! 🎾",
          mensagem: `${currentUserName} registrou uma partida contra você. Confirme o resultado!`,
          data: { 
            match_id: savedMatch.id,
            score: placar,
            winner: winner === "Você" ? currentUserName : selectedOpponent!.name
          },
        });
      } else {
        notifications.push(
          {
            user_id: selectedPartner!.id,
            tipo: "partida_pendente",
            titulo: "Nova partida de duplas! 🎾👥",
            mensagem: `${currentUserName} registrou uma partida de duplas. Confirme o resultado!`,
            data: { 
              match_id: savedMatch.id,
              score: placar,
              winner: winner === "Você" ? `${currentUserName} e ${selectedPartner!.name}` : `${selectedOpponent1!.name} e ${selectedOpponent2!.name}`
            },
          },
          {
            user_id: selectedOpponent1!.id,
            tipo: "partida_pendente",
            titulo: "Nova partida de duplas! 🎾👥",
            mensagem: `${currentUserName} registrou uma partida de duplas. Confirme o resultado!`,
            data: { 
              match_id: savedMatch.id,
              score: placar,
              winner: winner === "Você" ? `${currentUserName} e ${selectedPartner!.name}` : `${selectedOpponent1!.name} e ${selectedOpponent2!.name}`
            },
          },
          {
            user_id: selectedOpponent2!.id,
            tipo: "partida_pendente",
            titulo: "Nova partida de duplas! 🎾👥",
            mensagem: `${currentUserName} registrou uma partida de duplas. Confirme o resultado!`,
            data: { 
              match_id: savedMatch.id,
              score: placar,
              winner: winner === "Você" ? `${currentUserName} e ${selectedPartner!.name}` : `${selectedOpponent1!.name} e ${selectedOpponent2!.name}`
            },
          }
        );
      }

      if (notifications.length > 0) {
        await supabase.from("notificacoes").insert(notifications);
      }

      // ✅ CALCULAR XP
      let xpVitoriaFree = 10;
      let xpDerrotaFree = 5;
      
      if (matchType === "ranking") {
        xpVitoriaFree = 20;
      } else if (matchType === "torneio") {
        xpVitoriaFree = 35;
      }
      
      const xpVitoriaPremium = Math.floor(xpVitoriaFree * 1.5);
      const xpDerrotaPremium = Math.floor(xpDerrotaFree * 1.5);
      
      let xpMessage = "";
      
      if (matchMode === "duplas") {
        if (isPremium) {
          xpMessage = `⚡ Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaPremium} XP para CADA vencedor (2 jogadores)\n⭐ +${xpDerrotaPremium} XP para CADA perdedor (2 jogadores)\n\n💎 Bônus Premium ativo! (50% mais rápido)\n\n👥 Em duplas, todos os 4 jogadores recebem XP!\n\n🎯 ELO Duplas: Atualizado automaticamente!`;
        } else {
          xpMessage = `💡 Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaFree} XP para CADA vencedor (2 jogadores)\n⭐ +${xpDerrotaFree} XP para CADA perdedor (2 jogadores)\n\n💎 Premium ganharia +${xpVitoriaPremium} XP (50% mais rápido!)\n\n👥 Em duplas, todos os 4 jogadores recebem XP!\n\n🎯 ELO Duplas: Atualizado automaticamente!`;
        }
      } else {
        if (isPremium) {
          xpMessage = `⚡ Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaPremium} XP para o vencedor\n⭐ +${xpDerrotaPremium} XP para o perdedor\n\n💎 Bônus Premium ativo! (50% mais rápido)`;
        } else {
          xpMessage = `💡 Após a confirmação, o XP será concedido automaticamente:\n\n⭐ +${xpVitoriaFree} XP para o vencedor\n⭐ +${xpDerrotaFree} XP para o perdedor\n\n💎 Premium ganharia +${xpVitoriaPremium} XP (50% mais rápido!)`;
        }
      }

      const modeText = matchMode === "simples" ? "Simples" : "Duplas";

      Alert.alert(
        "Partida Registrada!",
        `Modalidade: ${modeText}\nTipo: ${matchType.charAt(0).toUpperCase() + matchType.slice(1)}\nVencedor: ${winner}\nPlacar: ${placar}\n\n⏳ Aguardando confirmação${matchMode === "duplas" ? " (qualquer jogador pode confirmar)" : ""}.\n\n${xpMessage}`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (error) {
      console.error("Erro ao registrar partida:", error);
      Alert.alert("Erro", "Não foi possível registrar a partida.");
    }
  }

  async function validateAndSubmit() {
    if (matchMode === "simples") {
      if (!selectedOpponent) {
        Alert.alert("Erro", "Selecione um adversário");
        return;
      }
    } else {
      if (!selectedPartner) {
        Alert.alert("Erro", "Selecione seu parceiro");
        return;
      }
      if (!selectedOpponent1) {
        Alert.alert("Erro", "Selecione o primeiro adversário");
        return;
      }
      if (!selectedOpponent2) {
        Alert.alert("Erro", "Selecione o segundo adversário");
        return;
      }
    }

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

    const myScore = parseInt(mySet1 || "0") + parseInt(mySet2 || "0") + parseInt(mySet3 || "0");
    const opponentScore = parseInt(opponentSet1 || "0") + parseInt(opponentSet2 || "0") + parseInt(opponentSet3 || "0");

    let winner = "Você";
    if (gameFormat === "match_tiebreak" && myMatchTiebreak && opponentMatchTiebreak) {
      winner = parseInt(myMatchTiebreak) > parseInt(opponentMatchTiebreak) ? "Você" : "Adversário";
    } else {
      winner = myScore > opponentScore ? "Você" : "Adversário";
    }

    await saveMatch(winner, placarTexto);
  }

  function renderPlayerCard(
    title: string,
    player: Opponent | null,
    onPress: () => void,
    icon: string = "person-add"
  ) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <TouchableOpacity style={styles.opponentCard} onPress={onPress}>
          {player ? (
            <>
              <AvatarBusca photo={player.photo} nome={player.name} size={48} />
              <View style={styles.opponentInfo}>
                <Text style={styles.opponentName}>{player.name}</Text>
                <Text style={styles.opponentUsername}>{player.username}</Text>
              {player.elo_rating ? <Text style={styles.opponentElo}>{player.elo_rating} pts</Text> : null}
              </View>
              {isPlanoAtivoPremium(player.plano || player.plan_type) && (
                <View style={styles.premiumBadge}>
                  <Ionicons name="tennisball" size={12} color="#FFF" />
                  <Text style={styles.premiumText}>Premium</Text>
                </View>
              )}
            </>
          ) : (
            <>
              <Ionicons name={icon as any} size={24} color="#7D3CFF" />
              <Text style={styles.opponentPlaceholder}>Selecionar</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  // ── Componente reutilizável para um set card com labels centralizados ──────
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

        {/* Labels centralizados acima dos inputs — visíveis em qualquer tema */}
        <View style={styles.scoreLabelsRow}>
          <Text style={styles.scoreInputLabelCentered}>Você</Text>
          <View style={styles.scoreSeparatorSpacer} />
          <Text style={styles.scoreInputLabelCentered}>Adversário</Text>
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
      <AppHeader title="Registrar Partida" showBack />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Modalidade</Text>
          <Dropdown
            data={MATCH_MODES}
            labelField="label"
            valueField="value"
            value={matchMode}
            onChange={(item) => {
              setMatchMode(item.value as MatchMode);
              setSelectedOpponent(null);
              setSelectedPartner(null);
              setSelectedOpponent1(null);
              setSelectedOpponent2(null);
            }}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />
        </View>

        {matchMode === "simples" && renderPlayerCard(
          "Adversário",
          selectedOpponent,
          () => setShowOpponentModal(true),
          "person"
        )}

        {matchMode === "duplas" && (
          <>
            {renderPlayerCard(
              "Parceiro",
              selectedPartner,
              () => setShowPartnerModal(true),
              "people"
            )}
            {renderPlayerCard(
              "Adversário 1",
              selectedOpponent1,
              () => setShowOpponent1Modal(true),
              "person"
            )}
            {renderPlayerCard(
              "Adversário 2",
              selectedOpponent2,
              () => setShowOpponent2Modal(true),
              "person"
            )}
          </>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Formato do Jogo</Text>
          <Dropdown
            data={GAME_FORMATS}
            labelField="label"
            valueField="value"
            value={gameFormat}
            onChange={(item) => setGameFormat(item.value as GameFormat)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tipo de Quadra</Text>
          <Dropdown
            data={COURT_TYPES}
            labelField="label"
            valueField="value"
            value={courtType}
            onChange={(item) => setCourtType(item.value as CourtType)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data da Partida</Text>
          <TouchableOpacity style={styles.dateButton} onPress={() => setShowDateTimeModal(true)}>
            <Ionicons name="calendar" size={20} color="#7D3CFF" />
            <Text style={styles.dateButtonText}>{formatDate(matchDate)}</Text>
          </TouchableOpacity>
        </View>

        <DatePickerModal
          visible={showDateTimeModal}
          initialDate={matchDate}
          maximumDate={new Date()}
          onConfirm={(date) => {
            setMatchDate(date);
            setShowDateTimeModal(false);
          }}
          onClose={() => setShowDateTimeModal(false)}
        />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Placar</Text>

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
            renderSetCard(
              "3º Set (opcional)",
              mySet3, setMySet3,
              opponentSet3, setOpponentSet3
            )
          }

          {gameFormat === "match_tiebreak" &&
            renderSetCard(
              "Match Tiebreak (até 10 pontos)",
              myMatchTiebreak, setMyMatchTiebreak,
              opponentMatchTiebreak, setOpponentMatchTiebreak
            )
          }
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Clube Paineiras"
            placeholderTextColor="#9CA3AF"
            value={location}
            onChangeText={setLocation}
          />
        </View>

        <TouchableOpacity style={styles.submitButton} onPress={validateAndSubmit}>
          <Ionicons name="checkmark-circle" size={24} color="#FFF" />
          <Text style={styles.submitButtonText}>Registrar Partida</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ── Modal de busca de jogadores ── */}
      <Modal
        visible={anyModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          setShowOpponentModal(false);
          setShowPartnerModal(false);
          setShowOpponent1Modal(false);
          setShowOpponent2Modal(false);
          setSearchQuery("");
        }}
      >
        <View style={styles.modalContainer}>
          {/* Header com safe area, xizinho roxo e título roxo centralizado */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => {
                setShowOpponentModal(false);
                setShowPartnerModal(false);
                setShowOpponent1Modal(false);
                setShowOpponent2Modal(false);
                setSearchQuery("");
              }}
            >
              <Ionicons name="close" size={26} color="#7D3CFF" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {showPartnerModal ? "Selecionar Parceiro" :
               showOpponent1Modal ? "Selecionar Adversário 1" :
               showOpponent2Modal ? "Selecionar Adversário 2" :
               "Selecionar Adversário"}
            </Text>
            <View style={{ width: 44 }} />
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nome ou @username"
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
          </View>

          {loadingOpponents ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Buscando jogadores...</Text>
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
                  onPress={() => {
                    if (showOpponentModal) handleSelectOpponent(item);
                    else if (showPartnerModal) handleSelectPartner(item);
                    else if (showOpponent1Modal) handleSelectOpponent1(item);
                    else if (showOpponent2Modal) handleSelectOpponent2(item);
                  }}
                >
                  <AvatarBusca photo={item.photo} nome={item.name} size={48} />
                  <View style={styles.opponentItemInfo}>
                    <Text style={styles.opponentItemName}>{item.name}</Text>
                    <Text style={styles.opponentItemUsername}>{item.username}</Text>
                  </View>
                  {isPlanoAtivoPremium(item.plano || item.plan_type) && (
                    <View style={styles.premiumBadge}>
                      <Ionicons name="tennisball" size={12} color="#FFF" />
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
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 3,
  },
  premiumText: {
    fontSize: 10,
    color: "#FFF",
    fontWeight: "700",
  },
  opponentItemElo: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 1,
  },
  opponentElo: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 1,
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
    marginBottom: 8,
  },
  // ── Labels centralizados acima dos inputs ──────────────────────────────────
  scoreLabelsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    gap: 12,            // mesmo gap dos setInputs
  },
  scoreInputLabelCentered: {
    width: 90,          // mesma largura do scoreInput
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",   // escuro fixo — legível em qualquer tema
    textAlign: "center",
  },
  scoreSeparatorSpacer: {
    width: 36,          // mesma largura do scoreSeparator
    textAlign: "center",
  },
  // ─────────────────────────────────────────────────────────────────────────────
  setInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  scoreInput: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    width: 90,
    height: 54,
    textAlign: "center",
    textAlignVertical: "center",
    paddingVertical: 0,
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    includeFontPadding: false,
  },
  scoreSeparator: {
    fontSize: 24,
    fontWeight: "700",
    color: "#999",
    width: 36,
    textAlign: "center",
  },
  tiebreakInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    gap: 8,
  },
  tiebreakLabel: {
    fontSize: 14,
    color: "#666",
  },
  tiebreakInput: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    width: 50,
    height: 40,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  input: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#333",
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
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },

  // ── Modal ──────────────────────────────────────────────────────────────────
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingTop: Platform.OS === "ios" ? 60 : 40,  // desce do safe area
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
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
    color: "#7D3CFF",   // título roxo centralizado
    flex: 1,
    textAlign: "center",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 10,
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
  loadingText: {
    fontSize: 14,
    color: "#666",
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
    paddingBottom: 20,
  },
  opponentItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    marginBottom: 12,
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
