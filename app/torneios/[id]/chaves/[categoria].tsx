import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../components/AppHeader";
import BottomTabBar from "../../../../components/BottomTabBar";
import { useAuth } from "../../../../context/AuthContext";
import { supabase } from "../../../../lib/supabase";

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
  player1_id: string | null;
  player1_name: string;
  player1_elo?: number;
  player1_elo_duplas?: number;
  player1_foto?: string;
  player1_seed?: number;
  player1_elo_real?: number;
  player1_elo_duplas_real?: number;
  player1_elo_snapshot?: number;
  player1_elo_duplas_snapshot?: number;
  parceiro_id?: string | null;
  parceiro_name?: string | null;
  parceiro_elo?: number;
  parceiro_elo_duplas?: number;
  parceiro_foto?: string;
  parceiro_elo_real?: number;
  parceiro_elo_duplas_real?: number;
  parceiro_elo_snapshot?: number;
  parceiro_elo_duplas_snapshot?: number;
  player2_id: string | null;
  player2_name: string;
  player2_elo?: number;
  player2_elo_duplas?: number;
  player2_foto?: string;
  player2_seed?: number;
  player2_elo_real?: number;
  player2_elo_duplas_real?: number;
  player2_elo_snapshot?: number;
  player2_elo_duplas_snapshot?: number;
  jogador3_id?: string | null;
  jogador3_name?: string | null;
  jogador3_elo?: number;
  jogador3_elo_duplas?: number;
  jogador3_foto?: string;
  jogador3_elo_real?: number;
  jogador3_elo_duplas_real?: number;
  jogador3_elo_snapshot?: number;
  jogador3_elo_duplas_snapshot?: number;
  fase: string;
  data_hora: string;
  placar: string | null;
  vencedor_id: string | null;
  resultado_confirmado: boolean;
  status: string;
  modalidade?: "simples" | "duplas";
  posicao_chave?: number;
}

interface PreviewData {
  player1_name: string;
  player1_elo: number;
  player1_foto?: string;
  player1_nome2?: string;
  player1_foto2?: string;
  player2_name: string;
  player2_elo: number;
  player2_foto?: string;
  player2_nome2?: string;
  player2_foto2?: string;
  probabilidadePlayer1: number;
  probabilidadePlayer2: number;
  pontosPlayer1Vitoria: number;
  pontosPlayer1Derrota: number;
  pontosPlayer2Vitoria: number;
  pontosPlayer2Derrota: number;
  isDuplas?: boolean;
}

function normalizarCategoria(cat: string): string {
  return cat
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function ChavasCategoria() {
  const router = useRouter();
  const { id: torneioId, categoria: categoriaParam } = useLocalSearchParams();
  const { user } = useAuth();

  function renderAvatar(url: string | null | undefined, size: number = 40) {
    if (url && url.startsWith("avatar_")) {
      const index = parseInt(url.replace("avatar_", ""));
      const avatar = AVATARES[index % AVATARES.length];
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
            borderWidth: 2,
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

  const categoriaDecode = categoriaParam
    ? decodeURIComponent(Array.isArray(categoriaParam) ? categoriaParam[0] : categoriaParam)
    : "";

  const ORDEM_FASES = ["32avos", "oitavas", "quartas", "semis", "final"];

  const MAPA_SEEDS: Record<number, number[]> = {
    8: [1, 8],
    16: [1, 16, 5, 12],
    32: [1, 32, 9, 24, 5, 28, 13, 20],
    64: [1, 64, 17, 48, 9, 56, 25, 40, 5, 60, 21, 44, 13, 52, 29, 36]
  };

  const [fases, setFases] = useState<string[]>([]);
  const [faseSelecionada, setFaseSelecionada] = useState("");
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [showCategoriaModal, setShowCategoriaModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [metodoChave, setMetodoChave] = useState<string>("elo");
  const [abaGrupos, setAbaGrupos] = useState<"preliminar" | "semis" | "final" | "classificacao">("preliminar");
  const [classificacaoGrupos, setClassificacaoGrupos] = useState<Record<string, any[]>>({});

  useEffect(() => {
    carregarCategorias();
  }, [torneioId]);

  useEffect(() => {
    if (categoriaDecode) {
      setCategoriaSelecionada(categoriaDecode);
    }
  }, [categoriaDecode]);

  useEffect(() => {
    if (categoriaSelecionada) {
      setFaseSelecionada("");
      carregarPartidas();
    }
  }, [categoriaSelecionada]);

  useFocusEffect(
    useCallback(() => {
      if (categoriaSelecionada) {
        carregarPartidas();
      }
    }, [categoriaSelecionada])
  );

  useEffect(() => {
    if (!categoriaSelecionada || !torneioId) return;

    const subscription = supabase
      .channel(`partidas_${torneioId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "partidas_torneio",
          filter: `torneio_id=eq.${torneioId}`,
        },
        (payload: any) => {
          if (normalizarCategoria(payload.new?.categoria || "") === normalizarCategoria(categoriaSelecionada)) {
            carregarPartidas();
          }
        }
      )
      .subscribe();

    // Listener para mudanças em horários (torneio_quadras_agenda)
    const subscriptionHorarios = supabase
      .channel(`horarios_${torneioId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "torneio_quadras_agenda",
          filter: `torneio_id=eq.${torneioId}`,
        },
        (payload: any) => {
          console.log("🔄 Horário atualizado em tempo real:", payload);
          // Chamar imediatamente sem delay
          carregarPartidas();
        }
      )
      .subscribe();

    // Listener para INSERT também (caso novo slot seja criado)
    const subscriptionNovoSlot = supabase
      .channel(`novo_slot_${torneioId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "torneio_quadras_agenda",
          filter: `torneio_id=eq.${torneioId}`,
        },
        (payload: any) => {
          console.log("➕ Novo slot criado:", payload);
          carregarPartidas();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
      subscriptionHorarios.unsubscribe();
      subscriptionNovoSlot.unsubscribe();
    };
  }, [categoriaSelecionada, torneioId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await carregarPartidas();
    setRefreshing(false);
  }, [categoriaSelecionada]);

  async function carregarCategorias() {
    try {
      const { data: torneioData } = await supabase
        .from("torneios")
        .select("categorias_aceitas")
        .eq("id", torneioId as string)
        .single();

      if (torneioData?.categorias_aceitas) {
        setCategorias(torneioData.categorias_aceitas);

        if (user?.id) {
          const { data: inscricaoData } = await supabase
            .from("torneio_inscricoes")
            .select("categoria")
            .eq("torneio_id", torneioId as string)
            .eq("user_id", user.id)
            .single();

          if (inscricaoData?.categoria) {
            setCategoriaSelecionada(inscricaoData.categoria);
          } else if (torneioData.categorias_aceitas.length > 0) {
            setCategoriaSelecionada(torneioData.categorias_aceitas[0]);
          }
        }
      }
    } catch (erro) {
      console.error("Erro ao carregar categorias:", erro);
    }
  }

  async function carregarPartidas() {
    try {
      setLoading(true);
      console.log("📥 Carregando partidas para categoria:", categoriaSelecionada);

      // ✅ NOVO: Buscar o método da chave
      const { data: configData } = await supabase
        .from("torneio_chaves_config")
        .select("metodo")
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada)
        .single();

      const metodoChave = configData?.metodo || "elo";
      const isManual = metodoChave === "manual";
      const isGrupos = metodoChave === "grupos";
      setMetodoChave(metodoChave);

      const { data: todasAsPartidas } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .eq("tipo_partida", "chave")
        .eq("publicado", true)
        .order("fase", { ascending: true })
        .order("posicao_chave", { ascending: true })
        .throwOnError();

      if (!todasAsPartidas) {
        setPartidas([]);
        setFases([]);
        return;
      }

      const categoriaNormalizada = normalizarCategoria(categoriaSelecionada);
      const partidasData = todasAsPartidas.filter(
        (p: any) => normalizarCategoria(p.categoria || "") === categoriaNormalizada
      );

      if (partidasData.length === 0) {
        setPartidas([]);
        setFases([]);
        return;
      }

      // Buscar horários dos slots
      console.log("🔍 Query slots com torneioId:", torneioId);
      const { data: slots, error: slotsError } = await supabase
        .from("torneio_quadras_agenda")
        .select("id, data, hora_inicio, hora_fim, partida_id")
        .eq("torneio_id", torneioId as string);

      if (slotsError) {
        console.error("❌ Erro ao buscar slots:", slotsError);
      }
      console.log("📋 Slots retornados:", slots);

      // Mapear horários por partida_id
      const horarioMap = new Map<string, string>();
      slots?.forEach((slot: any) => {
        if (slot.partida_id) {
          // Extrair apenas HH:MM de hora_inicio (ignora segundos)
          const horaFormatada = slot.hora_inicio.substring(0, 5);
          horarioMap.set(slot.partida_id, `${slot.data} ${horaFormatada}`);
        }
      });
      console.log("📋 Slots carregados:", slots?.length, "| Horarios mapeados:", horarioMap.size);

      // Atualizar partidas com horários
      const partidasComHorarios = partidasData.map((p: any) => ({
        ...p,
        data_hora: horarioMap.get(p.id) || p.data_hora,
      }));

      const jogadorIds = new Set<string>();
      partidasComHorarios.forEach((p: any) => {
        if (p.player1_id) jogadorIds.add(p.player1_id);
        if (p.player2_id) jogadorIds.add(p.player2_id);
        if (p.parceiro_id) jogadorIds.add(p.parceiro_id);
        if (p.jogador3_id) jogadorIds.add(p.jogador3_id);
      });

      const { data: jogadores } = await supabase
        .from("profiles")
        .select("id, name, foto_url, elo_rating, elo_duplas")
        .in("id", Array.from(jogadorIds));

      const jogadorMap = new Map(jogadores?.map((j: any) => [j.id, j]) || []);

      const fotoMap = new Map<string, string>();

      jogadores?.forEach((j: any) => {
        if (j.foto_url) {
          fotoMap.set(j.id, j.foto_url);
        }
      });

      const primeiraFase = ORDEM_FASES.find(f =>
        partidasComHorarios.some((p: any) => p.fase === f)
      );

      const seedMapByModalidade = new Map<string, Map<string, number>>();

      // ✅ MUDANÇA: Calcular seeds APENAS se for automática (não manual)
      if (!isManual) {
        const modalidades = Array.from(new Set(partidasComHorarios.map((p: any) => p.modalidade || "simples")));

        modalidades.forEach((modalidade: string) => {
        const partidasModalidade = partidasComHorarios.filter(
          (p: any) => (p.modalidade || "simples") === modalidade && p.fase === primeiraFase
        );

        const numPartidasPrimeiraFase = partidasModalidade.length;
        const totalPosicoesChave = numPartidasPrimeiraFase * 2;
        const mapaSeeds = MAPA_SEEDS[totalPosicoesChave] || [];

        // ✅ NOVO: Criar seeds por TIME (dupla), não por jogador individual
        const times: { ids: string[]; elo: number }[] = [];

        if (modalidade === "duplas") {
          // Para duplas: agrupar por time e calcular ELO médio
          partidasModalidade.forEach((p: any) => {
            if (p.player1_id && p.parceiro_id) {
              const elo = Math.round(
                ((jogadorMap.get(p.player1_id)?.elo_duplas || 1000) +
                  (jogadorMap.get(p.parceiro_id)?.elo_duplas || 1000)) / 2
              );
              times.push({
                ids: [p.player1_id, p.parceiro_id],
                elo,
              });
            }

            if (p.player2_id && p.jogador3_id) {
              const elo = Math.round(
                ((jogadorMap.get(p.player2_id)?.elo_duplas || 1000) +
                  (jogadorMap.get(p.jogador3_id)?.elo_duplas || 1000)) / 2
              );
              times.push({
                ids: [p.player2_id, p.jogador3_id],
                elo,
              });
            }
          });
        } else {
          // Para simples: cada jogador é um "time" de 1 pessoa
          partidasModalidade.forEach((p: any) => {
            if (p.player1_id) {
              times.push({
                ids: [p.player1_id],
                elo: jogadorMap.get(p.player1_id)?.elo_rating || 1000,
              });
            }
            if (p.player2_id) {
              times.push({
                ids: [p.player2_id],
                elo: jogadorMap.get(p.player2_id)?.elo_rating || 1000,
              });
            }
          });
        }

        // ✅ Ordena os TIMES por ELO e pega os top seeds
        const numSeeds = Math.floor(totalPosicoesChave * 0.25);
        
        // ✅ Adiciona um desempate DETERMINÍSTICO para ELOs iguais (baseado no ID do jogador)
        const timesComDesempate = times.map((time, index) => ({
          ...time,
          desempate: time.ids[0] || "", // Usa o primeiro ID como desempate
          indiceOriginal: index,
        }));
        
        const timesOrdenados = timesComDesempate
          .sort((a, b) => {
            // Primeiro ordena por ELO (descendente)
            if (b.elo !== a.elo) {
              return b.elo - a.elo;
            }
            // Se ELO for igual, usa o ID como desempate (ordem alfabética)
            return (a.desempate as string).localeCompare(b.desempate as string);
          })
          .slice(0, numSeeds)
          .map(({ desempate, indiceOriginal, ...time }) => time); // Remove campos temporários

        // ✅ Cria o seedMap com AMBOS os jogadores do time recebendo o mesmo seed
        const seedMap = new Map<string, number>();

        mapaSeeds.forEach((posicao: number, index: number) => {
          if (index < timesOrdenados.length) {
            const seed = index + 1;
            const time = timesOrdenados[index];

            time.ids.forEach((id) => {
              seedMap.set(id, seed);
            });
          }
        });

        seedMapByModalidade.set(modalidade, seedMap);
        });
      }

      const enrichedPartidas = partidasComHorarios.map((p: any) => {
        const player1Profile = jogadorMap.get(p.player1_id);
        const player2Profile = jogadorMap.get(p.player2_id);
        const parceiroProfile = jogadorMap.get(p.parceiro_id);
        const jogador3Profile = jogadorMap.get(p.jogador3_id);

        const modalidade = p.modalidade || "simples";
        const seedMapForModalidade = seedMapByModalidade.get(modalidade) || new Map();

        // ✅ MUDANÇA: Se for manual, usar o seed que foi salvo na partida
        // Se for automática, usar o seed calculado por ELO
        const player1Seed = isManual ? p.player1_seed : seedMapForModalidade.get(p.player1_id);
        const player2Seed = isManual ? p.player2_seed : seedMapForModalidade.get(p.player2_id);

        return {
          ...p,
          player1_seed: player1Seed || undefined,
          player2_seed: player2Seed || undefined,
          player1_foto: player1Profile?.foto_url || p.player1_foto,
          player2_foto: player2Profile?.foto_url || p.player2_foto,
          parceiro_foto: parceiroProfile?.foto_url || p.parceiro_foto,
          jogador3_foto: jogador3Profile?.foto_url || p.jogador3_foto,
          // ELO atual do perfil — exibido no card abaixo do nome
          player1_elo_real: player1Profile?.elo_rating || 1000,
          player2_elo_real: player2Profile?.elo_rating || 1000,
          parceiro_elo_real: parceiroProfile?.elo_rating || 1000,
          jogador3_elo_real: jogador3Profile?.elo_rating || 1000,
          player1_elo_duplas_real: player1Profile?.elo_duplas || 1000,
          player2_elo_duplas_real: player2Profile?.elo_duplas || 1000,
          parceiro_elo_duplas_real: parceiroProfile?.elo_duplas || 1000,
          jogador3_elo_duplas_real: jogador3Profile?.elo_duplas || 1000,
          // ✅ ELO congelado no sorteio — usado exclusivamente na prévia
          // Fallback para ELO atual caso a partida seja antiga e não tenha snapshot
          player1_elo_snapshot: p.player1_elo || player1Profile?.elo_rating || 1000,
          player2_elo_snapshot: p.player2_elo || player2Profile?.elo_rating || 1000,
          parceiro_elo_snapshot: p.parceiro_elo || parceiroProfile?.elo_rating || 1000,
          jogador3_elo_snapshot: p.jogador3_elo || jogador3Profile?.elo_rating || 1000,
          player1_elo_duplas_snapshot: p.player1_elo_duplas || player1Profile?.elo_duplas || 1000,
          player2_elo_duplas_snapshot: p.player2_elo_duplas || player2Profile?.elo_duplas || 1000,
          parceiro_elo_duplas_snapshot: p.parceiro_elo_duplas || parceiroProfile?.elo_duplas || 1000,
          jogador3_elo_duplas_snapshot: p.jogador3_elo_duplas || jogador3Profile?.elo_duplas || 1000,
        };
      });

      setPartidas(enrichedPartidas);

      let fasesUnicas = Array.from(new Set(enrichedPartidas.map((p: any) => p.fase)))
        .sort((a: any, b: any) => ORDEM_FASES.indexOf(a) - ORDEM_FASES.indexOf(b));

      if (isGrupos) {
        // ✅ CORRIGIDO: incluir semis se existirem no banco, entre preliminar e final
        const temSemis = enrichedPartidas.some((p: any) => p.fase === "semis");
        fasesUnicas = temSemis
          ? ["preliminar", "semis", "final", "classificacao"]
          : ["preliminar", "final", "classificacao"];
      }

      setFases(fasesUnicas);

      if (fasesUnicas.length > 0) {
        setFaseSelecionada(fasesUnicas[0]);
      }


      // NOVO: Calcular classificação dos grupos
      if (isGrupos) {
        const classificacao: Record<string, any[]> = {};
        const partidasPreliminares = enrichedPartidas.filter((p: any) => p.fase === "preliminar");
        const gruposPartidas: Record<string, any[]> = {};
        
        for (const partida of partidasPreliminares) {
          const grupoIndex = Math.floor((partida.posicao_chave - 1) / 3);
          const nomesGrupos = ["A", "B", "C", "D", "E", "F"];
          const nomeGrupo = nomesGrupos[grupoIndex] || `G${grupoIndex + 1}`;
          
          if (!gruposPartidas[nomeGrupo]) {
            gruposPartidas[nomeGrupo] = [];
          }
          gruposPartidas[nomeGrupo].push(partida);
        }
        
        for (const [nomeGrupo, partidas] of Object.entries(gruposPartidas)) {
          const jogadores: Record<string, any> = {};
          
          for (const partida of partidas) {
            const isDuplasP = partida.modalidade === "duplas";
            const t1Key = isDuplasP && partida.parceiro_id ? `${partida.player1_id}_${partida.parceiro_id}` : partida.player1_id;
            const t2Key = isDuplasP && partida.jogador3_id ? `${partida.player2_id}_${partida.jogador3_id}` : partida.player2_id;
            const t1Name = isDuplasP && partida.parceiro_name ? `${truncarNome(partida.player1_name, 2)} / ${truncarNome(partida.parceiro_name, 2)}` : partida.player1_name;
            const t2Name = isDuplasP && partida.jogador3_name ? `${truncarNome(partida.player2_name, 2)} / ${truncarNome(partida.jogador3_name, 2)}` : partida.player2_name;

            if (t1Key && partida.player1_name !== "Bye") {
              if (!jogadores[t1Key]) {
                jogadores[t1Key] = { id: t1Key, name: t1Name, foto: partida.player1_foto, foto2: isDuplasP ? partida.parceiro_foto : null, vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0 };
              }
            }
            if (t2Key && partida.player2_name !== "Bye") {
              if (!jogadores[t2Key]) {
                jogadores[t2Key] = { id: t2Key, name: t2Name, foto: partida.player2_foto, foto2: isDuplasP ? partida.jogador3_foto : null, vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0 };
              }
            }
          }
          
          for (const partida of partidas) {
            if (partida.status === "finalizada" && partida.vencedor_id) {
              const isDuplasP2 = partida.modalidade === "duplas";
              const t1Key2 = isDuplasP2 && partida.parceiro_id ? `${partida.player1_id}_${partida.parceiro_id}` : partida.player1_id;
              const t2Key2 = isDuplasP2 && partida.jogador3_id ? `${partida.player2_id}_${partida.jogador3_id}` : partida.player2_id;
              const vencedorKey = partida.vencedor_id === partida.player1_id ? t1Key2 : t2Key2;
              const perdedorKey = partida.vencedor_id === partida.player1_id ? t2Key2 : t1Key2;
              const vencedor = jogadores[vencedorKey];
              const perdedor = jogadores[perdedorKey];
              
              if (vencedor) vencedor.vitorias++;
              if (perdedor) perdedor.derrotas++;
              
              if (partida.placar) {
                // Separar sets por vírgula
                const sets = partida.placar.split(",").map((s: string) => s.trim());
                for (const set of sets) {
                  // Remover tiebreak entre parênteses: "7-6 (10-7)" → "7-6"
                  const setLimpo = set.replace(/\s*\(.*?\)\s*$/, "").trim();

                  // Detectar match tiebreak por palavras-chave
                  const ehMatchTBTexto = /match\s*tb/i.test(set) || /\btb\b/i.test(set) || /x/i.test(set);

                  // Extrair valores numéricos
                  const partes = setLimpo.split("-");
                  if (partes.length !== 2) continue;
                  const g1 = parseInt(partes[0], 10);
                  const g2 = parseInt(partes[1], 10);
                  if (isNaN(g1) || isNaN(g2)) continue;

                  // Detectar match tiebreak por valores >= 10
                  const ehMatchTBNumero = g1 >= 10 || g2 >= 10;

                  if (ehMatchTBTexto || ehMatchTBNumero) {
                    // Match tiebreak conta como 1-0 para o vencedor (regra oficial ATP/WTA/ITF)
                    if (vencedor) { vencedor.gamesGanhos += 1; }
                    // perdedor não ganha nenhum game
                  } else {
                    // Set normal
                    if (partida.vencedor_id === partida.player1_id) {
                      if (vencedor) { vencedor.gamesGanhos += g1; vencedor.gamesPerdidos += g2; }
                      if (perdedor) { perdedor.gamesGanhos += g2; perdedor.gamesPerdidos += g1; }
                    } else {
                      if (vencedor) { vencedor.gamesGanhos += g2; vencedor.gamesPerdidos += g1; }
                      if (perdedor) { perdedor.gamesGanhos += g1; perdedor.gamesPerdidos += g2; }
                    }
                  }
                }
              }
            }
          }
          
          const ranking = Object.values(jogadores).sort((a: any, b: any) => {
            if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
            const saldoA = a.gamesGanhos - a.gamesPerdidos;
            const saldoB = b.gamesGanhos - b.gamesPerdidos;
            return saldoB - saldoA;
          });
          
          classificacao[nomeGrupo] = ranking.map((j: any, idx: number) => ({
            ...j,
            posicao: idx + 1,
            saldo: j.gamesGanhos - j.gamesPerdidos,
            taxaVitoria: j.vitorias + j.derrotas > 0 
              ? ((j.vitorias / (j.vitorias + j.derrotas)) * 100).toFixed(0) 
              : 0,
          }));
        }
        
        setClassificacaoGrupos(classificacao);
      }

      setLoading(false);
    } catch (erro) {
      console.error("Erro ao carregar partidas:", erro);
      setLoading(false);
    }
  }

  const partidasFase = partidas.filter((p: any) => p.fase === faseSelecionada);

  function formatarNomeFase(fase: string): string {
    const mapa: Record<string, string> = {
      preliminar: "Preliminar",
      "32avos": "16 avos",
      oitavas: "Oitavas",
      quartas: "Quartas",
      semis: "Semifinal",
      final: "Final",
      classificacao: "Classificação",
    };
    return mapa[fase] || fase;
  }

  function truncarNome(nome: string, maxPalavras: number = 3): string {
    if (!nome) return "";
    // Remove todas as barras (/) e espaços extras
    let cleaned = nome.trim().replace(/\s*\/\s*/g, " ").trim();
    const palavras = cleaned.split(" ");
    return palavras.slice(0, maxPalavras).join(" ");
  }

  function extrairNomeDupla(nomeCompleto: string, maxPalavras: number = 3): string {
    if (!nomeCompleto) return "";
    // Separa pelo / e pega a primeira parte
    const partes = nomeCompleto.split("/");
    const nomePrimeiro = partes[0].trim();
    const palavras = nomePrimeiro.split(" ");
    return palavras.slice(0, maxPalavras).join(" ");
  }

  function formatarData(dataHora: string): string {
    const data = new Date(dataHora);
    return data.toLocaleDateString("pt-BR", { month: "2-digit", day: "2-digit" });
  }

  function formatarHora(dataHora: string): string {
    const data = new Date(dataHora);
    return data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  function formatarCategoria(categoria: string): string {
    let cat = categoria.replace(/^custom_/, "");
    cat = cat.replace(/_/g, " ");

    const acentos: Record<string, string> = {
      intermediario: "Intermediário",
      iniciante: "Iniciante",
      avancado: "Avançado",
      basico: "Básico",
      misto: "Misto",
      simples: "Simples",
      duplas: "Duplas",
      masculino: "Masculino",
      feminino: "Feminino",
    };

    cat = cat
      .split(" ")
      .map((word) => {
        if (word.includes("/")) {
          return word
            .split("/")
            .map((part) => {
              const lower = part.toLowerCase();
              return acentos[lower] || part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
            })
            .join("/");
        }

        const lower = word.toLowerCase();
        return acentos[lower] || word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");

    return cat;
  }

  function calcularPreview(partida: Partida): PreviewData | null {
    if (!partida.player1_elo_snapshot || !partida.player2_elo_snapshot || partida.player2_name === "Bye") {
      return null;
    }

    const player1Elo = partida.player1_elo_snapshot || 1000;
    const player2Elo = partida.player2_elo_snapshot || 1000;
    const diff = player1Elo - player2Elo;
    const probPlayer1 = 1 / (1 + Math.pow(10, -diff / 400));
    const probPlayer2 = 1 - probPlayer1;

    const K = 32;
    const pontosPlayer1Vitoria = Math.round(K * (1 - probPlayer1));
    const pontosPlayer1Derrota = Math.round(K * (0 - probPlayer1));
    const pontosPlayer2Vitoria = Math.round(K * (1 - probPlayer2));
    const pontosPlayer2Derrota = Math.round(K * (0 - probPlayer2));

    return {
      player1_name: partida.player1_name,
      player1_elo: player1Elo,
      player1_foto: partida.player1_foto,
      player2_name: partida.player2_name,
      player2_elo: player2Elo,
      player2_foto: partida.player2_foto,
      probabilidadePlayer1: Math.round(probPlayer1 * 100),
      probabilidadePlayer2: Math.round(probPlayer2 * 100),
      pontosPlayer1Vitoria,
      pontosPlayer1Derrota,
      pontosPlayer2Vitoria,
      pontosPlayer2Derrota,
    };
  }

  function abrirPreview(partida: Partida) {
    const preview = calcularPreview(partida);
    if (preview) {
      setPreviewData(preview);
      setShowPreviewModal(true);
    }
  }

  function abrirPreviewDuplas(partida: Partida) {
    // ✅ Usa ELO congelado no sorteio (snapshot) para a prévia
    const eloTime1 = Math.round(((partida.player1_elo_duplas_snapshot || 1000) + (partida.parceiro_elo_duplas_snapshot || 1000)) / 2);
    const eloTime2 = Math.round(((partida.player2_elo_duplas_snapshot || 1000) + (partida.jogador3_elo_duplas_snapshot || 1000)) / 2);

    const diff = eloTime1 - eloTime2;
    const probPlayer1 = 1 / (1 + Math.pow(10, -diff / 400));
    const probPlayer2 = 1 - probPlayer1;

    const K = 32;
    const pontosPlayer1Vitoria = Math.round(K * (1 - probPlayer1));
    const pontosPlayer1Derrota = Math.round(K * (0 - probPlayer1));
    const pontosPlayer2Vitoria = Math.round(K * (1 - probPlayer2));
    const pontosPlayer2Derrota = Math.round(K * (0 - probPlayer2));

    setPreviewData({
      player1_name: extrairNomeDupla(partida.player1_name),
      player1_elo: eloTime1,
      player1_foto: partida.player1_foto,
      player1_nome2: extrairNomeDupla(partida.parceiro_name || ""),
      player1_foto2: partida.parceiro_foto,
      player2_name: extrairNomeDupla(partida.player2_name),
      player2_elo: eloTime2,
      player2_foto: partida.player2_foto,
      player2_nome2: extrairNomeDupla(partida.jogador3_name || ""),
      player2_foto2: partida.jogador3_foto,
      probabilidadePlayer1: Math.round(probPlayer1 * 100),
      probabilidadePlayer2: Math.round(probPlayer2 * 100),
      pontosPlayer1Vitoria,
      pontosPlayer1Derrota,
      pontosPlayer2Vitoria,
      pontosPlayer2Derrota,
      isDuplas: true,
    });

    setShowPreviewModal(true);
  }

  const partidasFaseOrdenadas = partidasFase
    .sort((a, b) => (a.posicao_chave || 0) - (b.posicao_chave || 0));

  function renderAbasGrupos() {
    if (metodoChave !== "grupos") return null;
    return (
      <View style={styles.gruposTabsContainer}>
        {(["preliminar", "final", "classificacao"] as const).map((aba) => (
          <TouchableOpacity key={aba} style={[styles.gruposTab, abaGrupos === aba && styles.gruposTabAtivo]} onPress={() => setAbaGrupos(aba)}>
            <Text style={[styles.gruposTabTexto, abaGrupos === aba && styles.gruposTabTextoAtivo]}>{aba === "preliminar" ? "Preliminar" : aba === "final" ? "Final" : "Classificação"}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  function renderGruposPreliminar() {
    const partidasPrelim = partidas.filter((p) => p.fase === "preliminar");
    if (partidasPrelim.length === 0) return (<View style={styles.emptyContainer}><Ionicons name="document-outline" size={48} color="#D1D5DB" /><Text style={styles.emptyText}>Nenhuma partida de grupos</Text></View>);
    const gruposPartidas: Record<string, any[]> = {};
    for (const partida of partidasPrelim) {
      const grupoIndex = Math.floor(((partida.posicao_chave || 1) - 1) / 3);
      const nomesGrupos = ["A", "B", "C", "D", "E", "F"];
      const nomeGrupo = nomesGrupos[grupoIndex] || `G${grupoIndex + 1}`;
      if (!gruposPartidas[nomeGrupo]) gruposPartidas[nomeGrupo] = [];
      gruposPartidas[nomeGrupo].push(partida);
    }
    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {partidasPrelim.map((partida) => (
              <View key={partida.id} style={styles.partidaCard}>
                <View style={styles.partidaContent}>
                  <View style={styles.playerSection}>{renderAvatar(partida.player1_foto, 32)}<View style={styles.playerInfo}><Text style={styles.playerName} numberOfLines={1}>{partida.player1_name === "Bye" ? "Bye" : partida.player1_name}</Text></View></View>
                  <View style={styles.placarSection}>{partida.status === "finalizada" && partida.placar ? <Text style={styles.placarTexto}>{partida.placar}</Text> : <Text style={styles.placarTextoVazio}>-</Text>}</View>
                  <View style={styles.playerSection}><View style={styles.playerInfo}><Text style={styles.playerName} numberOfLines={1}>{partida.player2_name === "Bye" ? "Bye" : partida.player2_name}</Text></View>{renderAvatar(partida.player2_foto, 32)}</View>
                </View>
              </View>
        ))}
        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  function renderGruposFinal() {
    const partidaFinal = partidas.find((p) => p.fase === "final");
    if (!partidaFinal) return (<View style={styles.emptyContainer}><Ionicons name="trophy-outline" size={48} color="#D1D5DB" /><Text style={styles.emptyText}>Nenhuma final gerada ainda</Text></View>);

    const p1IsBye = partidaFinal.player1_id === null && partidaFinal.status === "finalizada";
    const p2IsBye = partidaFinal.player2_id === null && partidaFinal.status === "finalizada";
    const p1IsAguardando = partidaFinal.player1_name === "Aguardando";
    const p2IsAguardando = partidaFinal.player2_name === "Aguardando";
    const isDuplas = partidaFinal.modalidade === "duplas";
    const isUserCard = user?.id === partidaFinal.player1_id || user?.id === partidaFinal.player2_id
      || user?.id === partidaFinal.parceiro_id || user?.id === partidaFinal.jogador3_id;

    // Placar por set: roxo em quem venceu o set
    const renderScoreFinal = (isTime1: boolean) => {
      if (!partidaFinal.placar) return null;
      return partidaFinal.placar.split(", ").map((set: string, idx: number) => {
        const clean = set.replace(/\s*\(.*?\)\s*$/, "");
        const [s1, s2] = clean.split("-");
        const n1 = parseInt(s1), n2 = parseInt(s2);
        const display = isTime1 ? s1 : s2;
        const ganhouSet = isTime1 ? (n1 > n2) : (n2 > n1);
        let tb = "";
        if (set.includes("(")) { const m = set.match(/\((\d+)-(\d+)\)/); if (m) tb = isTime1 ? m[1] : m[2]; }
        return (
          <View key={idx} style={[styles.scoreBox, ganhouSet && styles.scoreBoxVencedor]}>
            <View style={styles.scoreInnerContainer}>
              <Text style={[styles.scoreText, ganhouSet && styles.scoreBoxVencedorText]}>{display}</Text>
              {tb ? <Text style={[styles.tiebreakText, ganhouSet && styles.scoreBoxVencedorTiebreak]}>{tb}</Text> : null}
            </View>
          </View>
        );
      });
    };

    const parceiro1IsAguardando = partidaFinal.parceiro_name === "Aguardando";
    const parceiro2IsAguardando = partidaFinal.jogador3_name === "Aguardando";

    return (
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.partidasContainer}>
        <View style={[styles.matchCard, isUserCard && styles.matchCardUser]}>
          <Text style={styles.matchHeader}>
            Final | Partida {partidaFinal.posicao_chave}{!p1IsBye && !p2IsBye && partidaFinal.data_hora ? ` | ${formatarData(partidaFinal.data_hora)} às ${formatarHora(partidaFinal.data_hora)}` : ""}
          </Text>

          {isDuplas ? (
            // ── DUPLAS ──────────────────────────────────────────────────────
            <>
              {p1IsBye ? (
                <Text style={styles.byeText}>Bye</Text>
              ) : (
                <>
                  <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }} onPress={() => { if (partidaFinal.player1_id) router.push(`/atleta/${partidaFinal.player1_id}` as any); }}>
                    {renderAvatar(partidaFinal.player1_foto, 32)}
                    <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                      <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{p1IsAguardando ? "Aguardando" : truncarNome(partidaFinal.player1_name)}</Text>
                      {!p1IsAguardando && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partidaFinal.player1_elo_duplas_real || 1000)}</Text></View>)}
                    </View>
                  </TouchableOpacity>
                  <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}>
                    <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", flex: 1 }} onPress={() => { if (partidaFinal.parceiro_id) router.push(`/atleta/${partidaFinal.parceiro_id}` as any); }}>
                      {renderAvatar(partidaFinal.parceiro_foto, 32)}
                      <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                        <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{parceiro1IsAguardando ? "Aguardando" : truncarNome(partidaFinal.parceiro_name || "")}</Text>
                        {!parceiro1IsAguardando && partidaFinal.parceiro_name && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partidaFinal.parceiro_elo_duplas_real || 1000)}</Text></View>)}
                      </View>
                    </TouchableOpacity>
                    {partidaFinal.vencedor_id && !p1IsBye && !p2IsBye && (<View style={styles.scoreBoxes}>{renderScoreFinal(true)}</View>)}
                  </View>
                </>
              )}

              <View style={[styles.divider, { marginVertical: 4 }]} />

              {p2IsBye ? (
                <Text style={styles.byeText}>Bye</Text>
              ) : (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}>
                    <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", flex: 1 }} onPress={() => { if (partidaFinal.player2_id) router.push(`/atleta/${partidaFinal.player2_id}` as any); }}>
                      {renderAvatar(partidaFinal.player2_foto, 32)}
                      <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                        <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{p2IsAguardando ? "Aguardando" : truncarNome(partidaFinal.player2_name)}</Text>
                        {!p2IsAguardando && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partidaFinal.player2_elo_duplas_real || 1000)}</Text></View>)}
                      </View>
                    </TouchableOpacity>
                    {partidaFinal.vencedor_id && !p1IsBye && !p2IsBye && (<View style={styles.scoreBoxes}>{renderScoreFinal(false)}</View>)}
                  </View>
                  <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }} onPress={() => { if (partidaFinal.jogador3_id) router.push(`/atleta/${partidaFinal.jogador3_id}` as any); }}>
                    {renderAvatar(partidaFinal.jogador3_foto, 32)}
                    <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                      <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{parceiro2IsAguardando ? "Aguardando" : truncarNome(partidaFinal.jogador3_name || "")}</Text>
                      {!parceiro2IsAguardando && partidaFinal.jogador3_name && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partidaFinal.jogador3_elo_duplas_real || 1000)}</Text></View>)}
                    </View>
                  </TouchableOpacity>
                </>
              )}

              {!p1IsBye && !p2IsBye && !p1IsAguardando && !p2IsAguardando && !parceiro1IsAguardando && !parceiro2IsAguardando && (
                <View style={styles.buttonsRow}>
                  <TouchableOpacity style={styles.buttonPreview} onPress={() => abrirPreviewDuplas(partidaFinal)}>
                    <Text style={styles.buttonText}>Prévia</Text>
                  </TouchableOpacity>
                  {!partidaFinal.vencedor_id && (user?.id === partidaFinal.player1_id || user?.id === partidaFinal.player2_id || user?.id === partidaFinal.parceiro_id || user?.id === partidaFinal.jogador3_id) ? (
                    <TouchableOpacity style={styles.buttonRegister} onPress={() => { router.push(`/torneios/${torneioId}/adicionar-partida?partida=${partidaFinal.id}` as any); }}>
                      <Text style={styles.buttonText}>Registrar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            </>
          ) : (
            // ── SIMPLES ─────────────────────────────────────────────────────
            <>
              {p1IsBye ? (
                <Text style={styles.byeText}>Bye</Text>
              ) : (
                <View style={styles.scoreRow}>
                  <TouchableOpacity style={styles.playerRow} onPress={() => { if (partidaFinal.player1_id) router.push(`/atleta/${partidaFinal.player1_id}` as any); }}>
                    {renderAvatar(partidaFinal.player1_foto, 36)}
                    <View style={styles.playerInfo}>
                      <Text style={styles.playerName} numberOfLines={1}>{p1IsAguardando ? "Aguardando" : truncarNome(partidaFinal.player1_name)}</Text>
                      {!p1IsAguardando && (<View style={styles.eloRow}><Ionicons name="person" size={11} color="#7D3CFF" /><Text style={styles.eloText}>{Math.round(partidaFinal.player1_elo_real || 1000)}</Text></View>)}
                    </View>
                  </TouchableOpacity>
                  {partidaFinal.vencedor_id && !p1IsBye && !p2IsBye && (<View style={styles.scoreBoxes}>{renderScoreFinal(true)}</View>)}
                </View>
              )}

              <View style={styles.divider} />

              {p2IsBye ? (
                <Text style={styles.byeText}>Bye</Text>
              ) : (
                <View style={styles.scoreRow}>
                  <TouchableOpacity style={styles.playerRow} onPress={() => { if (partidaFinal.player2_id) router.push(`/atleta/${partidaFinal.player2_id}` as any); }}>
                    {renderAvatar(partidaFinal.player2_foto, 36)}
                    <View style={styles.playerInfo}>
                      <Text style={styles.playerName} numberOfLines={1}>{p2IsAguardando ? "Aguardando" : truncarNome(partidaFinal.player2_name)}</Text>
                      {!p2IsAguardando && (<View style={styles.eloRow}><Ionicons name="person" size={11} color="#7D3CFF" /><Text style={styles.eloText}>{Math.round(partidaFinal.player2_elo_real || 1000)}</Text></View>)}
                    </View>
                  </TouchableOpacity>
                  {partidaFinal.vencedor_id && !p1IsBye && !p2IsBye && (<View style={styles.scoreBoxes}>{renderScoreFinal(false)}</View>)}
                </View>
              )}

              {!p1IsBye && !p2IsBye && !p1IsAguardando && !p2IsAguardando && (
                <View style={styles.buttonsRow}>
                  <TouchableOpacity style={styles.buttonSecondary} onPress={() => { router.push(`/head-to-head?player1=${partidaFinal.player1_id}&player2=${partidaFinal.player2_id}` as any); }}>
                    <Text style={styles.buttonText}>Ver confronto</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.buttonPreview} onPress={() => abrirPreview(partidaFinal)}>
                    <Text style={styles.buttonText}>Prévia</Text>
                  </TouchableOpacity>
                  {(user?.id === partidaFinal.player1_id || user?.id === partidaFinal.player2_id) && !partidaFinal.vencedor_id ? (
                    <TouchableOpacity style={styles.buttonRegister} onPress={() => { router.push(`/torneios/${torneioId}/adicionar-partida?partida=${partidaFinal.id}` as any); }}>
                      <Text style={styles.buttonText}>Registrar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            </>
          )}
        </View>
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }
  function renderGruposClassificacao() {
    if (Object.keys(classificacaoGrupos).length === 0) return (<View style={styles.emptyContainer}><Ionicons name="podium-outline" size={48} color="#D1D5DB" /><Text style={styles.emptyText}>Nenhuma classificação disponível</Text></View>);
    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {Object.entries(classificacaoGrupos).map(([nomeGrupo, jogadores]) => (
          <View key={nomeGrupo} style={styles.grupoClassificacao}>
            <View style={styles.grupoClassificacaoHeader}><Text style={styles.grupoClassificacaoTitle}>Grupo {nomeGrupo}</Text></View>
            <View style={styles.rankingTableHeader}>
              <Text style={[styles.rankingTableHeaderCell, { minWidth: 20 }]}>Pos</Text>
              <Text style={[styles.rankingTableHeaderCell, { flex: 2 }]}>Nome</Text>
              <Text style={styles.rankingTableHeaderCell}>Pts</Text>
              <Text style={styles.rankingTableHeaderCell}>V</Text>
              <Text style={styles.rankingTableHeaderCell}>J</Text>
              <Text style={styles.rankingTableHeaderCell}>SG</Text>
              <Text style={styles.rankingTableHeaderCell}>%V</Text>
            </View>
            {jogadores.map((jogador: any) => {
              const totalJogos = jogador.vitorias + jogador.derrotas;
              const taxaVitoria = totalJogos > 0 ? Math.round((jogador.vitorias / totalJogos) * 100) : 0;
              const isDuplasRow = jogador.name && jogador.name.includes(" / ");
              const [nome1, nome2] = isDuplasRow ? jogador.name.split(" / ") : [jogador.name, null];
              return (
                <View key={jogador.id} style={styles.rankingRow}>
                  <Text style={styles.rankingPosition}>{jogador.posicao}</Text>
                  {isDuplasRow ? (
                    <View style={{ flexDirection: "column", gap: 3, flex: 1, marginLeft: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {renderAvatar(jogador.foto, 26)}
                        <Text style={[styles.rankingName, { fontSize: 13, flex: 1 }]} numberOfLines={1}>{nome1}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {renderAvatar(jogador.foto2, 26)}
                        <Text style={[styles.rankingName, { fontSize: 13, flex: 1 }]} numberOfLines={1}>{nome2}</Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      {renderAvatar(jogador.foto, 32)}
                      <View style={[styles.rankingInfo, { marginLeft: 6 }]}>
                        <Text style={[styles.rankingName, { fontSize: 13 }]} numberOfLines={1}>{nome1}</Text>
                      </View>
                    </>
                  )}
                  <Text style={styles.rankingCell}>{jogador.vitorias}</Text>
                  <Text style={styles.rankingCell}>{jogador.vitorias}</Text>
                  <Text style={styles.rankingCell}>{totalJogos}</Text>
                  <Text style={[styles.rankingCell, { color: jogador.saldo > 0 ? "#10B981" : jogador.saldo < 0 ? "#EF4444" : "#6B7280" }]}>{jogador.saldo > 0 ? "+" : ""}{jogador.saldo}</Text>
                  <Text style={styles.rankingCell}>{taxaVitoria}%</Text>
                </View>
              );
            })}
          </View>
        ))}
        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Chaves"
        subtitle={formatarCategoria(categoriaSelecionada)}
        showBack={true}
      />

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <TouchableOpacity
          style={styles.categoriaSeletor}
          onPress={() => setShowCategoriaModal(true)}
        >
          <Ionicons name="list" size={16} color="#7D3CFF" />
          <Text style={styles.categoriaSeletorTexto}>{formatarCategoria(categoriaSelecionada)}</Text>
          <Ionicons name="chevron-down" size={16} color="#7D3CFF" />
        </TouchableOpacity>

        <Modal
          visible={showCategoriaModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowCategoriaModal(false)}
        >
          <View style={styles.modalFullContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecionar Categoria</Text>
              <TouchableOpacity onPress={() => setShowCategoriaModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalList}>
              {categorias.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoriaBotao,
                    categoriaSelecionada === cat && styles.categoriaBotaoAtivo,
                  ]}
                  onPress={() => {
                    setCategoriaSelecionada(cat);
                    setShowCategoriaModal(false);
                  }}
                >
                  <View style={styles.categoriaBotaoContent}>
                    <Text
                      style={[
                        styles.categoriaBotaoTexto,
                        categoriaSelecionada === cat && styles.categoriaBotaoTextoAtivo,
                      ]}
                    >
                      {formatarCategoria(cat)}
                    </Text>
                    {categoriaSelecionada === cat && (
                      <Ionicons name="checkmark" size={20} color="#7D3CFF" />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Modal>

        {fases.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.fasesScroll}
            scrollEnabled={true}
          >
            {fases.map((fase) => (
              <TouchableOpacity
                key={fase}
                onPress={() => {
                  setFaseSelecionada(fase);
                  if (metodoChave === "grupos" && (fase === "preliminar" || fase === "semis" || fase === "final" || fase === "classificacao")) {
                    setAbaGrupos(fase as "preliminar" | "semis" | "final" | "classificacao");
                  }
                }}
                style={[
                  styles.faseButton,
                  faseSelecionada === fase && styles.faseButtonAtiva,
                ]}
              >
                <Text
                  style={[
                    styles.faseTexto,
                    faseSelecionada === fase && styles.faseTextoAtiva,
                  ]}
                >
                  {formatarNomeFase(fase)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* CONTEÚDO DAS ABAS */}
        {metodoChave === "grupos" && abaGrupos === "final" && renderGruposFinal()}
        {metodoChave === "grupos" && abaGrupos === "classificacao" && renderGruposClassificacao()}

        {/* CONTEÚDO DAS ABAS DE ELIMINATÓRIO */}
        {/* ✅ CORRIGIDO: semis também usa o renderizador padrão de partidas (eliminatório) */}
        {(metodoChave !== "grupos" || (metodoChave === "grupos" && (abaGrupos === "preliminar" || abaGrupos === "semis"))) && loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#7D3CFF" />
          </View>
        ) : (metodoChave !== "grupos" || (metodoChave === "grupos" && (abaGrupos === "preliminar" || abaGrupos === "semis"))) && partidasFaseOrdenadas.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="tennisball" size={48} color="#ccc" />
            <Text style={styles.emptyText}>Nenhuma partida nesta fase</Text>
          </View>
        ) : (metodoChave !== "grupos" || (metodoChave === "grupos" && (abaGrupos === "preliminar" || abaGrupos === "semis"))) ? (
          <View style={styles.partidasContainer}>
            {partidasFaseOrdenadas.map((partida) => {
              const isUserCard = user?.id === partida.player1_id || user?.id === partida.player2_id || user?.id === partida.parceiro_id || user?.id === partida.jogador3_id;

              const player1IsBye = partida.player1_id === null && partida.status === "finalizada";
              const player2IsBye = partida.player2_id === null && partida.status === "finalizada";
              
              const player1IsAguardando = partida.player1_name === "Aguardando";
              const player2IsAguardando = partida.player2_name === "Aguardando";

              if (partida.modalidade === "duplas") {
                const parceiro1IsAguardando = partida.parceiro_name === "Aguardando";
                const parceiro2IsAguardando = partida.jogador3_name === "Aguardando";
                const hasAllPlayers = !player1IsBye && !player2IsBye && !player1IsAguardando && !player2IsAguardando && !parceiro1IsAguardando && !parceiro2IsAguardando;

                // Placar para duplas: isTime1=true → player1+parceiro, isTime1=false → player2+jogador3
                // player1 é sempre o player1 do banco; vencedor_id indica qual time ganhou
                const time1Venceu = partida.vencedor_id === partida.player1_id;
                const renderScoreDuplas = (isTime1: boolean) => {
                  if (!partida.placar) return null;
                  return partida.placar.split(", ").map((set: string, idx: number) => {
                    const clean = set.replace(/\s*\(.*?\)\s*$/, "");
                    const [s1, s2] = clean.split("-");
                    const n1 = parseInt(s1), n2 = parseInt(s2);
                    const display = isTime1 ? s1 : s2;
                    // ✅ CORRIGIDO: roxo em quem venceu ESTE set, não a partida inteira
                    const ganhouSet = isTime1 ? (n1 > n2) : (n2 > n1);
                    let tb = "";
                    if (set.includes("(")) { const m = set.match(/\((\d+)-(\d+)\)/); if (m) tb = isTime1 ? m[1] : m[2]; }
                    return (
                      <View key={idx} style={[styles.scoreBox, ganhouSet && styles.scoreBoxVencedor]}>
                        <View style={styles.scoreInnerContainer}>
                          <Text style={[styles.scoreText, ganhouSet && styles.scoreBoxVencedorText]}>{display}</Text>
                          {tb ? <Text style={[styles.tiebreakText, ganhouSet && styles.scoreBoxVencedorTiebreak]}>{tb}</Text> : null}
                        </View>
                      </View>
                    );
                  });
                };

                return (
                  <View key={partida.id} style={[styles.matchCard, isUserCard && styles.matchCardUser]}>
                    <Text style={styles.matchHeader}>
                      {formatarNomeFase(partida.fase)} | Partida {partida.posicao_chave} {!player1IsBye && !player2IsBye && partida.data_hora ? `| ${formatarData(partida.data_hora)} às ${formatarHora(partida.data_hora)}` : ""}
                    </Text>

                    {player1IsBye ? (
                      <Text style={styles.byeText}>Bye</Text>
                    ) : (
                      <>
                        {/* player1 — sem placar, linha de cima */}
                        <TouchableOpacity
                          style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}
                          onPress={() => { if (partida.player1_id) router.push(`/atleta/${partida.player1_id}` as any); }}
                        >
                          {renderAvatar(partida.player1_foto, 32)}
                          <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                            <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{player1IsAguardando ? "Aguardando" : `${truncarNome(partida.player1_name)}${partida.player1_seed ? ` (${partida.player1_seed})` : ""}`}</Text>
                            {!player1IsAguardando && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partida.player1_elo_duplas_real || 1000)}</Text></View>)}
                          </View>
                        </TouchableOpacity>
                        {/* parceiro1 — linha próxima ao divisor, placar aqui */}
                        <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}>
                          <TouchableOpacity
                            style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
                            onPress={() => { if (partida.parceiro_id) router.push(`/atleta/${partida.parceiro_id}` as any); }}
                          >
                            {renderAvatar(partida.parceiro_foto, 32)}
                            <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                              <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{parceiro1IsAguardando ? "Aguardando" : truncarNome(partida.parceiro_name || "")}</Text>
                              {!parceiro1IsAguardando && partida.parceiro_name && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partida.parceiro_elo_duplas_real || 1000)}</Text></View>)}
                            </View>
                          </TouchableOpacity>
                          {partida.vencedor_id && !player1IsBye && !player2IsBye && (<View style={styles.scoreBoxes}>{renderScoreDuplas(true)}</View>)}
                        </View>
                      </>
                    )}

                    <View style={[styles.divider, { marginVertical: 4 }]} />

                    {player2IsBye ? (
                      <Text style={styles.byeText}>Bye</Text>
                    ) : (
                      <>
                        {/* player2 — linha próxima ao divisor, placar aqui */}
                        <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}>
                          <TouchableOpacity
                            style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
                            onPress={() => { if (partida.player2_id) router.push(`/atleta/${partida.player2_id}` as any); }}
                          >
                            {renderAvatar(partida.player2_foto, 32)}
                            <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                              <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{player2IsAguardando ? "Aguardando" : `${truncarNome(partida.player2_name)}${partida.player2_seed ? ` (${partida.player2_seed})` : ""}`}</Text>
                              {!player2IsAguardando && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partida.player2_elo_duplas_real || 1000)}</Text></View>)}
                            </View>
                          </TouchableOpacity>
                          {partida.vencedor_id && !player1IsBye && !player2IsBye && (<View style={styles.scoreBoxes}>{renderScoreDuplas(false)}</View>)}
                        </View>
                        {/* jogador3 — linha de baixo, sem placar */}
                        <TouchableOpacity
                          style={{ flexDirection: "row", alignItems: "center", paddingVertical: 2 }}
                          onPress={() => { if (partida.jogador3_id) router.push(`/atleta/${partida.jogador3_id}` as any); }}
                        >
                          {renderAvatar(partida.jogador3_foto, 32)}
                          <View style={[styles.playerInfo, { marginLeft: 6 }]}>
                            <Text style={[styles.playerName, { fontSize: 13 }]} numberOfLines={1}>{parceiro2IsAguardando ? "Aguardando" : truncarNome(partida.jogador3_name || "")}</Text>
                            {!parceiro2IsAguardando && partida.jogador3_name && (<View style={styles.eloRow}><Ionicons name="people" size={10} color="#7D3CFF" /><Text style={[styles.eloText, { fontSize: 10 }]}>{Math.round(partida.jogador3_elo_duplas_real || 1000)}</Text></View>)}
                          </View>
                        </TouchableOpacity>
                      </>
                    )}

                    {hasAllPlayers && (
                      <View style={styles.buttonsRow}>
                        <TouchableOpacity style={styles.buttonPreview} onPress={() => abrirPreviewDuplas(partida)}>
                          <Text style={styles.buttonText}>Prévia</Text>
                        </TouchableOpacity>
                        {!partida.vencedor_id && (user?.id === partida.player1_id || user?.id === partida.player2_id || user?.id === partida.parceiro_id || user?.id === partida.jogador3_id) ? (
                          <TouchableOpacity style={styles.buttonRegister} onPress={() => { router.push(`/torneios/${torneioId}/adicionar-partida?partida=${partida.id}` as any); }}>
                            <Text style={styles.buttonText}>Registrar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    )}
                  </View>
                );
              }

              // Função para renderizar placar como no feed
              const renderScorePlacares = (isPlayer1: boolean) => {
                if (!partida.placar) return null;
                
                const sets = partida.placar.split(", ");
                return sets.map((set, index) => {
                  // Remover tiebreak temporariamente para extrair scores
                  const setWithoutTB = set.replace(/\s*\(.*?\)\s*$/, "");
                  const [score1Str, score2Str] = setWithoutTB.split("-");
                  const score1 = parseInt(score1Str);
                  const score2 = parseInt(score2Str);
                  const displayScore = isPlayer1 ? score1Str : score2Str;
                  const ganhouSet = isPlayer1 ? (score1 > score2) : (score2 > score1);
                  
                  // Extrair tiebreak se houver
                  let tiebreakNumber = "";
                  if (set.includes("(")) {
                    const tbMatch = set.match(/\((\d+)-(\d+)\)/);
                    if (tbMatch) {
                      const tb1 = parseInt(tbMatch[1]);
                      const tb2 = parseInt(tbMatch[2]);
                      tiebreakNumber = isPlayer1 ? String(tb1) : String(tb2);
                    }
                  }
                  
                  return (
                    <View key={index} style={[styles.scoreBox, ganhouSet && styles.scoreBoxVencedor]}>
                      <View style={styles.scoreInnerContainer}>
                        <Text style={[styles.scoreText, ganhouSet && styles.scoreBoxVencedorText]}>{displayScore}</Text>
                        {tiebreakNumber ? <Text style={[styles.tiebreakText, ganhouSet && styles.scoreBoxVencedorTiebreak]}>{tiebreakNumber}</Text> : null}
                      </View>
                    </View>
                  );
                });
              };

              return (
                <View key={partida.id} style={[styles.matchCard, isUserCard && styles.matchCardUser]}>
                  <Text style={styles.matchHeader}>
                    {formatarNomeFase(partida.fase)} | Partida {partida.posicao_chave} {!player1IsBye && !player2IsBye && partida.data_hora ? `| ${formatarData(partida.data_hora)} às ${formatarHora(partida.data_hora)}` : ""}
                  </Text>

                  {player1IsBye ? (
                    <Text style={styles.byeText}>Bye</Text>
                  ) : (
                    <View style={styles.scoreRow}>
                      <TouchableOpacity
                        style={styles.playerRow}
                        onPress={() => {
                          if (partida.player1_id) {
                            router.push(`/atleta/${partida.player1_id}` as any);
                          }
                        }}
                      >
                        {renderAvatar(partida.player1_foto, 36)}
                        <View style={styles.playerInfo}>
                          <Text style={styles.playerName} numberOfLines={1}>
                            {player1IsAguardando ? "Aguardando" : `${truncarNome(partida.player1_name)}${partida.player1_seed ? ` (${partida.player1_seed})` : ""}`}
                          </Text>
                          {!player1IsAguardando && (
                          <View style={styles.eloRow}>
                            <Ionicons name="person" size={11} color="#7D3CFF" />
                            <Text style={styles.eloText}>{Math.round(partida.player1_elo_real || 1000)}</Text>
                          </View>
                          )}
                        </View>
                      </TouchableOpacity>
                      {partida.vencedor_id && !player1IsBye && !player2IsBye && (
                        <View style={styles.scoreBoxes}>
                          {renderScorePlacares(true)}
                        </View>
                      )}
                    </View>
                  )}

                  <View style={styles.divider} />

                  {player2IsBye ? (
                    <Text style={styles.byeText}>Bye</Text>
                  ) : (
                    <View style={styles.scoreRow}>
                      <TouchableOpacity
                        style={styles.playerRow}
                        onPress={() => {
                          if (partida.player2_id) {
                            router.push(`/atleta/${partida.player2_id}` as any);
                          }
                        }}
                      >
                        {renderAvatar(partida.player2_foto, 36)}
                        <View style={styles.playerInfo}>
                          <Text style={styles.playerName} numberOfLines={1}>
                            {player2IsAguardando ? "Aguardando" : `${truncarNome(partida.player2_name)}${partida.player2_seed ? ` (${partida.player2_seed})` : ""}`}
                          </Text>
                          {!player2IsAguardando && (
                          <View style={styles.eloRow}>
                            <Ionicons name="person" size={11} color="#7D3CFF" />
                            <Text style={styles.eloText}>{Math.round(partida.player2_elo_real || 1000)}</Text>
                          </View>
                          )}
                        </View>
                      </TouchableOpacity>
                      {partida.vencedor_id && !player1IsBye && !player2IsBye && (
                        <View style={styles.scoreBoxes}>
                          {renderScorePlacares(false)}
                        </View>
                      )}
                    </View>
                  )}

                  {!player1IsBye && !player2IsBye && !player1IsAguardando && !player2IsAguardando && (
                    <View style={styles.buttonsRow}>
                      <TouchableOpacity
                        style={styles.buttonSecondary}
                        onPress={() => {
                          router.push(`/head-to-head?player1=${partida.player1_id}&player2=${partida.player2_id}` as any);
                        }}
                      >
                        <Text style={styles.buttonText}>Ver confronto</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.buttonPreview}
                        onPress={() => abrirPreview(partida)}
                      >
                        <Text style={styles.buttonText}>Prévia</Text>
                      </TouchableOpacity>

                      {user?.id === partida.player1_id || user?.id === partida.player2_id ? (
                        <TouchableOpacity
                          style={styles.buttonRegister}
                          onPress={() => {
                            router.push(`/torneios/${torneioId}/adicionar-partida?partida=${partida.id}` as any);
                          }}
                        >
                          <Text style={styles.buttonText}>Registrar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={showPreviewModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPreviewModal(false)}
      >
        <View style={styles.previewOverlay}>
          {previewData && (
            <ScrollView style={styles.previewModal}>
              <Text style={styles.previewModalTitle}>Prévia da Partida</Text>

              {previewData.isDuplas ? (
                <>
                  <View style={styles.previewVsContainerDuplas}>
                    <View style={styles.previewTeamColumn}>
                      <View style={styles.previewAvatarRowDuplas}>
                        <View style={styles.previewAvatarBorderDuplas}>
                          {renderAvatar(previewData.player1_foto, 50)}
                        </View>
                        <View style={styles.previewAvatarBorderDuplas}>
                          {renderAvatar(previewData.player1_foto2, 50)}
                        </View>
                      </View>
                      <View style={styles.previewNamesColumnDuplas}>
                        <Text style={styles.previewPlayerNameTextDuplas}>{previewData.player1_name}</Text>
                        <Text style={styles.previewPlayerNameTextDuplas}>{previewData.player1_nome2}</Text>
                      </View>
                      <Text style={styles.previewPlayerEloTextDuplas}>{Math.round(previewData.player1_elo)} ELO</Text>
                    </View>

                    <Text style={styles.previewVsText}>vs</Text>

                    <View style={styles.previewTeamColumn}>
                      <View style={styles.previewAvatarRowDuplas}>
                        <View style={styles.previewAvatarBorderDuplas}>
                          {renderAvatar(previewData.player2_foto, 50)}
                        </View>
                        <View style={styles.previewAvatarBorderDuplas}>
                          {renderAvatar(previewData.player2_foto2, 50)}
                        </View>
                      </View>
                      <View style={styles.previewNamesColumnDuplas}>
                        <Text style={styles.previewPlayerNameTextDuplas}>{previewData.player2_name}</Text>
                        <Text style={styles.previewPlayerNameTextDuplas}>{previewData.player2_nome2}</Text>
                      </View>
                      <Text style={styles.previewPlayerEloTextDuplas}>{Math.round(previewData.player2_elo)} ELO</Text>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.previewVsContainer}>
                    <View style={styles.previewAvatarContainer}>
                      {renderAvatar(previewData.player1_foto, 80)}
                    </View>

                    <Text style={styles.previewVsText}>vs</Text>

                    <View style={styles.previewAvatarContainer}>
                      {renderAvatar(previewData.player2_foto, 80)}
                    </View>
                  </View>

                  <View style={styles.previewNamesContainer}>
                    <View style={styles.previewPlayerColumn}>
                      <Text style={styles.previewPlayerNameText}>{truncarNome(previewData.player1_name)}</Text>
                      <Text style={styles.previewPlayerEloText}>{Math.round(previewData.player1_elo)} ELO</Text>
                    </View>
                    <View style={styles.previewPlayerColumn}>
                      <Text style={styles.previewPlayerNameText}>{truncarNome(previewData.player2_name)}</Text>
                      <Text style={styles.previewPlayerEloText}>{Math.round(previewData.player2_elo)} ELO</Text>
                    </View>
                  </View>
                </>
              )}

              <View style={styles.previewProbabilityBar}>
                <View
                  style={[
                    styles.previewProbabilityFill,
                    {
                      width: `${previewData.probabilidadePlayer1}%`,
                      backgroundColor: "#7D3CFF",
                    },
                  ]}
                />
                <View
                  style={[
                    styles.previewProbabilityFill,
                    {
                      width: `${previewData.probabilidadePlayer2}%`,
                      backgroundColor: "#EF4444",
                    },
                  ]}
                />
              </View>

              <View style={styles.previewPercentagesContainer}>
                <View style={styles.previewPercentageItem}>
                  <Text style={styles.previewPercentageValue}>{previewData.probabilidadePlayer1}%</Text>
                  <Text style={styles.previewPercentageLabel}>Taxa de vitória</Text>
                </View>
                <View style={styles.previewPercentageItem}>
                  <Text style={styles.previewPercentageValue}>{previewData.probabilidadePlayer2}%</Text>
                  <Text style={styles.previewPercentageLabel}>Taxa de vitória</Text>
                </View>
              </View>

              <View style={styles.previewDividerLine} />

              <View style={styles.previewPointsContainer}>
                <View>
                  <Text style={styles.previewPointsPlayerName}>
                    {previewData.isDuplas && previewData.player1_nome2
                      ? `${truncarNome(previewData.player1_name, 2)} / ${truncarNome(previewData.player1_nome2, 2)}`
                      : truncarNome(previewData.player1_name)}
                  </Text>
                  <View style={styles.previewPointsRow}>
                    <View style={styles.previewPointsBoxNoBg}>
                      <Text style={styles.previewPointsBoxLabel}>Se vencer</Text>
                      <Text style={[styles.previewPointsBoxValue, { color: "#10B981" }]}>+{previewData.pontosPlayer1Vitoria}</Text>
                    </View>
                    <View style={styles.previewPointsBoxNoBg}>
                      <Text style={styles.previewPointsBoxLabel}>Se perder</Text>
                      <Text style={[styles.previewPointsBoxValue, { color: "#EF4444" }]}>{previewData.pontosPlayer1Derrota}</Text>
                    </View>
                  </View>
                </View>

                <View style={{ marginTop: 16 }}>
                  <Text style={styles.previewPointsPlayerName}>
                    {previewData.isDuplas && previewData.player2_nome2
                      ? `${truncarNome(previewData.player2_name, 2)} / ${truncarNome(previewData.player2_nome2, 2)}`
                      : truncarNome(previewData.player2_name)}
                  </Text>
                  <View style={styles.previewPointsRow}>
                    <View style={styles.previewPointsBoxNoBg}>
                      <Text style={styles.previewPointsBoxLabel}>Se vencer</Text>
                      <Text style={[styles.previewPointsBoxValue, { color: "#10B981" }]}>+{previewData.pontosPlayer2Vitoria}</Text>
                    </View>
                    <View style={styles.previewPointsBoxNoBg}>
                      <Text style={styles.previewPointsBoxLabel}>Se perder</Text>
                      <Text style={[styles.previewPointsBoxValue, { color: "#EF4444" }]}>{previewData.pontosPlayer2Derrota}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={styles.previewCloseButton}
                onPress={() => setShowPreviewModal(false)}
              >
                <Text style={styles.previewCloseButtonText}>Fechar</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </Modal>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8FC",
  },
  content: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoriaSeletor: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  categoriaSeletorTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    flex: 1,
    marginLeft: 8,
  },
  modalFullContainer: {
    flex: 1,
    backgroundColor: "#FFF",
    paddingTop: 50,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E8E8F0",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  modalList: {
    flex: 1,
  },
  fasesScroll: {
    marginBottom: 8,
  },
  faseButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#F0F0F0",
    marginRight: 6,
  },
  faseButtonAtiva: {
    backgroundColor: "#7D3CFF",
  },
  faseTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  faseTextoAtiva: {
    color: "#FFF",
  },
  partidasContainer: {
    paddingBottom: 100,
  },
  matchCard: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderWidth: 2,
    borderColor: "#e3e3e3",
  },
  matchCardUser: {
    borderLeftWidth: 3,
    borderLeftColor: "#7D3CFF",
  },
  matchHeader: {
    fontSize: 12,
    fontWeight: "600",
    color: "#757575",
    marginBottom: 8,
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 3,
    flex: 1,
    minWidth: 0,
  },
  playerInfo: {
    flex: 1,
    marginLeft: 8,
    minWidth: 0,
  },
  playerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
  },
  eloRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  eloText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  byeText: {
    fontSize: 12,
    color: "#757575",
    fontStyle: "italic",
    fontWeight: "600",
    paddingVertical: 8,
    marginLeft: 7,
    marginTop: 2,
    marginBottom: 2,
  },
  divider: {
    height: 1,
    backgroundColor: "#E8E8F0",
    marginVertical: -4,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingVertical: 3,
    flex: 1,
    gap: 8,
  },
  scoreBoxes: {
    flexDirection: "row",
    gap: 4,
    flexShrink: 1,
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
    flexShrink: 0,
    overflow: "visible",
  },
  scoreBoxVencedor: {
    backgroundColor: "#9c84ff",
    borderColor: "#9c84ff",
  },
  scoreBoxVencedorTiebreak: {
    color: "#111827",
  },
  scoreBoxVencedorText: {
    color: "#111827",
  },
  scoreInnerContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 0,
  },
  scoreText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    lineHeight: 18,
  },
  tiebreakText: {
    fontSize: 9,
    fontWeight: "600",
    color: "#111827",
    marginLeft: 0.5,
    marginTop: -1,
  },
  buttonsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  buttonSecondary: {
    flex: 1,
    backgroundColor: "#dedede",
    paddingVertical: 7,
    borderRadius: 24,
    alignItems: "center",
  },
  buttonPreview: {
    flex: 1,
    backgroundColor: "#dedede",
    paddingVertical: 7,
    borderRadius: 24,
    alignItems: "center",
  },
  buttonRegister: {
    flex: 1,
    backgroundColor: "#dedede",
    paddingVertical: 7,
    borderRadius: 24,
    alignItems: "center",
  },
  buttonText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },
  emptyText: {
    fontSize: 13,
    color: "#999",
    marginTop: 8,
  },
  categoriaBotao: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E8E8F0",
  },
  categoriaBotaoAtivo: {
    backgroundColor: "#F5F0FF",
  },
  categoriaBotaoContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoriaBotaoTexto: {
    fontSize: 13,
    color: "#666",
  },
  categoriaBotaoTextoAtivo: {
    color: "#7D3CFF",
    fontWeight: "600",
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  previewModal: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    maxHeight: "90%",
  },
  previewModalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
    marginBottom: 20,
  },
  previewVsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    marginBottom: 16,
  },
  previewVsContainerDuplas: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    marginBottom: 16,
  },
  previewTeamColumn: {
    alignItems: "center",
    flex: 1,
  },
  previewAvatarRowDuplas: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  previewAvatarBorderDuplas: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  previewNamesColumnDuplas: {
    alignItems: "center",
    marginBottom: 8,
  },
  previewPlayerNameTextDuplas: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  previewPlayerEloTextDuplas: {
    fontSize: 12,
    color: "#7D3CFF",
    fontWeight: "700",
  },
  previewAvatarContainer: {
    alignItems: "center",
  },
  previewAvatarBorder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  previewVsText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  previewNamesContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
  },
  previewPlayerColumn: {
    alignItems: "center",
    flex: 1,
  },
  previewPlayerNameText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  previewPlayerEloText: {
    fontSize: 12,
    color: "#7D3CFF",
    fontWeight: "700",
  },
  previewProbabilityBar: {
    flexDirection: "row",
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 12,
  },
  previewProbabilityFill: {
    height: "100%",
  },
  previewPercentagesContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
  },
  previewPercentageItem: {
    alignItems: "center",
    flex: 1,
  },
  previewPercentageValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  previewPercentageLabel: {
    fontSize: 10,
    color: "#999",
    marginTop: 2,
  },
  previewDividerLine: {
    height: 1,
    backgroundColor: "#E8E8F0",
    marginVertical: 16,
  },
  previewPointsContainer: {
    marginBottom: 16,
  },
  previewPointsPlayerName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
    textAlign: "center",
  },
  previewPointsRow: {
    flexDirection: "row",
    gap: 8,
  },
  previewPointsBox: {
    flex: 1,
    backgroundColor: "#F5F5F5",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: "center",
  },
  previewPointsBoxNoBg: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: "center",
  },
  previewPointsBoxLabel: {
    fontSize: 12,
    color: "#999",
    marginBottom: 4,
  },
  previewPointsBoxValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  previewCloseButton: {
    backgroundColor: "#7D3CFF",
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: "center",
  },
  previewCloseButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  gruposTabsContainer: { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#E5E7EB", paddingHorizontal: 8 },
  gruposTab: { flex: 1, paddingVertical: 12, paddingHorizontal: 8, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  gruposTabAtivo: { borderBottomColor: "#7D3CFF" },
  gruposTabTexto: { fontSize: 13, fontWeight: "500", color: "#9CA3AF" },
  gruposTabTextoAtivo: { color: "#7D3CFF", fontWeight: "700" },
  grupoSection: { marginBottom: 16, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  grupoHeader: { backgroundColor: "#F5F0FF", paddingHorizontal: 16, paddingVertical: 12 },
  grupoTitle: { fontSize: 14, fontWeight: "700", color: "#7D3CFF" },
  finalContainer: { alignItems: "center", marginTop: 24 },
  finalTitle: { fontSize: 18, fontWeight: "700", color: "#1F2937", marginBottom: 16 },
  grupoClassificacao: { marginBottom: 16, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  grupoClassificacaoHeader: { backgroundColor: "#F5F0FF", paddingHorizontal: 16, paddingVertical: 12 },
  grupoClassificacaoTitle: { fontSize: 14, fontWeight: "700", color: "#7D3CFF" },
  rankingRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  rankingPosition: { fontSize: 14, fontWeight: "700", color: "#7D3CFF", marginRight: 12, minWidth: 20 },
  rankingPositionTexto: { fontSize: 14, fontWeight: "700", color: "#7D3CFF" },
  rankingInfo: { flex: 2, marginLeft: 8 },
  rankingName: { fontSize: 14, fontWeight: "600", color: "#1F2937" },
  rankingCell: { fontSize: 12, fontWeight: "600", color: "#1F2937", textAlign: "center", minWidth: 32 },
  rankingTableHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: "#F9FAFB", borderBottomWidth: 2, borderBottomColor: "#E5E7EB" },
  rankingTableHeaderCell: { fontSize: 11, fontWeight: "700", color: "#6B7280", textAlign: "center", minWidth: 32 },
  rankingStats: { fontSize: 12, color: "#6B7280", marginTop: 4 },
  rankingWinRate: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "#F3F4F6", borderRadius: 6 },
  rankingWinRateTexto: { fontSize: 12, fontWeight: "700", color: "#374151" },
  playerSection: { flexDirection: "row", alignItems: "center", gap: 8 },
  placarSection: { paddingHorizontal: 8 },
  placarTexto: { fontSize: 12, fontWeight: "700", color: "#1F2937" },
  placarTextoVazio: { fontSize: 12, color: "#9CA3AF" },
  aguardandoTexto: { fontSize: 12, fontWeight: "600", color: "#9CA3AF" },
  partidaCard: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  partidaContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  abaContent: { flex: 1, padding: 16 },
});
