import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Match {
  id: string;
  player1_id: string;
  player1_name: string;
  player2_id: string;
  player2_name: string;
  winner_id: string;
  score: string;
  match_type: string;
  match_date: string;
  status: string;
}

interface HeadToHeadStats {
  totalPartidas: number;
  vitoriasPlayer1: number;
  vitoriasPlayer2: number;
  ultimaPartida: Match | null;
  maiorSequenciaPlayer1: number;
  maiorSequenciaPlayer2: number;
  partidasPorTipo: {
    amistoso: number;
    torneio: number;
    ranking: number;
  };
}

export default function HeadToHeadScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // Aceitar tanto player1/player2 quanto jogador1/jogador2
  const player1 = Array.isArray(params.player1) 
    ? params.player1[0] 
    : params.player1 || params.jogador1;
  const player2 = Array.isArray(params.player2) 
    ? params.player2[0] 
    : params.player2 || params.jogador2;

  const [loading, setLoading] = useState(true);
  const [player1Data, setPlayer1Data] = useState<any>(null);
  const [player2Data, setPlayer2Data] = useState<any>(null);
  const [stats, setStats] = useState<HeadToHeadStats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    if (player1 && player2) {
      loadData();
    }
  }, [player1, player2]);

  const loadData = async () => {
    try {
      setLoading(true);
      setCheckingAccess(true);

      // Verificar se o usuário atual é premium
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data: currentUserProfile } = await supabase
          .from("profiles")
          .select("plano")
          .eq("id", user.id)
          .single();
        
        const userIsPremium = currentUserProfile?.plano === "premium" || currentUserProfile?.plano === "pro";
        setIsPremium(userIsPremium);
        setCheckingAccess(false);
        
        // Se não for premium, abrir modal e não carregar os dados
        if (!userIsPremium) {
          setLoading(false);
          setShowUpgradeModal(true);
          return;
        }
      }

      const { data: p1Data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", player1)
        .single();

      const { data: p2Data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", player2)
        .single();

      setPlayer1Data(p1Data);
      setPlayer2Data(p2Data);

      const { data: matchesData } = await supabase
        .from("matches")
        .select("*")
        .or(`player1_id.eq.${player1},player2_id.eq.${player1}`)
        .or(`player1_id.eq.${player2},player2_id.eq.${player2}`)
        .eq("status", "confirmed")
        .order("match_date", { ascending: false });

      const filteredMatches = matchesData?.filter(
        (m) =>
          (m.player1_id === player1 && m.player2_id === player2) ||
          (m.player1_id === player2 && m.player2_id === player1)
      ) || [];

      setMatches(filteredMatches);

      const statsData = calculateStats(filteredMatches);
      setStats(statsData);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (matchesData: Match[]): HeadToHeadStats => {
    const vitoriasPlayer1 = matchesData.filter((m) => m.winner_id === player1).length;
    const vitoriasPlayer2 = matchesData.filter((m) => m.winner_id === player2).length;

    let sequenciaAtualP1 = 0;
    let maiorSequenciaP1 = 0;
    let sequenciaAtualP2 = 0;
    let maiorSequenciaP2 = 0;

    matchesData.forEach((m) => {
      if (m.winner_id === player1) {
        sequenciaAtualP1++;
        sequenciaAtualP2 = 0;
        if (sequenciaAtualP1 > maiorSequenciaP1) {
          maiorSequenciaP1 = sequenciaAtualP1;
        }
      } else if (m.winner_id === player2) {
        sequenciaAtualP2++;
        sequenciaAtualP1 = 0;
        if (sequenciaAtualP2 > maiorSequenciaP2) {
          maiorSequenciaP2 = sequenciaAtualP2;
        }
      }
    });

    const partidasPorTipo = {
      amistoso: matchesData.filter((m) => m.match_type === "amistoso").length,
      torneio: matchesData.filter((m) => m.match_type === "torneio").length,
      ranking: matchesData.filter((m) => m.match_type === "ranking").length,
    };

    return {
      totalPartidas: matchesData.length,
      vitoriasPlayer1,
      vitoriasPlayer2,
      ultimaPartida: matchesData[0] || null,
      maiorSequenciaPlayer1: maiorSequenciaP1,
      maiorSequenciaPlayer2: maiorSequenciaP2,
      partidasPorTipo,
    };
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Head to Head" subtitle="Confronto direto" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Carregando estatísticas...</Text>
        </View>
      </View>
    );
  }

  // Tela bloqueada para usuários não premium (modal será exibido)
  if (!checkingAccess && !isPremium) {
    return (
      <View style={styles.container}>
        <AppHeader title="Head to Head" subtitle="Confronto direto" showBack />
        <View style={styles.blockedContainer}>
          <Ionicons name="lock-closed" size={80} color="#CCC" />
          <Text style={styles.blockedText}>Recurso Premium</Text>
          <Text style={styles.blockedSubtext}>
            Esta funcionalidade é exclusiva para assinantes Premium
          </Text>
        </View>
        <UpgradeModal
          visible={showUpgradeModal}
          onClose={() => {
            setShowUpgradeModal(false);
            router.back();
          }}
          feature="Head to Head"
        />
      </View>
    );
  }

  if (!player1Data || !player2Data || !stats) {
    return (
      <View style={styles.container}>
        <AppHeader title="Head to Head" subtitle="Confronto direto" showBack />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color="#FF4444" />
          <Text style={styles.errorText}>Erro ao carregar dados</Text>
          <Text style={styles.errorSubtext}>
            Não foi possível carregar as informações dos jogadores
          </Text>
        </View>
      </View>
    );
  }

  const percentualP1 = stats.totalPartidas > 0 ? (stats.vitoriasPlayer1 / stats.totalPartidas) * 100 : 0;
  const percentualP2 = stats.totalPartidas > 0 ? (stats.vitoriasPlayer2 / stats.totalPartidas) * 100 : 0;

  return (
    <View style={styles.container}>
      <AppHeader title="Head to Head" subtitle="Confronto direto" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* HEADER ESTILO PERFIL COM CURVA */}
        <View style={styles.profileHeader}>
          <View style={styles.headerContent}>
            {/* JOGADOR 1 */}
            <View style={styles.playerContainer}>
              <View style={[
                styles.largePlayerCircle,
                { borderColor: stats.vitoriasPlayer1 >= stats.vitoriasPlayer2 ? "#FFD700" : "#FFF" }
              ]}>
                <Text style={styles.largePlayerInitial}>
                  {player1Data.name?.charAt(0).toUpperCase() || "?"}
                </Text>
              </View>
              <Text style={styles.largePlayerName}>{player1Data.name}</Text>
              <Text style={styles.playerLocation}>
                {player1Data.cidade || player1Data.city || "Cidade"}, {player1Data.estado || player1Data.state || "UF"}
              </Text>
              <View style={styles.levelPill}>
                <Ionicons name="flash" size={14} color="#5e3fdbff" />
                <Text style={styles.levelText}>Nível {player1Data.level || 1}</Text>
              </View>
            </View>

            {/* VS DIVISOR */}
            <View style={styles.vsDivider}>
              <View style={styles.vsCircleSmall}>
                <Text style={styles.vsTextSmall}>VS</Text>
              </View>
              <View style={styles.scoreRowSmall}>
                <Text style={[
                  styles.scoreNumberSmall,
                  stats.vitoriasPlayer1 > stats.vitoriasPlayer2 && styles.scoreWinnerSmall
                ]}>
                  {stats.vitoriasPlayer1}
                </Text>
                <Text style={styles.scoreSeparatorSmall}>:</Text>
                <Text style={[
                  styles.scoreNumberSmall,
                  stats.vitoriasPlayer2 > stats.vitoriasPlayer1 && styles.scoreWinnerSmall
                ]}>
                  {stats.vitoriasPlayer2}
                </Text>
              </View>
              <Text style={styles.totalPartidasSmall}>
                {stats.totalPartidas} {stats.totalPartidas === 1 ? 'partida' : 'partidas'}
              </Text>
            </View>

            {/* JOGADOR 2 */}
            <View style={styles.playerContainer}>
              <View style={[
                styles.largePlayerCircle,
                { borderColor: stats.vitoriasPlayer2 >= stats.vitoriasPlayer1 ? "#FFD700" : "#FFF" }
              ]}>
                <Text style={styles.largePlayerInitial}>
                  {player2Data.name?.charAt(0).toUpperCase() || "?"}
                </Text>
              </View>
              <Text style={styles.largePlayerName}>{player2Data.name}</Text>
              <Text style={styles.playerLocation}>
                {player2Data.cidade || player2Data.city || "Cidade"}, {player2Data.estado || player2Data.state || "UF"}
              </Text>
              <View style={styles.levelPill}>
                <Ionicons name="flash" size={14} color="#5e3fdbff" />
                <Text style={styles.levelText}>Nível {player2Data.level || 1}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* BARRA DE PERCENTUAL */}
        <View style={styles.progressSection}>
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFillLeft, { width: `${percentualP1}%` }]} />
              <View style={[styles.progressFillRight, { width: `${percentualP2}%` }]} />
            </View>
          </View>
          <View style={styles.progressLabels}>
            <View style={styles.percentageBox}>
              <Text style={styles.percentageText}>{percentualP1.toFixed(0)}%</Text>
              <Text style={styles.percentageLabel}>Taxa de vitória</Text>
            </View>
            <View style={[styles.percentageBox, { alignItems: 'flex-end' }]}>
              <Text style={styles.percentageText}>{percentualP2.toFixed(0)}%</Text>
              <Text style={styles.percentageLabel}>Taxa de vitória</Text>
            </View>
          </View>
        </View>

        {/* CARD DE EQUIPAMENTO E ESTILO */}
        <View style={styles.equipmentCard}>
          <View style={styles.equipmentHeader}>
            <Text style={styles.equipmentTitle}>Equipamento e Estilo</Text>
          </View>

          {/* Raquete */}
          <View style={styles.comparisonRow}>
            <Text style={styles.comparisonLeft}>
              {player1Data.racket || "Não informado"}
            </Text>
            <Text style={styles.comparisonCenter}>Raquete</Text>
            <Text style={styles.comparisonRight}>
              {player2Data.racket || "Não informado"}
            </Text>
          </View>

          <View style={styles.comparisonDivider} />

          {/* Forehand */}
          <View style={styles.comparisonRow}>
            <Text style={styles.comparisonLeft}>
              {player1Data.preferencia_mao || "Destro"}
            </Text>
            <Text style={styles.comparisonCenter}>Forehand</Text>
            <Text style={styles.comparisonRight}>
              {player2Data.preferencia_mao || "Destro"}
            </Text>
          </View>

          <View style={styles.comparisonDivider} />

          {/* Backhand */}
          <View style={styles.comparisonRow}>
            <Text style={styles.comparisonLeft}>
              {player1Data.backhand || "Uma mão"}
            </Text>
            <Text style={styles.comparisonCenter}>Backhand</Text>
            <Text style={styles.comparisonRight}>
              {player2Data.backhand || "Uma mão"}
            </Text>
          </View>
        </View>

        {/* CARDS DE ESTATÍSTICAS */}
        <View style={styles.statsCards}>
          {/* Card 1: Sequências */}
          <View style={styles.statCard}>
            <View style={styles.statCardHeader}>
              <Ionicons name="flame" size={24} color="#FF6B6B" />
              <Text style={styles.statCardTitle}>Maior Sequência</Text>
            </View>
            <View style={styles.statCardContent}>
              <View style={styles.statCardRow}>
                <Text style={styles.statCardPlayer}>{player1Data.name?.split(' ')[0]}</Text>
                <Text style={styles.statCardValue}>{stats.maiorSequenciaPlayer1} vitórias</Text>
              </View>
              <View style={styles.statCardDivider} />
              <View style={styles.statCardRow}>
                <Text style={styles.statCardPlayer}>{player2Data.name?.split(' ')[0]}</Text>
                <Text style={styles.statCardValue}>{stats.maiorSequenciaPlayer2} vitórias</Text>
              </View>
            </View>
          </View>

          {/* Card 2: Partidas por Tipo */}
          <View style={styles.statCard}>
            <View style={styles.statCardHeader}>
              <Ionicons name="stats-chart" size={24} color="#4ECDC4" />
              <Text style={styles.statCardTitle}>Partidas por Tipo</Text>
            </View>
            <View style={styles.statCardContent}>
              <View style={styles.statTypeRow}>
                <View style={styles.statTypeBadge}>
                  <Ionicons name="tennisball" size={16} color="#6D4AFF" />
                  <Text style={styles.statTypeLabel}>Amistosos</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.amistoso}</Text>
              </View>
              <View style={styles.statTypeRow}>
                <View style={styles.statTypeBadge}>
                  <Ionicons name="trophy" size={16} color="#FFD700" />
                  <Text style={styles.statTypeLabel}>Torneios</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.torneio}</Text>
              </View>
              <View style={styles.statTypeRow}>
                <View style={styles.statTypeBadge}>
                  <Ionicons name="podium" size={16} color="#FF6B6B" />
                  <Text style={styles.statTypeLabel}>Rankings</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.ranking}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* HISTÓRICO DE PARTIDAS */}
        {matches.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>Histórico de Confrontos</Text>
            {matches.map((match, index) => {
              const isPlayer1Winner = match.winner_id === player1;
              return (
                <View key={match.id} style={styles.matchCard}>
                  <View style={styles.matchHeader}>
                    <View style={styles.matchTypeBadge}>
                      <Text style={styles.matchTypeText}>
                        {match.match_type === 'amistoso' && '🎾 Amistoso'}
                        {match.match_type === 'torneio' && '🏆 Torneio'}
                        {match.match_type === 'ranking' && '📊 Ranking'}
                      </Text>
                    </View>
                    <Text style={styles.matchDate}>
                      {new Date(match.match_date).toLocaleDateString('pt-BR')}
                    </Text>
                  </View>
                  <View style={styles.matchContent}>
                    <View style={styles.matchPlayer}>
                      <Text style={[
                        styles.matchPlayerName,
                        isPlayer1Winner && styles.matchWinner
                      ]}>
                        {player1Data.name}
                      </Text>
                      {isPlayer1Winner && (
                        <Ionicons name="trophy" size={16} color="#FFD700" />
                      )}
                    </View>
                    <Text style={styles.matchScore}>{match.score}</Text>
                    <View style={styles.matchPlayer}>
                      {!isPlayer1Winner && (
                        <Ionicons name="trophy" size={16} color="#FFD700" />
                      )}
                      <Text style={[
                        styles.matchPlayerName,
                        !isPlayer1Winner && styles.matchWinner
                      ]}>
                        {player2Data.name}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {matches.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="tennisball-outline" size={64} color="#CCC" />
            <Text style={styles.emptyStateText}>Nenhuma partida registrada</Text>
            <Text style={styles.emptyStateSubtext}>
              Esses jogadores ainda não se enfrentaram
            </Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginTop: 16,
  },
  errorSubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
    textAlign: "center",
  },
  profileHeader: {
    backgroundColor: "#5e3fdbff",
    paddingTop: 32,
    paddingBottom: 48,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  playerContainer: {
    alignItems: "center",
    flex: 1,
  },
  largePlayerCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 3,
    borderColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  largePlayerInitial: {
    fontSize: 40,
    fontWeight: "800",
    color: "#FFF",
  },
  largePlayerName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 4,
  },
  playerLocation: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "center",
    marginBottom: 12,
  },
  levelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffffff",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  levelText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#5e3fdbff",
  },
  vsDivider: {
    alignItems: "center",
    marginHorizontal: 8,
  },
  vsCircleSmall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  vsTextSmall: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FFF",
  },
  scoreRowSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  scoreNumberSmall: {
    fontSize: 28,
    fontWeight: "800",
    color: "rgba(255, 255, 255, 0.7)",
  },
  scoreWinnerSmall: {
    color: "#FFD700",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  scoreSeparatorSmall: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFF",
  },
  totalPartidasSmall: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.9)",
  },
  progressSection: {
    padding: 20,
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  progressContainer: {
    marginBottom: 8,
  },
  progressBar: {
    height: 12,
    backgroundColor: "#E5E7EB",
    borderRadius: 6,
    flexDirection: "row",
    overflow: "hidden",
  },
  progressFillLeft: {
    height: "100%",
    backgroundColor: "#5e3fdbff",
  },
  progressFillRight: {
    height: "100%",
    backgroundColor: "#FF6B6B",
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  percentageBox: {
    alignItems: "flex-start",
    marginTop: 12,
  },
  percentageText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#333",
  },
  percentageLabel: {
    fontSize: 12,
    color: "#999",
    marginTop: 2,
  },
  equipmentCard: {
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  equipmentHeader: {
    marginBottom: 16,
  },
  equipmentTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  comparisonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  comparisonLeft: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    textAlign: "left",
  },
  comparisonCenter: {
    fontSize: 11,
    fontWeight: "600",
    color: "#999",
    textTransform: "uppercase",
    paddingHorizontal: 16,
  },
  comparisonRight: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    textAlign: "right",
  },
  comparisonDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  statsCards: {
    padding: 16,
    gap: 16,
  },
  statCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  statCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  statCardContent: {
    gap: 12,
  },
  statCardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statCardPlayer: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  statCardValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  statCardDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  statTypeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  statTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statTypeLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  statTypeValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  historySection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  matchCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  matchHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  matchTypeBadge: {
    backgroundColor: "#F5F6FA",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  matchTypeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#666",
  },
  matchDate: {
    fontSize: 12,
    color: "#999",
  },
  matchContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  matchPlayer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  matchPlayerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  matchWinner: {
    color: "#6D4AFF",
    fontWeight: "700",
  },
  matchScore: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginHorizontal: 16,
  },
  emptyState: {
    alignItems: "center",
    padding: 48,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
    textAlign: "center",
  },
  blockedContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#F8F9FA",
  },
  blockedText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#666",
    marginTop: 24,
    marginBottom: 8,
    textAlign: "center",
  },
  blockedSubtext: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    lineHeight: 20,
  },
});
