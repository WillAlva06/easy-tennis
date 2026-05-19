// app/atleta/[id].tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect, Href } from "expo-router";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { useElo } from "@/hooks/useElo";
import { getCategoriaByElo } from "@/utils/eloCategory";
import BottomTabBar from '@/components/BottomTabBar';
import MatchCard from '@/components/MatchCard';
import ConquistasModal from '@/components/ConquistasModal';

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
  foto_url: string | null;
  profile_photo?: string | null;
  xp: number;
  level: number;
  telefone?: string | null;
  whatsapp_visivel?: boolean;
  plan_type?: string;
  racket?: string;
  forehand?: string;
  backhand?: string;
  genero?: string;
  data_nascimento?: string;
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
  player1_name: string;
  player2_name: string;
  player1_avatar?: string | null;
  player2_avatar?: string | null;
  winner_id: string;
  score: string;
  match_date: string;
  match_type?: string;
  tipo?: string;
  game_format?: string;
  location?: string;
  status: string;
  modalidade?: string;
  parceiro_id?: string | null;
  parceiro_nome?: string | null;
  jogador3_id?: string | null;
  jogador3_nome?: string | null;
}

export default function AtletaPublicProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroStats, setFiltroStats] = useState<"todos" | "torneio" | "amistoso" | "ranking">("todos");
  const [tipoJogo, setTipoJogo] = useState<'simples' | 'duplas'>('simples');
  const [userId, setUserId] = useState<string | null>(null);
  const [seguidores, setSeguidores] = useState(0);
  const [seguindo, setSeguindo] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [playerAvatars, setPlayerAvatars] = useState<{ [key: string]: string | null }>({});
  const [conquistas, setConquistas] = useState<any[]>([]);
  const [showConquistasModal, setShowConquistasModal] = useState(false);
  const { eloData, loading: eloLoading } = useElo(id as string);
  
  // Estados para carrosséis
  const [conquistasIndex, setConquistasIndex] = useState(0);
  const [partidasIndex, setPartidasIndex] = useState(0);
  const conquistasRef = useRef<FlatList>(null);
  const partidasRef = useRef<FlatList>(null);

  // ✅ FUNÇÃO: Renderizar avatar ou foto
  function renderAvatar(url: string | null | undefined, size: number = 120) {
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
              },
            ]}
          >
            <Ionicons name={avatar.icon as any} size={size * 0.5} color={avatar.color} />
          </View>
        );
      }
    }

    if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
      return (
        <Image
          source={{ uri: url }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: "#fff",
          }}
        />
      );
    }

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
        <Ionicons name="person-circle" size={size} color="#6D4AFF" />
      </View>
    );
  }

  useEffect(() => {
    async function getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    }
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (id) {
      loadProfileData();
      loadSeguidores();
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (id && userId) {
        loadSeguidores();
      }
      return () => {};
    }, [id, userId])
  );

  useEffect(() => {
    if (profile) {
      calcularEstatisticas();
    }
  }, [filtroStats, tipoJogo, profile]);

  useEffect(() => {
    const loadAvatars = async () => {
      const avatarMap: { [key: string]: string | null } = {};
      
      for (const match of matches) {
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
        // Parceiro (duplas)
        if (match.parceiro_id && !avatarMap[match.parceiro_id]) {
          try {
            const { data } = await supabase.from("profiles").select("foto_url").eq("id", match.parceiro_id).single();
            avatarMap[match.parceiro_id] = data?.foto_url || null;
          } catch (err) {
            avatarMap[match.parceiro_id] = null;
          }
        }
        // Jogador 3 (duplas)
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
    };
    if (matches.length > 0) {
      loadAvatars();
    }
  }, [matches.length]);

  async function loadProfileData() {
    try {
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("*, whatsapp_visivel, plan_type")
        .eq("id", id)
        .single();

      if (error) throw error;

      setProfile(profileData);
      await calcularEstatisticas();

      // Buscar conquistas do atleta
      const { data: userBadges } = await supabase
        .from('user_badges')
        .select(`
          earned_at,
          badges (
            name,
            description,
            icon,
            xp_required
          )
        `)
        .eq('user_id', id)
        .order('earned_at', { ascending: false });

      if (userBadges) {
        const conquistasFormatadas = userBadges.map((ub: any) => ({
          icone: ub.badges.icon || 'trophy',
          titulo: ub.badges.name,
          descricao: ub.badges.description,
          xp: ub.badges.xp_required,
          data: new Date(ub.earned_at).toLocaleDateString('pt-BR'),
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

  async function loadSeguidores() {
    try {
      const { data: followersData } = await supabase
        .from("followers")
        .select("*")
        .eq("following_id", id);

      setSeguidores(followersData?.length || 0);

      const { data: followingData } = await supabase
        .from("followers")
        .select("*")
        .eq("follower_id", id);

      setSeguindo(followingData?.length || 0);

      if (userId && userId !== id) {
        const { data: isFollowingData } = await supabase
          .from("followers")
          .select("*")
          .eq("follower_id", userId)
          .eq("following_id", id);

        setIsFollowing((isFollowingData && isFollowingData.length > 0) || false);
      }
    } catch (err) {
      console.error("Erro ao carregar seguidores:", err);
    }
  }

  async function toggleFollow() {
    if (!userId || userId === id) return;

    if (isFollowing) {
      Alert.alert(
        "Deixar de Seguir",
        `Tem certeza que deseja deixar de seguir ${profile?.name}?`,
        [
          {
            text: "Cancelar",
            style: "cancel",
          },
          {
            text: "Deixar de Seguir",
            style: "destructive",
            onPress: async () => {
              try {
                await supabase
                  .from("followers")
                  .delete()
                  .eq("follower_id", userId)
                  .eq("following_id", id);

                setIsFollowing(false);
                setSeguidores((prev) => Math.max(0, prev - 1));
              } catch (err) {
                console.error("Erro ao deixar de seguir:", err);
                Alert.alert("Erro", "Não foi possível deixar de seguir.");
              }
            },
          },
        ]
      );
      return;
    }

    try {
      await supabase.from("followers").insert({
        follower_id: userId,
        following_id: id,
      });

      setIsFollowing(true);
      setSeguidores((prev) => prev + 1);
    } catch (err) {
      console.error("Erro ao seguir:", err);
      Alert.alert("Erro", "Não foi possível seguir este atleta.");
    }
  }

  async function calcularEstatisticas() {
    if (!id) return;

    try {
      let query = supabase
        .from("matches")
        .select("*")
        .or(`player1_id.eq.${id},player2_id.eq.${id},parceiro_id.eq.${id},jogador3_id.eq.${id}`)
        .eq("status", "confirmed");

      if (filtroStats !== "todos") {
        query = query.eq("tipo", filtroStats);
      }

      if (tipoJogo === 'simples') {
        query = query.eq("modalidade", "simples");
      } else {
        query = query.eq("modalidade", "duplas");
      }

      const { data: matchesData, error } = await query;

      if (error) throw error;

      let vitorias = 0;
      let derrotas = 0;
      let saldoGames = 0;
      let sequenciaAtual = 0;
      let maiorSequencia = 0;

      matchesData?.forEach((match: any) => {
        // ✅ CORRIGIDO: Verificar vitória em simples E duplas
        const venceu = match.winner_id === id || 
                       (match.modalidade === 'duplas' && match.parceiro_id === id && match.winner_id === match.player1_id);

        if (venceu) {
          vitorias++;
          sequenciaAtual++;
          if (sequenciaAtual > maiorSequencia) {
            maiorSequencia = sequenciaAtual;
          }
        } else {
          derrotas++;
          sequenciaAtual = 0;
        }

        const sets = match.score?.split(", ") || [];
        sets.forEach((set: string) => {
          const scores = set.split("-").map((s: string) => parseInt(s.trim()));
          if (scores.length === 2 && !isNaN(scores[0]) && !isNaN(scores[1])) {
            // ✅ CORRIGIDO: Considerar se é parceiro em duplas
            const isPlayer1 = match.player1_id === id;
            const isParceiro = match.modalidade === 'duplas' && match.parceiro_id === id;
            const meuScore = (isPlayer1 || isParceiro) ? scores[0] : scores[1];
            const adversarioScore = (isPlayer1 || isParceiro) ? scores[1] : scores[0];
            saldoGames += meuScore - adversarioScore;
          }
        });
      });

      const totalPartidas = vitorias + derrotas;
      const aproveitamento = totalPartidas > 0 ? Math.round((vitorias / totalPartidas) * 100) : 0;

      setStats({
        vitorias,
        derrotas,
        total_partidas: totalPartidas,
        aproveitamento,
        saldo_games: saldoGames,
        maior_sequencia: maiorSequencia,
      });

      const { data: recentMatches } = await supabase
        .from("matches")
        .select("id, player1_id, player2_id, player1_name, player2_name, winner_id, score, match_date, match_type, tipo, game_format, location, status, modalidade, parceiro_id, parceiro_nome, jogador3_id, jogador3_nome")
        .or(`player1_id.eq.${id},player2_id.eq.${id},parceiro_id.eq.${id},jogador3_id.eq.${id}`)
        .eq("status", "confirmed")
        .order("match_date", { ascending: false })
        .limit(5);

      if (recentMatches) {
        setMatches(recentMatches as any);
      }
    } catch (err) {
      console.error("Erro ao calcular estatísticas:", err);
    }
  }

  function verConfronto() {
    if (!userId || userId === id) {
      Alert.alert("Atenção", "Você precisa estar logado para ver o confronto direto.");
      return;
    }
    router.push(`/head-to-head?player1=${profile?.id}&player2=${userId}` as any);
  }

  function handleFollowersClick() {
    router.push(`/atleta/${id}/seguidores?type=seguidores` as any);
  }

  function handleFollowingClick() {
    router.push(`/atleta/${id}/seguidores?type=seguindo` as any);
  }

  function handleWhatsAppPress() {
    const userPlan = profile?.plan_type;
    const isPremium = userPlan === "premium";

    if (!isPremium) {
      Alert.alert(
        "Premium Necessário",
        "Apenas usuários Premium podem entrar em contato com outros jogadores via WhatsApp.",
        [
          {
            text: "Fazer Upgrade",
            onPress: () => router.push("/subscription" as any),
          },
          {
            text: "Cancelar",
            style: "cancel",
          },
        ]
      );
      return;
    }

    abrirWhatsApp();
  }

  function abrirWhatsApp() {
    if (!profile?.telefone) {
      return;
    }

    const telefone = profile.telefone.replace(/\D/g, "");
    const mensagem = encodeURIComponent(
      `Olá, ${profile.name}! Vi seu perfil no +Tennis e gostaria de conversar.`
    );
    const url = `https://wa.me/55${telefone}?text=${mensagem}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp.");
    });
  }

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
        <Text>Perfil não encontrado</Text>
      </View>
    );
  }

  const planType = profile.plan_type || "free";
  const isPremium = planType.toLowerCase() === "premium";

  return (
    <View style={styles.container}>
      <AppHeader title="Perfil do Atleta" subtitle="Informações, estatísticas e histórico" showBack={true} showNotifications={true} />
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <LinearGradient
          colors={["#6D4AFF", "#5d42b4"]}
          style={styles.headerGradient}
        >
          {renderAvatar(profile.foto_url || profile.profile_photo, 120)}
          {isPremium && (
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumText}>Premium</Text>
            </View>
          )}
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={styles.profileUsername}>@{profile.username}</Text>

          {profile.cidade && profile.estado && (
            <View style={styles.locationContainer}>
              <Ionicons name="location" size={16} color="#FFF" />
              <Text style={styles.locationText}>
                {profile.cidade}, {profile.estado}
              </Text>
            </View>
          )}

          <View style={styles.statsRow}>
            <TouchableOpacity 
              style={styles.statItem}
              onPress={handleFollowersClick}
              activeOpacity={0.7}
            >
              <Text style={styles.statNumber}>{seguidores}</Text>
              <Text style={styles.statText}>seguidores</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity 
              style={styles.statItem}
              onPress={handleFollowingClick}
              activeOpacity={0.7}
            >
              <Text style={styles.statNumber}>{seguindo}</Text>
              <Text style={styles.statText}>seguindo</Text>
            </TouchableOpacity>
            {stats && (
              <>
                <View style={styles.statDivider} />
                <TouchableOpacity
                  style={styles.statItem}
                  onPress={() => {}}
                  activeOpacity={0.7}
                >
                  <Text style={styles.statNumber}>{stats.total_partidas}</Text>
                  <Text style={styles.statText}>{stats.total_partidas === 1 ? 'resultado' : 'resultados'}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <View style={styles.actionButtons}>
            {userId && userId !== id && (
              <TouchableOpacity
                style={[styles.followButton, isFollowing && styles.followingButton]}
                onPress={toggleFollow}
              >
                <Ionicons
                  name={isFollowing ? "checkmark" : "person-add"}
                  size={16}
                  color={isFollowing ? "#6D4AFF" : "#FFF"}
                />
                <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
                  {isFollowing ? "Seguindo" : "Seguir"}
                </Text>
              </TouchableOpacity>
            )}

            {profile.telefone && profile.whatsapp_visivel && (
              <TouchableOpacity
                style={styles.whatsappButton}
                onPress={handleWhatsAppPress}
              >
                <Ionicons name="logo-whatsapp" size={16} color="#FFF" />
                <Text style={styles.whatsappButtonText}>WhatsApp</Text>
              </TouchableOpacity>
            )}

            {userId && userId !== id && (
              <TouchableOpacity
                style={styles.confrontoButton}
                onPress={verConfronto}
              >
                <Ionicons name="stats-chart" size={16} color="#FFF" />
                <Text style={styles.confrontoButtonText}>Confronto</Text>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>

        {/* CARDS DE PERFORMANCE */}
        <View style={{ marginHorizontal: 20, marginTop: 20, gap: 10 }}>
          {/* ELO Simples e ELO Duplas lado a lado */}
          {eloData && !eloLoading && (
            <View style={[styles.xpContainer, { marginTop: 0, marginHorizontal: 0 }]}>
              <View style={[styles.xpCard, { flex: 1, alignItems: 'center' }]}>
                <Ionicons name="person" size={22} color="#6D4AFF" />
                <Text style={[styles.xpValue, { fontSize: 18, color: '#6D4AFF' }]}>{eloData.elo_rating || 1000}</Text>
                <Text style={styles.xpLabel}>ELO Simples</Text>
                <Text style={[styles.xpLabel, { fontWeight: '600', color: '#1F2937', fontSize: 10 }]} numberOfLines={1} adjustsFontSizeToFit>
                  {getCategoriaByElo(eloData.elo_rating)}
                </Text>
                <Text style={[styles.xpLabel, { color: '#9CA3AF', fontSize: 9 }]}>sugerida</Text>
              </View>
              <View style={{ width: 1, backgroundColor: '#F0F0F0', alignSelf: 'stretch', marginVertical: 8 }} />
              <View style={[styles.xpCard, { flex: 1, alignItems: 'center' }]}>
                <View style={{ flexDirection: 'row' }}>
                  <Ionicons name="person" size={18} color="#6D4AFF" style={{ marginRight: -4 }} />
                  <Ionicons name="person" size={18} color="#6D4AFF" />
                </View>
                <Text style={[styles.xpValue, { fontSize: 18, color: '#6D4AFF' }]}>{eloData.elo_duplas || 1000}</Text>
                <Text style={styles.xpLabel}>ELO Duplas</Text>
                <Text style={[styles.xpLabel, { fontWeight: '600', color: '#1F2937', fontSize: 10 }]} numberOfLines={1} adjustsFontSizeToFit>
                  {getCategoriaByElo(eloData.elo_duplas)}
                </Text>
                <Text style={[styles.xpLabel, { color: '#9CA3AF', fontSize: 9 }]}>sugerida</Text>
              </View>
            </View>
          )}
        </View>

        {/* INFORMAÇÕES - CARD Único */}
        {(profile.racket || profile.forehand || profile.backhand || profile.genero || profile.data_nascimento || profile.xp || profile.level) && (
          <View style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Informações</Text>
            {profile.xp !== undefined && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>XP:</Text>
                <Text style={styles.infoValue}>{profile.xp}</Text>
              </View>
            )}
            {profile.level !== undefined && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nível:</Text>
                <Text style={styles.infoValue}>{profile.level}</Text>
              </View>
            )}
            {profile.racket && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Raquete:</Text>
                <Text style={styles.infoValue}>{profile.racket}</Text>
              </View>
            )}
            {profile.forehand && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Forehand:</Text>
                <Text style={styles.infoValue}>{profile.forehand}</Text>
              </View>
            )}
            {profile.backhand && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Backhand:</Text>
                <Text style={styles.infoValue}>{profile.backhand}</Text>
              </View>
            )}
            {profile.genero && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Gênero:</Text>
                <Text style={styles.infoValue}>{profile.genero.charAt(0).toUpperCase() + profile.genero.slice(1)}</Text>
              </View>
            )}
            {profile.data_nascimento && (
              <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.infoLabel}>Idade:</Text>
                <Text style={styles.infoValue}>
                  {(() => {
                    const today = new Date();
                    const birthDate = new Date(profile.data_nascimento);
                    let age = today.getFullYear() - birthDate.getFullYear();
                    const monthDiff = today.getMonth() - birthDate.getMonth();
                    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                      age--;
                    }
                    return age;
                  })()} anos
                </Text>
              </View>
            )}
          </View>
        )}

        {/* CONQUISTAS - CARD ÚNICO COM PREVIEW + MODAL */}
        {conquistas.length > 0 && (
          <View style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Conquistas</Text>
            {conquistas.length > 6 && (
              <TouchableOpacity style={{ position: 'absolute', top: 18, right: 18 }} onPress={() => setShowConquistasModal(true)}>
                <Text style={{ fontSize: 13, color: '#6D4AFF', fontWeight: '600' }}>
                  Ver todas ({conquistas.length})
                </Text>
              </TouchableOpacity>
            )}

            {/* Preview: primeiras 6 conquistas em grid 3x2 */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', rowGap: 16 }}>
              {conquistas.slice(0, 6).map((item: any, index: number) => (
                <TouchableOpacity
                  key={index}
                  style={{ width: '30%', alignItems: 'center' }}
                  onPress={conquistas.length > 6 ? () => setShowConquistasModal(true) : undefined}
                >
                  <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#F5F0FF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', overflow: 'visible' }}>
                    <Ionicons name={item.icone as any} size={30} color="#6D4AFF" />
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '600', color: '#374151', textAlign: 'center', marginTop: 4 }} numberOfLines={2}>
                    {item.titulo}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {conquistas.length > 6 && (
              <TouchableOpacity style={{ marginTop: 12, alignItems: 'center' }} onPress={() => setShowConquistasModal(true)}>
                <Text style={{ fontSize: 13, color: '#6D4AFF', fontWeight: '600' }}>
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
        {stats && (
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
                <Text style={styles.statValue}>{stats.aproveitamento}%</Text>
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
        )}

        {/* ÚLTIMAS PARTIDAS - CARD ÚNICO COM CARROSSEL */}
        {matches.length > 0 && (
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
                    userId={userId || undefined}
                    showActions={false}
                    showShareButton={false}
                    showHeadToHead={true}
                    playerAvatars={playerAvatars}
                  />
                </View>
              )}
              keyExtractor={(item) => item.id}
            />
            <View style={styles.pagination}>
              {matches.map((_, index) => (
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
        )}
      </ScrollView>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  headerGradient: {
    paddingTop: 40,
    paddingBottom: 25,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  premiumBadge: {
    backgroundColor: "#FFD700",
    borderWidth: 2,
    borderColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 24,
    marginTop: 12,
  },
  premiumText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F2937",
  },
  profileName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFF",
    marginTop: 16,
  },
  profileUsername: {
    fontSize: 14,
    color: "#E0E0FF",
    marginTop: 4,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    gap: 20,
  },
  statItem: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFF",
  },
  statText: {
    fontSize: 12,
    color: "#E0E0FF",
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  locationText: {
    fontSize: 14,
    color: "#FFF",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 6,
    marginTop: 20,
  },
  followButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
  },
  followingButton: {
    backgroundColor: "#FFF",
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  followingButtonText: {
    color: "#6D4AFF",
  },
  whatsappButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#25D366",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
  },
  whatsappButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  confrontoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
  },
  confrontoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  headToHeadButton: {
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  headToHeadButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  xpContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginTop: -20,
    backgroundColor: "#FFF",
    marginHorizontal: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  xpCard: {
    alignItems: "center",
  },
  xpValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
  },
  xpLabel: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 4,
  },
  sectionCard: {
    backgroundColor: "#FFF",
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    padding: 20,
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
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  infoLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "600",
  },
  sectionHeaderContainer: {
    flexDirection: "row",
    justifyContent: "center", // ✅ CENTRALIZADO
    alignItems: "center",
    marginBottom: 16,
  },
  tipoJogoContainer: {
    flexDirection: "row",
    gap: 8,
  },
  tipoJogoButton: {
    paddingHorizontal: 14, // ✅ AUMENTADO (era 12)
    paddingVertical: 7, // ✅ AUMENTADO (era 6)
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
    fontSize: 11, // ✅ AUMENTADO (era 10)
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoJogoTextActive: {
    color: "#FFF",
  },
  filterContainer: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 20, // ✅ AUMENTADO (era 16)
    flexWrap: "wrap",
    justifyContent: "center", // ✅ CENTRALIZADO
  },
  filterButton: {
    paddingHorizontal: 10, // ✅ AUMENTADO (era 12)
    paddingVertical: 8, // ✅ AUMENTADO (era 8)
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
    fontSize: 11, // ✅ AUMENTADO (era 10)
    fontWeight: "600",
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
    padding: 20, // ✅ AUMENTADO (era 16)
    borderRadius: 18,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  statValue: {
    fontSize: 20, // ✅ AUMENTADO (era 18)
    fontWeight: "700",
    color: "#6D4AFF",
  },
  statLabel: {
    fontSize: 11, // ✅ AUMENTADO (era 10)
    fontWeight: "700",
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center", // ✅ CENTRALIZADO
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
    width: 24,
    backgroundColor: "#6D4AFF",
  },
});
