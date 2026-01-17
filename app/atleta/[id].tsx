// app/atleta/[id].tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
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
import { normalizeImageUrl } from "../../lib/imageUtils";
import { useElo } from "@/hooks/useElo";
import { getCategoriaByElo } from "@/utils/eloCategory";
import BottomTabBar from '@/components/BottomTabBar';

const { width } = Dimensions.get("window");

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
  racket?: string;
  forehand?: string;
  backhand?: string;
  genero?: string;
  data_nascimento?: string;
  plan?: string;
  plano?: string;
  plan_type?: string;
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
  winner_id: string;
  score: string;
  match_date: string;
  match_type?: string;
  tipo?: string;
  game_format?: string;
  location?: string;
}

// Funções auxiliares para badges
function getTipoBadgeColor(tipo: string) {
  switch (tipo) {
    case "torneio":
      return "#054143ff";
    case "ranking":
      return "#6c0549ff";
    case "amistoso":
    default:
      return "#480b85ff";
  }
}

function getTipoIcon(tipo: string) {
  switch (tipo) {
    case "torneio":
      return "trophy";
    case "ranking":
      return "stats-chart";
    case "amistoso":
    default:
      return "people";
  }
}

function getTipoLabel(tipo: string) {
  switch (tipo) {
    case "torneio":
      return "Torneio";
    case "ranking":
      return "Ranking";
    case "amistoso":
    default:
      return "Amistoso";
  }
}

export default function AtletaPublicProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroStats, setFiltroStats] = useState<"todos" | "torneio" | "amistoso" | "ranking">("todos");
  const [userId, setUserId] = useState<string | null>(null);
  const { eloData, loading: eloLoading } = useElo(id as string);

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
    }
  }, [id]);

  useEffect(() => {
    if (profile) {
      calcularEstatisticas();
    }
  }, [filtroStats, profile]);

  async function loadProfileData() {
    try {
      // Buscar perfil do jogador
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;

      setProfile(profileData);
      await calcularEstatisticas();
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  async function calcularEstatisticas() {
    if (!id) return;

    try {
      // Buscar partidas confirmadas
      let query = supabase
        .from("matches")
        .select("*")
        .or(`player1_id.eq.${id},player2_id.eq.${id}`)
        .eq("status", "confirmed");

      // Aplicar filtro por tipo
      if (filtroStats !== "todos") {
        query = query.eq("tipo", filtroStats);
      }

      const { data: matchesData } = await query;

      if (matchesData) {
        const vitorias = matchesData.filter((m: any) => m.winner_id === id).length;
        const derrotas = matchesData.length - vitorias;

        // Calcular saldo de games
        let saldoGames = 0;
        matchesData.forEach((match: any) => {
          if (match.score) {
            const sets = match.score.split(",").map((s: string) => s.trim());
            sets.forEach((set: string) => {
              const [g1, g2] = set.split("-").map(Number);
              if (!isNaN(g1) && !isNaN(g2)) {
                if (match.player1_id === id) {
                  saldoGames += g1 - g2;
                } else {
                  saldoGames += g2 - g1;
                }
              }
            });
          }
        });

        // Calcular maior sequência
        let maiorSequencia = 0;
        let sequenciaAtual = 0;
        const partidasOrdenadas = matchesData.sort(
          (a: any, b: any) =>
            new Date(a.match_date).getTime() - new Date(b.match_date).getTime()
        );

        partidasOrdenadas.forEach((match: any) => {
          if (match.winner_id === id) {
            sequenciaAtual++;
            maiorSequencia = Math.max(maiorSequencia, sequenciaAtual);
          } else {
            sequenciaAtual = 0;
          }
        });

        setStats({
          vitorias,
          derrotas,
          total_partidas: matchesData.length,
          aproveitamento: matchesData.length > 0 ? (vitorias / matchesData.length) * 100 : 0,
          saldo_games: saldoGames,
          maior_sequencia: maiorSequencia,
        });

        // Buscar últimas 5 partidas
        const { data: recentMatches } = await supabase
          .from("matches")
          .select("id, player1_id, player2_id, player1_name, player2_name, winner_id, score, match_date, match_type, tipo, game_format, location")
          .or(`player1_id.eq.${id},player2_id.eq.${id}`)
          .eq("status", "confirmed")
          .order("match_date", { ascending: false })
          .limit(5);

        if (recentMatches) {
          setMatches(recentMatches as any);
        }
      }
    } catch (err) {
    }
  }

  function abrirWhatsApp() {
    if (!profile?.telefone) {
      return;
    }

    const telefone = profile.telefone.replace(/\D/g, "");
    const mensagem = encodeURIComponent(
      `Olá ${profile.name}! Vi seu perfil no Easy Tennis e gostaria de conversar.`
    );
    const url = `https://wa.me/55${telefone}?text=${mensagem}`;

    Linking.openURL(url).catch(() => {
    });
  }

  function handleClickNome(playerId: string, playerName: string) {
    if (playerId === id) {
      // Se clicar no próprio perfil, não faz nada
      return;
    }
    router.push(`/atleta/${playerId}` as any);
  }

  // Calcular conquistas
  const conquistas = [];
  if (stats) {
    if (stats.vitorias >= 1) {
      conquistas.push({
        icone: "trophy",
        titulo: "Primeira Vitória",
        descricao: "Venceu sua primeira partida",
      });
    }
    if (stats.maior_sequencia >= 5) {
      conquistas.push({
        icone: "flame",
        titulo: "Sequência de 5",
        descricao: `${stats.maior_sequencia} vitórias seguidas`,
      });
    }
    if (stats.total_partidas >= 10) {
      conquistas.push({
        icone: "star",
        titulo: "10 Partidas",
        descricao: "Jogou 10 partidas confirmadas",
      });
    }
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
      <View style={styles.container}>
        <AppHeader title="Perfil não encontrado" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="person-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Atleta não encontrado</Text>
        </View>
      </View>
    );
  }

  // Normalizar URL da imagem usando imageUtils
  const fotoUrl = normalizeImageUrl(profile.foto_url || profile.profile_photo);

  return (
    <View style={styles.container}>
      <AppHeader title="Perfil do Atleta" showBack />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header com gradiente */}
        <LinearGradient colors={["#5936CC", "#6D4AFF"]} style={styles.header}>
          <View style={styles.profileImageContainer}>
            {fotoUrl ? (
              <Image source={{ uri: fotoUrl }} style={styles.profileImage} />
            ) : (
              <View style={styles.profileImagePlaceholder}>
                <Ionicons name="person" size={60} color="#FFF" />
              </View>
            )}
          </View>
          
          {(profile.plan === 'premium' || profile.plano === 'premium' || profile.plan_type === 'premium') ? (
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumBadgeText}>Premium</Text>
            </View>
          ) : (
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>Free</Text>
            </View>
          )}

          <Text style={styles.profileName}>{profile.name}</Text>
          {profile.username && (
            <Text style={styles.profileUsername}>@{profile.username}</Text>
          )}

          <View style={styles.locationContainer}>
            <Ionicons name="location" size={16} color="#FFF" />
            <Text style={styles.locationText}>
              {profile.cidade || "Cidade"}, {profile.estado || "UF"}
            </Text>
          </View>

          {/* Botão Confronto Direto */}
          {userId && userId !== id && (
            <TouchableOpacity
              style={styles.headToHeadButton}
              onPress={() => router.push(`/head-to-head?jogador1=${userId}&jogador2=${id}`)}
            >
              <Ionicons name="stats-chart" size={20} color="#6D4AFF" />
              <Text style={styles.headToHeadButtonText}>Ver confronto direto</Text>
            </TouchableOpacity>
          )}
        </LinearGradient>

        {/* XP e Nível */}
        <View style={styles.xpContainer}>
          <View style={styles.xpCard}>
            <Ionicons name="flash" size={24} color="#6D4AFF" />
            <Text style={styles.xpValue}>{profile.xp}</Text>
            <Text style={styles.xpLabel}>XP</Text>
          </View>
          <View style={styles.xpCard}>
            <Ionicons name="trophy" size={24} color="#FFD700" />
            <Text style={styles.xpValue}>{profile.level}</Text>
            <Text style={styles.xpLabel}>Nível</Text>
          </View>
          <View style={styles.xpCard}>
            <Ionicons name="ribbon" size={24} color="#10B981" />
            <Text style={styles.xpValue}>{profile.categoria || profile.category || "N/A"}</Text>
            <Text style={styles.xpLabel}>Escolhida</Text>
          </View>
          {eloData && !eloLoading && (
            <View style={styles.xpCard}>
              <Ionicons name="flash" size={24} color="#6D4AFF" />
              <Text style={styles.xpValue}>{getCategoriaByElo(eloData.elo_rating)}</Text>
              <Text style={styles.xpLabel}>Sugerida (ELO)</Text>
            </View>
          )}
        </View>

        {/* Informações do atleta */}
        {(profile.racket || profile.forehand || profile.backhand || profile.genero || profile.data_nascimento) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Informações</Text>
            <View style={styles.infoCard}>
              {[
                { label: "Raquete:", value: profile.racket },
                { label: "Forehand:", value: profile.forehand },
                { label: "Backhand:", value: profile.backhand },
                { 
                  label: "Gênero:", 
                  value: profile.genero ? (
                    profile.genero === 'masculino' ? 'Masculino' :
                    profile.genero === 'feminino' ? 'Feminino' :
                    profile.genero === 'outro' ? 'Outro' : 'Não informado'
                  ) : null
                },
                { 
                  label: "Idade:", 
                  value: profile.data_nascimento ? 
                    `${Math.floor((new Date().getTime() - new Date(profile.data_nascimento).getTime()) / (1000 * 60 * 60 * 24 * 365.25))} anos` 
                    : null
                },
              ].map((item, i) => (
                item.value && (
                  <View key={i} style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{item.label}</Text>
                    <Text style={styles.infoValue}>{item.value}</Text>
                  </View>
                )
              ))}
            </View>
          </View>
        )}

        {/* Filtros de Estatísticas */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Estatísticas</Text>
          
          <View style={styles.filtrosContainer}>
            {["todos", "torneio", "amistoso", "ranking"].map((filtro) => (
              <TouchableOpacity
                key={filtro}
                style={[
                  styles.filtroButton,
                  filtroStats === filtro && styles.filtroButtonActive,
                ]}
                onPress={() => setFiltroStats(filtro as any)}
              >
                <Text
                  style={[
                    styles.filtroButtonText,
                    filtroStats === filtro && styles.filtroButtonTextActive,
                  ]}
                >
                  {filtro.charAt(0).toUpperCase() + filtro.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {stats && (
            <View>
              {/* Primeira linha */}
              <View style={styles.statsRow}>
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
                  <Text style={styles.statLabel}>Partidas</Text>
                </View>
              </View>
              
              {/* Segunda linha */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.aproveitamento.toFixed(0)}%</Text>
                  <Text style={styles.statLabel}>Aproveitamento</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>
                    {stats.saldo_games > 0 ? "+" : ""}
                    {stats.saldo_games}
                  </Text>
                  <Text style={styles.statLabel}>Saldo de Games</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.maior_sequencia}</Text>
                  <Text style={styles.statLabel}>Maior Sequência</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Conquistas */}
        {conquistas.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Conquistas</Text>
            <View style={styles.badgesContainer}>
              {conquistas.map((conquista, index) => (
                <View key={index} style={styles.badgeCard}>
                  <Ionicons name={conquista.icone as any} size={32} color="#6D4AFF" />
                  <Text style={styles.badgeTitle}>{conquista.titulo}</Text>
                  <Text style={styles.badgeDescription}>{conquista.descricao}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Últimas Partidas */}
        {matches.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Últimas Partidas</Text>
            {matches.map((match) => {
              const isWinner = match.winner_id === id;
              const vencedorNome = isWinner ? profile.name : (match.player1_id === id ? match.player2_name : match.player1_name);
              const perdedorNome = isWinner ? (match.player1_id === id ? match.player2_name : match.player1_name) : profile.name;

              const tipoPartida = match.match_type || match.tipo || "amistoso";
              const formato = match.game_format || "N/A";
              const formatoExibido = formato
                .replace("melhor_de_3", "Melhor de 3 sets")
                .replace("melhor_de_5", "Melhor de 5 sets")
                .replace("melhor_de_1", "Melhor de 1 set")
                .replace("set_unico", "Set único");

              const vencedorId = match.winner_id;
              const perdedorId = match.winner_id === match.player1_id ? match.player2_id : match.player1_id;

              return (
                <View key={match.id} style={styles.matchCard}>
                  {/* Badge de Tipo */}
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.tipoBadge,
                        { backgroundColor: getTipoBadgeColor(tipoPartida) },
                      ]}
                    >
                      <Ionicons
                        name={getTipoIcon(tipoPartida) as any}
                        size={10}
                        color="#FFF"
                      />
                      <Text style={styles.tipoBadgeTexto}>
                        {getTipoLabel(tipoPartida)}
                      </Text>
                    </View>
                  </View>

                  {/* Frase Principal */}
                  <View style={styles.fraseContainer}>
                    <TouchableOpacity
                      onPress={() => handleClickNome(vencedorId, vencedorNome)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.nomeVencedor}>{vencedorNome}</Text>
                    </TouchableOpacity>

                    <Text style={styles.textoVenceu}> venceu </Text>

                    <TouchableOpacity
                      onPress={() => handleClickNome(perdedorId, perdedorNome)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.nomePerdedor}>{perdedorNome}</Text>
                    </TouchableOpacity>

                    <Text style={styles.textoPor}> por </Text>

                    <Text style={styles.placar}>{match.score || "W.O."}</Text>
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
                      <Text style={styles.infoTexto}>
                        {new Date(match.match_date).toLocaleDateString("pt-BR")}
                      </Text>
                    </View>

                    {match.location && (
                      <View style={styles.infoItem}>
                        <Ionicons name="location-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.infoTexto}>{match.location}</Text>
                      </View>
                    )}

                    <View style={styles.infoItem}>
                      <Ionicons name="tennisball-outline" size={12} color="#9CA3AF" />
                      <Text style={styles.infoTexto}>{formatoExibido}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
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
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingTop: 40,
    paddingBottom: 40,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  profileImageContainer: {
    marginBottom: 16,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: "#FFF",
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#FFF",
  },
  premiumBadge: {
    backgroundColor: "#5936CC",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    marginTop: -10,
    marginBottom: 12,
  },
  premiumBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFD700",
  },
  freeBadge: {
    backgroundColor: "#5936CC",
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    marginTop: -10,
    marginBottom: 12,
  },
  freeBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFD700",
  },
  profileName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 4,
  },
  profileUsername: {
    fontSize: 16,
    color: "rgba(255,255,255,0.9)",
    marginBottom: 12,
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 16,
  },
  locationText: {
    fontSize: 14,
    color: "rgba(255,255,255,0.9)",
  },
  headToHeadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#efefefff",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    marginTop: 8,
    marginBottom: 12,
  },
  headToHeadButtonText: {
    color: "#747474ff",
    fontSize: 16,
    fontWeight: "600",
  },
  whatsappButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#25D366",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  whatsappText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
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
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
  },
  xpLabel: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  infoCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  infoLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
  infoValue: {
    fontSize: 14,
    color: "#1F2937",
  },
  filtrosContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  filtroButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
  },
  filtroButtonActive: {
    backgroundColor: "#6D4AFF",
  },
  filtroButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroButtonTextActive: {
    color: "#FFF",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  badgesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  badgeCard: {
    width: (width - 52) / 2,
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  badgeTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 8,
    textAlign: "center",
  },
  badgeDescription: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  matchCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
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
  headToHeadText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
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
});
