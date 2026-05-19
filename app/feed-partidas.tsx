import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../components/AppHeader";
import BottomTabBar from "../components/BottomTabBar";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useAuth } from "../context/AuthContext";
import { usePlano } from "../hooks/usePlano";
import { supabase } from "../lib/supabase";
import { sendNotification } from "../lib/notifications";
import ShareMatchModal from "../components/ShareMatchModal";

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

interface Partida {
  id: string;
  player1_id: string;
  player1_name: string;
  player2_id: string;
  player2_name: string;
  modalidade: "simples" | "duplas";
  parceiro_id: string | null;
  parceiro_nome: string | null;
  jogador3_id: string | null;
  jogador3_nome: string | null;
  winner_id: string | null;
  winner_name: string | null;
  score: string | null;
  match_type: string;
  game_format: string;
  location: string | null;
  match_date: string;
  status: string;
  created_at: string;
  resultado_lancado_por: string | null;
  ranking_id: string | null;
  player1_avatar?: string | null;
  player2_avatar?: string | null;
  torneio_nome?: string;  // ✅ Nome do torneio
  torneio_id?: string | null;  // ✅ ID do torneio
  ranking_nome: string | null;  // ✅ NOVO: Nome do ranking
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

export default function FeedPartidasScreen() {
  const { user } = useAuth();
  const { isPremium } = usePlano();
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtro, setFiltro] = useState<"todas" | "minhas" | "amigos">("todas");
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Filtros avançados
  const [selectedEstado, setSelectedEstado] = useState("");
  const [selectedCidade, setSelectedCidade] = useState("");
  const [selectedCategoria, setSelectedCategoria] = useState("");
  const [selectedGenero, setSelectedGenero] = useState("");
  const [selectedFaixaEtaria, setSelectedFaixaEtaria] = useState("");
  const [cidades, setCidades] = useState<{ label: string; value: string }[]>([]);
  const [playerAvatars, setPlayerAvatars] = useState<{ [key: string]: string | null }>({});
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [selectedPartidaForShare, setSelectedPartidaForShare] = useState<Partida | null>(null);

  useEffect(() => {
    loadPartidas();
  }, [filtro, selectedEstado, selectedCidade, selectedCategoria, selectedGenero, selectedFaixaEtaria]);

  useEffect(() => {
    if (searchQuery.trim()) {
      searchPartidas(searchQuery);
    } else {
      loadPartidas();
    }
  }, [searchQuery]);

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
      console.error("Erro ao carregar cidades:", err);
    }
  }

  async function applyFilters(todasPartidas: Partida[]) {
    let filtradas = todasPartidas;

    if (selectedEstado) {
      const { data: playersInState } = await supabase
        .from("profiles")
        .select("id")
        .eq("estado", selectedEstado)
        .then(res => ({ data: res.data || [] }));

      const playerIds = playersInState.map((p: any) => p.id);
      filtradas = filtradas.filter(p =>
        playerIds.includes(p.player1_id) || playerIds.includes(p.player2_id)
      );

      if (selectedCidade) {
        const { data: playersInCity } = await supabase
          .from("profiles")
          .select("id")
          .eq("estado", selectedEstado)
          .eq("cidade", selectedCidade)
          .then(res => ({ data: res.data || [] }));

        const cityPlayerIds = playersInCity.map((p: any) => p.id);
        filtradas = filtradas.filter(p =>
          cityPlayerIds.includes(p.player1_id) || cityPlayerIds.includes(p.player2_id)
        );
      }
    }

    if (selectedCategoria) {
      const { data: playersByCategory } = await supabase
        .from("profiles")
        .select("id")
        .eq("categoria", selectedCategoria)
        .then(res => ({ data: res.data || [] }));

      const playerIds = playersByCategory.map((p: any) => p.id);
      filtradas = filtradas.filter(p =>
        playerIds.includes(p.player1_id) || playerIds.includes(p.player2_id)
      );
    }

    if (selectedGenero) {
      const { data: playersByGender } = await supabase
        .from("profiles")
        .select("id")
        .eq("genero", selectedGenero)
        .then(res => ({ data: res.data || [] }));

      const playerIds = playersByGender.map((p: any) => p.id);
      filtradas = filtradas.filter(p =>
        playerIds.includes(p.player1_id) || playerIds.includes(p.player2_id)
      );
    }

    if (selectedFaixaEtaria) {
      const { data: playersByAge } = await supabase
        .from("profiles")
        .select("id")
        .eq("faixa_etaria", selectedFaixaEtaria)
        .then(res => ({ data: res.data || [] }));

      const playerIds = playersByAge.map((p: any) => p.id);
      filtradas = filtradas.filter(p =>
        playerIds.includes(p.player1_id) || playerIds.includes(p.player2_id)
      );
    }

    return filtradas;
  }

  async function loadPartidas() {
    try {
      setLoading(true);

      let seguindoIds: string[] = [];
      if (filtro === "amigos" && user?.id) {
        const { data: followingData } = await supabase
          .from("followers")
          .select("following_id")
          .eq("follower_id", user.id);

        seguindoIds = followingData?.map((f: any) => f.following_id) || [];
      }

      // ✅ CORRIGIDO: join com rankings para buscar o nome
      let queryAmistoso = supabase
        .from("matches")
        .select("*, resultado_lancado_por, rankings(nome)")
        .in("status", ["pending", "confirmed"])
        .order("created_at", { ascending: false })
        .limit(100);

      if (filtro === "minhas") {
        queryAmistoso = queryAmistoso.or(
          `player1_id.eq.${user?.id},player2_id.eq.${user?.id},parceiro_id.eq.${user?.id},jogador3_id.eq.${user?.id}`
        );
      } else if (filtro === "amigos") {
        if (seguindoIds.length > 0) {
          queryAmistoso = queryAmistoso.or(
            seguindoIds.map((id: string) => `player1_id.eq.${id},player2_id.eq.${id}`).join(",")
          );
        } else {
          queryAmistoso = queryAmistoso.eq("id", "");
        }
      }

      const { data: amistosoData } = await queryAmistoso;

      // ✅ CORRIGIDO: Filtrar partidas de torneio APENAS as com resultado_confirmado = true
      let queryTorneio = supabase
        .from("partidas_torneio")
        .select(
          "id, torneio_id, player1_id, player1_name, player2_id, player2_name, placar, vencedor_id, status, data_hora, resultado_confirmado, resultado_lancado_por, created_at, categoria, fase, modalidade, parceiro_id, parceiro_name, jogador3_id, jogador3_name, torneios(nome)"
        )
        .not("player1_id", "is", null)
        .not("player2_id", "is", null)
        .eq("resultado_confirmado", true)  // ✅ SÓ MOSTRA COM RESULTADO CONFIRMADO
        .eq("tipo_partida", "chave")  // ✅ APENAS PARTIDAS DE CHAVE (TORNEIO)
        .order("created_at", { ascending: false })
        .limit(100);

      if (filtro === "minhas") {
        queryTorneio = queryTorneio.or(
          `player1_id.eq.${user?.id},player2_id.eq.${user?.id}`
        );
      } else if (filtro === "amigos") {
        if (seguindoIds.length > 0) {
          queryTorneio = queryTorneio.or(
            seguindoIds.map((id: string) => `player1_id.eq.${id},player2_id.eq.${id}`).join(",")
          );
        } else {
          queryTorneio = queryTorneio.eq("id", "");
        }
      }

      const { data: torneioData } = await queryTorneio;

      const partidasAmistoso = (amistosoData || []).map((p: any) => ({
        id: p.id,
        player1_id: p.player1_id,
        player1_name: p.player1_name,
        player2_id: p.player2_id,
        player2_name: p.player2_name,
        modalidade: p.modalidade || "simples",
        parceiro_id: p.parceiro_id,
        parceiro_nome: p.parceiro_nome,
        jogador3_id: p.jogador3_id,
        jogador3_nome: p.jogador3_nome,
        winner_id: p.winner_id,
        winner_name: p.winner_name,
        score: p.score,
        match_type: p.match_type || "amistoso",
        game_format: p.game_format,
        location: p.location,
        match_date: p.match_date,
        status: p.status,
        created_at: p.created_at,
        resultado_lancado_por: p.resultado_lancado_por,
        ranking_id: p.ranking_id,
        ranking_nome: p.rankings?.nome || null,  // ✅ NOVO: Nome do ranking
      }));

      const partidasTorneio = (torneioData || []).map((p: any) => {
        const nomeToruneio = p.torneios?.nome || "Torneio";

        return {
          id: p.id,
          // Preservar player1/player2 originais (time 1 e time 2)
          player1_id: p.player1_id,
          player1_name: p.player1_name,
          player2_id: p.player2_id,
          player2_name: p.player2_name,
          modalidade: p.modalidade || "simples",
          // Preservar parceiros originais: parceiro = time 1, jogador3 = time 2
          parceiro_id: p.parceiro_id || null,
          parceiro_nome: p.parceiro_name || null,
          jogador3_id: p.jogador3_id || null,
          jogador3_nome: p.jogador3_name || null,
          // winner_id aponta para o player1_id ou player2_id do time vencedor
          winner_id: p.vencedor_id,
          winner_name: p.vencedor_id === p.player1_id ? p.player1_name : p.player2_name,
          score: p.placar,
          match_type: "torneio",
          game_format: nomeToruneio,
          location: null,
          match_date: p.data_hora,
          status: p.resultado_confirmado ? "confirmed" : "pending",
          created_at: p.created_at,
          resultado_lancado_por: p.resultado_lancado_por,
          ranking_id: null,
          torneio_nome: nomeToruneio,
          torneio_id: p.torneio_id || null,
          ranking_nome: null,
        };
      });

      let todasPartidas = [...partidasAmistoso, ...partidasTorneio].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      // ✅ CORRIGIDO: Enriquecer placar das partidas de ranking com tiebreak
      const rankingPartidas = todasPartidas.filter(p => p.match_type === "ranking");

      if (rankingPartidas.length > 0) {
        const jogadorIds = new Set<string>();
        rankingPartidas.forEach(p => {
          jogadorIds.add(p.player1_id);
          jogadorIds.add(p.player2_id);
        });

        const { data: rankingPlacarData } = await supabase
          .from("ranking_partidas")
          .select("jogador1_id, jogador2_id, placar_jogador1, placar_jogador2, data_partida, status")
          .in("jogador1_id", Array.from(jogadorIds))
          .order("data_partida", { ascending: false })
          .limit(200);

        if (rankingPlacarData && rankingPlacarData.length > 0) {
          todasPartidas = todasPartidas.map(p => {
            if (p.match_type !== "ranking") return p;

            const matchData = rankingPlacarData.find((rp: any) =>
              (rp.jogador1_id === p.player1_id && rp.jogador2_id === p.player2_id) ||
              (rp.jogador1_id === p.player2_id && rp.jogador2_id === p.player1_id)
            );

            if (!matchData) return p;

            const p1 = matchData.placar_jogador1 || [];
            const p2 = matchData.placar_jogador2 || [];

            if (p1.length === 0) return p;

            const games1 = p1[0] ?? 0;
            const games2 = p2[0] ?? 0;
            const tb1 = p1[1];
            const tb2 = p2[1];

            let scoreStr = `${games1}-${games2}`;

            if (tb1 !== undefined && tb2 !== undefined) {
              const tbMax = Math.max(Number(tb1), Number(tb2));
              const tbMin = Math.min(Number(tb1), Number(tb2));
              scoreStr += ` (${tbMax}-${tbMin})`;
            }

            return { ...p, score: scoreStr };
          });
        }
      }

      if (selectedEstado || selectedCidade || selectedCategoria || selectedGenero || selectedFaixaEtaria) {
        todasPartidas = await applyFilters(todasPartidas);
      }
      setPartidas(todasPartidas);
    } catch (err) {
      console.error("Erro ao carregar partidas:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function searchPartidas(query: string) {
    try {
      setLoading(true);
      const searchTerm = query.toLowerCase().trim();

      const { data: playersData } = await supabase
        .from("profiles")
        .select("id, name")
        .ilike("name", `%${searchTerm}%`)
        .limit(50);

      const playerIds = playersData?.map((p: any) => p.id) || [];

      if (playerIds.length === 0) {
        setPartidas([]);
        setLoading(false);
        return;
      }

      const { data: amistosoData } = await supabase
        .from("matches")
        .select("*, resultado_lancado_por, rankings(nome)")
        .in("status", ["pending", "confirmed"])
        .or(
          playerIds.map((id: string) => `player1_id.eq.${id},player2_id.eq.${id},parceiro_id.eq.${id},jogador3_id.eq.${id}`).join(",")
        )
        .order("created_at", { ascending: false })
        .limit(100);

      // ✅ CORRIGIDO: Filtrar partidas de torneio com resultado_confirmado = true
      const { data: torneioData } = await supabase
        .from("partidas_torneio")
        .select(
          "id, torneio_id, player1_id, player1_name, player2_id, player2_name, placar, vencedor_id, status, data_hora, resultado_confirmado, resultado_lancado_por, created_at, categoria, fase, modalidade, parceiro_id, parceiro_name, jogador3_id, jogador3_name, torneios(nome)"
        )
        .not("player1_id", "is", null)
        .not("player2_id", "is", null)
        .eq("resultado_confirmado", true)  // ✅ SÓ MOSTRA COM RESULTADO CONFIRMADO
        .eq("tipo_partida", "chave")  // ✅ APENAS PARTIDAS DE CHAVE
        .or(
          playerIds.map((id: string) => `player1_id.eq.${id},player2_id.eq.${id}`).join(",")
        )
        .order("created_at", { ascending: false })
        .limit(100);

      const partidasAmistoso = (amistosoData || []).map((p: any) => ({
        id: p.id,
        player1_id: p.player1_id,
        player1_name: p.player1_name,
        player2_id: p.player2_id,
        player2_name: p.player2_name,
        modalidade: p.modalidade || "simples",
        parceiro_id: p.parceiro_id,
        parceiro_nome: p.parceiro_nome,
        jogador3_id: p.jogador3_id,
        jogador3_nome: p.jogador3_nome,
        winner_id: p.winner_id,
        winner_name: p.winner_name,
        score: p.score,
        match_type: p.match_type || "amistoso",
        game_format: p.game_format,
        location: p.location,
        match_date: p.match_date,
        status: p.status,
        created_at: p.created_at,
        resultado_lancado_por: p.resultado_lancado_por,
        ranking_id: p.ranking_id,
        ranking_nome: p.rankings?.nome || null,  // ✅ NOVO
      }));

      const partidasTorneio = (torneioData || []).map((p: any) => {
        const nomeToruneio = p.torneios?.nome || "Torneio";

        return {
          id: p.id,
          player1_id: p.player1_id,
          player1_name: p.player1_name,
          player2_id: p.player2_id,
          player2_name: p.player2_name,
          modalidade: p.modalidade || "simples",
          parceiro_id: p.parceiro_id || null,
          parceiro_nome: p.parceiro_name || null,
          jogador3_id: p.jogador3_id || null,
          jogador3_nome: p.jogador3_name || null,
          winner_id: p.vencedor_id,
          winner_name: p.vencedor_id === p.player1_id ? p.player1_name : p.player2_name,
          score: p.placar,
          match_type: "torneio",
          game_format: nomeToruneio,
          location: null,
          match_date: p.data_hora,
          status: p.resultado_confirmado ? "confirmed" : "pending",
          created_at: p.created_at,
          resultado_lancado_por: p.resultado_lancado_por,
          ranking_id: null,
          torneio_nome: nomeToruneio,
          torneio_id: p.torneio_id || null,
          ranking_nome: null,
        };
      });

      const todasPartidas = [...partidasAmistoso, ...partidasTorneio].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setPartidas(todasPartidas);
    } catch (err) {
      console.error("Erro ao buscar partidas:", err);
      setPartidas([]);
    } finally {
      setLoading(false);
    }
  }

  async function confirmarPartida(partida: Partida) {
    if (!user?.id || processingIds.has(partida.id)) return;

    const isMinhaPartida =
      partida.player1_id === user.id || partida.player2_id === user.id;
    const lancouResultado = partida.resultado_lancado_por === user.id;

    if (!isMinhaPartida) {
      Alert.alert("Atenção", "Esta não é sua partida.");
      return;
    }

    if (lancouResultado) {
      return;
    }

    setProcessingIds((prev) => new Set(prev).add(partida.id));

    try {
      if (partida.match_type === "torneio") {
        // 1. Confirmar na tabela partidas_torneio
        const { error } = await supabase
          .from("partidas_torneio")
          .update({ resultado_confirmado: true, status: "confirmed" })
          .eq("id", partida.id);

        if (error) throw error;

        // 2. ✅ Atualizar o registro espelho em matches para 'confirmed'
        // Isso aciona o trigger de ELO centralizado que processa todos os tipos de partida
        if (partida.torneio_id) {
          const { error: matchError } = await supabase
            .from("matches")
            .update({ status: "confirmed" })
            .eq("tournament_id", partida.torneio_id)
            .eq("player1_id", partida.player1_id)
            .eq("player2_id", partida.player2_id)
            .eq("status", "pending");

          if (matchError) {
            console.error("⚠️ Erro ao confirmar match espelho de torneio:", matchError);
            // Não lança erro — a confirmação principal já foi salva
          }
        }
      } else {
        const { error } = await supabase
          .from("matches")
          .update({ status: "confirmed" })
          .eq("id", partida.id);

        if (error) throw error;
      }

      await sendNotification(
        partida.resultado_lancado_por || partida.player1_id,
        "✅ Resultado confirmado!",
        `${user?.user_metadata?.name || "Seu adversário"} confirmou o resultado da partida.`,
        "amistosos_confirmacoes",
        { match_id: partida.id }
      );

      setPartidas((prev) =>
        prev.map((p) =>
          p.id === partida.id ? { ...p, status: "confirmed" } : p
        )
      );
    } catch (err) {
      Alert.alert("Erro", "Não foi possível confirmar a partida.");
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(partida.id);
        return next;
      });
    }
  }

  async function recusarPartida(partida: Partida) {
    if (!user?.id || processingIds.has(partida.id)) return;

    const isMinhaPartida =
      partida.player1_id === user.id || partida.player2_id === user.id;

    if (!isMinhaPartida) {
      Alert.alert("Atenção", "Esta não é sua partida.");
      return;
    }

    Alert.alert(
      "Recusar partida",
      "Tem certeza que deseja recusar esta partida?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Recusar",
          style: "destructive",
          onPress: async () => {
            setProcessingIds((prev) => new Set(prev).add(partida.id));
            try {
              const { error } = await supabase
                .from("matches")
                .update({ status: "refused" })
                .eq("id", partida.id);

              if (error) throw error;

              setPartidas((prev) => prev.filter((p) => p.id !== partida.id));
            } catch (err) {
              Alert.alert("Erro", "Não foi possível recusar a partida.");
            } finally {
              setProcessingIds((prev) => {
                const next = new Set(prev);
                next.delete(partida.id);
                return next;
              });
            }
          },
        },
      ]
    );
  }

  function getTipoBadgeColor(matchType: string) {
    switch (matchType) {
      case "amistoso":
        return "#6D4AFF";
      case "torneio":
        return "#0a732d";
      case "ranking":
        return "#62056a";
      default:
        return "#6B7280";
    }
  }

  function getTipoLabel(matchType: string) {
    switch (matchType) {
      case "amistoso":
        return "AMISTOSO";
      case "torneio":
        return "TORNEIO";
      case "ranking":
        return "RANKING";
      default:
        return "PARTIDA";
    }
  }

  function getTipoIcon(matchType: string) {
    switch (matchType) {
      case "amistoso":
        return "tennisball";
      case "torneio":
        return "trophy";
      case "ranking":
        return "podium";
      default:
        return "tennisball";
    }
  }

  function handleClickNome(playerId: string, playerName: string) {
    if (!isPremium) {
      setShowUpgradeModal(true);
      return;
    }
    router.push("/atleta/" + playerId as any);
  }

  async function handleShareMatch(item: Partida) {
    setSelectedPartidaForShare(item);
    setShareModalVisible(true);
  }

  function onRefresh() {
    setRefreshing(true);
    loadPartidas();
  }

  function clearFilters() {
    setSelectedEstado("");
    setSelectedCidade("");
    setSelectedCategoria("");
    setSelectedGenero("");
    setSelectedFaixaEtaria("");
  }

  function extractScores(score: string | null): { set1: string; set2: string; set3: string } {
    if (!score) return { set1: "0", set2: "0", set3: "0" };
    const sets = score.split(", ");
    return { set1: sets[0] || "0", set2: sets[1] || "0", set3: sets[2] || "0" };
  }

  function truncateName(name: string, maxWords: number = 3): string {
    const words = name.trim().split(" ");
    return words.slice(0, maxWords).join(" ");
  }

  function countSetsWithScore(score: string | null): number {
    if (!score) return 0;
    return score.split(", ").filter(s => s.trim() !== "").length;
  }

  async function fetchPlayerAvatar(playerId: string) {
    try {
      if (playerAvatars[playerId] !== undefined) {
        return playerAvatars[playerId];
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("foto_url, name")
        .eq("id", playerId)
        .single();

      if (error || !data) {
        setPlayerAvatars(prev => ({ ...prev, [playerId]: null }));
        return null;
      }

      const avatarUrl = data.foto_url || null;
      setPlayerAvatars(prev => ({ ...prev, [playerId]: avatarUrl }));
      return avatarUrl;
    } catch (err) {
      setPlayerAvatars(prev => ({ ...prev, [playerId]: null }));
      return null;
    }
  }

  useEffect(() => {
    const loadAllAvatars = async () => {
      const playerIds = new Set<string>();
      for (const partida of partidas) {
        const vencedorId = partida.winner_id || partida.player1_id;
        const perdedorId = partida.winner_id === partida.player1_id ? partida.player2_id : partida.player1_id;
        playerIds.add(vencedorId);
        playerIds.add(perdedorId);
      }
      for (const playerId of Array.from(playerIds)) {
        if (playerAvatars[playerId] === undefined) {
          await fetchPlayerAvatar(playerId);
        }
      }
    };
    if (partidas.length > 0) {
      loadAllAvatars();
    }
  }, [partidas.length]);

  function renderPlayerAvatar(playerId: string) {
    const url = playerAvatars[playerId];
    const size = 32;
    if (url && url.startsWith("avatar_")) {
      const index = parseInt(url.replace("avatar_", ""));
      const avatar = AVATARES[index];
      if (avatar) {
        return (
          <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: avatar.bg, justifyContent: "center", alignItems: "center" }}>
            <Ionicons name={avatar.icon as any} size={size * 0.5} color={avatar.color} />
          </View>
        );
      }
    }
    if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
      return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
    }
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#F3F4F6", justifyContent: "center", alignItems: "center" }}>
        <Ionicons name="person" size={size * 0.5} color="#6D4AFF" />
      </View>
    );
  }

  function renderPartida({ item }: { item: Partida }) {
    const isMinhaPartida =
      item.player1_id === user?.id || item.player2_id === user?.id;
    const isPending = item.status === "pending";

    const lancouResultado = item.resultado_lancado_por === user?.id;
    const isAdversario = isMinhaPartida && !lancouResultado;
    const isProcessing = processingIds.has(item.id);

    const vencedorNome = item.winner_name || "Empate";
    const vencedorId = item.winner_id || item.player1_id;
    const perdedorNome =
      item.winner_id === item.player1_id
        ? item.player2_name
        : item.player1_name;
    const perdedorId =
      item.winner_id === item.player1_id ? item.player2_id : item.player1_id;

    return (
      <View style={[styles.card, isMinhaPartida && styles.cardDestaque]}>
        <View style={styles.cardHeader}>
          <View style={[styles.tipoBadge, { backgroundColor: getTipoBadgeColor(item.match_type) }]}>
            <Ionicons name={getTipoIcon(item.match_type) as any} size={12} color="#FFF" />
            <Text style={styles.tipoBadgeTexto}>{getTipoLabel(item.match_type)}</Text>
          </View>

          {item.modalidade === "duplas" && (
            <View style={styles.duplasBadge}>
              <Ionicons name="people" size={12} color="#FFF" />
              <Text style={styles.tipoBadgeTexto}>DUPLAS</Text>
            </View>
          )}

          {isPending && (
            <View style={styles.pendingBadge}>
              <Ionicons name="time" size={12} color="#FFF" />
              <Text style={styles.pendingText}>Aguardando confirmação</Text>
            </View>
          )}

          {!isPending && item.status === "confirmed" &&
            (user?.id === item.player1_id ||
              user?.id === item.player2_id ||
              user?.id === item.parceiro_id ||
              user?.id === item.jogador3_id) && (
              <TouchableOpacity
                style={styles.shareButton}
                onPress={() => handleShareMatch(item)}
              >
                <Ionicons name="share-social" size={14} color="#FFF" />
                <Text style={styles.shareButtonText}>Compartilhar</Text>
              </TouchableOpacity>
            )}
        </View>

        {/* Layout de placar */}
        {(() => {
          const setScores = item.score ? item.score.split(", ").filter(s => s.trim() !== "") : [];

          const parseSetScore = (setScore: string): number[] | null => {
            if (!setScore) return null;
            setScore = setScore.trim();
            let mainPart = setScore;
            if (setScore.includes("Match TB:")) {
              mainPart = setScore.replace("Match TB: ", "");
            } else if (setScore.includes(" (")) {
              mainPart = setScore.split(" (")[0];
            } else if (setScore.includes("(")) {
              mainPart = setScore.replace(/\(\d+\)/g, "");
            }
            const parts = mainPart.split("-").map((s: string) => {
              const num = parseInt(s.trim());
              return isNaN(num) ? 0 : num;
            });
            return parts.length === 2 ? parts : null;
          };

          const renderScoreBoxes = (showVencedor: boolean) =>
            setScores.map((setScore, index) => {
              const parsedScores = parseSetScore(setScore);
              const vencedorEhPlayer1 = item.winner_id === item.player1_id;

              const vencedorScore = parsedScores ? (vencedorEhPlayer1 ? parsedScores[0] : parsedScores[1]) : 0;
              const perdedorScore = parsedScores ? (vencedorEhPlayer1 ? parsedScores[1] : parsedScores[0]) : 0;

              const ganhouSet = showVencedor
                ? parsedScores && vencedorScore > perdedorScore
                : parsedScores && perdedorScore > vencedorScore;

              const displayScore = showVencedor ? (vencedorScore || "0") : (perdedorScore || "0");

              let tiebreakNumber = "";
              if (setScore.includes("(") && !setScore.includes("Match TB")) {
                let tbStr = "";
                // Handle format: "6-6 (10-8)" or "6-6(10-8)"
                if (setScore.includes("(")) {
                  const match = setScore.match(/\(([^)]+)\)/);
                  if (match) {
                    tbStr = match[1]; // Extract content between parentheses
                  }
                }
                if (tbStr && tbStr.includes("-")) {
                  const tbParts = tbStr.split("-").map(Number);
                  if (tbParts.length === 2) {
                    // Show the score for the current player (vencedor or perdedor)
                    // showVencedor means this is rendering for the winner
                    tiebreakNumber = showVencedor ? String(tbParts[0]) : String(tbParts[1]);
                  }
                }
              }

              return (
                <View
                  key={index}
                  style={[styles.scoreBox, ganhouSet && styles.scoreBoxVencedor]}
                >
                  <View style={styles.scoreInnerContainer}>
                    <Text style={styles.scoreText}>{displayScore}</Text>
                    {tiebreakNumber ? <Text style={styles.tiebreakText}>{tiebreakNumber}</Text> : null}
                  </View>
                </View>
              );
            });

          const time1Venceu = item.modalidade === "duplas"
            ? item.winner_id === item.player1_id
            : item.winner_id === item.player1_id;

          const topPlayerId   = time1Venceu ? item.player1_id   : item.player2_id;
          const topPlayerNome = time1Venceu ? item.player1_name : item.player2_name;
          const topParceiroId   = time1Venceu ? item.parceiro_id   : item.jogador3_id;
          const topParceiroNome = time1Venceu ? item.parceiro_nome : item.jogador3_nome;

          const botPlayerId   = time1Venceu ? item.player2_id   : item.player1_id;
          const botPlayerNome = time1Venceu ? item.player2_name : item.player1_name;
          const botParceiroId   = time1Venceu ? item.jogador3_id   : item.parceiro_id;
          const botParceiroNome = time1Venceu ? item.jogador3_nome : item.parceiro_nome;

          return (
            <View style={styles.scoreContainer}>
              {/* Linha 1 do time vencedor */}
              <View style={styles.scoreRow}>
                <View style={styles.playerNameContainer}>
                  {renderPlayerAvatar(topPlayerId)}
                  <TouchableOpacity onPress={() => handleClickNome(topPlayerId, topPlayerNome)}>
                    <Text style={styles.playerNameVencedor}>{truncateName(topPlayerNome)}</Text>
                  </TouchableOpacity>
                </View>
                {item.modalidade !== "duplas" && (
                  <View style={styles.scoreBoxes}>{renderScoreBoxes(true)}</View>
                )}
              </View>

              {/* Linha 2 do time vencedor (parceiro) */}
              {item.modalidade === "duplas" && topParceiroId && topParceiroNome && (
                <View style={styles.scoreRow}>
                  <View style={styles.playerNameContainer}>
                    {renderPlayerAvatar(topParceiroId)}
                    <TouchableOpacity onPress={() => topParceiroId && handleClickNome(topParceiroId, topParceiroNome || "")}>
                      <Text style={styles.playerNameVencedor}>{truncateName(topParceiroNome)}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.scoreBoxes}>{renderScoreBoxes(true)}</View>
                </View>
              )}

              <View style={styles.divider} />

              {/* Linha 1 do time perdedor */}
              <View style={styles.scoreRow}>
                <View style={styles.playerNameContainer}>
                  {renderPlayerAvatar(botPlayerId)}
                  <TouchableOpacity onPress={() => handleClickNome(botPlayerId, botPlayerNome)}>
                    <Text style={styles.playerName}>{truncateName(botPlayerNome)}</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.scoreBoxes}>{renderScoreBoxes(false)}</View>
              </View>

              {/* Linha 2 do time perdedor (parceiro) */}
              {item.modalidade === "duplas" && botParceiroId && botParceiroNome && (
                <View style={styles.scoreRow}>
                  <View style={styles.playerNameContainer}>
                    {renderPlayerAvatar(botParceiroId)}
                    <TouchableOpacity onPress={() => botParceiroId && handleClickNome(botParceiroId, botParceiroNome || "")}>
                      <Text style={styles.playerName}>{truncateName(botParceiroNome)}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          );
        })()}

        {/* Botão "Ver confronto direto" - Apenas para simples */}
        {item.modalidade !== "duplas" && (
          <TouchableOpacity
            style={styles.headToHeadButton}
            onPress={() => router.push(`/head-to-head?player1=${vencedorId}&player2=${perdedorId}&ranking=${item.ranking_id}`)}
          >
            <Text style={styles.headToHeadText}>Ver confronto direto</Text>
          </TouchableOpacity>
        )}

        {isAdversario && item.status === "pending" && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.recusarButton, isProcessing && styles.buttonDisabled]}
              onPress={() => recusarPartida(item)}
              disabled={isProcessing}
            >
              <Ionicons name="close" size={16} color="#DC2626" />
              <Text style={styles.recusarButtonText}>Recusar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmarButton, isProcessing && styles.buttonDisabled]}
              onPress={() => confirmarPartida(item)}
              disabled={isProcessing}
            >
              <Ionicons name="checkmark" size={16} color="#FFF" />
              <Text style={styles.confirmarButtonText}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.infoContainer}>
          <View style={styles.infoItem}>
            <Ionicons name="calendar" size={12} color="#9CA3AF" />
            <Text style={styles.infoTexto}>
              {new Date(item.match_date).toLocaleDateString("pt-BR")}
            </Text>
          </View>
          {/* ✅ CORRIGIDO: Mostra location, ranking_nome ou game_format (torneio) */}
          {(item.location || item.ranking_nome || item.game_format) && (
            <View style={styles.infoItem}>
              <Ionicons name="location" size={12} color="#9CA3AF" />
              <Text style={styles.infoTexto}>
                {item.location || item.ranking_nome || item.game_format}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Feed de Partidas" subtitle="Amistosos, rankings e torneios" showBack={true} showNotifications={true} />

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={18} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar jogador..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#9CA3AF"
          />
        </View>
        <TouchableOpacity
          style={styles.filterIconButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="funnel" size={18} color="#6D4AFF" />
        </TouchableOpacity>
      </View>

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
          {cidades.length > 0 && (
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
            />
          )}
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
            <Text style={styles.clearButtonText}>Limpar Filtros</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Botões de filtro */}
      <View style={styles.filtrosContainer}>
        {(["todas", "minhas", "amigos"] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filtroButton, filtro === f && styles.filtroAtivo]}
            onPress={() => setFiltro(f)}
          >
            <Text style={[styles.filtroTexto, filtro === f && styles.filtroTextoAtivo]}>
              {f === "todas" ? "Todas" : f === "minhas" ? "Minhas" : "Amigos"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={partidas}
        renderItem={renderPartida}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="tennisball-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>Nenhuma partida encontrada</Text>
          </View>
        }
      />

      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Visualizar Perfil do Jogador"
      />

      <ShareMatchModal
        visible={shareModalVisible}
        partida={selectedPartidaForShare}
        onClose={() => setShareModalVisible(false)}
      />

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf9fbff",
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
  filtrosContainer: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    alignItems: "center",
  },
  filtroButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  filtroAtivo: {
    backgroundColor: "#6D4AFF",
  },
  filtroTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroTextoAtivo: {
    color: "#FFF",
  },
  listContent: {
    padding: 12,
    gap: 12,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderLeftWidth: 4,
    borderLeftColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardDestaque: {
    borderLeftColor: "#6D4AFF",
    backgroundColor: "#ffffff",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  tipoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 24,
  },
  tipoBadgeTexto: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  duplasBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 24,
    backgroundColor: "#EC4899",
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 24,
    backgroundColor: "#ee6b2e",
    marginLeft: "auto",
  },
  pendingText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: "#6D4AFF",
    marginLeft: "auto",
  },
  shareButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  scoreContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#ffffff",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  playerNameContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  playerAvatarImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
    resizeMode: "cover",
  },
  playerAvatarDefault: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F0F0F0",
  },
  playerName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    maxWidth: 200,
  },
  playerNameVencedor: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
    maxWidth: 200,
  },
  scoreBoxes: {
    flexDirection: "row",
    gap: 6,
  },
  scoreBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "visible",
  },
  scoreBoxVencedor: {
    backgroundColor: "#9c84ff",
    borderColor: "#9c84ff",
  },
  scoreInnerContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
  },
  scoreText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    lineHeight: 18,
  },
  tiebreakText: {
    fontSize: 9,
    fontWeight: "600",
    color: "#111827",
    marginLeft: 0.5,
    marginTop: -1,
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 2,
  },
  headToHeadButton: {
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#efedf8",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  headToHeadText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  recusarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#FEE2E2",
  },
  recusarButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#DC2626",
  },
  confirmarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#10B981",
  },
  confirmarButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFF",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  infoContainer: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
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
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
  },
});
