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
  Image,
} from "react-native";
import AppHeader from "../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';
import MatchCard from '@/components/MatchCard';

// ✅ AVATARES COM IONICONS (sempre funcionam!)
const AVATARES = [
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
  modalidade?: string;
  parceiro_id?: string;
  parceiro_nome?: string;
  jogador3_id?: string;
  jogador3_nome?: string;
}

interface HeadToHeadStats {
  totalPartidas: number;
  vitoriasPlayer1: number;
  vitoriasPlayer2: number;
  ultimaPartida: Match | null;
  maiorSequenciaPlayer1: number;
  maiorSequenciaPlayer2: number;
  partidasPorTipo: {
    amistoso: { p1: number; p2: number };
    torneio: { p1: number; p2: number };
    ranking: { p1: number; p2: number };
  };
}

export default function HeadToHeadScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // Aceitar tanto player1/player2 quanto jogador1/jogador2
  const player1 = (Array.isArray(params.player1) 
  ? params.player1[0] 
  : params.player1 || params.jogador1) as string;
const player2 = (Array.isArray(params.player2) 
  ? params.player2[0] 
  : params.player2 || params.jogador2) as string;

  const [loading, setLoading] = useState(true);
  const [player1Data, setPlayer1Data] = useState<any>(null);
  const [player2Data, setPlayer2Data] = useState<any>(null);
  const [stats, setStats] = useState<HeadToHeadStats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [playerAvatars, setPlayerAvatars] = useState<{ [key: string]: string | null }>({});

  useEffect(() => {
    if (player1 && player2) {
      loadData();
    }
  }, [player1, player2]);

  // ✅ FUNÇÃO: Renderizar avatar ou foto
  function renderAvatar(url: string | null | undefined, size: number = 100) {
    // Se começa com "avatar_", é um ícone do Ionicons
    if (url && url.startsWith("avatar_")) {
      const index = parseInt(url.replace("avatar_", ""));
      const avatar = AVATARES[index];
      if (avatar) {
        return (
          <View
            style={[
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: avatar.bg,
                justifyContent: "center",
                alignItems: "center",
                borderWidth: 3,
                borderColor: "#FFF",
              },
            ]}
          >
            <Ionicons name={avatar.icon as any} size={size * 0.5} color={avatar.color} />
          </View>
        );
      }
    }

    // ✅ CORRIGIDO: Se é uma URL normal (http, file, ou Supabase), mostrar imagem
    if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
      return (
        <Image
          source={{ uri: url }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: "#FFF",
          }}
        />
      );
    }
    // Placeholder padrão com ícone
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "#F0F0F0",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Ionicons name="person-circle-outline" size={100} color="#6D4AFF" />
      </View>
    );
  }

  const loadData = async () => {
    try {
      setLoading(true);
      setCheckingAccess(true);

      // Verificar se o usuário atual é premium
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data: currentUserProfile } = await supabase
          .from("profiles")
          .select("plan_type")
          .eq("id", user.id)
          .single();
        
        const userIsPremium = currentUserProfile?.plan_type === "premium";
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

      // Buscar avatares de todos os jogadores
      const avatarMap: { [key: string]: string | null } = {};
      for (const match of filteredMatches) {
        if (!avatarMap[match.player1_id]) {
          try {
            const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.player1_id).single();
            avatarMap[match.player1_id] = data?.foto_url || null;
          } catch (err) {
            avatarMap[match.player1_id] = null;
          }
        }
        if (!avatarMap[match.player2_id]) {
          try {
            const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.player2_id).single();
            avatarMap[match.player2_id] = data?.foto_url || null;
          } catch (err) {
            avatarMap[match.player2_id] = null;
          }
        }
        if (match.parceiro_id && !avatarMap[match.parceiro_id]) {
          try {
            const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.parceiro_id).single();
            avatarMap[match.parceiro_id] = data?.foto_url || null;
          } catch (err) {
            avatarMap[match.parceiro_id] = null;
          }
        }
        if (match.jogador3_id && !avatarMap[match.jogador3_id]) {
          try {
            const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.jogador3_id).single();
            avatarMap[match.jogador3_id] = data?.foto_url || null;
          } catch (err) {
            avatarMap[match.jogador3_id] = null;
          }
        }
      }
      setPlayerAvatars(avatarMap);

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

    // ✅ CORRIGIDO: Calcular vitórias por tipo de partida
    const amistasoP1 = matchesData.filter((m) => m.match_type === "amistoso" && m.winner_id === player1).length;
    const amistasoP2 = matchesData.filter((m) => m.match_type === "amistoso" && m.winner_id === player2).length;
    const torneioP1 = matchesData.filter((m) => m.match_type === "torneio" && m.winner_id === player1).length;
    const torneioP2 = matchesData.filter((m) => m.match_type === "torneio" && m.winner_id === player2).length;
    const rankingP1 = matchesData.filter((m) => m.match_type === "ranking" && m.winner_id === player1).length;
    const rankingP2 = matchesData.filter((m) => m.match_type === "ranking" && m.winner_id === player2).length;

    const partidasPorTipo = {
      amistoso: { p1: amistasoP1, p2: amistasoP2 },
      torneio: { p1: torneioP1, p2: torneioP2 },
      ranking: { p1: rankingP1, p2: rankingP2 },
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
              {/* ✅ CORRIGIDO: Usar renderAvatar() ao invés de apenas inicial */}
              {renderAvatar(player1Data.foto_url, 100)}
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
              {/* ✅ CORRIGIDO: Usar renderAvatar() ao invés de apenas inicial */}
              {renderAvatar(player2Data.foto_url, 100)}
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
              {player1Data.forehand || player1Data.mao || player1Data.preferencia_mao || "Destro"}
            </Text>
            <Text style={styles.comparisonCenter}>Forehand</Text>
            <Text style={styles.comparisonRight}>
              {player2Data.forehand || player2Data.mao || player2Data.preferencia_mao || "Destro"}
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
              <Text style={styles.statCardTitle}>Maior Sequência</Text>
            </View>
            <View style={styles.statCardContent}>
              <View style={styles.statCardRow}>
                <Text style={styles.statCardPlayer}>{player1Data.name?.split(' ').slice(0, 3).join(' ')}</Text>
                <Text style={styles.statCardValue}>{stats.maiorSequenciaPlayer1} vitórias</Text>
              </View>
              <View style={styles.statCardDivider} />
              <View style={styles.statCardRow}>
                <Text style={styles.statCardPlayer}>{player2Data.name?.split(' ').slice(0, 3).join(' ')}</Text>
                <Text style={styles.statCardValue}>{stats.maiorSequenciaPlayer2} vitórias</Text>
              </View>
            </View>
          </View>

          {/* Card 2: Partidas por Tipo - ✅ CORRIGIDO */}
          <View style={styles.statCard}>
            <View style={styles.statCardHeader}>
              <Text style={styles.statCardTitle}>Partidas por Tipo</Text>
            </View>
            <View style={styles.statCardContent}>
              {/* Amistosos */}
              <View style={styles.statTypeComparisonRow}>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.amistoso.p1}</Text>
                <View style={[styles.statTypeBadge, { backgroundColor: "#6D4AFF" }]}>
                  <Text style={styles.statTypeLabel}>Amistosos</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.amistoso.p2}</Text>
              </View>
              <View style={styles.statCardDivider} />

              {/* Torneios */}
              <View style={styles.statTypeComparisonRow}>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.torneio.p1}</Text>
                <View style={[styles.statTypeBadge, { backgroundColor: "#10B981" }]}>
                  <Text style={styles.statTypeLabel}>Torneios</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.torneio.p2}</Text>
              </View>
              <View style={styles.statCardDivider} />

              {/* Rankings */}
              <View style={styles.statTypeComparisonRow}>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.ranking.p1}</Text>
                <View style={[styles.statTypeBadge, { backgroundColor: "#880E70" }]}>
                  <Text style={styles.statTypeLabel}>Rankings</Text>
                </View>
                <Text style={styles.statTypeValue}>{stats.partidasPorTipo.ranking.p2}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* HISTÓRICO DE PARTIDAS */}
        {matches.length > 0 && (
          <View style={styles.matchesSection}>
            <Text style={styles.matchesSectionTitle}>Últimas Partidas</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.matchesScrollContent}
            >
              {matches.map((match) => (
                <View key={match.id} style={styles.matchCardWrapper}>
                  <MatchCard
                    match={match}
                    userId={typeof player1 === 'string' ? player1 : player1?.[0]}
                    showActions={false}
                    showShareButton={false}
                    showHeadToHead={false}
                    playerAvatars={playerAvatars}
                  />
                </View>
              ))}
            </ScrollView>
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
  largePlayerName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 4,
    marginTop: 12,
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
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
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
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  statCardTitle: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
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
  // ✅ NOVO: Estilos para comparação de tipos de partida
  statTypeComparisonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  statTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statTypeLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFF",
  },
  statTypeValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    minWidth: 30,
    textAlign: "center",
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  matchTypeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  matchDate: {
    fontSize: 12,
    color: "#999",
  },
  matchContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  matchPlayer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  matchPlayerName: {
    flex: 1,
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
  // ✅ NOVO: Estilos para os novos match cards (do atleta/[id].tsx)
  matchCardNew: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    position: "relative",
  },
  badgeContainer: {
    position: "absolute",
    top: 12,
    left: 12,
    zIndex: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  typeBadgeNew: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 24,
  },
  typeBadgeTextNew: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  scoreContainerNew: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#ffffff",
    marginTop: 36,
  },
  scoreRowNew: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  playerNameContainerNew: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  playerNameVencedorNew: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  playerNameNew: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
  },
  scoreBoxesNew: {
    flexDirection: "row",
    gap: 6,
  },
  scoreBoxNew: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  scoreBoxVencedorNew: {
    backgroundColor: "#C4B5FD",
    borderColor: "#A78BFA",
  },
  scoreBoxPerdedorNew: {
    backgroundColor: "#ffffff",
  },
  scoreTextNew: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
  },
  dividerNew: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 2,
  },
  matchDateContainerNew: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#ffffff",
  },
  matchDateTextNew: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  headToHeadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#efedf8",
    paddingVertical: 10,
    borderRadius: 20,
    marginVertical: 12,
  },
  headToHeadText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  infoContainer: {
    flexDirection: "row",
    gap: 12,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoTexto: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  infoContainerBottom: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 12,
  },
  // Estilos da seção de matches (igual ao profile)
  matchesSection: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  matchesSectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 16,
    textAlign: "center",
  },
  matchesScrollContent: {
    paddingRight: 16,
    gap: 12,
  },
  matchCardWrapper: {
    width: 310,
  },
});
