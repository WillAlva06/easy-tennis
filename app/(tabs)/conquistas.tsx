// app/(tabs)/conquistas.tsx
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
import { Dropdown } from "react-native-element-dropdown";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";

interface Badge {
  id: string;
  nome: string;
  descricao: string;
  icone: any;
  cor: string;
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

// Badges - Design leve e moderno
const BADGES_FIXOS: Badge[] = [
  {
    id: "maiores_elos",
    nome: "Maiores ELOs",
    descricao: "Jogadores com maior rating ELO",
    icone: "trending-up",
    cor: "#8B5CF6",
    tipo: "elo",
  },
  {
    id: "maior_xp",
    nome: "Maior Pontuação XP",
    descricao: "Jogadores com mais experiência acumulada",
    icone: "flash",
    cor: "#6D4AFF",
    tipo: "xp",
  },
  {
    id: "sequencia_vitorias",
    nome: "Maior Sequência de Vitórias",
    descricao: "Maior número de vitórias consecutivas",
    icone: "flame",
    cor: "#F59E0B",
    tipo: "sequencia",
  },
  {
    id: "mais_vitorias",
    nome: "Mais Vitórias",
    descricao: "Jogadores com mais vitórias totais",
    icone: "medal",
    cor: "#EAB308",
    tipo: "vitorias",
  },
  {
    id: "campeao_torneios",
    nome: "Campeão de Torneios",
    descricao: "Mais vitórias em torneios oficiais",
    icone: "trophy",
    cor: "#A855F7",
    tipo: "torneio",
  },
  {
    id: "rei_amistosos",
    nome: "Rei dos Amistosos",
    descricao: "Mais vitórias em partidas amistosas",
    icone: "people",
    cor: "#EC4899",
    tipo: "amistoso",
  },
  {
    id: "mestre_consistencia",
    nome: "Mestre da Consistência",
    descricao: "Maior aproveitamento (% de vitórias)",
    icone: "checkmark-circle",
    cor: "#10B981",
    tipo: "aproveitamento",
  },
  {
    id: "dominador",
    nome: "Dominador",
    descricao: "Maior saldo de games",
    icone: "stats-chart",
    cor: "#F97316",
    tipo: "saldo_games",
  },
  {
    id: "mais_ativo",
    nome: "Mais Ativo",
    descricao: "Maior número de partidas jogadas",
    icone: "calendar",
    cor: "#3B82F6",
    tipo: "total_partidas",
  },
  {
    id: "rei_ranking",
    nome: "Rei do Ranking",
    descricao: "Mais vitórias em partidas de ranking",
    icone: "podium",
    cor: "#14B8A6",
    tipo: "ranking",
  },
  {
    id: "veterano",
    nome: "Veterano",
    descricao: "Jogador com mais tempo de cadastro",
    icone: "time",
    cor: "#6366F1",
    tipo: "veterano",
  },
  {
    id: "invencivel",
    nome: "Invencível",
    descricao: "Maior sequência atual de vitórias",
    icone: "shield-checkmark",
    cor: "#EF4444",
    tipo: "sequencia_atual",
  },
];

export default function RankingScreen() {
  const { user } = useAuth();
  const [badges, setBadges] = useState<BadgeComLideres[]>([]);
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
      const badgesComLideres: BadgeComLideres[] = [];

      for (const badge of BADGES_FIXOS) {
        const lideres = await loadLideresPorBadge(badge);
        badgesComLideres.push({
          badge,
          lideres,
        });
      }

      setBadges(badgesComLideres);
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
        .select("id, name, username, xp, categoria, cidade, estado, elo_rating, created_at, genero, data_nascimento")
        .eq("tipo_conta", "jogador");

      if (selectedEstado) {
        profileQuery = profileQuery.eq("estado", selectedEstado);
      }
      if (selectedCidade) {
        profileQuery = profileQuery.eq("cidade", selectedCidade);
      }
      if (selectedCategoria) {
        profileQuery = profileQuery.eq("categoria", selectedCategoria);
      }
      if (selectedGenero) {
        profileQuery = profileQuery.eq("genero", selectedGenero);
      }

      const { data: profiles } = await profileQuery;

      // Filtrar por faixa etária (client-side)
      let profilesFiltrados = profiles;
      if (selectedFaixaEtaria && profiles) {
        profilesFiltrados = profiles.filter((p: any) => {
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
        profilesFiltrados.map(async (profile) => {
          let valor = 0;
          let valorFormatado = "";

          switch (badge.tipo) {
            case "elo":
              valor = profile.elo_rating || 1000;
              valorFormatado = `${valor}`;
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
                .eq("status", "confirmed")
                .order("match_date", { ascending: true });

              if (badge.tipo === "vitorias") {
                valor = matches
                  ? matches.filter((m: any) => m.winner_id === profile.id).length
                  : 0;
                valorFormatado = `${valor}`;
              } else if (badge.tipo === "total_partidas") {
                valor = matches ? matches.length : 0;
                valorFormatado = `${valor}`;
              } else if (badge.tipo === "aproveitamento") {
                const totalPartidas = matches ? matches.length : 0;
                const vitorias = matches
                  ? matches.filter((m: any) => m.winner_id === profile.id).length
                  : 0;
                valor = totalPartidas > 0 ? Math.round((vitorias / totalPartidas) * 100) : 0;
                valorFormatado = `${valor}%`;
              } else if (badge.tipo === "saldo_games") {
                let saldo = 0;
                matches?.forEach((match: any) => {
                  if (!match.score) return;
                  const sets = match.score.split(',').map((s: string) => s.trim());
                  sets.forEach((set: string) => {
                    const games = set.split('-').map((g: string) => parseInt(g.trim()));
                    if (games.length === 2 && !isNaN(games[0]) && !isNaN(games[1])) {
                      if (match.player1_id === profile.id) {
                        saldo += games[0] - games[1];
                      } else {
                        saldo += games[1] - games[0];
                      }
                    }
                  });
                });
                valor = saldo;
                valorFormatado = saldo > 0 ? `+${saldo}` : `${saldo}`;
              } else if (badge.tipo === "sequencia") {
                let sequenciaAtual = 0;
                let maiorSequencia = 0;
                matches?.forEach((match: any) => {
                  if (match.winner_id === profile.id) {
                    sequenciaAtual++;
                    maiorSequencia = Math.max(maiorSequencia, sequenciaAtual);
                  } else {
                    sequenciaAtual = 0;
                  }
                });
                valor = maiorSequencia;
                valorFormatado = `${valor}`;
              } else if (badge.tipo === "sequencia_atual") {
                let sequenciaAtual = 0;
                const matchesRecentes = matches ? [...matches].reverse() : [];
                for (const match of matchesRecentes) {
                  if (match.winner_id === profile.id) {
                    sequenciaAtual++;
                  } else {
                    break;
                  }
                }
                valor = sequenciaAtual;
                valorFormatado = `${valor}`;
              }
              break;

            case "torneio":
            case "amistoso":
            case "ranking":
              const { data: matchesTipo } = await supabase
                .from("matches")
                .select("*")
                .or(`player1_id.eq.${profile.id},player2_id.eq.${profile.id}`)
                .eq("status", "confirmed")
                .eq("tipo", badge.tipo);

              valor = matchesTipo
                ? matchesTipo.filter((m: any) => m.winner_id === profile.id)
                    .length
                : 0;
              valorFormatado = `${valor}`;
              break;
          }

          return {
            ...profile,
            valor,
            valorFormatado,
          };
        })
      );

      // Ordenar por valor
      profilesComValor.sort((a, b) => b.valor - a.valor);

      // Pegar top 3
      const top3 = profilesComValor.slice(0, 3);

      // Montar lista de líderes
      const lideres: Lider[] = top3.map((profile, index) => ({
        posicao: index + 1,
        user_id: profile.id,
        nome: profile.name || "Jogador",
        valor: profile.valor,
        valorFormatado: profile.valorFormatado,
        categoria: profile.categoria || "Sem categoria",
        cidade: profile.cidade || "",
        estado: profile.estado || "",
        is_current_user: profile.id === user?.id,
      }));

      // Adicionar usuário atual se não estiver no top 3
      if (user?.id) {
        const userProfile = profilesComValor.find((p) => p.id === user.id);
        if (userProfile && !lideres.find((l) => l.is_current_user)) {
          const userPosition =
            profilesComValor.findIndex((p) => p.id === user.id) + 1;
          lideres.push({
            posicao: userPosition,
            user_id: userProfile.id,
            nome: userProfile.name || "Você",
            valor: userProfile.valor,
            valorFormatado: userProfile.valorFormatado,
            categoria: userProfile.categoria || "Sem categoria",
            cidade: userProfile.cidade || "",
            estado: userProfile.estado || "",
            is_current_user: true,
          });
        }
      }

      return lideres;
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
        {/* Header da Badge - Design leve */}
        <View style={styles.badgeHeader}>
          <View style={[styles.badgeIcon, { backgroundColor: badge.cor + "10" }]}>
            <Ionicons name={badge.icone as any} size={16} color={badge.cor} />
          </View>
          <View style={styles.badgeInfo}>
            <Text style={styles.badgeNome}>{badge.nome}</Text>
            <Text style={styles.badgeDescricao}>{badge.descricao}</Text>
          </View>
        </View>

        {/* Líderes - Design minimalista */}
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

                {/* Nome e Info */}
                <View style={styles.liderInfo}>
                  <Text style={styles.liderNome}>
                    {lider.nome}
                    {lider.is_current_user && " (Você)"}
                  </Text>
                  <Text style={styles.liderDetalhes}>
                    {lider.categoria}
                    {lider.cidade && ` • ${lider.cidade}`}
                  </Text>
                </View>

                {/* Valor clean */}
                <Text style={[styles.valorText, { color: badge.cor }]}>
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
        data={badges}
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
    gap: 12,
  },
  badgeCard: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  badgeHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 10,
  },
  badgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeInfo: {
    flex: 1,
  },
  badgeNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 1,
  },
  badgeDescricao: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  lideresContainer: {
    gap: 6,
  },
  liderRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    backgroundColor: "#FAFAFA",
    borderRadius: 10,
    gap: 10,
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
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 1,
  },
  liderDetalhes: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  valorText: {
    fontSize: 15,
    fontWeight: "700",
  },
  emptyText: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 16,
  },
});
