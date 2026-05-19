// app/torneios/[id].tsx
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { Clipboard } from "react-native";
import { useLocalSearchParams, useRouter, Href } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Image,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { useElo } from "../../hooks/useElo";
import { getCategoriaByElo } from "../../utils/eloCategory";
import { notifyTournamentInscription } from "../../lib/notifications";
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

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

// ✅ FUNÇÃO: Renderizar avatar ou foto
function renderAvatar(url: string | null | undefined, size: number = 40) {
  if (url && url.startsWith("avatar_")) {
    const index = parseInt(url.replace("avatar_", ""));
    const avatar = AVATARES[index];
    if (avatar) {
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: avatar.bg,
            justifyContent: "center",
            alignItems: "center",
          }}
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
      <Ionicons name="person" size={size * 0.6} color="#7D3CFF" />
    </View>
  );
}

type Tournament = {
  id: string;
  nome: string;
  descricao?: string;
  descricao_longa?: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  sistema_disputa: string;
  categorias_aceitas: string[];
  visibilidade: "publico" | "privado";
  tipo_inscricao: "livre" | "por_elo";
  inscricoes_abertas: boolean;
  max_inscritos_por_categoria: number;
  empresa_id: string;
  config: {
    foto?: string;
    taxa_inscricao?: number;
    taxa_inscricao_simples?: number;
    taxa_inscricao_duplas?: number;
    taxa_inscricao_ambos?: number;
    periodo_inscricao_inicio?: string;
    periodo_inscricao_fim?: string;
    formatos_sets?: any[];
    sistemas_disputa?: any[];
    prazo_pagamento_dias?: number;
    tem_camiseta?: boolean;
    tamanhos_camiseta?: string[];
  };
  empresa: {
    nome: string;
    chave_pix?: string;
  };
};

type Inscricao = {
  id: string;
  categoria: string;
  tipo_inscricao: string;
  status: string;
};

export default function TournamentDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const { eloData } = useElo(user?.id || "");
  const currentElo = eloData?.elo_rating || 1200;
  
  // Normalizar id - pode vir como array do Expo Router
  const torneioId = Array.isArray(id) ? id[0] : id;

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  const [minhaInscricao, setMinhaInscricao] = useState<Inscricao | null>(null);
  const [categoriasComChaves, setCategoriasComChaves] = useState<string[]>([]);
  const [abaSelecionada, setAbaSelecionada] = useState<"info" | "inscritos" | "chaves" | "agenda" | "resultados" | "categorias">("info");
  const [abaInscritosType, setAbaInscritosType] = useState<"simples" | "duplas">("simples");
  const [inscritos, setInscritos] = useState<any[]>([]);
  const [loadingInscritos, setLoadingInscritos] = useState(false);

  // Modais
  const [showAccessDeniedModal, setShowAccessDeniedModal] = useState(false);
  const [showSolicitacaoModal, setShowSolicitacaoModal] = useState(false);
  const [showInscricaoModal, setShowInscricaoModal] = useState(false);
  const [showAvisoNivelModal, setShowAvisoNivelModal] = useState(false);
  const [showCategoriaInscritosModal, setShowCategoriaInscritosModal] = useState(false);
  const [categoriaSelecionadaModal, setCategoriaSelecionadaModal] = useState("");
  const [mensagemSolicitacao, setMensagemSolicitacao] = useState("");
  const [justificativaInscricao, setJustificativaInscricao] = useState("");

  // Inscrição
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [partidas, setPartidas] = useState<any[]>([]);
  const [loadingPartidas, setLoadingPartidas] = useState(false);
  const [categoriaSelecionada2, setCategoriaSelecionada2] = useState("");
  const [tipoInscricao, setTipoInscricao] = useState<"simples" | "duplas" | "ambos">("simples");
  const [tamanhosCamiseta, setTamanhosCamiseta] = useState<{ [key: string]: string }>({});
  const [duplaSelecionada, setDuplaSelecionada] = useState("");
  const [jogadoresDisponiveis, setJogadoresDisponiveis] = useState<any[]>([]);
  const [textoBuscaParceiro, setTextoBuscaParceiro] = useState("");
  const [mostrarSugestoesParceiroDropdown, setMostrarSugestoesParceiroDropdown] = useState(false);
  const [duplasPorCategoria, setDuplasPorCategoria] = useState<{ [key: string]: string }>({});
  const [aviso_dupla_existente, setAviso_dupla_existente] = useState("");

  // Pix e Premium
  const [showPixModal, setShowPixModal] = useState(false);
  const [pixValor, setPixValor] = useState(0);
  const [isPremium, setIsPremium] = useState(false);
  const [pixCopiado, setPixCopiado] = useState(false);

  // Filtrar parceiros conforme o usuário digita
  const parceirosFiltratos = textoBuscaParceiro.trim() === ""
    ? []
    : jogadoresDisponiveis.filter((jogador) =>
        jogador.nome.toLowerCase().includes(textoBuscaParceiro.toLowerCase())
      );

  // Limitar nome a no máximo N palavras
  function truncateName(nome: string | null | undefined, maxWords = 4): string {
    if (!nome) return "Jogador";
    const words = nome.trim().split(/\s+/);
    if (words.length <= maxWords) return nome.trim();
    return words.slice(0, maxWords).join(" ");
  }

  useEffect(() => {
    loadTournamentData();
  }, [id]);
  useEffect(() => {
    if (abaSelecionada === "agenda" || abaSelecionada === "resultados") {
      carregarPartidas();
    }
  }, [abaSelecionada, torneioId]);


  async function loadTournamentData() {
    try {
      console.log("DEBUG: loadTournamentData iniciado");
      setLoading(true);

      console.log("DEBUG: Buscando torneio com id:", id);
      const { data, error } = await supabase
        .from("torneios")
        .select(
          `
          *,
          empresa:empresas!empresa_id(nome, logo_url, user_id)
        `
        )
        .eq("id", id)
        .single();

      console.log("DEBUG: Resposta do torneio:", { data, error });

      if (error) {
        console.log("DEBUG: Erro ao buscar torneio:", error);
        return;
      }

      const empresaData = Array.isArray(data.empresa) ? data.empresa[0] : data.empresa;

      // Buscar chave_pix da empresa via profiles (chave_pix fica em profiles, não em empresas)
      let chavePix: string | undefined = undefined;
      if (empresaData?.user_id) {
        const { data: empresaPerfil } = await supabase
          .from("profiles")
          .select("chave_pix")
          .eq("id", empresaData.user_id)
          .single();
        chavePix = empresaPerfil?.chave_pix || undefined;
      }

      const tournamentData = {
        ...data,
        empresa: { ...empresaData, chave_pix: chavePix },
      };

      // console.log("DEBUG: Tournament data:", tournamentData); // Removido por ser muito grande
      setTournament(tournamentData);
      console.log("DEBUG: Verificando visibilidade:", tournamentData.visibilidade);

      // VERIFICAR ACESSO A TORNEIOS PRIVADOS
      if (tournamentData.visibilidade === "privado") {
        let userHasAccess = false;

        console.log("DEBUG: Verificando acesso privado");
        console.log("DEBUG: user?.id:", user?.id);
        console.log("DEBUG: torneio id:", id);

        // Verificar se já tem solicitação pendente
        const { data: solicitacao } = await supabase
          .from("torneio_solicitacoes")
          .select("*")
          .eq("torneio_id", id)
          .eq("jogador_id", user?.id)
          .eq("status", "pendente")
          .maybeSingle();

        if (solicitacao) {
          setHasPendingRequest(true);
        }

        // Verificar se a solicitação foi aprovada
        const { data: solicitacaoAprovada } = await supabase
          .from("torneio_solicitacoes")
          .select("*")
          .eq("torneio_id", id)
          .eq("jogador_id", user?.id)
          .eq("status", "aprovada")
          .maybeSingle();

        console.log("DEBUG: solicitacaoAprovada:", solicitacaoAprovada);

        // Verificar se é o organizador
        const { data: empresa } = await supabase
          .from("empresas")
          .select("user_id")
          .eq("id", tournamentData.empresa_id)
          .single();

        if (solicitacaoAprovada || empresa?.user_id === user?.id) {
          userHasAccess = true;
        }

        setHasAccess(userHasAccess);

        if (!userHasAccess) {
          setShowAccessDeniedModal(true);
          setLoading(false);
          return;
        }
      }

      // Carregar inscrição do usuário
      if (user?.id) {
        const { data: inscricao } = await supabase
          .from("torneio_inscricoes")
          .select("*")
          .eq("torneio_id", id)
          .eq("jogador_id", user.id)
          .maybeSingle();

        setMinhaInscricao(inscricao);

        // Verificar se usuário é premium
        const { data: perfil } = await supabase
          .from("profiles")
          .select(", plano_expira_em")
          .eq("id", user.id)
          .single();
        if (perfil) {
          const premium = perfil.plan_type === 'premium' &&
            (!perfil.plano_expira_em || new Date(perfil.plano_expira_em) > new Date());
          setIsPremium(premium);
        }
      }

      // Buscar categorias com chaves geradas
      const { data: chavesConfig } = await supabase
        .from("torneio_chaves_config")
        .select("categoria")
        .eq("torneio_id", id)
        .eq("chaves_geradas", true);

      if (chavesConfig) {
        setCategoriasComChaves(chavesConfig.map((c: any) => c.categoria));
      }

      // Buscar inscritos ordenados por criação (inclui lista_espera para exibir nos cards)
      setLoadingInscritos(true);
      const { data: inscritosData, error: inscritosError } = await supabase
        .from("torneio_inscricoes")
        .select(`
          *,
          jogador:profiles!jogador_id(id, name, nome, foto_url, cidade, estado, elo_rating, elo_duplas),
          parceiro:profiles!parceiro_id(id, name, nome, foto_url, cidade, estado, elo_rating, elo_duplas)
        `)
        .eq("torneio_id", id)
        .in("status", ["aprovada", "lista_espera"])
        .order("created_at", { ascending: false });

      // console.log("DEBUG: Inscritos carregados:", { inscritosData, inscritosError }); // Removido por ser muito grande
      if (inscritosError) {
        console.error("DEBUG: Erro ao carregar inscritos:", inscritosError);
      }

      if (inscritosData && inscritosData.length > 0) {
        console.log("DEBUG: Inscritos encontrados:", inscritosData.length);

        // Coletar todos os parceiro_ids únicos para buscar em uma única query
        const parceiroIds = [...new Set(
          inscritosData
            .filter((i: any) => i.parceiro_id)
            .map((i: any) => i.parceiro_id)
        )];

        // Buscar dados dos parceiros separadamente (evita problema de alias FK no Supabase)
        let parceirosMap: Record<string, any> = {};
        if (parceiroIds.length > 0) {
          const { data: parceirosData } = await supabase
            .from("profiles")
            .select("id, name, nome, foto_url, cidade, estado, elo_rating, elo_duplas")
            .in("id", parceiroIds);
          if (parceirosData) {
            parceirosData.forEach((p: any) => {
              p.nome = p.name || p.nome || "Jogador";
              parceirosMap[p.id] = p;
            });
          }
        }

        // Processar inscritos com dados dos jogadores e parceiros
        const processedInscritos = inscritosData.map((inscrito: any) => {
          // Jogador principal
          let jogador = inscrito.jogador;
          if (jogador) {
            jogador.nome = jogador.name || jogador.nome || "Jogador";
          } else {
            jogador = { id: inscrito.jogador_id, nome: "Jogador", foto_url: null };
          }

          // Parceiro: usar dados buscados separadamente
          let parceiro = inscrito.parceiro_id ? parceirosMap[inscrito.parceiro_id] || null : null;

          console.log("DEBUG parceiro:", inscrito.parceiro_id, "=>", parceiro?.nome);

          return {
            ...inscrito,
            jogador,
            parceiro
          };
        });

        setInscritos(processedInscritos);
      } else {
        console.log("DEBUG: Nenhum inscrito encontrado");
        setInscritos([]);
      }
      setLoadingInscritos(false);

      // Buscar jogadores disponíveis para dupla (TODOS os usuários do app)
      console.log("DEBUG: Buscando todos os jogadores do app");
      const { data: todosJogadores, error: todosJogadoresError } = await supabase
        .from("profiles")
        .select("id, name, nome, foto_url")
        .neq("id", user?.id)
        .order("name", { ascending: true });

      console.log("DEBUG: Todos os jogadores encontrados:", { todosJogadores, todosJogadoresError });

      if (todosJogadores && todosJogadores.length > 0) {
        const formattedJogadores = todosJogadores.map((p: any) => ({
          id: p.id,
          nome: p.name || p.nome || "Jogador",
          foto_url: p.foto_url || null
        }));
        console.log("DEBUG: Jogadores formatados:", formattedJogadores);
        setJogadoresDisponiveis(formattedJogadores);
      } else {
        setJogadoresDisponiveis([]);
      }
    } catch (error) {
      console.log("DEBUG: Erro em loadTournamentData:", error);
    } finally {
      setLoading(false);
    }
  }

  // Buscar duplas existentes do usuário por categoria

  async function carregarPartidas() {
    try {
      setLoadingPartidas(true);

      // 1. Buscar TODAS as partidas (sem filtros)
      const { data: todasAsPartidas } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string);

      if (!todasAsPartidas) {
        setPartidas([]);
        return;
      }

      // 2. Buscar slots (horários)
      const { data: slots } = await supabase
        .from("torneio_quadras_agenda")
        .select("id, data, hora_inicio, hora_fim, partida_id")
        .eq("torneio_id", torneioId as string);

      // 3. Mapear horários por partida_id
      const horarioMap = new Map<string, string>();
      slots?.forEach((slot: any) => {
        if (slot.partida_id) {
          const horaFormatada = slot.hora_inicio.substring(0, 5);
          horarioMap.set(slot.partida_id, `${slot.data} ${horaFormatada}`);
        }
      });

      // 4. Atualizar partidas com horários
      const partidasComHorarios = todasAsPartidas.map((p: any) => ({
        ...p,
        data_hora: horarioMap.get(p.id) || p.data_hora,
      }));

      // 5. Buscar profiles para elo_rating e foto_url (incluindo parceiros de duplas)
      const jogadorIds = new Set<string>();
      partidasComHorarios.forEach((p: any) => {
        if (p.player1_id) jogadorIds.add(p.player1_id);
        if (p.player2_id) jogadorIds.add(p.player2_id);
        if (p.parceiro_id) jogadorIds.add(p.parceiro_id);
        if (p.jogador3_id) jogadorIds.add(p.jogador3_id);
      });

      const { data: jogadores } = await supabase
        .from("profiles")
        .select("id, elo_rating, elo_duplas, foto_url")
        .in("id", Array.from(jogadorIds));

      const jogadorMap = new Map(jogadores?.map((j: any) => [j.id, j]) || []);

      // 6. Enriquecer partidas com dados de profiles
      const partidasEnriquecidas = partidasComHorarios.map((p: any) => {
        const jogador1 = jogadorMap.get(p.player1_id);
        const jogador2 = jogadorMap.get(p.player2_id);
        const parceiro = jogadorMap.get(p.parceiro_id);
        const jogador3 = jogadorMap.get(p.jogador3_id);
        
        return {
          ...p,
          player1_elo_real: jogador1?.elo_rating || p.player1_elo_real || 1000,
          player1_foto: jogador1?.foto_url || p.player1_foto,
          player2_elo_real: jogador2?.elo_rating || p.player2_elo_real || 1000,
          player2_foto: jogador2?.foto_url || p.player2_foto,
          parceiro_elo: parceiro?.elo_duplas || parceiro?.elo_rating || 1000,
          jogador3_elo: jogador3?.elo_duplas || jogador3?.elo_rating || 1000,
        };
      });

      // 7. DEBUG: Ver quais partidas têm data_hora errada
      const comHorarioErrado = partidasEnriquecidas.filter((p: any) => {
        const dataStr = p.data_hora?.substring(0, 10);
        return dataStr === "2026-04-22"; // Data de criação
      });
      
      console.log("DEBUG: Partidas com data_hora errada (22/04):", comHorarioErrado.length);
      comHorarioErrado.slice(0, 3).forEach((p: any) => {
        console.log(`  - ${p.player1_name} vs ${p.player2_name}: ${p.data_hora}`);
      });

      // 8. Filtrar por tipo_partida, chave_tipo, aguardando, remover duplicatas
      const idVisto = new Set<string>();
      const partidasAgenda = partidasEnriquecidas
        .filter((p: any) => {
          // Filtrar apenas partidas de chave publicadas (null = chave normal, 'manual' = preliminar manual)
          if (p.tipo_partida !== "chave" || (p.chave_tipo !== null && p.chave_tipo !== "manual")) {
            return false;
          }
          // Remover partidas com "aguardando"
          if (p.player1_name?.toLowerCase().includes("aguardando") || 
              p.player2_name?.toLowerCase().includes("aguardando")) {
            return false;
          }
          // Remover duplicatas
          if (idVisto.has(p.id)) {
            return false;
          }
          idVisto.add(p.id);
          return true;
        })
        .sort((a: any, b: any) => {
          if (!a.data_hora || !b.data_hora) return 0;
          return new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime();
        });

      console.log("DEBUG: Total de partidas para renderizar:", partidasAgenda.length);
      setPartidas(partidasAgenda);
    } catch (erro) {
      console.error("Erro ao carregar partidas:", erro);
    } finally {
      setLoadingPartidas(false);
    }
  }

  async function buscarDuplasExistentes() {
    if (!user?.id || !tournament) return;

    try {
      console.log("DEBUG: Buscando duplas existentes do usuário");
      
      // Buscar todas as inscrições do usuário em duplas neste torneio
      const { data: minhasDuplas, error } = await supabase
        .from("torneio_inscricoes")
        .select("categoria, jogador_id, parceiro_id")
        .eq("torneio_id", tournament.id)
        .eq("jogador_id", user.id)
        .in("tipo_inscricao", ["duplas", "ambos"]);

      if (error) {
        console.log("DEBUG: Erro ao buscar duplas:", error);
        return;
      }

      // Mapear as duplas por categoria
      const duplas: { [key: string]: string } = {};
      if (minhasDuplas) {
        minhasDuplas.forEach((inscricao: any) => {
          if (inscricao.parceiro_id) {
            duplas[inscricao.categoria] = inscricao.parceiro_id;
          }
        });
      }

      console.log("DEBUG: Duplas por categoria:", duplas);
      setDuplasPorCategoria(duplas);
      
      // ✅ NOVO: Carregar jogadores disponíveis quando o modal abre
      console.log("DEBUG: Carregando jogadores disponíveis para duplas");
      const { data: todosJogadores, error: todosJogadoresError } = await supabase
        .from("profiles")
        .select("id, name, nome, foto_url")
        .neq("id", user.id)
        .order("name", { ascending: true });

      console.log("DEBUG: Jogadores carregados:", { todosJogadores, todosJogadoresError });

      if (todosJogadores && todosJogadores.length > 0) {
        const formattedJogadores = todosJogadores.map((p: any) => ({
          id: p.id,
          nome: p.name || p.nome || "Jogador",
          foto_url: p.foto_url || null
        }));
        console.log("DEBUG: Jogadores formatados:", formattedJogadores);
        setJogadoresDisponiveis(formattedJogadores);
      } else {
        setJogadoresDisponiveis([]);
      }
    } catch (error) {
      console.log("DEBUG: Erro em buscarDuplasExistentes:", error);
    }
  }

  // Validar se o parceiro selecionado já é dupla na mesma categoria
  function validarDuplaSelecionada(parceiroId: string, categoria: string) {
    const duplaExistenteNaCategoria = duplasPorCategoria[categoria];
    
    if (duplaExistenteNaCategoria && duplaExistenteNaCategoria !== parceiroId) {
      // Já tem uma dupla nesta categoria com outra pessoa
      const parceiroExistente = jogadoresDisponiveis.find(j => j.id === duplaExistenteNaCategoria);
      setAviso_dupla_existente(
        `Você já tem uma dupla nesta categoria com ${parceiroExistente?.nome || "outro jogador"}. Não pode ter duas duplas na mesma categoria.`
      );
      return false;
    } else {
      setAviso_dupla_existente("");
      return true;
    }
  }

  async function handleSolicitarAcesso() {
    if (!user?.id || !tournament) return;

    try {
      const { error } = await supabase.from("torneio_solicitacoes").insert({
        torneio_id: id,
        jogador_id: user.id,
        mensagem: mensagemSolicitacao.trim() || null,
        status: "pendente",
      });

      if (error) {
        if (error.code === "23505") {
          Alert.alert("Aviso", "Você já enviou uma solicitação para este torneio.");
        } else {
          throw error;
        }
        return;
      }

      setShowSolicitacaoModal(false);
      setShowAccessDeniedModal(false);
      setMensagemSolicitacao("");

      Alert.alert(
        "Solicitação Enviada!",
        "Sua solicitação foi enviada ao organizador do torneio. Você será notificado quando for aprovada.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível enviar a solicitação. Tente novamente.");
    }
  }

  async function handleInscrever() {
    if (!user?.id || !tournament || !categoriaSelecionada) {
      Alert.alert("Erro", "Selecione uma categoria para se inscrever");
      return;
    }

    // VALIDAR DATA DE INSCRIÇÃO
    if (tournament.config?.periodo_inscricao_inicio) {
      const dataAbertura = new Date(tournament.config.periodo_inscricao_inicio + "T00:00:00Z");
      // Premium tem acesso 1h antes
      const dataAberturaEfetiva = isPremium
        ? new Date(dataAbertura.getTime() - 60 * 60 * 1000)
        : dataAbertura;
      const agora = new Date();
      if (agora < dataAberturaEfetiva) {
        const msRestantes = dataAberturaEfetiva.getTime() - agora.getTime();
        const horasRestantes = msRestantes / (1000 * 60 * 60);
        if (horasRestantes < 1) {
          const minutosRestantes = Math.ceil(msRestantes / (1000 * 60));
          Alert.alert(
            "Inscrições não abriram",
            `As inscrições abrem em ${minutosRestantes} minuto${minutosRestantes !== 1 ? "s" : ""}.${
              isPremium ? "" : "\n\nUsuários premium têm acesso 1h antes!"
            }`
          );
        } else {
          const diasRestantes = Math.ceil(horasRestantes / 24);
          Alert.alert(
            "Inscrições não abriram",
            `As inscrições abrem em ${diasRestantes} ${diasRestantes === 1 ? "dia" : "dias"}.${
              isPremium ? "" : "\n\nUsuários premium têm acesso 1h antes!"
            }`
          );
        }
        return;
      }
    }

    // Verificar se está se inscrevendo abaixo do nível sugerido
    const categoriaSugerida = getCategoriaSugerida();
    const nivelSelecionado = getNivelDaCategoria(categoriaSelecionada);
    const nivelSugerido = getNivelDaCategoria(categoriaSugerida);
    
    // Se for inscrição por ELO e categoria selecionada é MENOR que a sugerida
    if (tournament.tipo_inscricao === "por_elo" && nivelSelecionado < nivelSugerido) {
      setShowInscricaoModal(false);
      setShowAvisoNivelModal(true);
      return;
    }

    // Se não for abaixo do nível, inscreve direto
    confirmarInscricao();
  }

  async function confirmarInscricao() {
    if (!user?.id || !tournament || !categoriaSelecionada) return;

    // Validar campos obrigatórios
    if (tipoInscricao === "ambos" && !categoriaSelecionada2) {
      Alert.alert("Atenção", "Selecione as duas categorias para Simples e Duplas");
      return;
    }

    if ((tipoInscricao === "duplas" || tipoInscricao === "ambos") && !duplaSelecionada) {
      Alert.alert("Atenção", "Selecione um parceiro para a dupla");
      return;
    }

    // ✅ VALIDAÇÃO: Camiseta obrigatória apenas se houver tamanhos disponíveis
    const tamanhosTorneio: string[] = tournament.config?.tamanhos_camiseta || [];
    const temCamisetaTorneio = tournament.config?.tem_camiseta === true;
    if (temCamisetaTorneio && tamanhosTorneio.length > 0 && !tamanhosCamiseta["simples"]) {
      Alert.alert("Atenção", "Selecione o tamanho da sua camiseta para continuar");
      return;
    }

    // ✅ BLOQUEIO: Verificar se VOCÊ já está inscrito nesta categoria
    // Para AMBOS, verificar AMBAS as categorias
    if (tipoInscricao === "ambos") {
      const { data: jaInscritoSimples } = await supabase
        .from("torneio_inscricoes")
        .select("*")
        .eq("torneio_id", id)
        .eq("jogador_id", user.id)
        .eq("categoria", categoriaSelecionada)
        .maybeSingle();

      const { data: jaInscritoDuplas } = await supabase
        .from("torneio_inscricoes")
        .select("*")
        .eq("torneio_id", id)
        .eq("jogador_id", user.id)
        .eq("categoria", categoriaSelecionada2)
        .maybeSingle();

      if (jaInscritoSimples) {
        Alert.alert(
          "Já Inscrito",
          `Você já está inscrito em ${formatarCategoria(categoriaSelecionada)} (Simples) neste torneio. Escolha outra categoria.`
        );
        return;
      }

      if (jaInscritoDuplas) {
        Alert.alert(
          "Já Inscrito",
          `Você já está inscrito em ${formatarCategoria(categoriaSelecionada2)} (Duplas) neste torneio. Escolha outra categoria.`
        );
        return;
      }
    } else {
      // Para SIMPLES ou DUPLAS, verificar apenas a categoria selecionada
      const { data: jaInscritoNesta } = await supabase
        .from("torneio_inscricoes")
        .select("*")
        .eq("torneio_id", id)
        .eq("jogador_id", user.id)
        .eq("categoria", categoriaSelecionada)
        .maybeSingle();

      if (jaInscritoNesta) {
        Alert.alert(
          "Já Inscrito",
          `Você já está inscrito em ${formatarCategoria(categoriaSelecionada)} neste torneio. Escolha outra categoria.`
        );
        return;
      }
    }

    // ✅ BLOQUEIO: Verificar se parceiro já está inscrito na MESMA categoria
    if ((tipoInscricao === "duplas" || tipoInscricao === "ambos") && duplaSelecionada) {
      const categoriaParceiro = tipoInscricao === "ambos" ? categoriaSelecionada2 : categoriaSelecionada;
      
      const { data: parceiroJaInscrito } = await supabase
        .from("torneio_inscricoes")
        .select("*")
        .eq("torneio_id", id)
        .eq("jogador_id", duplaSelecionada)
        .eq("categoria", categoriaParceiro)
        .maybeSingle();

      if (parceiroJaInscrito) {
        const parceiroNome = jogadoresDisponiveis.find(j => j.id === duplaSelecionada)?.nome || "Parceiro";
        Alert.alert(
          "Bloqueado", 
          `${parceiroNome} já está inscrito em ${formatarCategoria(categoriaParceiro)} neste torneio. Ele pode jogar em outra categoria ou como parceiro diferente.`
        );
        return;
      }
    }

    try {
      const categoriaElo = getCategoriaByElo(currentElo);
      const categoriaSugerida = getCategoriaSugerida();
      const nivelSelecionado = getNivelDaCategoria(categoriaSelecionada);
      const nivelSugerido = getNivelDaCategoria(categoriaSugerida);

      // ✅ VERIFICAR VAGAS POR CATEGORIA — lotada vai para lista de espera
      const maxVagas = tournament.max_inscritos_por_categoria;
      const categoriasLotadas: string[] = [];
      if (maxVagas && maxVagas > 0) {
        const categoriasParaVerificar = tipoInscricao === "ambos"
          ? [categoriaSelecionada, categoriaSelecionada2]
          : [categoriaSelecionada];

        for (const cat of categoriasParaVerificar) {
          if (!cat) continue;
          const { count } = await supabase
            .from("torneio_inscricoes")
            .select("id", { count: "exact", head: true })
            .eq("torneio_id", id)
            .eq("categoria", cat)
            .eq("status", "aprovada");

          if (count !== null && count >= maxVagas) {
            categoriasLotadas.push(cat);
          }
        }
      }

      // Calcular prazo de pagamento
      const prazoDias = tournament.config?.prazo_pagamento_dias || 3;
      const prazoPagamento = new Date();
      prazoPagamento.setDate(prazoPagamento.getDate() + prazoDias);

      // Determinar status da inscrição
      let status = "aprovada";
      
      if (tournament.tipo_inscricao === "livre") {
        status = "aprovada";
      } else if (tournament.tipo_inscricao === "por_elo") {
        status = nivelSelecionado >= nivelSugerido ? "aprovada" : "pendente";
      }

      // Função auxiliar para calcular próxima posição na lista de espera
      async function getProximaPosicaoEspera(cat: string): Promise<number> {
        const { count } = await supabase
          .from("torneio_inscricoes")
          .select("id", { count: "exact", head: true })
          .eq("torneio_id", id)
          .eq("categoria", cat)
          .eq("status", "lista_espera");
        return (count || 0) + 1;
      }
        // ✅ NOVO: Para AMBOS, criar DUAS inscrições separadas
      if (tipoInscricao === "ambos") {
        const simplesLotado = categoriasLotadas.includes(categoriaSelecionada);
        const duplasLotado = categoriasLotadas.includes(categoriaSelecionada2);

        // 1️⃣ Inscrição em SIMPLES (sem parceiro)
        const statusSimples = simplesLotado ? "lista_espera" : status;
        const posicaoSimples = simplesLotado ? await getProximaPosicaoEspera(categoriaSelecionada) : null;
        const dadosSimples: any = {
          torneio_id: id,
          jogador_id: user.id,
          categoria: categoriaSelecionada,
          tipo_inscricao: "simples",
          status: statusSimples,
          elo_no_momento: currentElo,
          categoria_sugerida: categoriaElo,
          observacoes: justificativaInscricao.trim() || null,
          tamanho_camiseta: tamanhosCamiseta["simples"] || null,
          prazo_pagamento: statusSimples === "aprovada" ? prazoPagamento.toISOString() : null,
          posicao_espera: posicaoSimples,
        };

        const { error: errorSimples } = await supabase.from("torneio_inscricoes").insert(dadosSimples);
        if (errorSimples) throw errorSimples;

        // 2️⃣ Inscrição em DUPLAS (com parceiro)
        const statusDuplas = duplasLotado ? "lista_espera" : status;
        const posicaoDuplas = duplasLotado ? await getProximaPosicaoEspera(categoriaSelecionada2) : null;
        const dadosDuplas: any = {
          torneio_id: id,
          jogador_id: user.id,
          categoria: categoriaSelecionada2,
          tipo_inscricao: "duplas",
          status: statusDuplas,
          elo_no_momento: currentElo,
          categoria_sugerida: categoriaElo,
          observacoes: justificativaInscricao.trim() || null,
          parceiro_id: duplaSelecionada,
          tamanho_camiseta: tamanhosCamiseta["simples"] || null,
          tamanho_camiseta_dupla: tamanhosCamiseta["simples"] || null,
          tamanho_camiseta_parceiro: tamanhosCamiseta["parceiro"] || null,
          prazo_pagamento: statusDuplas === "aprovada" ? prazoPagamento.toISOString() : null,
          posicao_espera: posicaoDuplas,
        };

        const { error: errorDuplas } = await supabase.from("torneio_inscricoes").insert(dadosDuplas);
        if (errorDuplas) throw errorDuplas;
      } else {
        // Para SIMPLES ou DUPLAS, criar uma inscrição
        const catLotada = categoriasLotadas.includes(categoriaSelecionada);
        const statusFinal = catLotada ? "lista_espera" : status;
        const posicaoEspera = catLotada ? await getProximaPosicaoEspera(categoriaSelecionada) : null;

        const dadosInscricao: any = {
          torneio_id: id,
          jogador_id: user.id,
          categoria: categoriaSelecionada,
          tipo_inscricao: tipoInscricao,
          status: statusFinal,
          elo_no_momento: currentElo,
          categoria_sugerida: categoriaElo,
          observacoes: justificativaInscricao.trim() || null,
          tamanho_camiseta: tamanhosCamiseta["simples"] || null,
          prazo_pagamento: statusFinal === "aprovada" ? prazoPagamento.toISOString() : null,
          posicao_espera: posicaoEspera,
        };

        // Se for dupla, adicionar campos de dupla
        if (tipoInscricao === "duplas") {
          dadosInscricao.parceiro_id = duplaSelecionada;
          dadosInscricao.tamanho_camiseta_dupla = tamanhosCamiseta["simples"] || null;
          dadosInscricao.tamanho_camiseta_parceiro = tamanhosCamiseta["parceiro"] || null;
        }

        const { error } = await supabase.from("torneio_inscricoes").insert(dadosInscricao);

        if (error) {
          if (error.code === "23505") {
            Alert.alert("Aviso", "Você já está inscrito nesta categoria.");
          } else {
            throw error;
          }
          return;
        }
      }

      // ✅ CORRIGIDO: Bloco de inscrição automática do parceiro REMOVIDO
      // O parceiro é referenciado via parceiro_id na linha do jogador (policy RLS não permite inserir como outro usuário)

      setShowInscricaoModal(false);
      setShowAvisoNivelModal(false);
      setJustificativaInscricao("");
      setCategoriaSelecionada("");
      setCategoriaSelecionada2("");
      setDuplaSelecionada("");
      setTamanhosCamiseta({});

      if (status === "aprovada") {
        notifyTournamentInscription(
          user.id,
          tournament.nome,
          tournament.id
        ).catch(console.error);
      }

      // Determinar se alguma categoria foi para lista de espera
      const algumNaEspera = categoriasLotadas.length > 0;

      // ✅ Abrir modal de pagamento Pix se houver taxa e chave Pix configurada (apenas se aprovada)
      const taxaDoTipo =
        tipoInscricao === "simples" ? tournament.config?.taxa_inscricao_simples :
        tipoInscricao === "duplas" ? tournament.config?.taxa_inscricao_duplas :
        tipoInscricao === "ambos" ? tournament.config?.taxa_inscricao_ambos :
        tournament.config?.taxa_inscricao;

      if (!algumNaEspera && taxaDoTipo && taxaDoTipo > 0 && tournament.empresa?.chave_pix) {
        setPixValor(taxaDoTipo);
        setShowPixModal(true);
      } else if (algumNaEspera) {
        const posicao = categoriasLotadas.length === 1 ? 1 : 1; // simplificado
        Alert.alert(
          "⏳ Lista de Espera",
          `A categoria está lotada. Você foi adicionado à lista de espera.\n\nSe uma vaga abrir, você será notificado e terá ${prazoDias} dias para realizar o pagamento.`
        );
      } else {
        const mensagem =
          status === "aprovada"
            ? `Inscrição realizada! Você tem ${prazoDias} dias para realizar o pagamento.`
            : "Inscrição enviada! Aguarde aprovação do organizador (categoria abaixo do seu nível).";
        Alert.alert("Sucesso", mensagem);
      }

      loadTournamentData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível realizar a inscrição. Tente novamente.");
    }
  }

    function formatarData(dataStr: string): string {
    const data = new Date(dataStr + "T00:00:00Z");
    const dia = String(data.getUTCDate()).padStart(2, "0");
    const mes = String(data.getUTCMonth() + 1).padStart(2, "0");
    const ano = data.getUTCFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function formatarDataCurta(dataStr: string): string {
    const data = new Date(dataStr + "T00:00:00Z");
    const dia = String(data.getUTCDate()).padStart(2, "0");
    const mes = String(data.getUTCMonth() + 1).padStart(2, "0");
    return `${dia}/${mes}`;
  }

  // Função para renderizar score boxes (mesmo da chaves-categoria)
  const renderScorePlacares = (partida: any, isPlayer1: boolean) => {
    if (!partida.placar) return [];
    
    const sets = partida.placar.split(", ");
    return sets.map((set: string, index: number) => {
      const setWithoutTB = set.replace(/\s*\(.*?\)\s*$/, "");
      const [score1Str, score2Str] = setWithoutTB.split("-");
      const score1 = parseInt(score1Str);
      const score2 = parseInt(score2Str);
      const displayScore = isPlayer1 ? score1Str : score2Str;
      const ganhouSet = isPlayer1 ? (score1 > score2) : (score2 > score1);
      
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
  }

  function formatarCategoria(cat: string): string {
    if (cat.startsWith("custom_")) {
      // Formato: custom_{nome}_{tipo}_{genero}
      const partes = cat.split("_");
      if (partes.length >= 4) {
        const nome = partes[1];
        const tipo = partes[2];
        const genero = partes[3];
        
        const tipoMap: Record<string, string> = {
          simples: "Simples",
          duplas: "Duplas",
        };
        const generoMap: Record<string, string> = {
          masculino: "Masculino",
          feminino: "Feminino",
          misto: "Misto",
        };
        
        return `${generoMap[genero] || genero} ${tipoMap[tipo] || tipo} ${nome}`.trim();
      }
      // Fallback para formato antigo
      return partes.slice(2).join(" ");
    }

    const partes = cat.split("_");
    const generoMap: Record<string, string> = {
      masculino: "Masculino",
      feminino: "Feminino",
      misto: "Misto",
    };
    const tipoMap: Record<string, string> = {
      simples: "Simples",
      duplas: "Duplas",
    };
    const nivelMap: Record<string, string> = {
      avancado: "Avançado",
      intermediario_a: "Intermediário A",
      intermediario_b: "Intermediário B",
      intermediario_c: "Intermediário C",
      basico: "Básico",
      iniciante: "Iniciante",
    };

    // Se tiver mais de 2 partes, é porque tem nível
    const genero = generoMap[partes[0]] || partes[0] || "";
    const tipo = tipoMap[partes[1]] || partes[1] || "";
    
    // Juntar as partes restantes como nível (pode ser intermediario_a, intermediario_b, etc)
    const nivelKey = partes.slice(2).join("_");
    const nivel = nivelMap[nivelKey] || nivelKey.replace(/_/g, " ") || "";

    return `${genero} ${tipo} ${nivel}`.trim();
  }

  function getNivelDaCategoria(categoria: string): number {
    // Extrair o nível da categoria (ex: "masculino_simples_intermediario_a" -> "intermediario_a")
    const partes = categoria.split("_");
    const nivelKey = partes.slice(2).join("_");
    
    // Hierarquia: quanto maior o número, mais forte
    const nivelHierarquia: Record<string, number> = {
      avancado: 6,
      intermediario_a: 5,
      intermediario_b: 4,
      intermediario_c: 3,
      basico: 2,
      iniciante: 1,
    };
    
    return nivelHierarquia[nivelKey] || 0;
  }

  function getCategoriaSugerida(): string {
    const categoriaElo = getCategoriaByElo(currentElo);
    // Converter "Intermediário A" para "intermediario_a"
    const nivelFormatado = categoriaElo.toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remove acentos
      .replace(/ /g, "_");
    
    // Tentar encontrar categoria masculino simples com o nível do ELO
    const categoriaSugerida = tournament?.categorias_aceitas.find((cat) =>
      cat.includes(nivelFormatado) && cat.includes("masculino_simples")
    );
    
    return categoriaSugerida || tournament?.categorias_aceitas[0] || "";
  }

  if (loading) {
  
  // Deduplicate inscritos - manter apenas uma entrada por jogador
  function deduplicateInscritos(inscritos: any[]) {
    const seen = new Set<string>();
    return inscritos.filter((inscrito) => {
      if (seen.has(inscrito.jogador_id)) {
        return false;
      }
      seen.add(inscrito.jogador_id);
      return true;
    });
  }

  return (
      <View style={styles.container}>
        <AppHeader title="Torneio" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  if (!tournament) {
    return (
      <View style={styles.container}>
        <AppHeader title="Torneio" showBack />
        <View style={styles.errorContainer}>
          <Ionicons name="lock-closed-outline" size={64} color="#CCC" />
          <Text style={styles.errorTitle}>Acesso Negado</Text>
          <Text style={styles.errorText}>Você não tem permissão para visualizar este torneio</Text>
        </View>
      </View>
    );
  }

  // Modal de Acesso Negado
  if (showAccessDeniedModal) {
    return (
      <Modal visible={true} animationType="fade" transparent={true}>
        <View style={styles.accessDeniedOverlay}>
          <View style={styles.accessDeniedContent}>
            <View style={styles.accessDeniedIconContainer}>
              <Ionicons name="lock-closed" size={80} color="#FF9500" />
            </View>
            <Text style={styles.accessDeniedTitle}>Torneio Privado</Text>
            <Text style={styles.accessDeniedText}>
              Este é um torneio privado. Você precisa solicitar acesso ao organizador para visualizar os detalhes e se inscrever.
            </Text>

            {hasPendingRequest ? (
              <View style={styles.pendingContainer}>
                <Ionicons name="time" size={24} color="#FFB800" />
                <Text style={styles.pendingText}>
                  Você já enviou uma solicitação de acesso. Aguarde a aprovação do organizador.
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.solicitarButton}
                onPress={() => {
                  setShowAccessDeniedModal(false);
                  setShowSolicitacaoModal(true);
                }}
              >
                <Ionicons name="mail" size={20} color="#FFF" />
                <Text style={styles.solicitarButtonText}>Solicitar Acesso</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.voltarButton}
              onPress={() => router.back()}
            >
              <Text style={styles.voltarButtonText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  // Modal de Solicitação de Acesso
  if (showSolicitacaoModal) {
    return (
      <Modal visible={true} animationType="fade" transparent={true}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.solicitacaoOverlay}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.solicitacaoOverlay}>
              <View style={styles.solicitacaoModal}>
                <View style={styles.solicitacaoHeader}>
                  <Ionicons name="mail" size={32} color="#7D3CFF" />
                  <Text style={styles.solicitacaoTitle}>Solicitar Acesso</Text>
                </View>
                <Text style={styles.solicitacaoSubtitle}>
                  Envie uma mensagem ao organizador (opcional)
                </Text>

                <TextInput
                  style={styles.mensagemInput}
                  placeholder="Ex: Gostaria de participar do torneio..."
                  placeholderTextColor="#999"
                  value={mensagemSolicitacao}
                  onChangeText={setMensagemSolicitacao}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setShowSolicitacaoModal(false);
                      setShowAccessDeniedModal(true);
                      setMensagemSolicitacao("");
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancelar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalButton, styles.enviarButton]}
                    onPress={handleSolicitarAcesso}
                  >
                    <Text style={styles.enviarButtonText}>Enviar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  // Modal de Inscrição REORGANIZADO
  if (showInscricaoModal) {
    const categoriaSugerida = getCategoriaSugerida();
    const categoriaElo = getCategoriaByElo(currentElo);

    return (
      <Modal visible={true} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.inscricaoModal} contentContainerStyle={{ flexGrow: 1 }}>
            <Text style={styles.inscricaoTitle}>Inscrever-se no Torneio</Text>

            {tournament.tipo_inscricao === "por_elo" && (
              <View style={styles.eloInfo}>
                <Ionicons name="information-circle" size={20} color="#7D3CFF" />
                <Text style={styles.eloInfoText}>
                  Seu ELO: {currentElo} ({categoriaElo})
                </Text>
              </View>
            )}

            <Text style={styles.inscricaoLabel}>1. Tipo de Inscrição:</Text>
            <View style={styles.tipoInscricaoContainer}>
              {["simples", "duplas", "ambos"].map((tipo) => (
                <TouchableOpacity
                  key={tipo}
                  style={[
                    styles.tipoInscricaoButton,
                    tipoInscricao === tipo && styles.tipoInscricaoButtonSelected,
                  ]}
                  onPress={() => setTipoInscricao(tipo as any)}
                >
                  <Text
                    style={[
                      styles.tipoInscricaoText,
                      tipoInscricao === tipo && styles.tipoInscricaoTextSelected,
                    ]}
                  >
                    {tipo.charAt(0).toUpperCase() + tipo.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* PASSO 2: Categorias Simples */}
            {(tipoInscricao === "simples" || tipoInscricao === "ambos") && (
              <>
                <Text style={styles.inscricaoLabel}>
                  {tipoInscricao === "ambos" ? "2. Categoria Simples:" : "2. Categoria Simples:"}
                </Text>
                <ScrollView style={styles.categoriasList} nestedScrollEnabled={true}>
                  {tournament.categorias_aceitas.filter(cat => cat.includes("simples")).map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoriaItem,
                        categoriaSelecionada === cat && styles.categoriaItemSelected,
                        tournament.tipo_inscricao === "por_elo" &&
                          cat === categoriaSugerida &&
                          styles.categoriaItemSugerida,
                      ]}
                      onPress={() => setCategoriaSelecionada(cat)}
                    >
                      <Text
                        style={[
                          styles.categoriaItemText,
                          categoriaSelecionada === cat && styles.categoriaItemTextSelected,
                        ]}
                      >
                        {formatarCategoria(cat)}
                      </Text>
                      {tournament.tipo_inscricao === "por_elo" && cat === categoriaSugerida && (
                        <View style={styles.sugeridaBadge}>
                          <Text style={styles.sugeridaBadgeText}>Sugerida</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* PASSO 3: Categorias Duplas */}
            {/* ✅ CORRIGIDO: duplas puro usa categoriaSelecionada; ambos usa categoriaSelecionada2 */}
            {(tipoInscricao === "duplas" || tipoInscricao === "ambos") && (
              <>
                <Text style={styles.inscricaoLabel}>
                  {tipoInscricao === "ambos" ? "3. Categoria Duplas:" : "2. Categoria Duplas:"}
                </Text>
                <ScrollView style={styles.categoriasList} nestedScrollEnabled={true}>
                  {tournament.categorias_aceitas.filter(cat => cat.includes("duplas")).map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoriaItem,
                        (tipoInscricao === "duplas" ? categoriaSelecionada : categoriaSelecionada2) === cat && styles.categoriaItemSelected,
                      ]}
                      onPress={() => tipoInscricao === "duplas" ? setCategoriaSelecionada(cat) : setCategoriaSelecionada2(cat)}
                    >
                      <Text
                        style={[
                          styles.categoriaItemText,
                          (tipoInscricao === "duplas" ? categoriaSelecionada : categoriaSelecionada2) === cat && styles.categoriaItemTextSelected,
                        ]}
                      >
                        {formatarCategoria(cat)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* ✅ Campo de Tamanho de Camiseta do Atleta - condicional */}
            {tournament.config?.tem_camiseta && (
              <>
                <Text style={styles.inscricaoLabel}>
                  {tipoInscricao === "ambos" ? "4. Tamanho da sua camiseta:" : "3. Tamanho da sua camiseta:"}
                </Text>
                {(tournament.config?.tamanhos_camiseta || []).length > 0 ? (
                  <View style={styles.tamanhosCamisetaContainer}>
                    {(tournament.config.tamanhos_camiseta as string[]).map((tamanho) => (
                      <TouchableOpacity
                        key={tamanho}
                        style={[
                          styles.tamanhoButton,
                          tamanhosCamiseta["simples"] === tamanho && styles.tamanhoButtonSelected,
                        ]}
                        onPress={() => setTamanhosCamiseta({ ...tamanhosCamiseta, simples: tamanho })}
                      >
                        <Text
                          style={[
                            styles.tamanhoText,
                            tamanhosCamiseta["simples"] === tamanho && styles.tamanhoTextSelected,
                          ]}
                        >
                          {tamanho}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View style={{ backgroundColor: '#F0FDF4', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                    <Text style={{ color: '#166534', fontSize: 13 }}>✅ Camiseta tamanho único incluída na inscrição.</Text>
                  </View>
                )}
              </>
            )}

            {/* Se for Dupla ou Ambos, mostrar seleção de parceiro com autocomplete */}
            {/* ✅ CORRIGIDO: duplas puro usa categoriaSelecionada (não categoriaSelecionada2) */}
            {((tipoInscricao === "duplas" && categoriaSelecionada) || (tipoInscricao === "ambos" && categoriaSelecionada2)) && (
              <>
                <Text style={styles.inscricaoLabel}>4. Selecione seu Parceiro:</Text>
                
                {/* Campo de Busca */}
                <View style={styles.searchParceiroContainer}>
                  <Ionicons
                    name="search"
                    size={18}
                    color="#7D3CFF"
                    style={styles.searchIcon}
                  />
                  <TextInput
                    style={styles.searchParceiroInput}
                    placeholder="Digite o nome do parceiro..."
                    placeholderTextColor="#999"
                    value={textoBuscaParceiro}
                    onChangeText={setTextoBuscaParceiro}
                    onFocus={() => setMostrarSugestoesParceiroDropdown(true)}
                  />
                  {textoBuscaParceiro && (
                    <TouchableOpacity
                      onPress={() => {
                        setTextoBuscaParceiro("");
                        setDuplaSelecionada("");
                      }}
                      style={styles.clearSearchButton}
                    >
                      <Ionicons name="close" size={18} color="#7D3CFF" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Aviso de Dupla Existente */}
                {aviso_dupla_existente && (
                  <View style={styles.avisoContainer}>
                    <Ionicons name="alert-circle" size={20} color="#FF9500" />
                    <Text style={styles.avisoText}>{aviso_dupla_existente}</Text>
                  </View>
                )}

                {/* Parceiro Selecionado */}
                {duplaSelecionada && (
                  <View style={styles.parceiroSelecionadoContainer}>
                    <View style={styles.parceiroSelecionadoContent}>
                      {jogadoresDisponiveis.find(j => j.id === duplaSelecionada)?.foto_url ? (
                        <Image
                          source={{ uri: jogadoresDisponiveis.find(j => j.id === duplaSelecionada)?.foto_url || "" }}
                          style={styles.parceiroAvatar}
                        />
                      ) : (
                        <View style={[styles.parceiroAvatar, { backgroundColor: "#7D3CFF", justifyContent: "center", alignItems: "center" }]}>
                          <Ionicons name="person" size={24} color="#FFF" />
                        </View>
                      )}
                      <Text style={styles.parceiroSelecionadoNome}>
                        {jogadoresDisponiveis.find(j => j.id === duplaSelecionada)?.nome || "Parceiro"}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setDuplaSelecionada("");
                          setTextoBuscaParceiro("");
                        }}
                        style={styles.removerParceiroButton}
                      >
                        <Ionicons name="close-circle" size={24} color="#FF6B6B" />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Dropdown com Sugestões */}
                {mostrarSugestoesParceiroDropdown && textoBuscaParceiro && (
                  <View style={styles.sugestoesParceiroDropdown}>
                    {parceirosFiltratos.length > 0 ? (
                      <ScrollView style={styles.sugestoesParceiroList} nestedScrollEnabled={true}>
                        {parceirosFiltratos.map((jogador) => (
                          <TouchableOpacity
                            key={jogador.id}
                            style={styles.sugestaoParceiroItem}
                            onPress={() => {
                              // Validar se pode selecionar este parceiro
                              const categoria = tipoInscricao === "duplas" ? categoriaSelecionada : categoriaSelecionada2;
                              if (validarDuplaSelecionada(jogador.id, categoria)) {
                                setDuplaSelecionada(jogador.id);
                                setTextoBuscaParceiro("");
                                setMostrarSugestoesParceiroDropdown(false);
                              }
                            }}
                          >
                            {jogador.foto_url ? (
                              <Image
                                source={{ uri: jogador.foto_url }}
                                style={styles.sugestaoParceiroAvatar}
                              />
                            ) : (
                              <View style={[styles.sugestaoParceiroAvatar, { backgroundColor: "#7D3CFF", justifyContent: "center", alignItems: "center" }]}>
                                <Ionicons name="person" size={16} color="#FFF" />
                              </View>
                            )}
                            <Text style={styles.sugestaoParceiroNome}>{jogador.nome}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    ) : (
                      <View style={styles.sugestoesParceiroEmpty}>
                        <Text style={styles.sugestoesParceiroEmptyText}>Nenhum parceiro encontrado</Text>
                      </View>
                    )}
                  </View>
                )}
              </>
            )}



            {/* Se for Duplas ou Ambos, mostrar tamanho de camiseta do parceiro */}
            {(tipoInscricao === "duplas" || tipoInscricao === "ambos") && duplaSelecionada && (
              <>
                <Text style={styles.inscricaoLabel}>4. Tamanho da camiseta do parceiro:</Text>
                <View style={styles.tamanhosCamisetaContainer}>
                  {["PP", "P", "M", "G", "GG", "XG"].map((tamanho) => (
                    <TouchableOpacity
                      key={tamanho}
                      style={[
                        styles.tamanhoButton,
                        tamanhosCamiseta["parceiro"] === tamanho && styles.tamanhoButtonSelected,
                      ]}
                      onPress={() => setTamanhosCamiseta({ ...tamanhosCamiseta, parceiro: tamanho })}
                    >
                      <Text
                        style={[
                          styles.tamanhoText,
                          tamanhosCamiseta["parceiro"] === tamanho && styles.tamanhoTextSelected,
                        ]}
                      >
                        {tamanho}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowInscricaoModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.enviarButton]}
                onPress={handleInscrever}
                disabled={!categoriaSelecionada}
              >
                <Text style={styles.enviarButtonText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    );
  }

  // Modal de Aviso de Nível
  if (showAvisoNivelModal) {
    return (
      <Modal visible={true} animationType="slide" transparent={true}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalOverlay}>
              <View style={styles.avisoNivelModal}>
                <View style={styles.avisoHeader}>
                  <Ionicons name="warning" size={60} color="#FF9500" />
                  <Text style={styles.avisoTitle}>⚠️ Atenção!</Text>
                </View>

                <Text style={styles.avisoText}>
                  Esse torneio usa o <Text style={styles.boldText}>sistema ELO</Text> como parâmetro para equilibrar as categorias.
                </Text>

                <View style={styles.avisoInfoBox}>
                  <Text style={styles.avisoInfoText}>
                    Você está se inscrevendo em uma categoria <Text style={styles.boldText}>abaixo</Text> da categoria sugerida pelo sistema ELO ({getCategoriaByElo(currentElo)}).
                  </Text>
                </View>

                <Text style={styles.avisoWarning}>
                  Sua inscrição ficará <Text style={styles.boldText}>PENDENTE</Text> e precisará ser aprovada pelo organizador.
                </Text>

                <Text style={styles.justificativaLabel}>
                  Justifique o motivo da inscrição abaixo do seu nível (opcional):
                </Text>

                <TextInput
                  style={styles.justificativaInput}
                  placeholder="Ex: Estou voltando a jogar após um tempo parado..."
                  placeholderTextColor="#999"
                  value={justificativaInscricao}
                  onChangeText={setJustificativaInscricao}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setShowAvisoNivelModal(false);
                      setShowInscricaoModal(true);
                      setJustificativaInscricao("");
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancelar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalButton, styles.enviarButton]}
                    onPress={confirmarInscricao}
                  >
                    <Text style={styles.enviarButtonText}>Continuar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  // ✅ MODAL PIX
  if (showPixModal) {
    const chavePix = tournament.empresa?.chave_pix || "";
    return (
      <Modal visible={true} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.inscricaoModal, { alignItems: "center", paddingBottom: 32 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Ionicons name="checkmark-circle" size={28} color="#34C759" />
              <Text style={[styles.inscricaoTitle, { color: "#34C759", marginBottom: 0 }]}>Inscrição Confirmada!</Text>
            </View>

            <Text style={{ fontSize: 14, color: "#666", textAlign: "center", marginBottom: 20 }}>
              Para concluir sua inscrição, realize o pagamento via Pix:
            </Text>

            <View style={{ backgroundColor: "#F5F0FF", borderRadius: 12, padding: 16, alignItems: "center", marginBottom: 16, width: "100%" }}>
              <Text style={{ fontSize: 13, color: "#999", marginBottom: 4 }}>Valor</Text>
              <Text style={{ fontSize: 28, fontWeight: "800", color: "#7D3CFF" }}>
                R$ {pixValor.toFixed(2)}
              </Text>
            </View>

            <View style={{ backgroundColor: "#FFF", borderRadius: 12, padding: 16, alignItems: "center", marginBottom: 16, borderWidth: 1, borderColor: "#E0E0E0" }}>
              <QRCode
                value={chavePix}
                size={200}
                color="#1A1A1A"
                backgroundColor="#FFF"
              />
            </View>

            <TouchableOpacity
              style={{ backgroundColor: "#F9FAFB", borderRadius: 8, padding: 12, width: "100%", marginBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
              onPress={async () => {
                Clipboard.setString(chavePix);
                setPixCopiado(true);
                setTimeout(() => setPixCopiado(false), 2000);
              }}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, color: "#999", fontWeight: "600", marginBottom: 4 }}>CHAVE PIX</Text>
                <Text style={{ fontSize: 14, color: "#333", fontWeight: "600" }} numberOfLines={1}>{chavePix}</Text>
              </View>
              <View style={{ marginLeft: 12, alignItems: "center" }}>
                <Ionicons
                  name={pixCopiado ? "checkmark-circle" : "copy-outline"}
                  size={22}
                  color={pixCopiado ? "#34C759" : "#7D3CFF"}
                />
                {pixCopiado && (
                  <Text style={{ fontSize: 10, color: "#34C759", fontWeight: "600", marginTop: 2 }}>Copiado!</Text>
                )}
              </View>
            </TouchableOpacity>

            <Text style={{ fontSize: 12, color: "#999", textAlign: "center", marginBottom: 20 }}>
              Após o pagamento, envie o comprovante ao organizador do torneio.
            </Text>

            <TouchableOpacity
              style={[styles.inscricaoButtonCTA, { width: "100%" }]}
              onPress={() => setShowPixModal(false)}
            >
              <Text style={styles.inscricaoButtonTextCTA}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title={tournament.nome} subtitle={tournament.empresa.nome} showBack />

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Foto do Evento */}
        <View style={styles.fotoContainer}>
          {tournament.config?.foto ? (
            <Image
              source={{ uri: normalizeImageUrl(tournament.config.foto, "fotos")! }}
              style={styles.torneioFoto}
            />
          ) : (
            <View style={[styles.torneioFoto, styles.torneioFotoPlaceholder]}>
              <Ionicons name="trophy" size={60} color="#999" />
            </View>
          )}
        </View>

        {/* Abas */}
        <View style={styles.abasContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.abasContent}
          >
            {[
              { id: "info" as const, label: "Informações", icon: "information-circle-outline" },
              { id: "categorias" as const, label: "Categorias", icon: "list-outline" },
              { id: "inscritos" as const, label: "Inscritos", icon: "people-outline" },
              { id: "chaves" as const, label: "Chaves", icon: "grid-outline" },
              { id: "agenda" as const, label: "Agenda", icon: "calendar-outline" },
              { id: "resultados" as const, label: "Resultados", icon: "stats-chart-outline" },
            ].map((aba) => (
              <TouchableOpacity
                key={aba.id}
                style={[
                  styles.abaButton,
                  abaSelecionada === aba.id && styles.abaButtonActive,
                ]}
                onPress={() => {
                  if (aba.id === "chaves") {
                    // Navegar direto para chaves com categoria preferida
                    if (categoriasComChaves && categoriasComChaves.length > 0) {
                      // Preferência: simples primeiro, depois duplas
                      const categoriaSimplesInscrita = categoriasComChaves.find(cat => 
                        cat.includes("simples") && minhaInscricao?.categoria === cat
                      );
                      const categoriaDuplasInscrita = categoriasComChaves.find(cat => 
                        cat.includes("duplas") && minhaInscricao?.categoria === cat
                      );
                      const categoriaInscrita = categoriaSimplesInscrita || categoriaDuplasInscrita || categoriasComChaves[0];
                      console.log("DEBUG: Navegando para chaves", { torneioId, categoriaInscrita });
                      router.push(`/torneios/${torneioId}/chaves/${encodeURIComponent(categoriaInscrita)}` as Href);
                    }
                  } else {
                    setAbaSelecionada(aba.id);
                  }
                }}
              >
                <Ionicons
                  name={aba.icon as any}
                  size={16}
                  color={abaSelecionada === aba.id ? "#7D3CFF" : "#999"}
                />
                <Text
                  style={[
                    styles.abaText,
                    abaSelecionada === aba.id && styles.abaTextActive,
                  ]}
                >
                  {aba.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Conteúdo das Abas */}
        {abaSelecionada === "info" && (
          <View style={styles.tabContent}>
            {/* Título do Evento */}
            <View style={styles.headerInfo}>
              <Text style={styles.torneioTitulo}>{tournament.nome}</Text>
            </View>

            {/* Descrição Longa */}
            {tournament.descricao_longa && (
              <View style={styles.descricaoLongaCard}>
                <Text style={styles.descricaoLongaText}>{tournament.descricao_longa}</Text>
              </View>
            )}

            {/* Informações Básicas */}
            <View style={styles.infoCard}>
              <View style={styles.infoCardHeader}>
                <Ionicons name="information-circle-outline" size={20} color="#7D3CFF" />
                <Text style={styles.infoCardTitle}>Informações</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="business-outline" size={18} color="#7D3CFF" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Realização</Text>
                  <Text style={styles.infoText}>{tournament.empresa.nome}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={18} color="#7D3CFF" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Data</Text>
                  <Text style={styles.infoText}>
                    {formatarDataCurta(tournament.data_inicio)} a {formatarDataCurta(tournament.data_fim)}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={18} color="#7D3CFF" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Local</Text>
                  <Text style={styles.infoText}>{tournament.local}</Text>
                </View>
              </View>

              {tournament.config?.periodo_inscricao_inicio && (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Ionicons name="document-text-outline" size={18} color="#7D3CFF" />
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Inscrições</Text>
                      <Text style={styles.infoText}>
                        {formatarDataCurta(tournament.config.periodo_inscricao_inicio)} a {formatarDataCurta(tournament.config.periodo_inscricao_fim || "")}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>

            {/* Preços por Modalidade */}
            <View style={styles.precoModalidadesCard}>
              <View style={styles.precoModalidadesHeader}>
                <Ionicons name="cash-outline" size={20} color="#7D3CFF" />
                <Text style={styles.precoModalidadesTitle}>Valor da Inscrição</Text>
              </View>
              <View style={styles.precoModalidadesGrid}>
                {tournament.config?.taxa_inscricao_simples !== undefined && (
                  <View style={styles.precoModalidadeItem}>
                    <Text style={styles.precoModalidadeLabel}>Simples</Text>
                    <Text style={styles.precoModalidadeValor}>R$ {tournament.config.taxa_inscricao_simples.toFixed(2)}</Text>
                  </View>
                )}
                {tournament.config?.taxa_inscricao_duplas !== undefined && (
                  <View style={styles.precoModalidadeItem}>
                    <Text style={styles.precoModalidadeLabel}>Dupla</Text>
                    <Text style={styles.precoModalidadeValor}>R$ {tournament.config.taxa_inscricao_duplas.toFixed(2)}</Text>
                  </View>
                )}
                {tournament.config?.taxa_inscricao_ambos !== undefined && (
                  <View style={styles.precoModalidadeItem}>
                    <Text style={styles.precoModalidadeLabel}>Simples e Dupla</Text>
                    <Text style={styles.precoModalidadeValor}>R$ {tournament.config.taxa_inscricao_ambos.toFixed(2)}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Modalidades */}
            <View style={styles.modalidadesCard}>
              <View style={styles.modalidadesHeader}>
                <Ionicons name="trophy-outline" size={20} color="#7D3CFF" />
                <Text style={styles.modalidadesTitle}>Categorias</Text>
              </View>
              <View style={styles.categoriasGrid}>
                {tournament.categorias_aceitas.map((categoria, index) => (
                  <View key={index} style={styles.categoriaSmallCard}>
                    <Text style={styles.categoriaSmallText} numberOfLines={2}>
                      {formatarCategoria(categoria)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Espaço para o botão fixo não cobrir conteúdo */}
            <View style={styles.spacer} />
          </View>
        )}

        {abaSelecionada === "inscritos" && (
          <View style={styles.tabContent}>
            {/* Abas Simples/Duplas */}
            <View style={styles.subAbasContainer}>
              <TouchableOpacity
                style={[styles.subAbaTextButton, abaInscritosType === "simples" && styles.subAbaTextButtonActive, { alignItems: "center" }]}
                onPress={() => setAbaInscritosType("simples")}
              >
                <Text style={[styles.subAbaText, abaInscritosType === "simples" && styles.subAbaTextActive]}>Simples</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.subAbaTextButton, abaInscritosType === "duplas" && styles.subAbaTextButtonActive, { alignItems: "center" }]}
                onPress={() => setAbaInscritosType("duplas")}
              >
                <Text style={[styles.subAbaText, abaInscritosType === "duplas" && styles.subAbaTextActive]}>Duplas</Text>
              </TouchableOpacity>
            </View>

            {loadingInscritos ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#7D3CFF" />
                <Text style={styles.loadingText}>Carregando inscritos...</Text>
              </View>
            ) : inscritos.length > 0 ? (
              <View style={styles.inscritosGrid}>
                {(() => {
                  console.log("DEBUG: inscritos antes de agrupar:", inscritos);
                  // Filtrar por tipo (Simples ou Duplas)
                  // NOTA: o modo "ambos" cria duas linhas separadas no banco:
                  // uma com tipo_inscricao="simples" e outra com tipo_inscricao="duplas".
                  // Por isso filtramos estritamente pelo tipo, sem incluir "ambos".
                  const inscritosFiltrados = inscritos.filter((inscrito) => {
                    if (abaInscritosType === "simples") {
                      return inscrito.tipo_inscricao === "simples";
                    } else {
                      return inscrito.tipo_inscricao === "duplas";
                    }
                  });

                  // Para Duplas, agrupar por parceria (contar apenas duplas únicas)
                  // Para Simples, agrupar por jogador_id
                  let duplas = [];
                  if (abaInscritosType === "duplas") {
                    const duplasMap = new Map();
                    inscritosFiltrados.forEach((inscrito) => {
                      if (inscrito.parceiro_id) {
                        const duplaKey = [inscrito.jogador_id, inscrito.parceiro_id].sort().join("_");
                        if (!duplasMap.has(duplaKey)) {
                          duplasMap.set(duplaKey, []);
                        }
                        duplasMap.get(duplaKey).push(inscrito);
                      }
                    });
                    duplas = Array.from(duplasMap.values());
                  }
                  
                  // Calcular seeds (cabeças de chave) - top 4 por ELO
                  const calcularSeeds = (listaParaOrdenar: any[]) => {
                    const seedMap = new Map();
                    listaParaOrdenar.forEach((item, idx) => {
                      if (idx < 4) {
                        if (abaInscritosType === "duplas") {
                          const duplaKey = [item[0]?.jogador_id, item[0]?.parceiro_id].sort().join("_");
                          seedMap.set(duplaKey, idx + 1);
                        } else {
                          seedMap.set(item[0], idx + 1);
                        }
                      }
                    });
                    return seedMap;
                  };

                  // Agrupar inscritos por jogador_id (para Simples)
                  const jogadoresMap = new Map();
                  if (abaInscritosType === "simples") {
                    inscritosFiltrados.forEach((inscrito) => {
                      if (!jogadoresMap.has(inscrito.jogador_id)) {
                        jogadoresMap.set(inscrito.jogador_id, []);
                      }
                      jogadoresMap.get(inscrito.jogador_id).push(inscrito);
                    });
                  }

                  console.log("DEBUG: Jogadores agrupados:", Array.from(jogadoresMap.entries()).map(([id, insc]: [string, any[]]) => ({ id, count: insc.length, categorias: insc.map((i: any) => i.categoria) })));

                  // Renderizar um card por jogador, ordenado por ELO decrescente
                  if (abaInscritosType === "duplas") {
                    // Ordenar duplas por media de ELO (maior primeiro)
                    const duplasOrdenadas = duplas.sort((duplaA: any[], duplaB: any[]) => {
                      const jogador1A = duplaA[0]?.jogador;
                      // ✅ CORRIGIDO: usar parceiro do JOIN
                      const jogador2A = duplaA[0]?.parceiro;
                      const mediaA = ((jogador1A?.elo_duplas || 0) + (jogador2A?.elo_duplas || 0)) / 2;

                      const jogador1B = duplaB[0]?.jogador;
                      // ✅ CORRIGIDO: usar parceiro do JOIN
                      const jogador2B = duplaB[0]?.parceiro;
                      const mediaB = ((jogador1B?.elo_duplas || 0) + (jogador2B?.elo_duplas || 0)) / 2;

                      return mediaB - mediaA; // Decrescente (maior primeiro)
                    });

                    // Calcular seeds para duplas
                    const seedsDuplas = calcularSeeds(duplasOrdenadas);
                    
                    // Renderizar duplas - NOVO LAYOUT SUTIL
                    return duplasOrdenadas.map((duplaInscricoes: any[], idx: number) => {
                      let jogador1 = duplaInscricoes[0]?.jogador;
                      // ✅ CORRIGIDO: usar parceiro do JOIN (uma linha por dupla com parceiro_id)
                      let jogador2 = duplaInscricoes[0]?.parceiro;
                      
                      // ✅ Ordenar por ELO: maior em cima, menor embaixo
                      const elo1 = jogador1?.elo_duplas || 0;
                      const elo2 = jogador2?.elo_duplas || 0;
                      if (elo2 > elo1) {
                        [jogador1, jogador2] = [jogador2, jogador1];
                      }
                      
                      const mediaElo = ((jogador1?.elo_duplas || 0) + (jogador2?.elo_duplas || 0)) / 2;
                      const duplaKey = [duplaInscricoes[0]?.jogador_id, duplaInscricoes[0]?.parceiro_id].sort().join("_");
                      const seed = seedsDuplas.get(duplaKey);
                      
                      return (
                        <View key={idx} style={{ backgroundColor: '#F5F3FF', borderColor: '#E8E0FF', borderWidth: 1, borderRadius: 8, marginBottom: 12, marginHorizontal: 0, overflow: 'hidden' }}>
                          {/* Jogador 1 (Maior ELO) */}
                          <TouchableOpacity 
                            style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E8E0FF' }}
                            onPress={() => jogador1?.id && router.push(`/atleta/${jogador1.id}` as Href)}
                          >
                            <View style={[styles.fotoPerfil, { width: 25, height: 25, marginRight: 10 }]}>
                              {renderAvatar(jogador1?.foto_url, 25)}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }} numberOfLines={1}>
                                {truncateName(jogador1?.nome)}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                                <Text style={{ fontSize: 10, color: '#666' }}>
                                  {jogador1?.elo_duplas || 0} pts - {jogador1?.estado || ""}
                                </Text>
                              </View>
                            </View>
                          </TouchableOpacity>

                          {/* Jogador 2 (Menor ELO) */}
                          <TouchableOpacity 
                            style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E8E0FF' }}
                            onPress={() => jogador2?.id && router.push(`/atleta/${jogador2.id}` as Href)}
                          >
                            <View style={[styles.fotoPerfil, { width: 25, height: 25, marginRight: 10 }]}>
                              {renderAvatar(jogador2?.foto_url, 25)}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }} numberOfLines={1}>
                                {truncateName(jogador2?.nome)}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                                <Text style={{ fontSize: 10, color: '#666' }}>
                                  {jogador2?.elo_duplas || 0} pts - {jogador2?.estado || ""}
                                </Text>
                              </View>
                            </View>
                          </TouchableOpacity>

                          {/* Seção de Categoria e Média */}
                          <View style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FAFAFA', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#7D3CFF', flex: 1 }} numberOfLines={1}>
                              {duplaInscricoes[0].categoria ? formatarCategoria(duplaInscricoes[0].categoria) : "--"}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 16 }}>
                              <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                              <Text style={{ fontSize: 10, color: '#666' }}>
                                {Math.round(mediaElo)} pts
                              </Text>
                            </View>
                            {seed && (
                              <View style={{ marginLeft: 12, justifyContent: 'center', alignItems: 'center' }}>
                                <View style={{ width: 20, height: 20, borderRadius: 14, backgroundColor: '#7D3CFF', justifyContent: 'center', alignItems: 'center' }}>
                                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>{seed}</Text>
                                </View>
                              </View>
                            )}
                          </View>
                        </View>
                      );
                    });

                  } else {
                    // Renderizar simples
                    const jogadoresOrdenados = Array.from(jogadoresMap.entries())
                      .sort(([, inscricoes1], [, inscricoes2]) => {
                        const elo1 = inscricoes1[0]?.jogador?.elo_rating || 0;
                        const elo2 = inscricoes2[0]?.jogador?.elo_rating || 0;
                        return elo2 - elo1; // Decrescente
                      });
                    
                    // Calcular seeds para simples
                    const seedsSimples = calcularSeeds(jogadoresOrdenados);
                    
                    return jogadoresOrdenados.map(([jogadorId, inscricoes]) => {
                      const seed = seedsSimples.get(jogadorId);
                      return (
                    <TouchableOpacity 
                      key={jogadorId} 
                      style={styles.inscritoCard}
                      onPress={() => router.push(`/atleta/${jogadorId}` as Href)}
                      activeOpacity={0.7}
                    >
                      {/* Foto de Perfil */}
                      <View style={[styles.fotoPerfil, { position: 'relative' }]}>
                        {renderAvatar(inscricoes[0].jogador?.foto_url, 40)}
                      </View>

                      {/* Conteúdo (Nome + Categoria + ELO) */}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inscritoNome} numberOfLines={1}>
                          {truncateName(inscricoes[0].jogador?.nome)}
                        </Text>
                        
                        {/* Categorias */}
                        {(() => {
                          const todasCategorias: string[] = [];
                          inscricoes.forEach((inscrito: any) => {
                            if (inscrito.categoria && !todasCategorias.includes(inscrito.categoria)) {
                              todasCategorias.push(inscrito.categoria);
                            }
                          });
                          return todasCategorias.length > 0 ? (
                            <Text style={{ fontSize: 10, color: '#7D3CFF', fontWeight: '600', marginTop: 2 }} numberOfLines={1}>
                              {todasCategorias.map(cat => formatarCategoria(cat)).join(", ")}
                            </Text>
                          ) : null;
                        })()}
                        
                        {/* ELO */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                          <Ionicons name="person" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                          <Text style={{ fontSize: 10, color: '#666' }}>
                            {inscricoes[0].jogador?.elo_rating || 0} pts - {inscricoes[0].jogador?.estado || ""}
                          </Text>
                        </View>
                      </View>

                      {/* Seed Badge removido - apenas na aba Categorias */}
                    </TouchableOpacity>
                    );
                    });
                  }
                })()}
              </View>
            ) : (
              <View style={styles.placeholderCard}>
                <Ionicons name="people-outline" size={48} color="#CCC" />
                <Text style={styles.placeholderText}>Nenhum inscrito</Text>
                <Text style={styles.placeholderSubtext}>Ainda não há inscritos neste torneio</Text>
              </View>
            )}
            <View style={styles.spacer} />
          </View>
        )}

        {abaSelecionada === "chaves" && (
          <View style={styles.tabContent}>
            {categoriasComChaves && categoriasComChaves.length > 0 ? (
              <>
                {/* Seletor de Categoria */}
                <ScrollView 
                  horizontal 
                  showsHorizontalScrollIndicator={false} 
                  style={styles.categoriaSelectorContainer}
                  contentContainerStyle={styles.categoriaSelectorContent}
                >
                  {categoriasComChaves.map((categoria: string, idx: number) => {
                  // ✅ Verificar se o usuário está inscrito nesta categoria (qualquer modalidade)
                  const usuarioInscrito = inscritos.some(
                    (inscricao: any) => inscricao.categoria === categoria && inscricao.jogador_id === user?.id
                  );
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.categoriaSelectorButton,
                        usuarioInscrito && styles.categoriaSelectorButtonActive,
                      ]}
                      onPress={() => {
                        router.push(`/torneios/${torneioId}/chaves/${encodeURIComponent(categoria)}` as Href);
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text
                          style={[
                            styles.categoriaSelectorText,
                            usuarioInscrito && styles.categoriaSelectorTextActive,
                          ]}
                        >
                          {formatarCategoria(categoria)}
                        </Text>
                        {usuarioInscrito && (
                          <Ionicons name="checkmark-circle" size={18} color="#34C759" />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
                </ScrollView>

                {/* Cards de Chaves */}
                <ScrollView style={{ flex: 1 }}>
                  {categoriasComChaves.map((categoria: string, idx: number) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.chavesCard}
                      onPress={() => router.push(`/torneios/${torneioId}/chaves/${encodeURIComponent(categoria)}` as Href)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.chavesCardHeader}>
                        <View style={styles.chavesCardIcon}>
                          <Ionicons name="git-network" size={24} color="#7D3CFF" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.chavesCardTitle}>
                            {formatarCategoria(categoria)}
                          </Text>
                          <Text style={styles.chavesCardSubtitle}>
                            Clique para visualizar
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#7D3CFF" />
                      </View>
                    </TouchableOpacity>
                  ))}
                  <View style={styles.spacer} />
                </ScrollView>
              </>
            ) : (
              <View style={styles.placeholderCard}>
                <Ionicons name="grid-outline" size={48} color="#CCC" />
                <Text style={styles.placeholderText}>Chaves</Text>
                <Text style={styles.placeholderSubtext}>
                  Nenhuma chave foi gerada ainda
                </Text>
              </View>
            )}
          </View>
        )}

                {abaSelecionada === "agenda" && (
          <View style={styles.tabContent}>
            {loadingPartidas ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#7D3CFF" />
              </View>
            ) : (console.log("DEBUG: Partidas para renderizar:", partidas.filter((p: any) => p.status !== 'finalizada' && !p.player1_name?.includes("Bye") && !p.player2_name?.includes("Bye"))), partidas.filter((p: any) => p.status !== 'finalizada' && !p.player1_name?.includes("Bye") && !p.player2_name?.includes("Bye")).length > 0) ? (
              <ScrollView style={{ flex: 1 }}>
                {partidas
                  .filter((p: any) => p.status !== 'finalizada' && !p.player1_name?.includes("Bye") && !p.player2_name?.includes("Bye"))
                  .map((partida: any, idx: number) => (
                    <View key={idx} style={styles.agendaCard}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Text style={styles.agendaHeader}>
                          {partida.fase?.charAt(0).toUpperCase() + partida.fase?.slice(1)} | Partida {idx + 1} {partida.data_hora ? `| ${formatarDataCurta(partida.data_hora.split("T")[0])} às ${partida.data_hora.split("T")[1]?.substring(0, 5)}` : ""}
                        </Text>
                        {partida.status === "finalizada" && (
                          <Text style={{ fontSize: 10, color: '#34C759', fontWeight: '600' }}>Concluído</Text>
                        )}
                      </View>

                      {/* Time 1 */}
                      <View style={styles.agendaPlayerRow}>
                        {renderAvatar(partida.player1_foto, 36)}
                        <View style={styles.agendaPlayerInfo}>
                          <Text style={styles.agendaPlayerName} numberOfLines={1}>{partida.player1_name}{partida.player1_seed ? ` (${partida.player1_seed})` : ""}</Text>
                          <View style={styles.agendaEloRow}>
                            <Ionicons name="people" size={11} color="#7D3CFF" />
                            <Text style={styles.agendaEloText}>{Math.round(partida.player1_elo_real || 1000)}</Text>
                          </View>
                        </View>
                      </View>
                      {partida.modalidade === "duplas" && partida.parceiro_name ? (
                        <View style={[styles.agendaPlayerRow, { marginTop: 2 }]}>
                          {renderAvatar(null, 36)}
                          <View style={styles.agendaPlayerInfo}>
                            <Text style={styles.agendaPlayerName} numberOfLines={1}>{partida.parceiro_name}</Text>
                            <View style={styles.agendaEloRow}>
                              <Ionicons name="people" size={11} color="#7D3CFF" />
                              <Text style={styles.agendaEloText}>{Math.round(partida.parceiro_elo || 1000)}</Text>
                            </View>
                          </View>
                        </View>
                      ) : null}

                      <View style={styles.agendaDivider} />

                      {/* Time 2 */}
                      <View style={styles.agendaPlayerRow}>
                        {renderAvatar(partida.player2_foto, 36)}
                        <View style={styles.agendaPlayerInfo}>
                          <Text style={styles.agendaPlayerName} numberOfLines={1}>{partida.player2_name}{partida.player2_seed ? ` (${partida.player2_seed})` : ""}</Text>
                          <View style={styles.agendaEloRow}>
                            <Ionicons name="people" size={11} color="#7D3CFF" />
                            <Text style={styles.agendaEloText}>{Math.round(partida.player2_elo_real || 1000)}</Text>
                          </View>
                        </View>
                      </View>
                      {partida.modalidade === "duplas" && partida.jogador3_name ? (
                        <View style={[styles.agendaPlayerRow, { marginTop: 2 }]}>
                          {renderAvatar(null, 36)}
                          <View style={styles.agendaPlayerInfo}>
                            <Text style={styles.agendaPlayerName} numberOfLines={1}>{partida.jogador3_name}</Text>
                            <View style={styles.agendaEloRow}>
                              <Ionicons name="people" size={11} color="#7D3CFF" />
                              <Text style={styles.agendaEloText}>{Math.round(partida.jogador3_elo || 1000)}</Text>
                            </View>
                          </View>
                        </View>
                      ) : null}

                      <View style={styles.agendaDividerFooter} />
                      <View style={styles.agendaFooter}>
                        <Text style={styles.agendaFooterText}>{partida.categoria?.replace(/_/g, " ") || "Categoria"}</Text>
                      </View>
                    </View>
                  ))}
                <View style={styles.spacer} />
              </ScrollView>
            ) : (
              <View style={styles.placeholderCard}>
                <Ionicons name="calendar-outline" size={48} color="#CCC" />
                <Text style={styles.placeholderText}>Agenda</Text>
                <Text style={styles.placeholderSubtext}>Todos os jogos foram concluídos!</Text>
              </View>
            )}
          </View>
        )}

        {abaSelecionada === "resultados" && (
          <View style={styles.tabContent}>
            {loadingPartidas ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#7D3CFF" />
              </View>
            ) : partidas.filter((p: any) => p.status === "finalizada" && !p.player1_name?.includes("Bye") && !p.player2_name?.includes("Bye")).length > 0 ? (
              <ScrollView style={{ flex: 1 }}>
                {partidas
                  .filter((p: any) => p.status === "finalizada" && !p.player1_name?.includes("Bye") && !p.player2_name?.includes("Bye"))
                  .sort((a: any, b: any) => {
                    const dateA = new Date(a.data_finalizacao || a.data_hora || 0).getTime();
                    const dateB = new Date(b.data_finalizacao || b.data_hora || 0).getTime();
                    return dateB - dateA;
                  })
                  .map((partida: any, idx: number) => (
                    <View key={idx} style={styles.matchCard}>
                      <Text style={styles.matchHeader}>
                        {partida.fase?.charAt(0).toUpperCase() + partida.fase?.slice(1)} | Partida {idx + 1} {partida.data_hora ? `| ${formatarDataCurta(partida.data_hora.split("T")[0])} às ${partida.data_hora.split("T")[1]?.substring(0, 5)}` : ""}
                      </Text>

                      {/* Time 1: player1 (sem placar) + parceiro (com placar) */}
                      <TouchableOpacity
                        style={styles.playerRow}
                        onPress={() => { if (partida.player1_id) router.push(`/atleta/${partida.player1_id}` as Href); }}
                      >
                        {renderAvatar(partida.player1_foto, 36)}
                        <View style={styles.playerInfo}>
                          <Text style={styles.playerName} numberOfLines={1}>
                            {partida.player1_name}{partida.player1_seed ? ` (${partida.player1_seed})` : ""}
                          </Text>
                          <View style={styles.eloRow}>
                            <Ionicons name="person" size={11} color="#7D3CFF" />
                            <Text style={styles.eloText}>{Math.round(partida.player1_elo_real || 1000)}</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                      {partida.modalidade === "duplas" && partida.parceiro_name ? (
                        <View style={[styles.scoreRow, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
                          <View style={[styles.playerRow, { flex: 1 }]}>
                            {renderAvatar(null, 36)}
                            <View style={styles.playerInfo}>
                              <Text style={styles.playerName} numberOfLines={1}>{partida.parceiro_name}</Text>
                              <View style={styles.eloRow}>
                                <Ionicons name="people" size={11} color="#7D3CFF" />
                                <Text style={styles.eloText}>{Math.round(partida.parceiro_elo || 1000)}</Text>
                              </View>
                            </View>
                          </View>
                          {partida.vencedor_id && (
                            <View style={styles.scoreBoxes}>{renderScorePlacares(partida, true)}</View>
                          )}
                        </View>
                      ) : (
                        partida.vencedor_id ? (
                          <View style={[styles.scoreRow, { justifyContent: "flex-end" }]}>
                            <View style={styles.scoreBoxes}>{renderScorePlacares(partida, true)}</View>
                          </View>
                        ) : null
                      )}

                      <View style={styles.dividerResultados} />

                      {/* Time 2: player2 (com placar, próximo ao divisor) + jogador3 (sem placar) */}
                      {partida.modalidade === "duplas" && partida.jogador3_name ? (
                        <View style={[styles.scoreRow, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
                          <TouchableOpacity
                            style={[styles.playerRow, { flex: 1 }]}
                            onPress={() => { if (partida.player2_id) router.push(`/atleta/${partida.player2_id}` as Href); }}
                          >
                            {renderAvatar(partida.player2_foto, 36)}
                            <View style={styles.playerInfo}>
                              <Text style={styles.playerName} numberOfLines={1}>
                                {partida.player2_name}{partida.player2_seed ? ` (${partida.player2_seed})` : ""}
                              </Text>
                              <View style={styles.eloRow}>
                                <Ionicons name="person" size={11} color="#7D3CFF" />
                                <Text style={styles.eloText}>{Math.round(partida.player2_elo_real || 1000)}</Text>
                              </View>
                            </View>
                          </TouchableOpacity>
                          {partida.vencedor_id && (
                            <View style={styles.scoreBoxes}>{renderScorePlacares(partida, false)}</View>
                          )}
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.playerRow}
                          onPress={() => { if (partida.player2_id) router.push(`/atleta/${partida.player2_id}` as Href); }}
                        >
                          {renderAvatar(partida.player2_foto, 36)}
                          <View style={styles.playerInfo}>
                            <Text style={styles.playerName} numberOfLines={1}>
                              {partida.player2_name}{partida.player2_seed ? ` (${partida.player2_seed})` : ""}
                            </Text>
                            <View style={styles.eloRow}>
                              <Ionicons name="person" size={11} color="#7D3CFF" />
                              <Text style={styles.eloText}>{Math.round(partida.player2_elo_real || 1000)}</Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      )}
                      {partida.modalidade === "duplas" && partida.jogador3_name ? (
                        <View style={[styles.playerRow, { marginTop: 2 }]}>
                          {renderAvatar(null, 36)}
                          <View style={styles.playerInfo}>
                            <Text style={styles.playerName} numberOfLines={1}>{partida.jogador3_name}</Text>
                            <View style={styles.eloRow}>
                              <Ionicons name="people" size={11} color="#7D3CFF" />
                              <Text style={styles.eloText}>{Math.round(partida.jogador3_elo || 1000)}</Text>
                            </View>
                          </View>
                        </View>
                      ) : (
                        partida.vencedor_id && partida.modalidade !== "duplas" ? (
                          <View style={[styles.scoreRow, { justifyContent: "flex-end" }]}>
                            <View style={styles.scoreBoxes}>{renderScorePlacares(partida, false)}</View>
                          </View>
                        ) : null
                      )}
                    </View>
                  ))}
                <View style={styles.spacer} />
              </ScrollView>
            ) : (
              <View style={styles.placeholderCard}>
                <Ionicons name="stats-chart-outline" size={48} color="#CCC" />
                <Text style={styles.placeholderText}>Resultados</Text>
                <Text style={styles.placeholderSubtext}>Nenhum resultado publicado ainda</Text>
              </View>
            )}
          </View>
        )}

        {abaSelecionada === "categorias" && (
          <View style={styles.tabContent}>
            {tournament.categorias_aceitas && tournament.categorias_aceitas.length > 0 ? (
              <View style={styles.categoriasGrid}>
                {tournament.categorias_aceitas.map((categoria: string, idx: number) => {
                  // Contar inscritos aprovados por categoria
                  const inscritosAprovados = inscritos.filter(
                    (i) => i.categoria === categoria && i.status === "aprovada"
                  ).length;
                  // Contar lista de espera
                  const naEspera = inscritos.filter(
                    (i) => i.categoria === categoria && i.status === "lista_espera"
                  ).length;
                  const maxVagasCat = tournament.max_inscritos_por_categoria;
                  const lotada = maxVagasCat && inscritosAprovados >= maxVagasCat;

                  // Inscrição do usuário nesta categoria
                  const minhaInscricaoNesta = inscritos.find(
                    (i) => i.categoria === categoria && i.jogador_id === user?.id
                  );
                  const usuarioInscritoNesta = !!minhaInscricaoNesta;
                  const usuarioNaEspera = minhaInscricaoNesta?.status === "lista_espera";
                  const prazoUsuario = minhaInscricaoNesta?.prazo_pagamento;
                  const posicaoUsuario = minhaInscricaoNesta?.posicao_espera;

                  // Formatar prazo
                  const formatarPrazo = (iso: string) => {
                    const d = new Date(iso);
                    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
                  };

                  return (
                    <TouchableOpacity 
                      key={idx} 
                      style={[styles.categoriaCard, Boolean(lotada) && { borderColor: '#FF9500', borderWidth: 1 }]}
                      onPress={() => {
                        setCategoriaSelecionadaModal(categoria);
                        setShowCategoriaInscritosModal(true);
                      }}
                    >
                      <View style={styles.categoriaHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.categoriaNome}>{formatarCategoria(categoria)}</Text>
                        </View>
                        {lotada && (
                          <View style={{ backgroundColor: '#FF9500', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '700' }}>LOTADA</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.categoriaInfo}>
                        <View style={styles.categoriaInfoRow}>
                          <Ionicons name="people-outline" size={14} color="#7D3CFF" />
                          <Text style={styles.categoriaInfoText}>
                            {inscritosAprovados} / {maxVagasCat || "--"} inscritos
                          </Text>
                        </View>

                        {naEspera > 0 && (
                          <View style={styles.categoriaInfoRow}>
                            <Ionicons name="time-outline" size={14} color="#FF9500" />
                            <Text style={[styles.categoriaInfoText, { color: '#FF9500' }]}>
                              {naEspera} na lista de espera
                            </Text>
                          </View>
                        )}

                        <View style={styles.categoriaInfoRow}>
                          <Ionicons name="game-controller-outline" size={14} color="#7D3CFF" />
                          <Text style={styles.categoriaInfoText}>
                            {tournament.config?.formatos_sets ? "Melhor de 3 sets" : "--"}
                          </Text>
                        </View>

                        <View style={styles.categoriaInfoRow}>
                          <Ionicons name="trophy-outline" size={14} color="#7D3CFF" />
                          <Text style={styles.categoriaInfoText}>
                            {tournament.config?.sistemas_disputa ? "Eliminatória" : "--"}
                          </Text>
                        </View>

                        <View style={styles.categoriaInfoRow}>
                          <Ionicons name="person-outline" size={14} color="#7D3CFF" />
                          <Text style={styles.categoriaInfoText}>
                            {categoria.includes("misto") ? "Misto" : categoria.includes("masculino") ? "Masculino" : "Feminino"}
                          </Text>
                        </View>

                        {/* Info do usuário: prazo de pagamento ou posição na espera */}
                        {usuarioInscritoNesta && !usuarioNaEspera && prazoUsuario && (
                          <View style={[styles.categoriaInfoRow, { marginTop: 4, backgroundColor: '#F0FFF4', borderRadius: 4, padding: 4 }]}>
                            <Ionicons name="calendar-outline" size={14} color="#34C759" />
                            <Text style={[styles.categoriaInfoText, { color: '#34C759', fontWeight: '600' }]}>
                              Pague até {formatarPrazo(prazoUsuario)}
                            </Text>
                          </View>
                        )}
                        {usuarioNaEspera && (
                          <View style={[styles.categoriaInfoRow, { marginTop: 4, backgroundColor: '#FFF8F0', borderRadius: 4, padding: 4 }]}>
                            <Ionicons name="hourglass-outline" size={14} color="#FF9500" />
                            <Text style={[styles.categoriaInfoText, { color: '#FF9500', fontWeight: '600' }]}>
                              Você está na espera{posicaoUsuario ? ` (º${posicaoUsuario})` : ""}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.categoriaTouchHint}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Ionicons name="chevron-forward" size={14} color="#999" />
                          <Text style={styles.categoriaTouchHintText}>Toque para ver mais</Text>
                        </View>
                        {usuarioInscritoNesta && !usuarioNaEspera && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Ionicons name="checkmark-circle" size={14} color="#34C759" />
                            <Text style={{ color: '#34C759', fontSize: 11, fontWeight: '600' }}>Inscrito</Text>
                          </View>
                        )}
                        {usuarioNaEspera && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Ionicons name="time" size={14} color="#FF9500" />
                            <Text style={{ color: '#FF9500', fontSize: 11, fontWeight: '600' }}>Na espera</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.placeholderCard}>
                <Ionicons name="list-outline" size={48} color="#CCC" />
                <Text style={styles.placeholderText}>Categorias</Text>
                <Text style={styles.placeholderSubtext}>Nenhuma categoria disponível</Text>
              </View>
            )}
            <View style={styles.spacer} />
          </View>
        )}
      </ScrollView>

      {/* Botão de Inscrição Fixo no Fundo */}
      <View style={styles.buttonContainer}>
        {tournament.inscricoes_abertas && (
          <TouchableOpacity
            style={styles.inscricaoButtonCTA}
            onPress={() => {
              setShowInscricaoModal(true);
              buscarDuplasExistentes();
            }}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.inscricaoButtonTextCTA}>Inscrever-se</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Modal: Inscritos da Categoria */}
      {/* MODAL: Inscritos por Categoria */}
      <Modal
        visible={showCategoriaInscritosModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoriaInscritosModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowCategoriaInscritosModal(false)}>
          <View style={styles.modalCategoriaOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.modalCategoriaContent}>
                {/* Header */}
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{formatarCategoria(categoriaSelecionadaModal)}</Text>
                  <TouchableOpacity onPress={() => setShowCategoriaInscritosModal(false)}>
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>

                {/* Lista de Inscritos */}
                <ScrollView style={styles.modalInscritosScroll}>
                  {(() => {
                    const inscritosCategoria = inscritos.filter((i) => i.categoria === categoriaSelecionadaModal);
                    const isDuplasCategoria = categoriaSelecionadaModal.includes('duplas');

                    // Para duplas: agrupar por parceria (mesma lógica da aba Inscritos)
                    let itensParaRenderizar: any[] = [];
                    if (isDuplasCategoria) {
                      const duplasMap = new Map<string, any>();
                      inscritosCategoria.forEach((inscrito: any) => {
                        if (inscrito.parceiro_id) {
                          const duplaKey = [inscrito.jogador_id, inscrito.parceiro_id].sort().join('_');
                          if (!duplasMap.has(duplaKey)) {
                            duplasMap.set(duplaKey, inscrito);
                          }
                        }
                      });
                      // Ordenar por média de ELO decrescente
                      itensParaRenderizar = Array.from(duplasMap.values()).sort((a: any, b: any) => {
                        const eloA = ((a.jogador?.elo_duplas || 0) + (a.parceiro?.elo_duplas || 0)) / 2;
                        const eloB = ((b.jogador?.elo_duplas || 0) + (b.parceiro?.elo_duplas || 0)) / 2;
                        return eloB - eloA;
                      });
                    } else {
                      // Simples: ordenar por ELO decrescente
                      itensParaRenderizar = [...inscritosCategoria].sort((a: any, b: any) => {
                        const eloA = a.jogador?.elo_rating || 0;
                        const eloB = b.jogador?.elo_rating || 0;
                        return eloB - eloA;
                      });
                    }

                    const totalItens = itensParaRenderizar.length;
                    const potencia = Math.ceil(Math.log2(totalItens || 1));
                    const chaveTamanho = Math.pow(2, potencia);
                    const numSeeds = Math.ceil(chaveTamanho * 0.25);

                    return itensParaRenderizar.map((inscrito: any, idx: number) => {
                      const isSeed = idx < numSeeds;
                      const isDupla = isDuplasCategoria;
                      const jogador1 = inscrito.jogador;
                      const jogador2 = inscrito.parceiro;
                      const eloJogador = jogador1?.elo_duplas || jogador1?.elo_rating || 0;
                      const eloParceiro = jogador2?.elo_duplas || jogador2?.elo_rating || 0;
                      const mediaElo = isDupla ? Math.round((eloJogador + eloParceiro) / 2) : 0;

                      if (isDupla) {
                        // DUPLAS: card no mesmo visual da aba Inscritos
                        return (
                          <View key={inscrito.id || idx} style={{ backgroundColor: '#F5F3FF', borderColor: '#E8E0FF', borderWidth: 1, borderRadius: 8, marginBottom: 12, overflow: 'hidden' }}>
                            {/* Jogador 1 */}
                            <TouchableOpacity
                              style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E8E0FF' }}
                              onPress={() => { if (jogador1?.id) { setShowCategoriaInscritosModal(false); router.push(`/atleta/${jogador1.id}` as Href); } }}
                            >
                              <View style={[styles.fotoPerfil, { width: 25, height: 25, marginRight: 10 }]}>
                                {renderAvatar(jogador1?.foto_url, 25)}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }} numberOfLines={1}>
                                  {truncateName(jogador1?.nome)}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                  <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                                  <Text style={{ fontSize: 10, color: '#666' }}>
                                    {eloJogador} pts - {jogador1?.estado || ''}
                                  </Text>
                                </View>
                              </View>
                            </TouchableOpacity>

                            {/* Jogador 2 (Parceiro) */}
                            <TouchableOpacity
                              style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E8E0FF' }}
                              onPress={() => { if (jogador2?.id) { setShowCategoriaInscritosModal(false); router.push(`/atleta/${jogador2.id}` as Href); } }}
                            >
                              <View style={[styles.fotoPerfil, { width: 25, height: 25, marginRight: 10 }]}>
                                {renderAvatar(jogador2?.foto_url, 25)}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }} numberOfLines={1}>
                                  {truncateName(jogador2?.nome || 'Parceiro')}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                  <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                                  <Text style={{ fontSize: 10, color: '#666' }}>
                                    {eloParceiro} pts - {jogador2?.estado || ''}
                                  </Text>
                                </View>
                              </View>
                            </TouchableOpacity>

                            {/* Rodapé: Categoria + Média ELO + Seed */}
                            <View style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FAFAFA', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={{ fontSize: 11, fontWeight: '600', color: '#7D3CFF', flex: 1 }} numberOfLines={1}>
                                {formatarCategoria(inscrito.categoria)}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 16 }}>
                                <Ionicons name="people" size={12} color="#7D3CFF" style={{ marginRight: 4 }} />
                                <Text style={{ fontSize: 10, color: '#666' }}>{mediaElo} pts</Text>
                              </View>
                              {isSeed && (
                                <View style={{ marginLeft: 12 }}>
                                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#7D3CFF', justifyContent: 'center', alignItems: 'center' }}>
                                    <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>{idx + 1}</Text>
                                  </View>
                                </View>
                              )}
                            </View>
                          </View>
                        );
                      }

                      // SIMPLES: card original
                      const nomeJogador = truncateName(jogador1?.nome);
                      const estadoJogador = jogador1?.estado || '';
                      const eloSimples = jogador1?.elo_rating || 0;
                      return (
                        <TouchableOpacity
                          key={inscrito.id || idx}
                          style={[styles.inscritoModalCard, { position: 'relative' }]}
                          onPress={() => { if (jogador1?.id) { setShowCategoriaInscritosModal(false); router.push(`/atleta/${jogador1.id}` as Href); } }}
                          activeOpacity={0.7}
                        >
                          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            {renderAvatar(jogador1?.foto_url, 40)}
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.inscritoModalNome, { fontSize: 14, marginBottom: 4 }]} numberOfLines={1}>
                                {nomeJogador}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <Ionicons name="person" size={12} color="#666" />
                                <Text style={[styles.inscritoModalElo, { fontSize: 12, color: '#555' }]}>
                                  {eloSimples} pts{estadoJogador ? ` - ${estadoJogador}` : ''}
                                </Text>
                              </View>
                            </View>
                          </View>
                          {isSeed && (
                            <View style={[styles.seedBadge, { position: 'absolute', top: 12, right: 12 }]}>
                              <Text style={styles.seedBadgeText}>{idx + 1}</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#666",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    gap: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  errorText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  fotoContainer: {
    width: "100%",
  },
  torneioFoto: {
    width: "100%",
    height: 200,
    backgroundColor: "#F8F9FA",
  },
  torneioFotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  abasContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  abasContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  abaButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  abaButtonActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  abaText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  abaTextActive: {
    color: "#7D3CFF",
  },
  tabContent: {
    padding: 16,
    gap: 16,
  },
  headerInfo: {
    gap: 8,
  },
  torneioTitulo: {
    fontSize: 24,
    fontWeight: "800",
    color: "#333",
  },
  descricaoLongaCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  descricaoLongaText: {
    fontSize: 15,
    color: "#666",
    lineHeight: 24,
  },
  infoCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  infoContent: {
    flex: 1,
    gap: 4,
  },
  infoLabel: {
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
  },
  infoText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  dividerResultados: {
    height: 1,
    backgroundColor: "#E8E8F0",
    marginVertical: -4,
  },
  modalidadesCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  modalidadesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalidadesTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  modalidadesCount: {
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  categoriasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaSmallCard: {
    flex: 1,
    minWidth: "30%",
    backgroundColor: "#FFF",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    minHeight: 70,
  },
  categoriaSmallText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666",
    textAlign: "center",
    lineHeight: 13,
  },
  precoModalidadesCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  precoModalidadesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  precoModalidadesTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
  },
  precoModalidadesGrid: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  precoModalidadeItem: {
    flex: 1,
    minWidth: 100,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 8,
    alignItems: "center",
    gap: 5,
  },
  precoModalidadeLabel: {
    fontSize: 11,
    color: "#999",
    fontWeight: "600",
  },
  precoModalidadeValor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  priceCard: {
    backgroundColor: "#F5F0FF",
    borderRadius: 12,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: "#7D3CFF",
  },
  priceLabel: {
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
  },
  priceValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  descricaoCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  descricaoTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  descricaoText: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
  placeholderCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 12,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#999",
  },
  placeholderSubtext: {
    fontSize: 13,
    color: "#CCC",
  },
  spacer: {
    height: 20,
  },
  buttonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 20,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  inscricaoButtonCTA: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    borderRadius: 12,
    paddingVertical: 16,
  },
  inscricaoButtonTextCTA: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  inscritoBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E8F5E9",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#34C759",
  },
  inscritoBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#34C759",
  },
  inscritosGrid: {
    flexDirection: "column",
    paddingHorizontal: 0,
    marginTop: 0,
  },
  inscritoCard: {
    width: "100%",
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#E8E0FF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    marginHorizontal: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fotoPerfil: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    marginRight: 0,
  },
  fotoPerfilImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  fotoPerfilPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: "#F0F0F0",
    justifyContent: "center",
    alignItems: "center",
  },
  inscritoNome: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1A1A1A",
    flex: 1,
  },
  inscritoCategoria: {
    fontSize: 9,
    fontWeight: "600",
    color: "#7D3CFF",
    textAlign: "center",
  },
  inscritoCidade: {
    fontSize: 9,
    color: "#666",
    fontWeight: "500",
    textAlign: "center",
    marginVertical: 1,
  },
  inscritoEstado: {
    fontSize: 11,
    color: "#999",
    fontWeight: "500",
  },
  eloContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  eloText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7D3CFF",
  },

  // Modal de Acesso Negado
  accessDeniedOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  accessDeniedContent: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    gap: 20,
    width: "100%",
    maxWidth: 380,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  accessDeniedIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFF3E0",
    justifyContent: "center",
    alignItems: "center",
  },
  accessDeniedTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#333",
  },
  accessDeniedText: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
    lineHeight: 24,
  },
  pendingContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    width: "100%",
  },
  pendingText: {
    flex: 1,
    fontSize: 14,
    color: "#FF9500",
    lineHeight: 20,
  },
  solicitarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 10,
    width: "100%",
    shadowColor: "#7D3CFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  solicitarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
  },
  voltarButton: {
    paddingVertical: 12,
  },
  voltarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
    textAlign: "center",
  },
  // Modal de Solicitacao
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  solicitacaoOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  solicitacaoModal: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 28,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  solicitacaoHeader: {
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  solicitacaoTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#333",
  },
  solicitacaoSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
    textAlign: "center",
  },
  mensagemInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    minHeight: 100,
    marginBottom: 16,
  },
  // Modal de Inscrição
  inscricaoModal: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    maxHeight: "90%",
  },
  inscricaoTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  eloInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0EBFF",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  eloInfoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  inscricaoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  categoriasList: {
    maxHeight: 150,
    marginBottom: 16,
  },
  categoriaItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  categoriaItemSelected: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F0EBFF",
  },
  categoriaItemSugerida: {
    borderColor: "#FFB800",
    backgroundColor: "#FFF9E6",
  },
  categoriaItemText: {
    fontSize: 14,
    color: "#333",
  },
  categoriaItemTextSelected: {
    fontWeight: "600",
    color: "#7D3CFF",
  },
  sugeridaBadge: {
    backgroundColor: "#FFB800",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sugeridaBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFF",
  },
  tipoInscricaoContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  tipoInscricaoButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  tipoInscricaoButtonSelected: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F0EBFF",
  },
  tipoInscricaoText: {
    fontSize: 14,
    color: "#333",
  },
  tipoInscricaoTextSelected: {
    fontWeight: "600",
    color: "#7D3CFF",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 0,
  },
  modalButton: {
    flex: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#F0F0F0",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  enviarButton: {
    backgroundColor: "#7D3CFF",
  },
  enviarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  tamanhosCamisetaContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  tamanhoButton: {
    flex: 1,
    minWidth: "30%",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    backgroundColor: "#FFF",
    alignItems: "center",
  },
  tamanhoButtonSelected: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F0FF",
  },
  tamanhoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
  },
  tamanhoTextSelected: {
    color: "#7D3CFF",
  },
  parceirosContainer: {
    maxHeight: 150,
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  parceiroItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
    gap: 12,
  },
  parceiroItemSelected: {
    backgroundColor: "#F5F0FF",
  },
  parceiroAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
  },
  parceiroNome: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
  },
  parceiroNomeSelected: {
    fontWeight: "700",
    color: "#7D3CFF",
  },
  // Modal de Aviso de Nível
  avisoNivelModal: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
  },
  avisoHeader: {
    alignItems: "center",
    marginBottom: 16,
  },
  avisoTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FF9500",
    marginTop: 8,
  },
  avisoText: {
    fontSize: 15,
    color: "#333",
    lineHeight: 22,
    marginBottom: 16,
    textAlign: "center",
  },
  avisoInfoBox: {
    backgroundColor: "#FFF3E0",
    borderLeftWidth: 4,
    borderLeftColor: "#FF9500",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  avisoInfoText: {
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
  },
  avisoWarning: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
    marginBottom: 16,
    textAlign: "center",
  },
  boldText: {
    fontWeight: "700",
    color: "#FF9500",
  },
  justificativaLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },  noCategoriesText: {
    fontSize: 13,
    color: "#999",
    textAlign: "center",
    paddingVertical: 16,
  },
  justificativaInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    minHeight: 80,
    marginBottom: 16,
  },
  // Estilos para busca de parceiro com autocomplete
  searchParceiroContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: "#FFF",
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchParceiroInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: "#333",
  },
  clearSearchButton: {
    padding: 4,
  },
  parceiroSelecionadoContainer: {
    backgroundColor: "#F0E6FF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  parceiroSelecionadoContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  parceiroSelecionadoNome: {
    flex: 1,
    fontSize: 14,
    fontWeight: "bold",
    color: "#333",
    marginLeft: 8,
  },
  removerParceiroButton: {
    padding: 4,
  },
  sugestoesParceiroDropdown: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    backgroundColor: "#FFF",
    maxHeight: 250,
    marginBottom: 12,
    overflow: "hidden",
  },
  sugestoesParceiroList: {
    maxHeight: 250,
  },
  sugestaoParceiroItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sugestaoParceiroAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  sugestaoParceiroNome: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  sugestoesParceiroEmpty: {
    paddingVertical: 20,
    alignItems: "center",
  },
  sugestoesParceiroEmptyText: {
    fontSize: 14,
    color: "#999",
  },
  avisoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    borderRadius: 12,
    padding: 12,
    gap: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#FF9500",
  },
  subAbasContainer: {
    flexDirection: "row",
    gap: 24,
    marginBottom: 8,
    marginTop: -4,
    borderBottomWidth: 2,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 8,
    justifyContent: "center",
  },
  subAbaTextButton: {
    paddingVertical: 4,
    paddingHorizontal: 0,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  subAbaTextButtonActive: {
    borderBottomColor: "#7D3CFF",
  },
  subAbaText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#999",
  },
  subAbaTextActive: {
    color: "#7D3CFF",
  },
  duplaCard: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    gap: 12,
    width: "100%",
  },
  duplaCardContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    gap: 8,
    marginBottom: 12,
  },
  duplaJogadorColumn: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  duplaJogador: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  duplaJogadorNome: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
    maxWidth: 80,
  },
  duplaJogadorElo: {
    fontSize: 12,
    color: "#7D3CFF",
    fontWeight: "500",
  },
  duplaSeperador: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#DDD",
  },
  duplaInfo: {
    flex: 1,
    gap: 6,
    alignItems: "center",
  },
  duplaCategoria: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
  },
  duplaCidade: {
    fontSize: 11,
    color: "#999",
    textAlign: "center",
  },
  // NOVOS ESTILOS PARA DUPLA SUTIL
  duplaCardSutil: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 0,
    marginBottom: 8,
    gap: 8,
    width: "100%",
  },
  duplaLinhaContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  duplaLinhaContainer2: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 12,
    marginLeft: 0,
  },
  duplaJogadorRowCompacto: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  duplaJogadorInfo: {
    flex: 1,
    gap: 2,
  },
  duplaJogadorNomeCompacto: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  duplaJogadorEloCompacto: {
    fontSize: 12,
    color: "#999",
  },
  duplaCategoriaInfo: {
    alignItems: "flex-end",
    gap: 2,
  },
  duplaCategoriaNome: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  duplaMediaElo: {
    fontSize: 11,
    color: "#999",
  },
  categoriaCard: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    width: "100%",
  },
  categoriaHeader: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  categoriaNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  categoriaInfo: {
    gap: 10,
  },
  categoriaInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  categoriaInfoText: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
  },
  categoriaTouchHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    justifyContent: "center",
  },
  categoriaTouchHintText: {
    fontSize: 12,
    color: "#999",
    fontWeight: "500",
  },
  // ESTILOS PARA ABA DE CHAVES
  categoriaSelectorContainer: {
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
    paddingVertical: 8,
  },
  categoriaSelectorContent: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  categoriaSelectorButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F0F0F0",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  categoriaSelectorButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  categoriaSelectorText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#666",
  },
  categoriaSelectorTextActive: {
    color: "#FFF",
  },
  inscritoBadgeSmall: {
    backgroundColor: "#7D3CFF",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  inscritoBadgeSmallText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#FFF",
  },
  chavesCard: {
    backgroundColor: "#F5F3FF",
    borderColor: "#E8E0FF",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  chavesCardHeader: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  chavesCardIcon: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: "#EEE5FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  chavesCardTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 4,
  },
  chavesCardSubtitle: {
    fontSize: 12,
    color: "#999",
  },
  // ESTILOS PARA MODAL DE INSCRITOS POR CATEGORIA
  modalCategoriaOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalCategoriaContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: "90%",
    paddingTop: 0,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  modalInscritosScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 100,
  },
  inscritoModalCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#F9F9F9",
    borderRadius: 8,
    marginBottom: 8,
  },
  inscritoModalAvatar: {
    marginRight: 12,
  },
  inscritoModalInfo: {
    flex: 1,
    justifyContent: "center",
  },
  inscritoModalNome: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  inscritoModalElo: {
    fontSize: 11,
    color: "#555",
  },
  seedBadge: {
    backgroundColor: "#7D3CFF",
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  seedBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },

  agendaCard: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    marginBottom: 8,
    padding: 12,
    borderWidth: 2,
    borderColor: "#e3e3e3",
  },
  agendaHeader: {
    fontSize: 12,
    fontWeight: "600",
    color: "#757575",
    marginBottom: 8,
  },
  agendaPlayerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    flex: 1,
    minWidth: 0,
  },
  agendaPlayerInfo: {
    flex: 1,
    marginLeft: 8,
    minWidth: 0,
  },
  agendaPlayerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
  },
  agendaEloRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  agendaEloText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  agendaDivider: {
    height: 1,
    backgroundColor: "#E8E8F0",
    marginVertical: -4,
  },
  agendaDividerFooter: {
    height: 1,
    backgroundColor: "#E8E8F0",
    marginVertical: 8,
  },
  agendaFooter: {
    paddingVertical: 8,
    paddingHorizontal: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  agendaFooterText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#999999",
    textTransform: "capitalize",
  },
  matchCard: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    marginBottom: 8,
    padding: 12,
    borderWidth: 2,
    borderColor: "#e3e3e3",
  },
  matchHeader: {
    fontSize: 12,
    fontWeight: "600",
    color: "#757575",
    marginBottom: 8,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingVertical: 6,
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
  scoreBoxVencedorText: {
    color: "#111827",
  },
  scoreBoxVencedorTiebreak: {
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
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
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
});
