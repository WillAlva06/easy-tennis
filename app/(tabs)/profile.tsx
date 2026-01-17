// app/(tabs)/profile.tsx
// Design baseado na imagem fornecida pelo usuário
// COM BLOQUEIOS PREMIUM IMPLEMENTADOS
// ✅ CORREÇÃO: Adicionado useFocusEffect para recarregar cidade/estado

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Platform,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { usePlano } from "@/hooks/usePlano";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useCallback } from "react";
import { useElo } from "@/hooks/useElo";
import EloBadge from "@/components/EloBadge";
import EloInfoModal from "@/components/EloInfoModal";
import { getCategoriaByElo } from "@/utils/eloCategory";

const { width } = Dimensions.get("window");

interface ProfileData {
  id: string;
  name: string;
  username: string;
  cidade: string;
  estado: string;
  categoria: string;
  category?: string;
  categoria_sugerida: string | null;
  foto_url: string | null;
  xp: number;
  level: number;
  nivel?: number;
  plan: string;
}

interface Stats {
  vitorias: number;
  derrotas: number;
  total_partidas: number;
  aproveitamento: number;
  saldo_games: number;
  maior_sequencia: number;
}

interface Match {
  id: string;
  player1_id: string;
  player2_id: string;
  winner_id: string;
  player1_games: number;
  player2_games: number;
  match_date: string;
  score?: string;
  location?: string;
  match_type: string; // torneio, ranking, amistoso
  game_format: string; // melhor_de_3, melhor_de_5, etc
  player1: { name: string };
  player2: { name: string };
}

export default function ProfileScreen() {
  const { user } = useAuth();
  const { isPremium } = usePlano();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [planoAtual, setPlanoAtual] = useState("free");
  const [filtroStats, setFiltroStats] = useState<"todos" | "torneio" | "amistoso" | "ranking">("todos");
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showEloModal, setShowEloModal] = useState(false);
  const { eloData, loading: eloLoading } = useElo(user?.id);

  // ✅ CORREÇÃO: Usar useFocusEffect para recarregar quando a tela ganhar foco
  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [])
  );

  // Funções auxiliares para cards de partidas
  function getTipoBadgeColor(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "#0b7c98ff";
      case "ranking":
        return "#880e70ff";
      default:
        return "#6341eeff";
    }
  }

  function getTipoLabel(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "Torneio";
      case "ranking":
        return "Ranking";
      default:
        return "Amistoso";
    }
  }

  function getTipoIcon(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "medal";
      case "ranking":
        return "podium";
      default:
        return "tennisball";
    }
  }

  useEffect(() => {
    if (profile) {
      calcularEstatisticas();
    }
  }, [filtroStats]);
  async function calcularEstatisticas() {
    if (!user?.id) return;

    try {
      // Buscar partidas confirmadas
      let query = supabase
        .from("matches")
        .select("*")
        .or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`)
        .eq("status", "confirmed");

      // Aplicar filtro por tipo
      if (filtroStats !== "todos") {
        query = query.eq("tipo", filtroStats);
      }

      const { data: matchesData } = await query;

      if (matchesData) {
        const vitorias = matchesData.filter((m: any) => m.winner_id === user.id).length;
        const derrotas = matchesData.length - vitorias;
        const total = matchesData.length;
        const aproveitamento = total > 0 ? (vitorias / total) * 100 : 0;

        // Calcular saldo de games
        let saldoGames = 0;
        matchesData.forEach((match: any) => {
          if (!match.score) return;
          
          // Score pode estar em formato: "6-4, 6-3" ou "6-4"
          const sets = match.score.split(',').map((s: string) => s.trim());
          
          sets.forEach((set: string) => {
            const games = set.split('-').map((g: string) => parseInt(g.trim()));
            if (games.length === 2 && !isNaN(games[0]) && !isNaN(games[1])) {
              // Se sou player1
              if (match.player1_id === user.id) {
                saldoGames += games[0] - games[1];
              } else {
                // Se sou player2
                saldoGames += games[1] - games[0];
              }
            }
          });
        });

        // Calcular maior sequência
        let sequenciaAtual = 0;
        let maiorSequencia = 0;
        const matchesOrdenadas = [...matchesData].sort(
          (a: any, b: any) =>
            new Date(a.match_date).getTime() - new Date(b.match_date).getTime()
        );

        matchesOrdenadas.forEach((match: any) => {
          if (match.winner_id === user.id) {
            sequenciaAtual++;
            maiorSequencia = Math.max(maiorSequencia, sequenciaAtual);
          } else {
            sequenciaAtual = 0;
          }
        });

        setStats({
          vitorias,
          derrotas,
          total_partidas: total,
          aproveitamento,
          saldo_games: saldoGames,
          maior_sequencia: maiorSequencia,
        });
      }
    } catch (err) {
    }
  }

  async function loadProfileData() {
    if (!user?.id) return;

    try {
      // Buscar perfil
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      const mappedProfile = {
        ...profileData,
        nivel: profileData.level || 1,
        xp: profileData.xp || 0,
        cidade: profileData.cidade || "",
        estado: profileData.estado || "",
        plan: profileData.plano || "Free",
        categoria: profileData.categoria || profileData.category || "",
      };
      setProfile(mappedProfile);

      // Calcular estatísticas iniciais
      await calcularEstatisticas();

      // Buscar últimas 5 partidas
      const { data: recentMatches } = await supabase
        .from("matches")
        .select(`
          *,
          player1:profiles!matches_player1_id_fkey(name),
          player2:profiles!matches_player2_id_fkey(name)
        `)
        .or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`)
        .eq("status", "confirmed")
        .order("match_date", { ascending: false })
        .limit(5);

      if (recentMatches) {
        setMatches(recentMatches as any);
      }
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  const calcularXPProximoNivel = (nivel: number) => {
    return (nivel || 1) * 100;
  };

  const calcularProgressoNivel = () => {
    if (!profile) return 0;
    const nivel = profile.nivel || 1;
    const xp = profile.xp || 0;
    
    // XP base do nível atual
    const xpNivelAtual = (nivel - 1) * 100;
    
    // XP que o usuário tem no nível atual (0-99)
    const xpNoNivel = xp - xpNivelAtual;
    
    // Progresso em porcentagem (0-100%)
    return Math.min((xpNoNivel / 100) * 100, 100);
  };

  const calcularXPRestante = () => {
    if (!profile) return 0;
    const nivel = profile.nivel || 1;
    const xp = profile.xp || 0;
    const xpNivelAtual = (nivel - 1) * 100;
    const xpNoNivel = xp - xpNivelAtual;
    return Math.max(100 - xpNoNivel, 0);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Erro ao carregar perfil</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContainer}
    >
      {/* Header Roxo */}
      <LinearGradient
        colors={["#6D4AFF", "#5A3DD9", "#4730B3"]}
        style={styles.header}
      >
        {/* Botão Configurações */}
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push("/edit-profile" as any)}
          >
            <Ionicons name="settings-outline" size={24} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => {
              Alert.alert(
                "Sair",
                "Tem certeza que deseja sair?",
                [
                  {
                    text: "Cancelar",
                    style: "cancel",
                  },
                  {
                    text: "Sair",
                    style: "destructive",
                    onPress: async () => {
                      await supabase.auth.signOut();
                      router.replace("/" as any);
                    },
                  },
                ],
                { cancelable: true }
              );
            }}
          >
            <Ionicons name="log-out-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Foto Centralizada */}
        <View style={styles.photoContainer}>
          <TouchableOpacity onPress={() => router.push(`/atleta/${profile.id}`)}>
            {profile.foto_url ? (
              <Image source={{ uri: profile.foto_url }} style={styles.photo} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="person" size={60} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
          
          {/* Badge de Plano no Canto (clicável) */}
          <TouchableOpacity 
            style={[
              styles.planBadgePhoto,
              profile.plan === 'premium' ? styles.planBadgePremium : styles.planBadgeFree,
            ]}
            onPress={() => {
              Alert.alert(
                "Plano",
                profile.plan === 'premium' 
                  ? "Você é Premium! 🌟" 
                  : "Deseja fazer upgrade para Premium?",
                profile.plan === 'premium'
                  ? [{ text: "OK" }]
                  : [
                      { text: "Agora não", style: "cancel" },
                      { text: "Fazer Upgrade", onPress: () => setShowUpgradeModal(true) },
                    ]
              );
            }}
          >
            <Text style={styles.planBadgeTextPhoto}>
              {profile.plan === 'premium' ? 'Premium' : 'Free'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Nome */}
        <TouchableOpacity onPress={() => router.push(`/atleta/${profile.id}`)}>
          <Text style={styles.name}>{profile.name}</Text>
        </TouchableOpacity>

        {/* Username */}
        <Text style={styles.username}>@{profile.username}</Text>

        {/* Localização */}
        {(profile.cidade || profile.estado) && (
          <Text style={styles.location}>
            {profile.cidade && profile.estado 
              ? `${profile.cidade} - ${profile.estado}`
              : profile.cidade || profile.estado}
          </Text>
        )}

        {/* Badge de ELO */}
        {eloData && !eloLoading && (
          <TouchableOpacity 
            style={styles.eloBadgeContainer}
            onPress={() => {
              if (isPremium) {
                setShowEloModal(true);
              } else {
                setShowUpgradeModal(true);
              }
            }}
            activeOpacity={0.7}
          >
            <EloBadge elo={eloData.elo_rating} size="large" />
            {isPremium ? (
              <Text style={styles.eloHint}>Toque para saber mais</Text>
            ) : (
              <View style={styles.eloLockHint}>
                <Ionicons name="lock-closed" size={12} color="rgba(255, 255, 255, 0.7)" />
                <Text style={styles.eloHint}>Premium</Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        {/* Categorias - Tags Brancas Lado a Lado */}
        <View style={styles.categoriesRow}>
          {/* Categoria Escolhida - SEMPRE VISÍVEL */}
          <View style={styles.categoryColumn}>
            <Text style={styles.categoryLabel}>Categoria escolhida</Text>
            <View style={styles.categoryTagWhite}>
              <Text style={styles.categoryTextPurple}>{profile.categoria}</Text>
            </View>
          </View>

          {/* Categoria Sugerida - BLOQUEADA PARA FREE */}
          <View style={styles.categoryColumn}>
            <Text style={styles.categoryLabel}>Categoria sugerida</Text>
            {isPremium ? (
              <View style={styles.categoryTagWhite}>
                <Text style={styles.categoryTextPurple}>
                  {eloData ? getCategoriaByElo(eloData.elo_rating) : (profile.categoria_sugerida || "---")}
                </Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.categoryTagLocked}
                onPress={() => setShowUpgradeModal(true)}
              >
                <Ionicons name="lock-closed" size={16} color="#6B7280" />
                <Text style={styles.categoryTextLocked}>Premium</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </LinearGradient>

      {/* Conteúdo */}
      <View style={styles.content}>
        {/* Barra de Progresso XP - SEMPRE VISÍVEL */}
        <View style={styles.xpSection}>
          <View style={styles.xpHeader}>
            <View style={styles.xpLevelBadge}>
              <Ionicons name="flash" size={16} color="#FFF" />
              <Text style={styles.xpLevelText}>Nível {profile.nivel}</Text>
            </View>
            <Text style={styles.xpText}>
              {profile.xp || 0} / {calcularXPProximoNivel(profile.nivel || 1)} XP
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${calcularProgressoNivel()}%` },
              ]}
            />
          </View>
          <Text style={styles.xpNextLevel}>
            {calcularXPRestante()} XP para o próximo nível
          </Text>
        </View>

        {/* Botão Meu QR Code - PREMIUM */}
        {isPremium ? (
          <TouchableOpacity
            style={styles.qrCodeButton}
            onPress={() => router.push('/gerar-qr' as any)}
          >
            <View style={styles.qrCodeIconContainer}>
              <Ionicons name="qr-code" size={28} color="#6D4AFF" />
            </View>
            <View style={styles.qrCodeTextContainer}>
              <Text style={styles.qrCodeTitle}>🎫 Meu QR Code</Text>
              <Text style={styles.qrCodeSubtitle}>Mostre para ganhar XP</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.qrCodeButtonLocked}
            onPress={() => setShowUpgradeModal(true)}
          >
            <View style={styles.qrCodeIconContainer}>
              <Ionicons name="qr-code-outline" size={28} color="#9CA3AF" />
            </View>
            <View style={styles.qrCodeTextContainer}>
              <Text style={styles.qrCodeTitleLocked}>🎫 Meu QR Code</Text>
              <Text style={styles.qrCodeSubtitleLocked}>Recurso Premium</Text>
            </View>
            <View style={styles.lockBadge}>
              <Ionicons name="lock-closed" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        )}

        {/* Estatísticas - BLOQUEADA PARA FREE */}
        {isPremium ? (
          stats && (
            <>
              <Text style={styles.sectionTitle}>Estatísticas</Text>
              
              {/* Filtros de Estatísticas */}
              <View style={styles.filterStatsContainer}>
                <TouchableOpacity
                  style={[
                    styles.filterStatsButton,
                    filtroStats === "todos" && styles.filterStatsButtonActive,
                  ]}
                  onPress={() => setFiltroStats("todos")}
                >
                  <Text
                    style={[
                      styles.filterStatsText,
                      filtroStats === "todos" && styles.filterStatsTextActive,
                    ]}
                  >
                    Todos
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterStatsButton,
                    filtroStats === "torneio" && styles.filterStatsButtonActive,
                  ]}
                  onPress={() => setFiltroStats("torneio")}
                >
                  <Text
                    style={[
                      styles.filterStatsText,
                      filtroStats === "torneio" && styles.filterStatsTextActive,
                    ]}
                  >
                    Torneio
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterStatsButton,
                    filtroStats === "amistoso" && styles.filterStatsButtonActive,
                  ]}
                  onPress={() => setFiltroStats("amistoso")}
                >
                  <Text
                    style={[
                      styles.filterStatsText,
                      filtroStats === "amistoso" && styles.filterStatsTextActive,
                    ]}
                  >
                    Amistoso
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterStatsButton,
                    filtroStats === "ranking" && styles.filterStatsButtonActive,
                  ]}
                  onPress={() => setFiltroStats("ranking")}
                >
                  <Text
                    style={[
                      styles.filterStatsText,
                      filtroStats === "ranking" && styles.filterStatsTextActive,
                    ]}
                  >
                    Ranking
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Cards de Estatísticas - 2 linhas x 3 cards */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Ionicons name="trophy" size={24} color="#6D4AFF" />
                  <Text style={styles.statValue}>{stats.vitorias}</Text>
                  <Text style={styles.statLabel}>Vitórias</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="close-circle" size={24} color="#EF4444" />
                  <Text style={styles.statValue}>{stats.derrotas}</Text>
                  <Text style={styles.statLabel}>Derrotas</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="tennisball" size={24} color="#10B981" />
                  <Text style={styles.statValue}>{stats.total_partidas}</Text>
                  <Text style={styles.statLabel}>Total</Text>
                </View>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Ionicons name="analytics" size={24} color="#F59E0B" />
                  <Text style={styles.statValue}>{stats.aproveitamento.toFixed(0)}%</Text>
                  <Text style={styles.statLabel}>Aproveitamento</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="bar-chart" size={24} color="#8B5CF6" />
                  <Text style={styles.statValue}>{stats.saldo_games > 0 ? '+' : ''}{stats.saldo_games}</Text>
                  <Text style={styles.statLabel}>Saldo Games</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="flame" size={24} color="#EF4444" />
                  <Text style={styles.statValue}>{stats.maior_sequencia}</Text>
                  <Text style={styles.statLabel}>Sequência</Text>
                </View>
              </View>
            </>
          )
        ) : (
          <TouchableOpacity 
            style={styles.premiumBanner}
            onPress={() => setShowUpgradeModal(true)}
          >
            <View style={styles.premiumBannerContent}>
              <Ionicons name="lock-closed" size={32} color="#6D4AFF" />
              <View style={styles.premiumBannerText}>
                <Text style={styles.premiumBannerTitle}>Estatísticas Premium</Text>
                <Text style={styles.premiumBannerDescription}>
                  Veja suas vitórias, derrotas, aproveitamento e muito mais
                </Text>
              </View>
            </View>
            <View style={styles.premiumBannerButton}>
              <Text style={styles.premiumBannerButtonText}>Desbloquear</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        )}

        {/* Conquistas - BLOQUEADA PARA FREE */}
        {isPremium ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Conquistas</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {/* Primeira Vitória - Apenas se tiver pelo menos 1 vitória */}
              {stats && stats.vitorias >= 1 && (
                <View style={styles.badgeCard}>
                  <Ionicons name="medal" size={40} color="#FFD700" />
                  <Text style={styles.badgeName}>Primeira Vitória</Text>
                </View>
              )}
              
              {/* Sequência de 5 - Apenas se tiver sequência >= 5 */}
              {stats && stats.maior_sequencia >= 5 && (
                <View style={styles.badgeCard}>
                  <Ionicons name="flame" size={40} color="#FF4444" />
                  <Text style={styles.badgeName}>Sequência de 5</Text>
                </View>
              )}
              
              {/* 10 Partidas - Apenas se tiver pelo menos 10 partidas */}
              {stats && stats.total_partidas >= 10 && (
                <View style={styles.badgeCard}>
                  <Ionicons name="trophy" size={40} color="#6D4AFF" />
                  <Text style={styles.badgeName}>10 Partidas</Text>
                </View>
              )}
              
              {/* Mensagem se não tiver nenhuma conquista */}
              {stats && stats.vitorias === 0 && stats.maior_sequencia === 0 && stats.total_partidas === 0 && (
                <View style={styles.badgeCardEmpty}>
                  <Ionicons name="trophy-outline" size={40} color="#999" />
                  <Text style={styles.badgeNameEmpty}>Continue jogando para desbloquear conquistas!</Text>
                </View>
              )}
            </ScrollView>
          </View>
        ) : (
          <TouchableOpacity 
            style={styles.premiumBanner}
            onPress={() => setShowUpgradeModal(true)}
          >
            <View style={styles.premiumBannerContent}>
              <Ionicons name="trophy" size={32} color="#6D4AFF" />
              <View style={styles.premiumBannerText}>
                <Text style={styles.premiumBannerTitle}>Conquistas Premium</Text>
                <Text style={styles.premiumBannerDescription}>
                  Desbloqueie medalhas e troféus especiais
                </Text>
              </View>
            </View>
            <View style={styles.premiumBannerButton}>
              <Text style={styles.premiumBannerButtonText}>Desbloquear</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        )}

        {/* Histórico de Partidas - BLOQUEADO PARA FREE */}
        {isPremium ? (
          matches.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Últimas Partidas</Text>
              {matches.map((match) => {
                const isWinner = match.winner_id === user?.id;
                const isPlayer1 = match.player1_id === user?.id;
                const opponentName = isPlayer1 
                  ? match.player2?.name || "Adversário"
                  : match.player1?.name || "Adversário";
                const score = match.score || (isPlayer1
                  ? `${match.player1_games || 0}-${match.player2_games || 0}`
                  : `${match.player2_games || 0}-${match.player1_games || 0}`);
                
                const matchDate = new Date(match.match_date);
                const now = new Date();
                const diffDays = Math.floor((now.getTime() - matchDate.getTime()) / (1000 * 60 * 60 * 24));
                const dateText = diffDays === 0 ? "Hoje" : diffDays === 1 ? "Ontem" : `Há ${diffDays} dias`;

                const vencedorNome = isWinner ? "Você" : opponentName;
                const perdedorNome = isWinner ? opponentName : "Você";
                const vencedorId = match.winner_id;
                const perdedorId = isPlayer1 ? match.player2_id : match.player1_id;
                const placarExibido = score;

                return (
                  <View key={match.id} style={styles.matchCard}>
                    {/* Header: Badge de Tipo */}
                    <View style={styles.cardHeader}>
                      <View
                        style={[
                          styles.tipoBadge,
                          { backgroundColor: getTipoBadgeColor(match.match_type || "amistoso") },
                        ]}
                      >
                        <Ionicons
                          name={getTipoIcon(match.match_type || "amistoso") as any}
                          size={10}
                          color="#FFF"
                        />
                        <Text style={styles.tipoBadgeTexto}>
                          {getTipoLabel(match.match_type || "amistoso")}
                        </Text>
                      </View>
                    </View>

                    {/* Frase Principal */}
                    <View style={styles.fraseContainer}>
                      <Text style={styles.nomeVencedor}>{vencedorNome}</Text>
                      <Text style={styles.textoVenceu}> venceu </Text>
                      <Text style={styles.nomePerdedor}>{perdedorNome}</Text>
                      <Text style={styles.textoPor}> por </Text>
                      <Text style={styles.placar}>{placarExibido}</Text>
                    </View>

                    {/* Botão Head-to-Head */}
                    <TouchableOpacity
                      style={styles.headToHeadButton}
                      onPress={() => {
                        router.push(
                          `/head-to-head?player1=${match.player1_id}&player2=${match.player2_id}` as any
                        );
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="stats-chart" size={14} color="#6D4AFF" />
                      <Text style={styles.headToHeadText}>Ver confronto direto</Text>
                    </TouchableOpacity>

                    {/* Informações Adicionais */}
                    <View style={styles.infoContainer}>
                      <View style={styles.infoItem}>
                        <Ionicons name="calendar-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.infoTexto}>{dateText}</Text>
                      </View>
                      {match.location && (
                        <View style={styles.infoItem}>
                          <Ionicons name="location-outline" size={12} color="#9CA3AF" />
                          <Text style={styles.infoTexto}>{match.location}</Text>
                        </View>
                      )}
                      <View style={styles.infoItem}>
                        <Ionicons name="tennisball-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.infoTexto}>
                          {(match.game_format || "melhor_de_3")
                            .replace("melhor_de_3", "Melhor de 3 sets")
                            .replace("melhor_de_5", "Melhor de 5 sets")
                            .replace("melhor_de_1", "Melhor de 1 set")
                            .replace("set_unico", "Set único")}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : (
          <TouchableOpacity 
            style={styles.premiumBanner}
            onPress={() => setShowUpgradeModal(true)}
          >
            <View style={styles.premiumBannerContent}>
              <Ionicons name="time" size={32} color="#6D4AFF" />
              <View style={styles.premiumBannerText}>
                <Text style={styles.premiumBannerTitle}>Histórico Premium</Text>
                <Text style={styles.premiumBannerDescription}>
                  Acesse o histórico completo de suas partidas
                </Text>
              </View>
            </View>
            <View style={styles.premiumBannerButton}>
              <Text style={styles.premiumBannerButtonText}>Desbloquear</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </View>

      {/* Modal de Upgrade */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Recursos Premium do Perfil"
      />

      {/* Modal de Informação do ELO */}
      <EloInfoModal
        visible={showEloModal}
        onClose={() => setShowEloModal(false)}
        currentElo={eloData?.elo_rating}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  scrollContainer: {
    flexGrow: 1,
  },
  header: {
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerButtons: {
    position: "absolute",
    top: Platform.OS === "ios" ? 60 : 40,
    right: 20,
    flexDirection: "row",
    gap: 12,
    zIndex: 10,
  },
  headerButton: {
    padding: 4,
  },
  photoContainer: {
    marginBottom: 40,
    position: "relative",
    alignItems: "center",
  },
  photo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#FFF",
  },
  photoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#FFF",
  },

  name: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    marginBottom: 4,
  },
  planBadgePhoto: {
    position: "absolute",
    bottom: -35,
    alignSelf: "center",
    backgroundColor: "rgba(121, 126, 135, 1)",
    paddingVertical: 3,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFF",
  },
  planBadgeTextPhoto: {
    fontSize: 10,
    fontWeight: "700",
    color: "#ffd700",
  },
  planBadgePremium: {
    backgroundColor: "#5736dcff",
  },
  planBadgePro: {
    backgroundColor: "rgba(109, 74, 255, 0.95)",
  },
  planBadgeTextPremium: {
    color: "#000",
  },
  planBadgeTextPro: {
    color: "#FFF",
  },
  username: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 6,
  },
  eloBadgeContainer: {
    alignItems: "center",
    marginBottom: 12,
  },
  eloHint: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 6,
    fontWeight: "500",
  },
  eloLockHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  location: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 24,
  },
  categoriesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: 16,
  },
  categoryColumn: {
    flex: 1,
    alignItems: "center",
  },
  categoryLabel: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 8,
    fontWeight: "600",
  },
  categoryTagWhite: {
    backgroundColor: "#FFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: "#d8d8d8ff",
    minWidth: 140,
    alignItems: "center",
  },
  categoryTextPurple: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  categoryTagLocked: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.5)",
    minWidth: 140,
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
  },
  categoryTextLocked: {
    fontSize: 14,
    fontWeight: "700",
    color: "rgba(255, 255, 255, 0.9)",
  },
  content: {
    padding: 20,
  },
  xpSection: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  xpHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  xpLevelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#6D4AFF",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  xpLevelText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  xpText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#6D4AFF",
    borderRadius: 4,
  },
  xpNextLevel: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
  },
  statLabel: {
    fontSize: 10,
    color: "#6B7280",
    marginTop: 4,
    fontWeight: "600",
    textAlign: "center",
  },
  section: {
    marginTop: 8,
    marginBottom: 20,
  },
  badgeCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    marginRight: 12,
    width: 120,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  badgeName: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
    fontWeight: "600",
  },
  badgeCardEmpty: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    marginRight: 12,
    width: 200,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  badgeNameEmpty: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
    fontWeight: "500",
  },
  matchCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  tipoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tipoBadgeTexto: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  headToHeadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 20,
  },
  headToHeadText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  fraseContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 12,
  },
  nomeVencedor: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  textoVenceu: {
    fontSize: 15,
    color: "#6B7280",
  },
  nomePerdedor: {
    fontSize: 16,
    fontWeight: "600",
    color: "#494a4dff",
  },
  textoPor: {
    fontSize: 15,
    color: "#6B7280",
  },
  placar: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  infoContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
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
  filterStatsContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  filterStatsButton: {
    flex: 1,
    minWidth: 70,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  filterStatsButtonActive: {
    backgroundColor: "#6D4AFF",
  },
  filterStatsText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  filterStatsTextActive: {
    color: "#FFF",
  },
  planBadgeFree: {
    backgroundColor: '#5736dcff',
  },
  
  // ESTILOS DO BANNER PREMIUM
  premiumBanner: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  premiumBannerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  premiumBannerText: {
    flex: 1,
  },
  premiumBannerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  premiumBannerDescription: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  premiumBannerButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  premiumBannerButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  
  // ESTILOS DO BOTÃO QR CODE
  qrCodeButton: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  qrCodeButtonLocked: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  qrCodeIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  qrCodeTextContainer: {
    flex: 1,
  },
  qrCodeTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 2,
  },
  qrCodeSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
  qrCodeTitleLocked: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9CA3AF",
    marginBottom: 2,
  },
  qrCodeSubtitleLocked: {
    fontSize: 13,
    color: "#D1D5DB",
  },
  lockBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#9CA3AF",
    justifyContent: "center",
    alignItems: "center",
  },
});
