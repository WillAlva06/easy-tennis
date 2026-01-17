// app/partidas-pendentes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

// Função para formatar o formato do jogo
function formatGameFormat(format: string): string {
  const match = format.match(/\d+/);
  const numSets = match ? parseInt(match[0]) : 3;
  return `Melhor de ${numSets} ${numSets === 1 ? 'set' : 'sets'}`;
}

type PendingMatch = {
  id: string;
  player1_id: string;
  player1_name: string;
  player1_photo: string | null;
  player2_id: string;
  player2_name: string;
  player2_photo: string | null;
  winner_id: string;
  winner_name: string;
  player1_games: number;
  player2_games: number;
  match_date: string;
  location: string;
  match_type: string;
  game_format: string;
  created_at: string;
};

export default function PartidasPendentesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [matches, setMatches] = useState<PendingMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    loadPendingMatches();
  }, []);

  async function loadPendingMatches() {
    if (!user?.id) return;

    try {
      // Buscar partidas pendentes com dados dos jogadores
      const { data, error } = await supabase
        .from("matches")
        .select(`
          *,
          player1:profiles!matches_player1_id_fkey(name, foto_url),
          player2:profiles!matches_player2_id_fkey(name, foto_url)
        `)
        .eq("status", "pending")
        .or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`)
        .order("created_at", { ascending: false });

      if (error) {
        return;
      }

      // Formatar dados
      const formattedMatches = (data || []).map((match: any) => ({
        id: match.id,
        player1_id: match.player1_id,
        player1_name: match.player1?.name || "Jogador 1",
        player1_photo: match.player1?.foto_url || null,
        player2_id: match.player2_id,
        player2_name: match.player2?.name || "Jogador 2",
        player2_photo: match.player2?.foto_url || null,
        winner_id: match.winner_id,
        winner_name: match.winner_id === match.player1_id 
          ? (match.player1?.name || "Jogador 1")
          : (match.player2?.name || "Jogador 2"),
        player1_games: match.player1_games,
        player2_games: match.player2_games,
        match_date: match.match_date,
        location: match.location || "Local não informado",
        match_type: match.tipo || "amistoso",
        game_format: formatGameFormat(match.game_format || "melhor_de_3"),
        created_at: match.created_at,
      }));

      setMatches(formattedMatches);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleConfirm(match: PendingMatch, aceita: boolean) {
    try {
      setConfirming(match.id);

      // Determinar qual função chamar baseado no tipo
      let data, error;
      
      if (match.match_type === "ranking") {
        // Para ranking: confirmar ou contestar
        if (aceita) {
          // Buscar ID da partida no ranking_partidas
          const { data: rankingPartida, error: searchError } = await supabase
            .from("ranking_partidas")
            .select("id")
            .eq("jogador1_id", match.player1_id)
            .eq("jogador2_id", match.player2_id)
            .eq("status", "pending")
            .order("data_partida", { ascending: false })
            .limit(1)
            .single();
          
          if (searchError || !rankingPartida) {
            throw new Error("Partida não encontrada no ranking");
          }
          
          const result = await supabase.rpc("confirmar_partida_ranking", {
            p_partida_id: rankingPartida.id,
            p_user_id: user?.id,
          });
          data = result.data;
          error = result.error;
        } else {
          // Contestar - Selecionar motivo
          const motivo = await new Promise<string>((resolve) => {
            Alert.alert(
              "Contestar Partida",
              "Selecione o motivo da contestação:",
              [
                { text: "Cancelar", style: "cancel", onPress: () => resolve("") },
                { text: "Placar incorreto", onPress: () => resolve("Placar incorreto") },
                { text: "Não joguei", onPress: () => resolve("Não joguei esta partida") },
                { text: "Outro motivo", onPress: () => resolve("Outro motivo") },
              ]
            );
          });
          
          if (!motivo) {
            setConfirming(null);
            return;
          }
          
          // Buscar ID da partida
          const { data: rankingPartida, error: searchError } = await supabase
            .from("ranking_partidas")
            .select("id")
            .eq("jogador1_id", match.player1_id)
            .eq("jogador2_id", match.player2_id)
            .eq("status", "pending")
            .order("data_partida", { ascending: false })
            .limit(1)
            .single();
          
          if (searchError || !rankingPartida) {
            throw new Error("Partida não encontrada no ranking");
          }
          
          const result = await supabase.rpc("contestar_partida_ranking", {
            p_partida_id: rankingPartida.id,
            p_user_id: user?.id,
            p_motivo: motivo,
          });
          data = result.data;
          error = result.error;
        }
      } else {
        // Para amistoso: usar função antiga
        const result = await supabase.rpc("confirmar_partida", {
          p_match_id: match.id,
          p_user_id: user?.id,
          p_aceita: aceita,
        });
        data = result.data;
        error = result.error;
      }

      if (error) {
        
        // Mensagem de erro mais clara
        if (error.message.includes("does not exist")) {
          Alert.alert(
            "Configuração Pendente",
            "O sistema de confirmação ainda não foi configurado. Entre em contato com o suporte.",
            [{ text: "OK" }]
          );
        } else {
          Alert.alert("Erro", error.message || "Não foi possível processar sua resposta");
        }
        return;
      }

      const result = data as { success: boolean; message?: string; error?: string };

      if (result.success) {
        Alert.alert(
          aceita ? "✅ Partida Confirmada!" : "⚠️ Partida Contestada",
          result.message || (aceita 
            ? "O resultado foi confirmado e o XP foi concedido!" 
            : "O adversário será notificado sobre a contestação."),
          [{ 
            text: "OK", 
            onPress: () => {
              setConfirming(null);
              loadPendingMatches();
            }
          }]
        );
      } else {
        Alert.alert("Erro", result.error || "Não foi possível processar");
        setConfirming(null);
      }
    } catch (err: any) {
      Alert.alert("Erro", err.message || "Ocorreu um erro inesperado");
      setConfirming(null);
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function getOpponentData(match: PendingMatch) {
    const isPlayer1 = match.player1_id === user?.id;
    return {
      name: isPlayer1 ? match.player2_name : match.player1_name,
      photo: isPlayer1 ? match.player2_photo : match.player1_photo,
    };
  }

  function isWinner(match: PendingMatch) {
    return match.winner_id === user?.id;
  }

  function getScore(match: PendingMatch) {
    const isPlayer1 = match.player1_id === user?.id;
    if (isPlayer1) {
      return `${match.player1_games} x ${match.player2_games}`;
    } else {
      return `${match.player2_games} x ${match.player1_games}`;
    }
  }

  function renderMatch({ item }: { item: PendingMatch }) {
    const opponent = getOpponentData(item);
    const winner = isWinner(item);
    const iRegistered = item.player1_id === user?.id;
    const isConfirming = confirming === item.id;

    return (
      <View style={styles.matchCard}>
        {/* Cabeçalho */}
        <View style={styles.matchHeader}>
          <View style={styles.matchTypeContainer}>
            <Ionicons 
              name={
                item.match_type === "torneio" ? "trophy" :
                item.match_type === "ranking" ? "podium" : "tennisball"
              } 
              size={16} 
              color="#6D4AFF" 
            />
            <Text style={styles.matchType}>
              {item.match_type.charAt(0).toUpperCase() + item.match_type.slice(1)}
            </Text>
          </View>
          <Text style={styles.matchDate}>{formatDate(item.match_date)}</Text>
        </View>

        {/* Adversário */}
        <View style={styles.opponentSection}>
          {opponent.photo ? (
            <Image source={{ uri: opponent.photo }} style={styles.opponentPhoto} />
          ) : (
            <View style={styles.opponentPhotoPlaceholder}>
              <Ionicons name="person" size={24} color="#9CA3AF" />
            </View>
          )}
          <View style={styles.opponentInfo}>
            <Text style={styles.opponentName}>{opponent.name}</Text>
            <Text style={styles.location}>
              <Ionicons name="location" size={12} color="#666" /> {item.location}
            </Text>
          </View>
        </View>

        {/* Resultado */}
        <View style={styles.resultSection}>
          <View style={[styles.resultBadge, winner ? styles.winBadge : styles.loseBadge]}>
            <Ionicons 
              name={winner ? "trophy" : "close-circle"} 
              size={18} 
              color={winner ? "#10B981" : "#EF4444"} 
            />
            <Text style={[styles.resultText, winner ? styles.winText : styles.loseText]}>
              {winner ? "Você venceu" : "Você perdeu"}
            </Text>
          </View>
          <Text style={styles.score}>{getScore(item)}</Text>
        </View>

        {/* Ações */}
        {!iRegistered && (
          <View style={styles.actionsSection}>
            <Text style={styles.actionsLabel}>Confirma este resultado?</Text>
            <View style={styles.actionsButtons}>
              <TouchableOpacity
                style={[styles.actionButton, styles.rejectButton]}
                onPress={() => {
                  Alert.alert(
                    "Contestar Resultado",
                    "Tem certeza que deseja contestar este resultado? O adversário será notificado.",
                    [
                      { text: "Cancelar", style: "cancel" },
                      { 
                        text: "Contestar", 
                        onPress: () => handleConfirm(item, false), 
                        style: "destructive" 
                      },
                    ]
                  );
                }}
                disabled={isConfirming}
              >
                {isConfirming ? (
                  <ActivityIndicator size="small" color="#EF4444" />
                ) : (
                  <>
                    <Ionicons name="close-circle" size={20} color="#EF4444" />
                    <Text style={styles.rejectButtonText}>Contestar</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.confirmButton]}
                onPress={() => handleConfirm(item, true)}
                disabled={isConfirming}
              >
                {isConfirming ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                    <Text style={styles.confirmButtonText}>Confirmar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {iRegistered && (
          <View style={styles.waitingSection}>
            <Ionicons name="time" size={20} color="#F59E0B" />
            <Text style={styles.waitingText}>Aguardando confirmação do adversário</Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Partidas Pendentes</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Lista */}
      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      ) : matches.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="checkmark-done-circle" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Tudo em dia! 🎾</Text>
          <Text style={styles.emptyText}>
            Você não tem partidas pendentes de confirmação
          </Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item) => item.id}
          renderItem={renderMatch}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={() => {
                setRefreshing(true);
                loadPendingMatches();
              }}
              tintColor="#6D4AFF"
            />
          }
        />
      )}
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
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
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },
  matchCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  matchHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  matchTypeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  matchType: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  matchDate: {
    fontSize: 13,
    color: "#6B7280",
  },
  opponentSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  opponentPhoto: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  opponentPhotoPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  opponentInfo: {
    flex: 1,
  },
  opponentName: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  location: {
    fontSize: 13,
    color: "#6B7280",
  },
  resultSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  resultBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  winBadge: {},
  loseBadge: {},
  resultText: {
    fontSize: 15,
    fontWeight: "600",
  },
  winText: {
    color: "#10B981",
  },
  loseText: {
    color: "#EF4444",
  },
  score: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  actionsSection: {
    marginTop: 8,
  },
  actionsLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4B5563",
    marginBottom: 12,
    textAlign: "center",
  },
  actionsButtons: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 12,
  },
  confirmButton: {
    backgroundColor: "#6D4AFF",
  },
  confirmButtonText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "700",
  },
  rejectButton: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FEE2E2",
  },
  rejectButtonText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "700",
  },
  waitingSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    backgroundColor: "#FFFBEB",
    borderRadius: 12,
    marginTop: 8,
  },
  waitingText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#F59E0B",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
});
