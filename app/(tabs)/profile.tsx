// app/(tabs)/profile.tsx
// Design baseado na imagem fornecida pelo usuário
// COM BLOQUEIOS PREMIUM IMPLEMENTADOS
// ✅ CORREÇÃO: Adicionado useFocusEffect para recarregar cidade/estado

import React, { useEffect, useState, useRef } from "react";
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
import MatchCard from '@/components/MatchCard';
import { FlatList } from "react-native";
import ConquistasModal from "@/components/ConquistasModal";

const { width } = Dimensions.get("window");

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
  plan_type?: string;
  elo_duplas?: number;
  elo_rating?: number;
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
  const [conquistas, setConquistas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [planoAtual, setPlanoAtual] = useState("free");
  const [filtroStats, setFiltroStats] = useState<"todos" | "torneio" | "amistoso" | "ranking">("todos");
  const [tipoJogo, setTipoJogo] = useState<'simples' | 'duplas'>('simples');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showEloModal, setShowEloModal] = useState(false);
  const [showEloDuplasModal, setShowEloDuplasModal] = useState(false);
  const [seguidores, setSeguidores] = useState(0);
  const [seguindo, setSeguindo] = useState(0);
  const [playerAvatars, setPlayerAvatars] = useState<{ [key: string]: string | null }>({});
  const [conquistasIndex, setConquistasIndex] = useState(0);
  const [partidasIndex, setPartidasIndex] = useState(0);
  const [showConquistasModal, setShowConquistasModal] = useState(false);
  const conquistasRef = useRef<FlatList>(null);
  const partidasRef = useRef<FlatList>(null);
  const { eloData, loading: eloLoading } = useElo(user?.id);

  // ✅ FUNÇÃO: Buscar foto de um jogador
  async function fetchPlayerAvatar(playerId: string) {
    if (playerAvatars[playerId] !== undefined) return;
    try {
      const { data } = await supabase
        .from("profiles")
        .select("foto_url")
        .eq("id", playerId)
        .single();
      setPlayerAvatars(prev => ({ ...prev, [playerId]: data?.foto_url || null }));
    } catch (err) {
      setPlayerAvatars(prev => ({ ...prev, [playerId]: null }));
    }
  }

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
                borderWidth: 4,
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
            borderWidth: 4,
            borderColor: "#FFF",
          }}
        />
      );
    }

    // Placeholder padrão
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "#F5F5F5",
          justifyContent: "center",
          alignItems: "center",
          borderWidth: 4,
          borderColor: "#FFF",
        }}
      >
        <Ionicons name="person" size={size * 0.5} color="#999" />
      </View>
    );
  }

  // ✅ CORREÇÃO: Verificar user no useEffect ao invés de durante render
  useEffect(() => {
    if (!user) {
      router.replace("/auth/login");
    }
  }, [user]);

  // ✅ CORREÇÃO: Usar useFocusEffect para recarregar quando a tela ganhar foco
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadProfileData();
        loadSeguidores();
      }
    }, [user])
  );

  async function loadSeguidores() {
    try {
      if (!user?.id) return;

      const { data: followersData } = await supabase
        .from("followers")
        .select("*")
        .eq("following_id", user.id);

      setSeguidores(followersData?.length || 0);

      const { data: followingData } = await supabase
        .from("followers")
        .select("*")
        .eq("follower_id", user.id);

      setSeguindo(followingData?.length || 0);
    } catch (err) {
      console.error("Erro ao carregar seguidores:", err);
    }
  }

  // ✅ NOVAS FUNÇÕES: Navegar para lista de seguidores/seguindo
  function handleFollowersClick() {
    router.push(`/atleta/${user?.id}/seguidores?type=seguidores` as any);
  }

  function handleFollowingClick() {
    router.push(`/atleta/${user?.id}/seguidores?type=seguindo` as any);
  }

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
  }, [filtroStats, tipoJogo]);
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
      
      // ✅ Filtrar por modalidade (simples/duplas)
      query = query.eq("modalidade", tipoJogo);

      const { data: matchesData } = await query;

      if (matchesData) {
        // ✅ CORRIGIDO: Contar vitórias em duplas (como parceiro)
        const vitorias = matchesData.filter((m: any) => {
          // Vitória direta (sou o winner)
          if (m.winner_id === user.id) return true;
          
          // Vitória em duplas (sou parceiro do winner)
          if (m.modalidade === 'duplas' && m.parceiro_id === user.id && m.winner_id === m.player1_id) {
            return true;
          }
          
          return false;
        }).length;
        const derrotas = matchesData.length - vitorias;
        const total = matchesData.length;
        const aproveitamento = total > 0 ? (vitorias / total) * 100 : 0;

        // ✅ CORREÇÃO: Calcular saldo de games SEM contar tiebreak
        let saldoGames = 0;
        matchesData.forEach((match: any) => {
          if (!match.score) return;
          
          // Score pode estar em formato: "6-4, 6-3" ou "6-4" ou "7-6 (2-10)"
          const sets = match.score.split(',').map((s: string) => s.trim());
          
          sets.forEach((set: string) => {
            // ✅ NOVO: Remover tiebreak
            const setLimpo = set.replace(/\s*\(\d+-\d+\)/g, '').trim();
            
            const games = setLimpo.split('-').map((g: string) => parseInt(g.trim()));
            if (games.length === 2 && !isNaN(games[0]) && !isNaN(games[1])) {
              // ✅ CORRIGIDO: Se sou player1 OU parceiro (duplas)
              if (match.player1_id === user.id || (match.modalidade === 'duplas' && match.parceiro_id === user.id)) {
                saldoGames += games[0] - games[1];
              } else {
                // Se sou player2 OU jogador3 (duplas)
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
          // ✅ CORRIGIDO: Verificar vitória em duplas também
          const venceu = match.winner_id === user.id || 
                         (match.modalidade === 'duplas' && match.parceiro_id === user.id && match.winner_id === match.player1_id);
          
          if (venceu) {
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
        plan: profileData.plan_type || "Free",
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
        
        // Buscar avatares de todos os jogadores
        const avatarMap: { [key: string]: string | null } = {};
        for (const match of recentMatches) {
          // Player 1
          if (!avatarMap[match.player1_id]) {
            try {
              const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.player1_id).single();
              avatarMap[match.player1_id] = data?.foto_url || null;
            } catch {
              avatarMap[match.player1_id] = null;
            }
          }
          // Player 2
          if (!avatarMap[match.player2_id]) {
            try {
              const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.player2_id).single();
              avatarMap[match.player2_id] = data?.foto_url || null;
            } catch {
              avatarMap[match.player2_id] = null;
            }
          }
          // Parceiro (duplas)
          if (match.parceiro_id && !avatarMap[match.parceiro_id]) {
            try {
              const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.parceiro_id).single();
              avatarMap[match.parceiro_id] = data?.foto_url || null;
            } catch {
              avatarMap[match.parceiro_id] = null;
            }
          }
          // Jogador 3 (duplas)
          if (match.jogador3_id && !avatarMap[match.jogador3_id]) {
            try {
              const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.jogador3_id).single();
              avatarMap[match.jogador3_id] = data?.foto_url || null;
            } catch {
              avatarMap[match.jogador3_id] = null;
            }
          }
        }
        setPlayerAvatars(avatarMap);
      }

      // Buscar conquistas reais do banco
      const { data: userBadges } = await supabase
        .from("user_badges")
        .select(`
          earned_at,
          badges (
            name,
            description,
            icon,
            xp_required
          )
        `)
        .eq("user_id", user.id)
        .order("earned_at", { ascending: false });

      if (userBadges) {
        const conquistasFormatadas = userBadges.map((ub: any) => ({
          icone: ub.badges.icon || "trophy",
          titulo: ub.badges.name,
          descricao: ub.badges.description,
          xp: ub.badges.xp_required,
          data: new Date(ub.earned_at).toLocaleDateString('pt-BR')
        }));
        setConquistas(conquistasFormatadas);
      } else {
        setConquistas([]);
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
            {renderAvatar(profile.foto_url, 120)}
          </TouchableOpacity>
          
          {/* Badge de Plano no Canto (clicável) */}
          <TouchableOpacity 
            style={[
              styles.planBadgePhoto,
              profile.plan_type === 'premium' ? styles.planBadgePremium : styles.planBadgeFree,
            ]}
            onPress={() => {
              Alert.alert(
                "Plano",
                profile.plan_type === 'premium' 
                  ? "Você é Premium! 🌟" 
                  : "Deseja fazer upgrade para Premium?",
                profile.plan_type === 'premium'
                  ? [{ text: "OK" }]
                  : [
                      { text: "Agora não", style: "cancel" },
                      { text: "Fazer Upgrade", onPress: () => setShowUpgradeModal(true) },
                    ]
              );
            }}
          >
            <Text style={styles.planBadgeTextPhoto}>
              {profile.plan_type === 'premium' ? 'Premium' : 'Free'}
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
              ? `${profile.cidade}, ${profile.estado}`
              : profile.cidade || profile.estado}
          </Text>
        )}

        {/* ✅ Seguidores, Seguindo e Resultados */}
        <View
          style={styles.followersContainer}
        >
          <TouchableOpacity
            style={styles.followerItem}
            onPress={handleFollowersClick}
            activeOpacity={0.7}
          >
            <Text style={styles.followerNumber}>{seguidores}</Text>
            <Text style={styles.followerLabel}>seguidores</Text>
          </TouchableOpacity>
          
          <View style={styles.followerDivider} />
          
          <TouchableOpacity
            style={styles.followerItem}
            onPress={handleFollowingClick}
            activeOpacity={0.7}
          >
            <Text style={styles.followerNumber}>{seguindo}</Text>
            <Text style={styles.followerLabel}>seguindo</Text>
          </TouchableOpacity>

          <View style={styles.followerDivider} />

          <TouchableOpacity
            style={styles.followerItem}
            activeOpacity={0.7}
          >
            <Text style={styles.followerNumber}>{stats?.total_partidas || 0}</Text>
            <Text style={styles.followerLabel}>resultados</Text>
          </TouchableOpacity>
        </View>

      </LinearGradient>

      {/* Card ELO unificado - fora do header */}
      {profile && (
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
          <TouchableOpacity
            style={[styles.eloContainerGrid, { paddingVertical: 20, paddingHorizontal: 16 }]}
            onPress={() => {
              if (isPremium) {
                setShowEloModal(true);
              } else {
                setShowUpgradeModal(true);
              }
            }}
            activeOpacity={0.7}
          >
            {/* Linha dos ELOs */}
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {/* ELO Simples */}
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Ionicons name="person" size={28} color="#6D4AFF" style={{ marginBottom: 8 }} />
                <Text style={{ fontSize: 28, fontWeight: '700', color: '#6D4AFF', lineHeight: 32 }}>
                  {profile.elo_rating || eloData?.elo_rating || 1000}
                </Text>
                <Text style={{ fontSize: 12, color: '#888', marginTop: 2 }}>ELO Simples</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1F2937', marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
                  {getCategoriaByElo(profile.elo_rating || eloData?.elo_rating || 1000)}
                </Text>
                <Text style={{ fontSize: 10, color: '#999', marginTop: 1 }}>sugerida</Text>
              </View>

              {/* Divisor vertical */}
              <View style={{ width: 1, height: 80, backgroundColor: '#EBEBEB', marginHorizontal: 8 }} />

              {/* ELO Duplas */}
              <View style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                  <Ionicons name="person" size={24} color="#6D4AFF" style={{ marginRight: -6 }} />
                  <Ionicons name="person" size={24} color="#6D4AFF" />
                </View>
                <Text style={{ fontSize: 28, fontWeight: '700', color: '#6D4AFF', lineHeight: 32 }}>
                  {profile.elo_duplas || eloData?.elo_duplas || 1000}
                </Text>
                <Text style={{ fontSize: 12, color: '#888', marginTop: 2 }}>ELO Duplas</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1F2937', marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
                  {getCategoriaByElo(profile.elo_duplas || eloData?.elo_duplas || 1000)}
                </Text>
                <Text style={{ fontSize: 10, color: '#999', marginTop: 1 }}>sugerida</Text>
              </View>
            </View>

            {/* Texto de dica centralizado na base */}
            <Text style={{ fontSize: 11, color: '#999', textAlign: 'center', marginTop: 12 }}>
              Toque para ver mais
            </Text>
          </TouchableOpacity>
        </View>
      )}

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

        {/* CONQUISTAS - CARD ÚNICO COM PREVIEW + MODAL */}
        {conquistas.length > 0 && (
          <View style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Conquistas</Text>
            {conquistas.length > 6 && (
              <TouchableOpacity style={{ position: "absolute", top: 18, right: 18 }} onPress={() => setShowConquistasModal(true)}>
                <Text style={{ fontSize: 13, color: "#6D4AFF", fontWeight: "600" }}>
                  Ver todas ({conquistas.length})
                </Text>
              </TouchableOpacity>
            )}

            {/* Preview: primeiras 6 conquistas em grid 3x2 */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", rowGap: 16 }}>
              {conquistas.slice(0, 6).map((item: any, index: number) => (
                <TouchableOpacity
                  key={index}
                  style={{ width: "30%", alignItems: "center" }}
                  onPress={conquistas.length > 6 ? () => setShowConquistasModal(true) : undefined}
                >
                  <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#F5F0FF", borderWidth: 1, borderColor: "#E5E7EB", justifyContent: "center", alignItems: "center", overflow: "visible" }}>
                    <Ionicons name={item.icone as any} size={30} color="#6D4AFF" />
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: "#374151", textAlign: "center", marginTop: 4 }} numberOfLines={2}>
                    {item.titulo}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {conquistas.length > 6 && (
              <TouchableOpacity style={{ marginTop: 12, alignItems: "center" }} onPress={() => setShowConquistasModal(true)}>
                <Text style={{ fontSize: 13, color: "#6D4AFF", fontWeight: "600" }}>
                  + {conquistas.length - 6} mais conquistas
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Modal completo de conquistas */}
        <ConquistasModal
          visible={showConquistasModal}
          onClose={() => setShowConquistasModal(false)}
          conquistas={conquistas}
          nomeJogador={profile?.name}
        />

        {/* ESTATÍSTICAS - CARD ÚNICO COM LAYOUT AJUSTADO */}
        {isPremium ? (
          stats && (
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Estatísticas</Text>
              
              {/* ✅ SIMPLES/DUPLAS CENTRALIZADOS */}
              <View style={styles.sectionHeaderContainer}>
                <View style={styles.tipoJogoContainer}>
                  <TouchableOpacity
                    style={[
                      styles.tipoJogoButton,
                      tipoJogo === 'simples' && styles.tipoJogoButtonActive,
                    ]}
                    onPress={() => setTipoJogo('simples')}
                  >
                    <Text
                      style={[
                        styles.tipoJogoText,
                        tipoJogo === 'simples' && styles.tipoJogoTextActive,
                      ]}
                    >
                      Simples
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.tipoJogoButton,
                      tipoJogo === 'duplas' && styles.tipoJogoButtonActive,
                    ]}
                    onPress={() => setTipoJogo('duplas')}
                  >
                    <Text
                      style={[
                        styles.tipoJogoText,
                        tipoJogo === 'duplas' && styles.tipoJogoTextActive,
                      ]}
                    >
                      Duplas
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* ✅ FILTROS CENTRALIZADOS */}
              <View style={styles.filterContainer}>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    filtroStats === "todos" && styles.filterButtonActive,
                  ]}
                  onPress={() => setFiltroStats("todos")}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      filtroStats === "todos" && styles.filterButtonTextActive,
                    ]}
                  >
                    Todos
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    filtroStats === "torneio" && styles.filterButtonActive,
                  ]}
                  onPress={() => setFiltroStats("torneio")}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      filtroStats === "torneio" && styles.filterButtonTextActive,
                    ]}
                  >
                    Torneios
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    filtroStats === "amistoso" && styles.filterButtonActive,
                  ]}
                  onPress={() => setFiltroStats("amistoso")}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      filtroStats === "amistoso" && styles.filterButtonTextActive,
                    ]}
                  >
                    Amistosos
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    filtroStats === "ranking" && styles.filterButtonActive,
                  ]}
                  onPress={() => setFiltroStats("ranking")}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      filtroStats === "ranking" && styles.filterButtonTextActive,
                    ]}
                  >
                    Rankings
                  </Text>
                </TouchableOpacity>
              </View>

              {/* ✅ CARDS INTERNOS MAIORES */}
              <View style={styles.statsContainer}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.vitorias}</Text>
                  <Text style={styles.statLabel}>Vitórias</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.derrotas}</Text>
                  <Text style={styles.statLabel}>Derrotas</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.total_partidas}</Text>
                  <Text style={styles.statLabel}>Total</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.aproveitamento.toFixed(1)}%</Text>
                  <Text style={styles.statLabel}>Aproveitamento</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.saldo_games > 0 ? '+' : ''}{stats.saldo_games}</Text>
                  <Text style={styles.statLabel}>Saldo de games</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.maior_sequencia}</Text>
                  <Text style={styles.statLabel}>Maior sequência de vitórias</Text>
                </View>
              </View>
            </View>
          )
        ) : (
          <TouchableOpacity 
            style={styles.premiumBanner}
            onPress={() => setShowUpgradeModal(true)}
          >
            <View style={styles.premiumBannerContent}>
              <Ionicons name="stats-chart" size={32} color="#6D4AFF" />
              <View style={styles.premiumBannerText}>
                <Text style={styles.premiumBannerTitle}>Estatísticas Premium</Text>
                <Text style={styles.premiumBannerDescription}>
                  Acesse suas estatísticas detalhadas e acompanhe seu progresso
                </Text>
              </View>
            </View>
            <View style={styles.premiumBannerAction}>
              <Text style={styles.premiumBannerActionText}>Fazer Upgrade</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        )}

        {/* ÚLTIMAS PARTIDAS - CARD ÚNICO COM CARROSSEL */}
        {isPremium ? (
          matches.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Últimas Partidas</Text>
              <FlatList
                ref={partidasRef}
                data={matches}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(event) => {
                  const index = Math.round(event.nativeEvent.contentOffset.x / (width - 80));
                  setPartidasIndex(index);
                }}
                renderItem={({ item }) => (
                  <View style={{ width: width - 80, marginRight: 0 }}>
                    <MatchCard
                      match={item}
                      userId={user?.id || null}
                      showHeadToHead={true}
                      playerAvatars={playerAvatars}
                    />
                  </View>
                )}
                keyExtractor={(item) => item.id}
              />
              <View style={styles.pagination}>
                {matches.map((_: any, index: number) => (
                  <View
                    key={index}
                    style={[
                      styles.paginationDot,
                      index === partidasIndex && styles.paginationDotActive,
                    ]}
                  />
                ))}
              </View>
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
            <View style={styles.premiumBannerAction}>
              <Text style={styles.premiumBannerActionText}>Fazer Upgrade</Text>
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

      {/* Modal de Informação do ELO - Simples e Duplas */}
      <EloInfoModal
        visible={showEloModal || showEloDuplasModal}
        onClose={() => { setShowEloModal(false); setShowEloDuplasModal(false); }}
        currentElo={profile?.elo_rating || eloData?.elo_rating}
        currentEloDuplas={profile?.elo_duplas || eloData?.elo_duplas}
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
    paddingBottom: 0,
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
    marginBottom: 20,
    position: "relative",
    alignItems: "center",
  },
  photo: {
    width: 140,
    height: 140,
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
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    marginTop: 30,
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
    color: "#494949",
  },
  planBadgePremium: {
    backgroundColor: "#FFD700",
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
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 8,
  },
  eloContainerDual: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    gap: 25,
  },
  eloContainerBackground: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 20,
    width: "100%",
    marginBottom: 0,
  },
  eloBadgeContainerDual: {
    alignItems: "center",
    justifyContent: "center",
  },
  eloWithCategoryContainer: {
    alignItems: "center",
    gap: 8,
  },
  categoryTagSmall: {
    backgroundColor: "#FFF",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFF",
  },
  categoryTextSmall: {
    fontSize: 10,
    fontWeight: "700",
    color: "#6D4AFF",
    textAlign: "center",
  },
  categoryTagSmallLocked: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  eloRowDual: {
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
  },
  eloDualText: {
    fontSize: 24,
    fontWeight: "700",
    color: "white",
  },
  eloDualLabel: {
    fontSize: 9,
    color: "rgba(255, 255, 255, 0.7)",
    fontWeight: "500",
  },
  eloSeparator: {
    width: 1,
    height: 40,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  eloBadgeContainer: {
    alignItems: "center",
    marginBottom: 12,
  },
  eloHint: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 12,
    marginBottom: 12,
    fontWeight: "500",
  },
  eloLockHint: {
    flexDirection: "row",
    gap: 4,
    marginTop: 6,
  },
  categoriesSuggestedLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginTop: 16,
    marginBottom: 8,
    fontWeight: "600",
    textAlign: "center",
  },
  categoriesSuggestedRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  location: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 8,
  },
  categoriesRow: {
    display: "none",
  },
  categoryColumn: {
    display: "none",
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
    marginBottom: 15,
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

  section: {
    marginTop: 8,
    marginBottom: 20,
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
  matchCardNew: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 24,
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  scoreContainer: {
    marginBottom: 12,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  playerInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  playerNameContainer: {
    flex: 1,
  },
  playerNameVencedor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  playerName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#000000",
  },
  scoreBoxes: {
    flexDirection: "row",
    gap: 6,
  },
  scoreBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  scoreBoxVencedor: {
    backgroundColor: "#6e4affd8",
  },
  scoreBoxPerdedor: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  scoreText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#000000",
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 4,
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
  },
  infoText: {
    fontSize: 12,
    color: "#9CA3AF",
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
    backgroundColor: "#efedf8",
    borderRadius: 24,
    marginBottom: 20,
  },
  headToHeadText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6D4AFF",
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
    backgroundColor: 'rgb(189, 189, 189)',
  },
  followersContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "transparent",
    borderRadius: 16,
    width: "100%",
    justifyContent: "center",
  },
  followerItem: {
    alignItems: "center",
  },
  followerNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  followerLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },
  followerDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  eloDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(0,0,0,0.1)",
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
    marginBottom: 10,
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
  statsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  tipoJogoCompact: {
    flexDirection: 'row',
    gap: 8,
  },
  tipoJogoTag: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
  },
  tipoJogoTagActive: {
    backgroundColor: '#6D4AFF',
  },
  tipoJogoTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  tipoJogoTagTextActive: {
    color: '#FFF',
  },
  // ✅ ESTILOS DO PERFIL PÚBLICO
  sectionCard: {
    backgroundColor: "#FFF",
    marginHorizontal: 2,
    marginTop: 16,
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#6D4AFF",
    textAlign: "center",
    marginBottom: 20,
  },
  sectionHeaderContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  tipoJogoContainer: {
    flexDirection: "row",
    gap: 8,
  },
  tipoJogoButton: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tipoJogoButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  tipoJogoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoJogoTextActive: {
    color: "#FFF",
  },
  filterContainer: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 20,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  filterButton: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filterButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filterButtonText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
  },
  filterButtonTextActive: {
    color: "#FFF",
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: "40%",
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 18,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
  },
  badgeCard: {
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  badgeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 12,
  },
  badgeDescription: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 6,
    textAlign: "center",
  },
  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D1D5DB",
  },
  paginationDotActive: {
    backgroundColor: "#6D4AFF",
    width: 24,
  },
  premiumBannerAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  premiumBannerActionText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  eloContainerGrid: {
    flexDirection: "column",
    width: "100%",
    paddingVertical: 15,
    paddingHorizontal: 6,
    marginBottom: -12,
    gap: 0,
    backgroundColor: "#FFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  eloRowContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingVertical: 12,
    gap: 0,
  },
  eloRowDivider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    width: "100%",
  },
  eloGridItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  eloNumberIconContainerSmall: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  eloNumberFollower: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  eloLabelFollower: {
    fontSize: 9,
    color: "#888",
    fontWeight: "500",
  },
  categoryLabelSmall: {
    fontSize: 8,
    fontWeight: "600",
    color: "#999",
    textAlign: "center",
    marginTop: 2,
  },
  eloContainerHorizontal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  eloSideHorizontal: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
  },
  eloNumberIconContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#6D4AFF",
    backgroundColor: "rgba(109, 74, 255, 0.1)",
  },
  doublePeopleIcon: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  eloAndCategoriesContainer: {
    alignItems: "center",
    gap: 6,
  },
  eloNumberLabelContainer: {
    alignItems: "center",
    gap: 2,
  },
  eloNumberHorizontal: {
    fontSize: 28,
    fontWeight: "700",
    color: "white",
  },
  eloLabelHorizontal: {
    fontSize: 10,
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "500",
  },
  categoriesVerticalColumn: {
    flexDirection: "column",
    gap: 4,
    alignItems: "center",
    width: "100%",
  },
  categoryItemVertical: {
    alignItems: "center",
    gap: 2,
  },
  categoriesHorizontalRow: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    width: "100%",
  },
  categoryItemHorizontal: {
    alignItems: "center",
    gap: 3,
  },
  eloCompactCategoriesColumn: {
    flex: 1,
    gap: 8,
  },
  categoryTagCompact: {
    backgroundColor: "#FFF",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FFF",
  },
  categoryTagCompactFilled: {
    backgroundColor: "transparent",
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    borderColor: "transparent"
  },
  categoryTagCompactBorder: {
    backgroundColor: "transparent",
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    borderColor: "transparent",
  },
  categoryTextCompact: {
    fontSize: 8,
    fontWeight: "600",
    color: "#6D4AFF",
    textAlign: "center",
  },
  categoryTextCompactSmall: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  categoryLabelCompact: {
    fontSize: 7,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    marginTop: 2,
  },
  categoryLabelCompactSmall: {
    fontSize: 8,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.67)",
    textAlign: "center",
    marginTop: 1,
  },
  eloCompactDivider: {
    width: 1,
    height: 100,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
});
