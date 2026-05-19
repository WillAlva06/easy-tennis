// app/(tabs)/conquistas.tsx - VERSÃO FINAL
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from 'expo-linear-gradient';
import { Dropdown } from "react-native-element-dropdown";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";

interface Badge {
  id: string;
  nome: string;
  descricao: string;
  icone: any;

  cor: string;
  gradiente: [string, string];
  tipo: string;
}

interface Lider {
  posicao: number;
  user_id: string;
  nome: string;
  valor: number;
  categoria: string;
  cidade: string;
  estado: string;
  is_current_user: boolean;
  valorFormatado?: string;
}

interface BadgeComLideres {
  badge: Badge;
  lideres: Lider[];
}

const ESTADOS = [
  { label: "Acre", value: "AC" },
  { label: "Alagoas", value: "AL" },
  { label: "Amapá", value: "AP" },
  { label: "Amazonas", value: "AM" },
  { label: "Bahia", value: "BA" },
  { label: "Ceará", value: "CE" },
  { label: "Distrito Federal", value: "DF" },
  { label: "Espírito Santo", value: "ES" },
  { label: "Goiás", value: "GO" },
  { label: "Maranhão", value: "MA" },
  { label: "Mato Grosso", value: "MT" },
  { label: "Mato Grosso do Sul", value: "MS" },
  { label: "Minas Gerais", value: "MG" },
  { label: "Pará", value: "PA" },
  { label: "Paraíba", value: "PB" },
  { label: "Paraná", value: "PR" },
  { label: "Pernambuco", value: "PE" },
  { label: "Piauí", value: "PI" },
  { label: "Rio de Janeiro", value: "RJ" },
  { label: "Rio Grande do Norte", value: "RN" },
  { label: "Rio Grande do Sul", value: "RS" },
  { label: "Rondônia", value: "RO" },
  { label: "Roraima", value: "RR" },
  { label: "Santa Catarina", value: "SC" },
  { label: "São Paulo", value: "SP" },
  { label: "Sergipe", value: "SE" },
  { label: "Tocantins", value: "TO" },
];

const CATEGORIAS = [
  { label: "Avançado", value: "Avançado" },
  { label: "Intermediário A", value: "Intermediário A" },
  { label: "Intermediário B", value: "Intermediário B" },
  { label: "Intermediário C", value: "Intermediário C" },
  { label: "Básico", value: "Básico" },
  { label: "Iniciante", value: "Iniciante" },
];

const GENEROS = [
  { label: "Masculino", value: "masculino" },
  { label: "Feminino", value: "feminino" },
  { label: "Outro", value: "outro" },
];

const FAIXAS_ETARIAS = [
  { label: "Sub-18", value: "sub18" },
  { label: "18-25 anos", value: "18-25" },
  { label: "26-35 anos", value: "26-35" },
  { label: "36-45 anos", value: "36-45" },
  { label: "Master (45+)", value: "master" },
];

// 🎨 Todos com o mesmo gradiente azul→roxo
const BADGES_FIXOS: Badge[] = [
  {
    id: "maiores_elos_simples",
    nome: "Maiores ELOs de Simples",
    descricao: "Jogadores com maior rating ELO em simples",
    icone: "person",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "elo_simples",
  },
  {
    id: "maiores_elos_duplas",
    nome: "Maiores ELOs de Duplas",
    descricao: "Jogadores com maior rating ELO em duplas",
    icone: "people",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "elo_duplas",
  },
  {
    id: "maior_xp",
    nome: "Maior Pontuação XP",
    descricao: "Jogadores com mais experiência acumulada",
    icone: "flash",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "xp",
  },
  {
    id: "sequencia_vitorias",
    nome: "Maior Sequência de Vitórias",
    descricao: "Maior número de vitórias consecutivas",
    icone: "flame",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "sequencia",
  },
  {
    id: "mais_vitorias",
    nome: "Mais Vitórias",
    descricao: "Jogadores com mais vitórias totais",
    icone: "medal",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "vitorias",
  },
  {
    id: "campeao_torneios",
    nome: "Guerreiro de Torneios",
    descricao: "Mais vitórias em partidas de torneios oficiais",
    icone: "trophy",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "torneio",
  },
  {
    id: "rei_amistosos",
    nome: "Rei dos Amistosos",
    descricao: "Mais vitórias em partidas amistosas",
    icone: "people",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "amistoso",
  },
  {
    id: "mestre_consistencia",
    nome: "Mestre da Consistência",
    descricao: "Maior aproveitamento (% de vitórias)",
    icone: "checkmark-circle",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "aproveitamento",
  },
  {
    id: "dominador",
    nome: "Dominador",
    descricao: "Maior saldo de games",
    icone: "stats-chart",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "saldo_games",
  },
  {
    id: "mais_ativo",
    nome: "Mais Ativo",
    descricao: "Maior número de partidas jogadas",
    icone: "calendar",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "total_partidas",
  },
  {
    id: "rei_ranking",
    nome: "Rei do Ranking",
    descricao: "Mais vitórias em partidas de ranking",
    icone: "podium",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "ranking",
  },
  {
    id: "veterano",
    nome: "Veterano",
    descricao: "Jogador com mais tempo de cadastro",
    icone: "time",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "veterano",
  },
  {
    id: "invencivel",
    nome: "Invencível",
    descricao: "Maior sequência atual de vitórias",
    icone: "shield-checkmark",

    cor: "#8B5CF6",
    gradiente: ["#3B82F6", "#8B5CF6"],
    tipo: "sequencia_atual",
  },
];

// ✂️ Função para limitar nome a 4 palavras
function limitarNome(nomeCompleto: string | null | undefined): string {
  if (!nomeCompleto) return "Sem nome";
  const palavras = nomeCompleto.trim().split(/\s+/);
  if (palavras.length <= 4) {
    return nomeCompleto;
  }
  return palavras.slice(0, 4).join(" ");
}

export default function RankingScreen() {
  const { user } = useAuth();
  const [badges, setBadges] = useState<BadgeComLideres[]>([]);
  const [allBadges, setAllBadges] = useState<BadgeComLideres[]>([]); // ranking completo para busca
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Filtros
  const [selectedEstado, setSelectedEstado] = useState("");
  const [selectedCidade, setSelectedCidade] = useState("");
  const [selectedCategoria, setSelectedCategoria] = useState("");
  const [selectedGenero, setSelectedGenero] = useState("");
  const [selectedFaixaEtaria, setSelectedFaixaEtaria] = useState("");
  const [cidades, setCidades] = useState<{ label: string; value: string }[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadBadges();
  }, [selectedEstado, selectedCidade, selectedCategoria, selectedGenero, selectedFaixaEtaria]);

  useEffect(() => {
    if (selectedEstado) {
      loadCidades(selectedEstado);
    } else {
      setCidades([]);
      setSelectedCidade("");
    }
  }, [selectedEstado]);

  async function loadCidades(estado: string) {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("cidade")
        .eq("estado", estado)
        .not("cidade", "is", null);

      if (error) {
        return;
      }

      const cidadesUnicas = Array.from(
        new Set(data.map((item) => item.cidade))
      ).sort();

      setCidades(
        cidadesUnicas.map((cidade) => ({
          label: cidade,
          value: cidade,
        }))
      );
    } catch (err) {
    }
  }

  async function loadBadges() {
    try {
      // Carregar todas as badges em paralelo com Promise.all
      const badgesPromises = BADGES_FIXOS.map(async (badge) => {
        const allLideres = await loadLideresPorBadge(badge);
        // Para exibição normal: top 3 + usuário logado (se não estiver no top 3)
        const top3 = allLideres.slice(0, 3);
        const usuarioNoTop3 = top3.some(p => p.is_current_user);
        const lideresDisplay = usuarioNoTop3
          ? top3
          : [...top3, ...(allLideres.find(p => p.is_current_user) ? [allLideres.find(p => p.is_current_user)!] : [])];
        return {
          badge,
          lideres: lideresDisplay,
          allLideres, // ranking completo para busca
        };
      });

      const badgesComLideres = await Promise.all(badgesPromises) as any[];
      setBadges(badgesComLideres);
      setAllBadges(badgesComLideres);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadLideresPorBadge(badge: Badge): Promise<Lider[]> {
    try {
      // Buscar todos os perfis com filtros
      let profileQuery = supabase
        .from("profiles")
        .select("id, name, nome, username, xp, categoria, categoria_sugerida, cidade, estado, elo_rating, elo_duplas, created_at, genero, data_nascimento")
        .eq("tipo_conta", "jogador")
        .is("tipo_empresa", null);

      if (selectedEstado) {
        profileQuery = profileQuery.eq("estado", selectedEstado);
      }
      if (selectedCidade) {
        profileQuery = profileQuery.eq("cidade", selectedCidade);
      }
      if (selectedCategoria) {
        profileQuery = profileQuery.or(`categoria.eq.${selectedCategoria},categoria_sugerida.eq.${selectedCategoria}`);
      }
      if (selectedGenero) {
        profileQuery = profileQuery.eq("genero", selectedGenero);
      }

      const { data: profiles } = await profileQuery;

      // Filtrar usuarios sem nome valido (client-side)
      let profilesFiltrados = profiles?.filter((p: any) => {
        const nomeValido = (p.name && p.name.trim().length > 0) || (p.nome && p.nome.trim().length > 0);
        return nomeValido;
      }) || [];
      
      // Filtrar por faixa etária (client-side)
      if (selectedFaixaEtaria && profilesFiltrados) {
        profilesFiltrados = profilesFiltrados.filter((p: any) => {
          if (!p.data_nascimento) return false;
          const idade = Math.floor(
            (new Date().getTime() - new Date(p.data_nascimento).getTime()) / 
            (1000 * 60 * 60 * 24 * 365.25)
          );
          switch (selectedFaixaEtaria) {
            case 'sub18': return idade < 18;
            case '18-25': return idade >= 18 && idade <= 25;
            case '26-35': return idade >= 26 && idade <= 35;
            case '36-45': return idade >= 36 && idade <= 45;
            case 'master': return idade > 45;
            default: return true;
          }
        });
      }

      if (!profilesFiltrados || profilesFiltrados.length === 0) {
        return [];
      }

      // Calcular valores para cada perfil baseado no tipo de badge
      const profilesComValor = await Promise.all(
        (profilesFiltrados || []).map(async (profile) => {
          let valor = 0;
          let valorFormatado = "";

          switch (badge.tipo) {
            case "elo":
            case "elo_simples":
              valor = profile.elo_rating || 1000;
              valorFormatado = `${valor}`;
              break;

            case "elo_duplas":
              valor = parseFloat(profile.elo_duplas) || 1000;
              valorFormatado = `${Math.round(valor)}`;
              break;

            case "xp":
              valor = profile.xp || 0;
              valorFormatado = `${valor}`;
              break;

            case "veterano":
              const diasDesde = Math.floor(
                (new Date().getTime() - new Date(profile.created_at).getTime()) / 
                (1000 * 60 * 60 * 24)
              );
              valor = diasDesde;
              valorFormatado = `${diasDesde}d`;
              break;

            case "vitorias":
            case "sequencia":
            case "sequencia_atual":
            case "aproveitamento":
            case "saldo_games":
            case "total_partidas":
              const { data: matches } = await supabase
                .from("matches")
                .select("*")
                .or(`player1_id.eq.${profile.id},player2_id.eq.${profile.id}`)
                .eq("status", "confirmed");

              const { data: torneioMatches } = await supabase
                .from("partidas_torneio")
                .select("*")
                .or(`player1_id.eq.${profile.id},player2_id.eq.${profile.id}`)
                .eq("resultado_confirmado", true);

              const todasPartidas = [...(matches || []), ...(torneioMatches || [])];
              
              if (badge.tipo === "total_partidas") {
                valor = todasPartidas.length;
                valorFormatado = `${valor}`;
              } else if (badge.tipo === "vitorias") {
                const vitorias = todasPartidas.filter(
                  (m: any) => m.winner_id === profile.id || m.vencedor_id === profile.id
                ).length;
                valor = vitorias;
                valorFormatado = `${vitorias}`;
              } else if (badge.tipo === "aproveitamento") {
                const vitorias = todasPartidas.filter(
                  (m: any) => m.winner_id === profile.id || m.vencedor_id === profile.id
                ).length;
                const aproveitamento = todasPartidas.length > 0 
                  ? Math.round((vitorias / todasPartidas.length) * 100) 
                  : 0;
                valor = aproveitamento;
                valorFormatado = `${aproveitamento}%`;
              } else if (badge.tipo === "sequencia" || badge.tipo === "sequencia_atual") {
                // Calcular maior sequência de vitórias
                const partidasOrdenadas = todasPartidas.sort((a: any, b: any) => {
                  const dateA = new Date(a.created_at || a.data_partida).getTime();
                  const dateB = new Date(b.created_at || b.data_partida).getTime();
                  return dateA - dateB;
                });
                
                let sequenciaAtual = 0;
                let maiorSequencia = 0;
                
                for (const partida of partidasOrdenadas) {
                  const venceu = partida.winner_id === profile.id || partida.vencedor_id === profile.id;
                  if (venceu) {
                    sequenciaAtual++;
                    if (sequenciaAtual > maiorSequencia) {
                      maiorSequencia = sequenciaAtual;
                    }
                  } else {
                    sequenciaAtual = 0;
                  }
                }
                
                if (badge.tipo === "sequencia_atual") {
                  valor = sequenciaAtual;
                } else {
                  valor = maiorSequencia;
                }
                valorFormatado = `${valor}`;
              } else if (badge.tipo === "saldo_games") {
                // Calcular saldo de games (games ganhos - games perdidos)
                let gamesGanhos = 0;
                let gamesPerdidos = 0;
                
                for (const partida of todasPartidas) {
                  // Parsear o campo score: "6-1, 6-2, 7-5"
                  const score = partida.score || partida.placar || "";
                  if (!score) continue;
                  
                  const isPlayer1 = partida.player1_id === profile.id || partida.jogador1_id === profile.id;
                  
                  // Split por vírgula para separar os sets
                  const sets = score.split(",").map((s: string) => s.trim());
                  
                  for (const set of sets) {
                    // Split por hífen para pegar os games: "6-1" -> [6, 1]
                    const games = set.split("-").map((g: string) => parseInt(g.trim()) || 0);
                    if (games.length !== 2) continue;
                    
                    if (isPlayer1) {
                      gamesGanhos += games[0];  // Primeiro número é do player1
                      gamesPerdidos += games[1]; // Segundo número é do player2
                    } else {
                      gamesGanhos += games[1];   // Segundo número é do player2
                      gamesPerdidos += games[0]; // Primeiro número é do player1
                    }
                  }
                }
                
                valor = gamesGanhos - gamesPerdidos;
                valorFormatado = valor > 0 ? `+${valor}` : `${valor}`;
              }
              break;

            case "torneio":
              // Contar vitórias em torneios excluindo partidas de bye
              const { data: torneioWins } = await supabase
                .from("partidas_torneio")
                .select("id, player1_name, player2_name")
                .eq("vencedor_id", profile.id)
                .eq("status", "finalizada");
              // Filtrar partidas de bye (onde algum jogador é "Bye")
              const vitoriasSemBye = (torneioWins || []).filter((p: any) => {
                const p1 = (p.player1_name || "").toLowerCase();
                const p2 = (p.player2_name || "").toLowerCase();
                return !p1.includes("bye") && !p2.includes("bye");
              });
              valor = vitoriasSemBye.length;
              valorFormatado = `${valor}`;
              break;

            case "amistoso":
              const { data: amistosoWins } = await supabase
                .from("matches")
                .select("*")
                .eq("winner_id", profile.id)
                .eq("match_type", "amistoso")
                .eq("status", "confirmed");
              valor = amistosoWins?.length || 0;
              valorFormatado = `${valor}`;
              break;

            case "ranking":
              const { data: rankingWins } = await supabase
                .from("matches")
                .select("*")
                .eq("winner_id", profile.id)
                .eq("match_type", "ranking")
                .eq("status", "confirmed");
              valor = rankingWins?.length || 0;
              valorFormatado = `${valor}`;
              break;
          }

          return {
            user_id: profile.id,
            nome: (profile.nome || profile.name || profile.username || "Sem nome").trim(),
            valor,
            valorFormatado,
            categoria: profile.categoria_sugerida || profile.categoria || "Sem categoria",
            cidade: profile.cidade || "",
            estado: profile.estado || "",
            is_current_user: profile.id === user?.id,
          };
        })
      );

      // Ordenar todos
      const sorted = profilesComValor
        .filter((p) => p.valor > 0)
        .sort((a, b) => b.valor - a.valor)
        .map((p, index) => ({
          ...p,
          posicao: index + 1,
        }));

      // Retorna o ranking completo (a limitação para exibição é feita em loadBadges)
      return sorted;
    } catch (err) {
      return [];
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadBadges();
  }

  function clearFilters() {
    setSelectedEstado("");
    setSelectedCidade("");
    setSelectedCategoria("");
    setSelectedGenero("");
    setSelectedFaixaEtaria("");
  }

  function renderBadgeCard({ item }: { item: BadgeComLideres }) {
    const { badge, lideres } = item;

    return (
      <View style={styles.badgeCard}>
        {/* 🎨 Header com gradiente e ícone */}
        <LinearGradient
          colors={badge.gradiente as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.badgeHeaderGradient}
        >
          <View style={styles.headerContent}>
            <View style={styles.iconContainer}>
              <Ionicons name={badge.icone as any} size={22} color="#FFF" />
            </View>
            <View style={styles.headerTextContainer}>
              <Text style={styles.badgeNome}>{badge.nome}</Text>
              <Text style={styles.badgeDescricao}>{badge.descricao}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Líderes - Design limpo mantido */}
        <View style={styles.lideresContainer}>
          {lideres.length === 0 ? (
            <Text style={styles.emptyText}>Nenhum dado disponível</Text>
          ) : (
            lideres.map((lider) => (
              <TouchableOpacity
                key={lider.user_id}
                style={[
                  styles.liderRow,
                  lider.is_current_user && styles.currentUserRow,
                ]}
                onPress={() => router.push(`/atleta/${lider.user_id}` as any)}
              >
                {/* Posição minimalista */}
                <View style={styles.posicaoContainer}>
                  {lider.posicao <= 3 ? (
                    <Text style={styles.medalEmoji}>
                      {lider.posicao === 1 ? '🥇' : lider.posicao === 2 ? '🥈' : '🥉'}
                    </Text>
                  ) : (
                    <Text style={styles.posicaoText}>{lider.posicao}º</Text>
                  )}
                </View>

                {/* Nome e Info - com limitador de 4 palavras */}
                <View style={styles.liderInfo}>
                  <Text style={styles.liderNome}>
                    {limitarNome(lider.nome)}
                    {lider.is_current_user && " (Você)"}
                  </Text>
                  <Text style={styles.liderDetalhes}>
                    {lider.categoria}
                    {lider.estado && ` • ${lider.estado}`}
                  </Text>
                </View>

                {/* 💜 Valor sempre roxo */}
                <Text style={styles.valorText}>
                  {lider.valorFormatado || lider.valor}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Barra de Busca e Filtro - Clean */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={18} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar jogador"
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity
          style={styles.filterIconButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="filter" size={20} color="#6D4AFF" />
        </TouchableOpacity>
      </View>

      {/* Filtros */}
      {showFilters && (
        <View style={styles.filtersContainer}>
          <Dropdown
            data={ESTADOS}
            labelField="label"
            valueField="value"
            placeholder="Estado"
            value={selectedEstado}
            onChange={(item) => setSelectedEstado(item.value)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />

          <Dropdown
            data={cidades}
            labelField="label"
            valueField="value"
            placeholder="Cidade"
            value={selectedCidade}
            onChange={(item) => setSelectedCidade(item.value)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
            disable={!selectedEstado}
          />

          <Dropdown
            data={CATEGORIAS}
            labelField="label"
            valueField="value"
            placeholder="Categoria"
            value={selectedCategoria}
            onChange={(item) => setSelectedCategoria(item.value)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />

          <Dropdown
            data={GENEROS}
            labelField="label"
            valueField="value"
            placeholder="Gênero"
            value={selectedGenero}
            onChange={(item) => setSelectedGenero(item.value)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />

          <Dropdown
            data={FAIXAS_ETARIAS}
            labelField="label"
            valueField="value"
            placeholder="Faixa Etária"
            value={selectedFaixaEtaria}
            onChange={(item) => setSelectedFaixaEtaria(item.value)}
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
          />

          <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
            <Text style={styles.clearButtonText}>Limpar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lista de Badges */}
      <FlatList
        data={badges.map((b: any) => ({
          ...b,
          lideres: searchQuery.trim()
            ? (b.allLideres || b.lideres).filter((l: any) =>
                l.nome.toLowerCase().includes(searchQuery.trim().toLowerCase())
              )
            : b.lideres,
        }))}
        keyExtractor={(item) => item.badge.id}
        renderItem={renderBadgeCard}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#6D4AFF"]}
          />
        }
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FAFAFA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F8F8",
    borderRadius: 24,
    paddingHorizontal: 12,
    height: 42,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
  },
  filterIconButton: {
    width: 42,
    height: 42,
    borderRadius: 24,
    backgroundColor: "#F8F8F8",
    justifyContent: "center",
    alignItems: "center",
  },
  filtersContainer: {
    backgroundColor: "#FFF",
    padding: 16,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  dropdown: {
    height: 44,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: "#FFF",
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: "#9CA3AF",
  },
  dropdownSelectedText: {
    fontSize: 14,
    color: "#111827",
  },
  clearButton: {
    backgroundColor: "#F8F8F8",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  clearButtonText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#6B7280",
  },
  listContainer: {
    padding: 16,
    gap: 16,
  },
  badgeCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#8B5CF6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  // 🎨 Header com gradiente e ícone
  badgeHeaderGradient: {
    padding: 16,
    paddingVertical: 18,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTextContainer: {
    flex: 1,
  },
  badgeNome: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 3,
  },
  badgeDescricao: {
    fontSize: 12,
    color: "rgba(255,255,255,0.9)",
  },
  lideresContainer: {
    padding: 14,
    gap: 6,
  },
  liderRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#FAFAFA",
    borderRadius: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "#8a5cf64b",
  },
  currentUserRow: {
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#E9D5FF",
  },
  posicaoContainer: {
    width: 28,
    alignItems: "center",
  },
  medalEmoji: {
    fontSize: 18,
  },
  posicaoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#9CA3AF",
  },
  liderInfo: {
    flex: 1,
  },
  liderNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  liderDetalhes: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  // 💜 Valor sempre roxo
  valorText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#8B5CF6",
  },
  emptyText: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 16,
  },
});
