// app/empresa/academia/torneio/[id]/montar-chave-manual.tsx
// Tela de montagem MANUAL de chave de torneio
// Suporta: eliminatório simples e formato de grupos (round-robin)
// Salva na tabela partidas_torneio com os mesmos campos do gerador automático

import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";
import { gerarChavasAdaptativo } from "../../../../../utils/gerador-chaves-manual-utils";

// ============================================================================
// TIPOS
// ============================================================================
type TabType = "eliminatorio" | "grupos";

interface Inscrito {
  id: string; // jogador_id da inscrição
  name: string;
  elo: number;
  foto_url?: string | null;
  tipo_inscricao: string; // 'simples' | 'duplas' | 'ambos'
  parceiro_id?: string | null;
  parceiro_name?: string | null;
  categoria: string;
}

interface PosicaoChave {
  posicao: number; // 1-indexed
  inscrito: Inscrito | null;
}

interface Grupo {
  nome: string; // 'A', 'B', 'C'...
  inscritos: Inscrito[];
}

// ============================================================================
// FUNÇÕES AUXILIARES
// ============================================================================
const MAPA_SEEDS: Record<number, number[]> = {
  8: [1, 8],
  16: [1, 16, 5, 12],
  32: [1, 32, 9, 24, 5, 28, 13, 20],
  64: [1, 64, 17, 48, 9, 56, 25, 40, 5, 60, 21, 44, 13, 52, 29, 36]
};
function normalizarCategoria(cat: string): string {
  return cat
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function formatarCategoria(cat: string): string {
  return cat
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// Gera todas as combinações round-robin de um grupo
function gerarPartidasRoundRobin(inscritos: Inscrito[]): Array<[Inscrito, Inscrito]> {
  const partidas: Array<[Inscrito, Inscrito]> = [];
  for (let i = 0; i < inscritos.length; i++) {
    for (let j = i + 1; j < inscritos.length; j++) {
      partidas.push([inscritos[i], inscritos[j]]);
    }
  }
  return partidas;
}

// Calcula o número de partidas de um eliminatório com N jogadores
function calcularFaseEliminatorio(totalJogadores: number): string {
  console.log("🔍 calcularFaseEliminatorio chamado com:", totalJogadores);
  
  let fase = "";
  if (totalJogadores <= 2) fase = "final";
  else if (totalJogadores <= 4) fase = "semis";
  else if (totalJogadores <= 8) fase = "quartas";
  else if (totalJogadores <= 16) fase = "oitavas";
  else if (totalJogadores <= 32) fase = "32avos";
  else if (totalJogadores <= 64) fase = "64avos";
  else fase = "128avos";
  
  console.log("✅ Fase calculada:", fase);
  return fase;
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
export default function MontarChaveManual() {
  const { id: torneioId } = useLocalSearchParams();

  const [loading, setLoading] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState<TabType>("eliminatorio");

  // Dados do torneio
  const [categorias, setCategorias] = useState<string[]>([]);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [modalidadeSelecionada, setModalidadeSelecionada] = useState<"simples" | "duplas">("simples");
  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [mostrarDropdownCat, setMostrarDropdownCat] = useState(false);

  // Eliminatório
  const [posicoes, setPosicoes] = useState<PosicaoChave[]>([]);
  const [numPosicoes, setNumPosicoes] = useState(8);
  const [temCabecaDeChave, setTemCabecaDeChave] = useState(false);

  // Grupos
  const [grupos, setGrupos] = useState<Grupo[]>([{ nome: "A", inscritos: [] }]);
  const [inscritosDisponiveis, setInscritosDisponiveis] = useState<Inscrito[]>([]);

  // Modal de seleção de inscrito
  const [modalSelecionarAberto, setModalSelecionarAberto] = useState(false);
  const [posicaoParaAtribuir, setPosicaoParaAtribuir] = useState<number | null>(null);
  const [grupoParaAtribuir, setGrupoParaAtribuir] = useState<string | null>(null);

  // ============================================================================
  // CARREGAMENTO
  // ============================================================================
  useEffect(() => {
    carregarCategorias();
  }, [torneioId]);

  useEffect(() => {
    if (categoriaSelecionada) {
      carregarInscritos();
    }
  }, [categoriaSelecionada, modalidadeSelecionada]);

  useEffect(() => {
    // Reinicializar posições quando muda o número de posições
    const novasPosicoes: PosicaoChave[] = [];
    for (let i = 1; i <= numPosicoes; i++) {
      const existente = posicoes.find((p) => p.posicao === i);
      novasPosicoes.push({ posicao: i, inscrito: existente?.inscrito || null });
    }
    setPosicoes(novasPosicoes);
  }, [numPosicoes]);

  async function carregarCategorias() {
    try {
      const { data } = await supabase
        .from("torneios")
        .select("categorias_aceitas")
        .eq("id", torneioId as string)
        .single();
      if (data?.categorias_aceitas && data.categorias_aceitas.length > 0) {
        setCategorias(data.categorias_aceitas);
        setCategoriaSelecionada(data.categorias_aceitas[0]);
      }
    } catch (e) {
      console.error("Erro ao carregar categorias:", e);
    } finally {
      setCarregando(false);
    }
  }

  async function carregarInscritos() {
    try {
      setCarregando(true);

      // Buscar inscrições aprovadas da categoria
      const { data: inscricoesData } = await supabase
        .from("torneio_inscricoes")
        .select(
          `
          id,
          categoria,
          tipo_inscricao,
          elo_no_momento,
          parceiro_id,
          jogador:profiles!jogador_id(id, name, foto_url, elo_rating, elo_duplas),
          parceiro:profiles!parceiro_id(id, name, elo_rating, elo_duplas)
        `
        )
        .eq("torneio_id", torneioId as string)
        .eq("status", "aprovada")
        .order("elo_no_momento", { ascending: false });

      if (!inscricoesData) {
        setInscritos([]);
        return;
      }

      // Filtrar pela categoria selecionada (normalizado)
      const catNorm = normalizarCategoria(categoriaSelecionada);
      const filtrados = inscricoesData.filter(
        (i: any) => normalizarCategoria(i.categoria || "") === catNorm
      );

      // Filtrar por modalidade
      const porModalidade = filtrados.filter((i: any) => {
        if (modalidadeSelecionada === "simples") {
          return i.tipo_inscricao === "simples" || i.tipo_inscricao === "ambos";
        } else {
          return (i.tipo_inscricao === "duplas" || i.tipo_inscricao === "ambos") && i.parceiro_id;
        }
      });

      // Remover duplicatas (modo "ambos" cria 2 linhas)
      const vistos = new Set<string>();
      const inscritosFormatados: Inscrito[] = [];
      for (const i of porModalidade) {
        const jogador = Array.isArray(i.jogador) ? i.jogador[0] : i.jogador;
        const parceiro = Array.isArray(i.parceiro) ? i.parceiro[0] : (i.parceiro ?? null);
        if (!jogador) continue;
        const chave = modalidadeSelecionada === "duplas"
          ? [jogador.id, parceiro?.id].filter(Boolean).sort().join("-")
          : jogador.id;
        if (vistos.has(chave)) continue;
        vistos.add(chave);

        const elo = modalidadeSelecionada === "duplas"
          ? Math.round(((jogador.elo_duplas || 1000) + (parceiro?.elo_duplas || 1000)) / 2)
          : (jogador.elo_rating || 1000);

        inscritosFormatados.push({
          id: jogador.id,
          name: modalidadeSelecionada === "duplas" && parceiro
            ? `${jogador.name} / ${parceiro.name}`
            : jogador.name,
          elo,
          foto_url: jogador.foto_url,
          tipo_inscricao: i.tipo_inscricao,
          parceiro_id: parceiro?.id || null,
          parceiro_name: parceiro?.name || null,
          categoria: i.categoria,
        });
      }

      setInscritos(inscritosFormatados);

      // Calcular tamanho ideal da chave
      const totalInscritos = inscritosFormatados.length;
      let tamanhoIdeal = 8;
      if (totalInscritos > 32) tamanhoIdeal = 64;
      else if (totalInscritos > 16) tamanhoIdeal = 32;
      else if (totalInscritos > 8) tamanhoIdeal = 16;
      else if (totalInscritos > 4) tamanhoIdeal = 8;
      else if (totalInscritos > 2) tamanhoIdeal = 4;
      else tamanhoIdeal = 2;
      
      // Só atualiza se for um dos tamanhos suportados
      if ([4, 8, 16, 32, 64].includes(tamanhoIdeal)) {
        setNumPosicoes(tamanhoIdeal);
      }

      // Reinicializar posições e grupos com os novos inscritos
      const novasPosicoes: PosicaoChave[] = [];
      for (let i = 1; i <= (tamanhoIdeal >= 4 ? tamanhoIdeal : numPosicoes); i++) {
        novasPosicoes.push({ posicao: i, inscrito: null });
      }
      setPosicoes(novasPosicoes);
      setGrupos([{ nome: "A", inscritos: [] }]);
      setInscritosDisponiveis([...inscritosFormatados]);
    } catch (e) {
      console.error("Erro ao carregar inscritos:", e);
    } finally {
      setCarregando(false);
    }
  }

  // ============================================================================
  // ELIMINATÓRIO — ATRIBUIÇÃO DE POSIÇÕES
  // ============================================================================
  function abrirModalPosicao(posicao: number) {
    setPosicaoParaAtribuir(posicao);
    setGrupoParaAtribuir(null);
    setModalSelecionarAberto(true);
  }

  function atribuirInscritoPosicao(inscrito: Inscrito) {
    if (posicaoParaAtribuir === null) return;

    // Remover o inscrito de qualquer outra posição onde já esteja
    const novasPosicoes = posicoes.map((p) => {
      if (p.inscrito?.id === inscrito.id) return { ...p, inscrito: null };
      if (p.posicao === posicaoParaAtribuir) return { ...p, inscrito };
      return p;
    });
    setPosicoes(novasPosicoes);
    setModalSelecionarAberto(false);
    setPosicaoParaAtribuir(null);
  }

  function removerDaPosicao(posicao: number) {
    setPosicoes(posicoes.map((p) => (p.posicao === posicao ? { ...p, inscrito: null } : p)));
  }

  // ============================================================================
  // GRUPOS — GERENCIAMENTO
  // ============================================================================
  function adicionarGrupo() {
    const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const proximaLetra = letras[grupos.length] || `G${grupos.length + 1}`;
    setGrupos([...grupos, { nome: proximaLetra, inscritos: [] }]);
  }

  function removerGrupo(nomeGrupo: string) {
    const grupo = grupos.find((g) => g.nome === nomeGrupo);
    if (grupo) {
      // Devolver inscritos para disponíveis
      setInscritosDisponiveis([...inscritosDisponiveis, ...grupo.inscritos]);
    }
    setGrupos(grupos.filter((g) => g.nome !== nomeGrupo));
  }

  function abrirModalGrupo(nomeGrupo: string) {
    setGrupoParaAtribuir(nomeGrupo);
    setPosicaoParaAtribuir(null);
    setModalSelecionarAberto(true);
  }

  function atribuirInscritoGrupo(inscrito: Inscrito) {
    if (!grupoParaAtribuir) return;
    setGrupos(
      grupos.map((g) =>
        g.nome === grupoParaAtribuir
          ? { ...g, inscritos: [...g.inscritos, inscrito] }
          : g
      )
    );
    setInscritosDisponiveis(inscritosDisponiveis.filter((i) => i.id !== inscrito.id));
    setModalSelecionarAberto(false);
    setGrupoParaAtribuir(null);
  }

  function removerDoGrupo(nomeGrupo: string, inscritoId: string) {
    const grupo = grupos.find((g) => g.nome === nomeGrupo);
    const inscrito = grupo?.inscritos.find((i) => i.id === inscritoId);
    if (inscrito) {
      setInscritosDisponiveis([...inscritosDisponiveis, inscrito]);
    }
    setGrupos(
      grupos.map((g) =>
        g.nome === nomeGrupo
          ? { ...g, inscritos: g.inscritos.filter((i) => i.id !== inscritoId) }
          : g
      )
    );
  }

  // ============================================================================
  // SALVAR NO BANCO
  // ============================================================================
  async function salvarEliminatorio() {
    const posicoesCom = posicoes.filter((p) => p.inscrito !== null);
    if (posicoesCom.length < 2) {
      Alert.alert("Atenção", "Preencha pelo menos 2 posições para gerar a chave.");
      return;
    }

    Alert.alert(
      "Confirmar",
      `Gerar chave eliminatória com ${posicoesCom.length} jogadores?

Isso irá apagar as chaves existentes desta categoria.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Gerar",
          onPress: async () => {
            setLoading(true);
            try {
              // Apagar partidas existentes desta categoria
              await supabase
                .from("partidas_torneio")
                .delete()
                .eq("torneio_id", torneioId as string)
                .eq("categoria", categoriaSelecionada);

              // Salvar as posições como chave_tipo='manual'
              const posicoesPraSalvar: any[] = [];
              
              for (let i = 0; i < posicoes.length; i += 2) {
                const p1 = posicoes[i].inscrito;
                const p2 = posicoes[i + 1]?.inscrito;
                
                if (!p1 && !p2) continue;
                
                const player1Name = p1 ? p1.name.split(" / ")[0] : "Bye";
                const player2Name = p2 ? p2.name.split(" / ")[0] : "Bye";

                // Calcular seeds se habilitado
                let player1Seed = null;
                let player2Seed = null;
                
                if (temCabecaDeChave && MAPA_SEEDS[numPosicoes]) {
                  const pos1 = i + 1;
                  const pos2 = i + 2;
                  
                  const seedIndex1 = MAPA_SEEDS[numPosicoes].indexOf(pos1);
                  if (seedIndex1 !== -1) player1Seed = seedIndex1 + 1;
                  
                  const seedIndex2 = MAPA_SEEDS[numPosicoes].indexOf(pos2);
                  if (seedIndex2 !== -1) player2Seed = seedIndex2 + 1;
                }

                const partida: any = {
                  torneio_id: torneioId,
                  categoria: categoriaSelecionada,
                  chave_tipo: "manual",
                  tipo_partida: "input_manual",
                  fase: calcularFaseEliminatorio(numPosicoes),
                  posicao_chave: Math.floor(i / 2) + 1,
                  modalidade: modalidadeSelecionada,
                  publicado: false,
                  player1_id: p1?.id || null,
                  player1_name: player1Name,
                  player1_seed: player1Seed,
                  player2_id: p2?.id || null,
                  player2_name: player2Name,
                  player2_seed: player2Seed,
                  placar: null,
                  vencedor_id: null,
                  resultado_confirmado: false,
                  status: "pendente",
                };

                if (modalidadeSelecionada === "duplas") {
                  if (p1?.parceiro_id) {
                    partida.parceiro_id = p1.parceiro_id;
                    partida.parceiro_name = p1.parceiro_name;
                  }
                  if (p2?.parceiro_id) {
                    partida.jogador3_id = p2.parceiro_id;
                    partida.jogador3_name = p2.parceiro_name;
                  }
                }

                posicoesPraSalvar.push(partida);
              }

              if (posicoesPraSalvar.length === 0) {
                Alert.alert("Atenção", "Nenhuma partida foi criada. Verifique as posições.");
                return;
              }

              // Salvar as posições
              console.log("📝 Tentando inserir", posicoesPraSalvar.length, "partidas...");
              console.log("📋 Primeira partida:", posicoesPraSalvar[0]);
              
              const { error } = await supabase.from("partidas_torneio").insert(posicoesPraSalvar);
              if (error) {
                console.error("❌ ERRO AO INSERIR:", error);
                throw error;
              } else {
                console.log("✅ PARTIDAS INSERIDAS COM SUCESSO!");
              }

              console.log("🚀 Chamando gerador...");
              try {
                await gerarChavasAdaptativo(
                  torneioId as string,
                  categoriaSelecionada,
                  "manual",
                  new Date(),
                  new Date(),
                  new Date(),
                  60
                );
                console.log("✅ GERADOR EXECUTADO COM SUCESSO!");
              } catch (erroGerador: any) {
                console.error("❌ ERRO NO GERADOR:", erroGerador);
              }

              Alert.alert(
                "Sucesso!",
                `Estrutura salva! Agora o gerador vai criar as partidas de todas as fases.

Publique a chave em Gerenciar Chaves > Agendamento.`,
                [
                  {
                    text: "Ver Chaves",
                    onPress: () =>
                      router.push(
                        `/empresa/academia/torneio/${torneioId}/gerenciar-chaves` as any
                      ),
                  },
                  { text: "OK" },
                ]
              );
            } catch (e: any) {
              console.error("Erro ao salvar estrutura:", e);
              Alert.alert("Erro", e.message || "Não foi possível salvar a estrutura.");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }

  async function salvarGrupos() {
    const gruposComInscritos = grupos.filter((g) => g.inscritos.length >= 2);
    if (gruposComInscritos.length === 0) {
      Alert.alert("Atenção", "Adicione pelo menos 2 jogadores em um grupo.");
      return;
    }

    // Verificar se todos os inscritos foram alocados
    if (inscritosDisponiveis.length > 0) {
      Alert.alert(
        "Atenção",
        `${inscritosDisponiveis.length} inscrito(s) ainda não foram alocados em nenhum grupo. Deseja continuar mesmo assim?`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Continuar", onPress: () => executarSalvarGrupos(gruposComInscritos) },
        ]
      );
    } else {
      executarSalvarGrupos(gruposComInscritos);
    }
  }

  async function executarSalvarGrupos(gruposComInscritos: Grupo[]) {
    setLoading(true);
    try {
      // Apagar partidas existentes desta categoria
      await supabase
        .from("partidas_torneio")
        .delete()
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada);

      const todasPartidas: any[] = [];
      let posicaoGlobal = 1;

      // Salvar as posições dos grupos como chave_tipo='manual'
      for (const grupo of gruposComInscritos) {
        const pares = gerarPartidasRoundRobin(grupo.inscritos);
        // Usar 'preliminar' como fase para grupos (compatível com constraint)
        const faseGrupo = "preliminar"; // ✅ CORRETO: fase válida no banco

        for (const [p1, p2] of pares) {
          const player1Name = p1.name.split(" / ")[0];
          const player2Name = p2.name.split(" / ")[0];

          const partida: any = {
            torneio_id: torneioId,
            categoria: categoriaSelecionada,
            chave_tipo: "manual",
            tipo_partida: "chave",
            fase: faseGrupo,
            posicao_chave: posicaoGlobal++,
            modalidade: modalidadeSelecionada,
            publicado: false,
            player1_id: p1.id,
            player1_name: player1Name,
            player2_id: p2.id,
            player2_name: player2Name,
            placar: null,
            vencedor_id: null,
            resultado_confirmado: false,
            status: "pendente",
          };

          if (modalidadeSelecionada === "duplas") {
            if (p1.parceiro_id) {
              partida.parceiro_id = p1.parceiro_id;
              partida.parceiro_name = p1.parceiro_name;
            }
            if (p2.parceiro_id) {
              partida.jogador3_id = p2.parceiro_id;
              partida.jogador3_name = p2.parceiro_name;
            }
          }

          todasPartidas.push(partida);
        }
      }

      const { error } = await supabase.from("partidas_torneio").insert(todasPartidas);
      if (error) throw error;

      console.log("✅ Partidas de grupos inseridas com sucesso!");

      // SALVAR CONFIGURAÇÃO EM torneio_chaves_config
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id;

      const configData = {
        torneio_id: torneioId,
        categoria: categoriaSelecionada,
        data_inicio: new Date().toISOString().split('T')[0],
        hora_inicio: "08:00:00",
        hora_termino: "20:00:00",
        intervalo_minutos: 60,
        metodo: "grupos",
        chaves_geradas: true,
        gerado_em: new Date().toISOString(),
        gerado_por: userId || null
      };

      const { error: configError } = await supabase
        .from("torneio_chaves_config")
        .upsert(configData, { onConflict: "torneio_id,categoria" });

      if (configError) {
        console.error("❌ Erro ao salvar configuração:", configError);
        throw configError;
      }

      console.log("✅ Configuração salva em torneio_chaves_config!");

      const totalPartidas = todasPartidas.length;
      const resumo = gruposComInscritos
        .map((g) => `Grupo ${g.nome}: ${g.inscritos.length} jogadores, ${gerarPartidasRoundRobin(g.inscritos).length} partidas`)
        .join("\n");

      Alert.alert(
        "Sucesso!",
        `Estrutura de grupos salva!\n\n${resumo}\n\nPublique a chave em Gerenciar Chaves.\n\nDepois de finalizar os grupos, clique em 'Gerar Finais' para criar as partidas finais.`,
        [
          {
            text: "Ver Chaves",
            onPress: () =>
              router.push(
                `/empresa/academia/torneio/${torneioId}/gerenciar-chaves` as any
              ),
          },
          { text: "OK" },
        ]
      );
    } catch (e: any) {
      console.error("Erro ao salvar grupos:", e);
      Alert.alert("Erro", e.message || "Não foi possível salvar os grupos.");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // GERAR FINAIS DOS GRUPOS
  // ============================================================================
  async function gerarFinaisDoGrupo() {
    setLoading(true);
    try {
      console.log("🏆 Iniciando geração de finais dos grupos...");

      // PASSO 1: Verificar se existem semifinais finalizadas
      const { data: semifinaisFinalizadas } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada)
        .eq("fase", "semis")
        .eq("status", "finalizada");

      let vencedores: any[] = [];

      if (semifinaisFinalizadas && semifinaisFinalizadas.length >= 2) {
        // ✅ Usar vencedores das semifinais — ordenar por posicao_chave para garantir ordem
        const semisOrdenadas = [...semifinaisFinalizadas].sort((a, b) => (a.posicao_chave || 0) - (b.posicao_chave || 0));
        console.log(`📊 Usando vencedores das ${semisOrdenadas.length} semifinais (ordenadas por posicao_chave)`);

        for (const semi of semisOrdenadas) {
          if (!semi.vencedor_id) continue;
          const isP1 = semi.vencedor_id === semi.player1_id;
          vencedores.push({
            id: semi.vencedor_id,
            name: isP1 ? semi.player1_name : semi.player2_name,
            parceiro_id: isP1 ? (semi.parceiro_id || null) : (semi.jogador3_id || null),
            parceiro_name: isP1 ? (semi.parceiro_name || null) : (semi.jogador3_name || null),
          });
        }

        if (vencedores.length < 2) {
          Alert.alert("Atenção", "Nem todas as semifinais foram finalizadas. Finalize as semis antes de gerar a final.");
          return;
        }
      } else {
        // Fallback: usar vencedores dos grupos (sem semifinais)
        console.log("📊 Sem semifinais — usando vencedores dos grupos");

        const { data: partidasGrupos, error: selectError } = await supabase
          .from("partidas_torneio")
          .select("*")
          .eq("torneio_id", torneioId as string)
          .eq("categoria", categoriaSelecionada)
          .eq("fase", "preliminar")
          .order("posicao_chave", { ascending: true });

        if (selectError) throw selectError;
        if (!partidasGrupos || partidasGrupos.length === 0) {
          Alert.alert("Atenção", "Nenhuma partida de grupos encontrada.");
          return;
        }

        const gruposPartidas: Record<string, any[]> = {};
        for (const partida of partidasGrupos) {
          const grupoIndex = Math.floor((partida.posicao_chave - 1) / 3);
          const nomesGrupos = ["A", "B", "C", "D", "E", "F"];
          const nomeGrupo = nomesGrupos[grupoIndex] || `G${grupoIndex + 1}`;
          if (!gruposPartidas[nomeGrupo]) gruposPartidas[nomeGrupo] = [];
          gruposPartidas[nomeGrupo].push(partida);
        }

        const vencedoresPorGrupo: Record<string, any> = {};
        for (const [nomeGrupo, partidas] of Object.entries(gruposPartidas)) {
          const jogadores: Record<string, any> = {};
          for (const partida of partidas) {
            if (partida.player1_id && partida.player1_name !== "Bye") {
              if (!jogadores[partida.player1_id]) {
                jogadores[partida.player1_id] = { id: partida.player1_id, name: partida.player1_name, parceiro_id: partida.parceiro_id || null, parceiro_name: partida.parceiro_name || null, vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0 };
              }
            }
            if (partida.player2_id && partida.player2_name !== "Bye") {
              if (!jogadores[partida.player2_id]) {
                jogadores[partida.player2_id] = { id: partida.player2_id, name: partida.player2_name, parceiro_id: partida.jogador3_id || null, parceiro_name: partida.jogador3_name || null, vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0 };
              }
            }
          }
          for (const partida of partidas) {
            if (partida.status === "finalizada" && partida.vencedor_id) {
              const vencedor = jogadores[partida.vencedor_id];
              const perdedorId = partida.player1_id === partida.vencedor_id ? partida.player2_id : partida.player1_id;
              const perdedor = jogadores[perdedorId];
              if (vencedor) vencedor.vitorias++;
              if (perdedor) perdedor.derrotas++;
            }
          }
          const ranking = Object.values(jogadores).sort((a: any, b: any) => b.vitorias - a.vitorias);
          vencedoresPorGrupo[nomeGrupo] = ranking[0];
        }

        vencedores = Object.values(vencedoresPorGrupo) as any[];
        if (vencedores.length < 2) {
          Alert.alert("Atenção", "Não há vencedores suficientes para criar as finais.");
          return;
        }
      }

      console.log(`\n🏆 Finalistas:`, vencedores.map(v => v.name));

      // Deletar finais antigas
      await supabase
        .from("partidas_torneio")
        .delete()
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada)
        .eq("fase", "final");

      // Criar partida final
      const final: any = {
        torneio_id: torneioId,
        categoria: categoriaSelecionada,
        fase: "final",
        tipo_partida: "chave",
        chave_tipo: null,
        modalidade: modalidadeSelecionada,
        posicao_chave: 1,
        player1_id: vencedores[0].id,
        player1_name: vencedores[0].name,
        player2_id: vencedores[1].id,
        player2_name: vencedores[1].name,
        placar: null,
        vencedor_id: null,
        status: "pendente",
        resultado_confirmado: false,
        publicado: false,
        data_hora: new Date().toISOString(),
      };

      // Adicionar parceiros para duplas
      if (modalidadeSelecionada === "duplas") {
        if (vencedores[0].parceiro_id) { final.parceiro_id = vencedores[0].parceiro_id; final.parceiro_name = vencedores[0].parceiro_name; }
        if (vencedores[1].parceiro_id) { final.jogador3_id = vencedores[1].parceiro_id; final.jogador3_name = vencedores[1].parceiro_name; }
      }

      const { error: insertError } = await supabase
        .from("partidas_torneio")
        .insert([final]);

      if (insertError) throw insertError;

      console.log("✅ Partida final criada com sucesso!");

      Alert.alert(
        "Sucesso!",
        `Final gerada!\n\n${vencedores[0].name} vs ${vencedores[1].name}\n\nPublique em Gerenciar Chaves.`,
        [
          {
            text: "Ver Chaves",
            onPress: () =>
              router.push(
                `/empresa/academia/torneio/${torneioId}/gerenciar-chaves` as any
              ),
          },
          { text: "OK" },
        ]
      );
    } catch (e: any) {
      console.error("❌ Erro ao gerar finais:", e);
      Alert.alert("Erro", e.message || "Não foi possível gerar as finais.");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // GERAR SEMIFINAIS DOS GRUPOS (1º A × 2º B  e  1º B × 2º A)
  // ============================================================================
  async function gerarSemifinaisDoGrupo() {
    setLoading(true);
    try {
      // PASSO 1: Buscar todas as partidas de grupos (preliminar)
      const { data: partidasGrupos, error: selectError } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada)
        .eq("fase", "preliminar")
        .order("posicao_chave", { ascending: true });

      if (selectError) throw selectError;
      if (!partidasGrupos || partidasGrupos.length === 0) {
        Alert.alert("Atenção", "Nenhuma partida de grupos encontrada. Salve os grupos primeiro.");
        return;
      }

      // PASSO 2: Agrupar partidas por grupo (mesmo algoritmo do gerarFinaisDoGrupo)
      const gruposPartidas: Record<string, any[]> = {};
      for (const partida of partidasGrupos) {
        const grupoIndex = Math.floor((partida.posicao_chave - 1) / 3);
        const nomesGrupos = ["A", "B", "C", "D", "E", "F"];
        const nomeGrupo = nomesGrupos[grupoIndex] || `G${grupoIndex + 1}`;
        if (!gruposPartidas[nomeGrupo]) gruposPartidas[nomeGrupo] = [];
        gruposPartidas[nomeGrupo].push(partida);
      }

      const nomesDosGrupos = Object.keys(gruposPartidas).sort();
      if (nomesDosGrupos.length < 2) {
        Alert.alert("Atenção", "São necessários pelo menos 2 grupos para gerar semifinais.");
        return;
      }

      // PASSO 3: Calcular ranking de cada grupo (top 2)
      const rankingPorGrupo: Record<string, any[]> = {};

      for (const [nomeGrupo, partidas] of Object.entries(gruposPartidas)) {
        const jogadores: Record<string, any> = {};

        for (const partida of partidas) {
          if (partida.player1_id && partida.player1_name !== "Bye") {
            if (!jogadores[partida.player1_id]) {
              jogadores[partida.player1_id] = {
                id: partida.player1_id,
                name: partida.player1_name,
                parceiro_id: partida.parceiro_id || null,
                parceiro_name: partida.parceiro_name || null,
                vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0,
              };
            }
          }
          if (partida.player2_id && partida.player2_name !== "Bye") {
            if (!jogadores[partida.player2_id]) {
              jogadores[partida.player2_id] = {
                id: partida.player2_id,
                name: partida.player2_name,
                parceiro_id: partida.jogador3_id || null,
                parceiro_name: partida.jogador3_name || null,
                vitorias: 0, derrotas: 0, gamesGanhos: 0, gamesPerdidos: 0,
              };
            }
          }
        }

        for (const partida of partidas) {
          if (partida.status === "finalizada" && partida.vencedor_id) {
            const vencedor = jogadores[partida.vencedor_id];
            const perdedorId = partida.player1_id === partida.vencedor_id
              ? partida.player2_id : partida.player1_id;
            const perdedor = jogadores[perdedorId];
            if (vencedor) vencedor.vitorias++;
            if (perdedor) perdedor.derrotas++;
            // Contar games — remove tie-break entre parênteses: "6-7 (0-7)" → "6-7"
            if (partida.placar) {
              const sets = partida.placar.split(",").map((s: string) => s.trim());
              for (const set of sets) {
                const setLimpo = set.replace(/\s*\(.*?\)/g, "").trim();
                const partes = setLimpo.split("-").map(Number);
                const g1 = partes[0] || 0;
                const g2 = partes[1] || 0;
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

        // Mapa de confrontos diretos: headToHead[idA][idB] = true se A venceu B
        const headToHead: Record<string, Record<string, boolean>> = {};
        for (const partida of partidas) {
          if (partida.status === "finalizada" && partida.vencedor_id) {
            const perdedorId = partida.player1_id === partida.vencedor_id
              ? partida.player2_id : partida.player1_id;
            if (!headToHead[partida.vencedor_id]) headToHead[partida.vencedor_id] = {};
            headToHead[partida.vencedor_id][perdedorId] = true;
          }
        }

        const ranking = Object.values(jogadores).sort((a: any, b: any) => {
          // 1º critério: vitórias
          if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
          // 2º critério: saldo de games
          const saldoDiff = (b.gamesGanhos - b.gamesPerdidos) - (a.gamesGanhos - a.gamesPerdidos);
          if (saldoDiff !== 0) return saldoDiff;
          // 3º critério: confronto direto
          if (headToHead[a.id]?.[b.id]) return -1; // a venceu b → a fica antes
          if (headToHead[b.id]?.[a.id]) return 1;  // b venceu a → b fica antes
          return 0;
        });

        rankingPorGrupo[nomeGrupo] = ranking;
      }

      // PASSO 4: Montar semifinais cruzadas (cruza grupos em pares: A×B, C×D, ...)
      const semifinais: any[] = [];

      for (let i = 0; i < nomesDosGrupos.length - 1; i += 2) {
        const nomeA = nomesDosGrupos[i];
        const nomeB = nomesDosGrupos[i + 1];
        const rankA = rankingPorGrupo[nomeA];
        const rankB = rankingPorGrupo[nomeB];

        const primeiroA = rankA?.[0];
        const segundoA  = rankA?.[1];
        const primeiroB = rankB?.[0];
        const segundoB  = rankB?.[1];

        if (!primeiroA || !primeiroB) {
          Alert.alert("Atenção", `Não foi possível determinar os classificados do Grupo ${nomeA} ou ${nomeB}. Verifique se todas as partidas foram finalizadas.`);
          return;
        }
        if (!segundoA || !segundoB) {
          Alert.alert("Atenção", "Cada grupo precisa ter pelo menos 2 jogadores classificados para gerar semifinais.");
          return;
        }

        // Semifinal 1: 1º Grupo A × 2º Grupo B
        const semi1: any = {
          torneio_id: torneioId,
          categoria: categoriaSelecionada,
          fase: "semis",
          tipo_partida: "chave",
          chave_tipo: null,
          modalidade: modalidadeSelecionada,
          posicao_chave: semifinais.length + 1,
          player1_id: primeiroA.id,
          player1_name: primeiroA.name,
          player2_id: segundoB.id,
          player2_name: segundoB.name,
          placar: null, vencedor_id: null,
          status: "pendente", resultado_confirmado: false, publicado: false,
          data_hora: new Date().toISOString(),
        };
        if (modalidadeSelecionada === "duplas") {
          if (primeiroA.parceiro_id) { semi1.parceiro_id = primeiroA.parceiro_id; semi1.parceiro_name = primeiroA.parceiro_name; }
          if (segundoB.parceiro_id)  { semi1.jogador3_id = segundoB.parceiro_id;  semi1.jogador3_name = segundoB.parceiro_name; }
        }
        semifinais.push(semi1);

        // Semifinal 2: 1º Grupo B × 2º Grupo A
        const semi2: any = {
          torneio_id: torneioId,
          categoria: categoriaSelecionada,
          fase: "semis",
          tipo_partida: "chave",
          chave_tipo: null,
          modalidade: modalidadeSelecionada,
          posicao_chave: semifinais.length + 1,
          player1_id: primeiroB.id,
          player1_name: primeiroB.name,
          player2_id: segundoA.id,
          player2_name: segundoA.name,
          placar: null, vencedor_id: null,
          status: "pendente", resultado_confirmado: false, publicado: false,
          data_hora: new Date().toISOString(),
        };
        if (modalidadeSelecionada === "duplas") {
          if (primeiroB.parceiro_id) { semi2.parceiro_id = primeiroB.parceiro_id; semi2.parceiro_name = primeiroB.parceiro_name; }
          if (segundoA.parceiro_id)  { semi2.jogador3_id = segundoA.parceiro_id;  semi2.jogador3_name = segundoA.parceiro_name; }
        }
        semifinais.push(semi2);
      }

      // PASSO 5: Deletar semifinais antigas e inserir novas
      await supabase
        .from("partidas_torneio")
        .delete()
        .eq("torneio_id", torneioId as string)
        .eq("categoria", categoriaSelecionada)
        .eq("fase", "semis");

      const { error: insertError } = await supabase
        .from("partidas_torneio")
        .insert(semifinais);

      if (insertError) throw insertError;

      const resumo = semifinais.map((s, idx) =>
        `Semi ${idx + 1}: ${s.player1_name} × ${s.player2_name}`
      ).join("\n");

      Alert.alert(
        "Semifinais Geradas!",
        `${resumo}\n\nPublique em Gerenciar Chaves.`,
        [
          {
            text: "Ver Chaves",
            onPress: () =>
              router.push(`/empresa/academia/torneio/${torneioId}/gerenciar-chaves` as any),
          },
          { text: "OK" },
        ]
      );
    } catch (e: any) {
      console.error("❌ Erro ao gerar semifinais:", e);
      Alert.alert("Erro", e.message || "Não foi possível gerar as semifinais.");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // ============================================================================
  // ============================================================================
  // ============================================================================
  // INSCRITOS DISPONÍVEIS PARA SELEÇÃO NO MODAL
  // ============================================================================
  function getInscritosParaModal(): Inscrito[] {
    if (grupoParaAtribuir !== null) {
      // Para grupos: apenas os que ainda estão disponíveis
      return inscritosDisponiveis;
    }
    // Para eliminatório: todos os inscritos (exceto os já em posições)
    const emPosicoes = new Set(posicoes.map((p) => p.inscrito?.id).filter(Boolean));
    return inscritos.filter((i) => !emPosicoes.has(i.id));
  }

  // ============================================================================
  // RENDER — ABA ELIMINATÓRIO
  // ============================================================================
  function renderEliminatorio() {
    const inscritosNaChave = posicoes.filter((p) => p.inscrito !== null).length;
    const totalInscritos = inscritos.length;

    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {/* Informação do tamanho da chave */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tamanho da Chave</Text>
          <Text style={styles.sectionSubtitle}>
            {totalInscritos} inscrito(s) aprovado(s) nesta categoria
          </Text>
          <View style={{ backgroundColor: "#F0F0FF", padding: 12, borderRadius: 8, marginBottom: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#7D3CFF", textAlign: "center" }}>
              Chave de {numPosicoes}
            </Text>
            <Text style={{ fontSize: 12, color: "#6B7280", textAlign: "center", marginTop: 4 }}>
              Calculada automaticamente para {totalInscritos} inscritos
            </Text>
          </View>
          <Text style={styles.dica}>
            💡 Posições não preenchidas serão marcadas como "Bye"
          </Text>
          
          {/* Checkbox Cabeça de Chave */}
          <TouchableOpacity 
            style={{ flexDirection: "row", alignItems: "center", marginTop: 16, padding: 8, backgroundColor: "#F9FAFB", borderRadius: 8 }}
            onPress={() => setTemCabecaDeChave(!temCabecaDeChave)}
          >
            <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: temCabecaDeChave ? "#7D3CFF" : "#D1D5DB", backgroundColor: temCabecaDeChave ? "#7D3CFF" : "transparent", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
              {temCabecaDeChave && <Ionicons name="checkmark" size={16} color="#FFF" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#374151" }}>Tem cabeça de chave?</Text>
              <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                {temCabecaDeChave 
                  ? `Serão reservados ${Math.ceil(numPosicoes * 0.25)} lugares para os cabeças de chave.` 
                  : "As posições serão livres para qualquer jogador."}
              </Text>
              {temCabecaDeChave && (
                <Text style={{ fontSize: 11, color: "#7D3CFF", marginTop: 6, fontWeight: "500" }}>
                  🔵 As bolinhas roxas indicam as posições dos cabeças de chave (1, 2, 3...)
                </Text>
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Grade de posições */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Posições ({inscritosNaChave}/{numPosicoes} preenchidas)
          </Text>

          {/* Cabeçalho das colunas */}
          <View style={styles.chaveHeader}>
            <Text style={styles.chaveHeaderTexto}>Pos.</Text>
            <Text style={[styles.chaveHeaderTexto, { flex: 1 }]}>Jogador</Text>
            <Text style={styles.chaveHeaderTexto}>ELO</Text>
          </View>

          {/* Pares de posições */}
          {Array.from({ length: Math.ceil(posicoes.length / 2) }, (_, idx) => {
            const p1 = posicoes[idx * 2];
            const p2 = posicoes[idx * 2 + 1];
            return (
              <View key={idx} style={styles.parContainer}>
                <Text style={styles.parLabel}>Jogo {idx + 1}</Text>
                {[p1, p2].filter(Boolean).map((pos) => (
                  <TouchableOpacity
                    key={pos.posicao}
                    style={[
                      styles.posicaoRow,
                      pos.inscrito ? styles.posicaoPreenchida : styles.posicaoVazia,
                    ]}
                    onPress={() => abrirModalPosicao(pos.posicao)}
                  >
                    <View style={styles.posicaoNumero}>
                      <Text style={styles.posicaoNumeroTexto}>{pos.posicao}</Text>
                    </View>
                    {temCabecaDeChave && MAPA_SEEDS[numPosicoes]?.includes(pos.posicao) && (
                      <View style={{ position: "absolute", right: 2, top: 2, backgroundColor: "#7D3CFF", width: 20, height: 20, borderRadius: 10, justifyContent: "center", alignItems: "center", zIndex: 10, borderWidth: 2, borderColor: "#fff" }}>
                        <Text style={{ color: "#FFF", fontSize: 9, fontWeight: "bold" }}>
                          {MAPA_SEEDS[numPosicoes].indexOf(pos.posicao) + 1}
                        </Text>
                      </View>
                    )}
                    <View style={styles.posicaoInfo}>
                      {pos.inscrito ? (
                        <>
                          <Text style={styles.posicaoNome} numberOfLines={1}>
                            {pos.inscrito.name}
                          </Text>
                          {modalidadeSelecionada === "duplas" && pos.inscrito.parceiro_name && (
                            <Text style={styles.posicaoParceiro} numberOfLines={1}>
                              / {pos.inscrito.parceiro_name}
                            </Text>
                          )}
                        </>
                      ) : (
                        <Text style={styles.posicaoVaziaTexto}>Toque para selecionar</Text>
                      )}
                    </View>
                    {pos.inscrito && (
                      <View style={styles.posicaoElo}>
                        <Text style={styles.posicaoEloTexto}>{pos.inscrito.elo}</Text>
                      </View>
                    )}
                    {pos.inscrito ? (
                      <TouchableOpacity
                        style={styles.posicaoRemover}
                        onPress={() => removerDaPosicao(pos.posicao)}
                      >
                        <Ionicons name="close-circle" size={20} color="#EF4444" />
                      </TouchableOpacity>
                    ) : (
                      <Ionicons name="add-circle-outline" size={20} color="#7D3CFF" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            );
          })}
        </View>

        {/* Botão salvar */}
        <TouchableOpacity
          style={[styles.botaoSalvar, loading && styles.botaoDesabilitado]}
          onPress={salvarEliminatorio}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="save" size={20} color="white" />
              <Text style={styles.botaoSalvarTexto}>Salvar Chave Eliminatória</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  // ============================================================================
  // RENDER — ABA GRUPOS
  // ============================================================================
  function renderGrupos() {
    const totalAlocados = grupos.reduce((acc, g) => acc + g.inscritos.length, 0);
    const totalInscritos = inscritos.length;

    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {/* Resumo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Formato de Grupos (Round-Robin)</Text>
          <Text style={styles.sectionSubtitle}>
            {totalInscritos} inscrito(s) • {totalAlocados} alocado(s) • {inscritosDisponiveis.length} disponível(is)
          </Text>
          <Text style={styles.dica}>
            💡 Cada jogador do grupo enfrenta todos os outros. Os melhores de cada grupo avançam para a fase eliminatória.
          </Text>
        </View>

        {/* Inscritos disponíveis */}
        {inscritosDisponiveis.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Inscritos Disponíveis</Text>
            {inscritosDisponiveis.map((inscrito) => (
              <View key={inscrito.id} style={styles.inscritoDisponivel}>
                <View style={styles.inscritoAvatar}>
                  <Ionicons name="person" size={18} color="#7D3CFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inscritoNome} numberOfLines={1}>
                    {inscrito.name}
                  </Text>
                  <Text style={styles.inscritoElo}>ELO {inscrito.elo}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Grupos */}
        {grupos.map((grupo) => {
          const numPartidas = gerarPartidasRoundRobin(grupo.inscritos).length;
          return (
            <View key={grupo.nome} style={styles.grupoContainer}>
              <View style={styles.grupoHeader}>
                <View style={styles.grupoBadge}>
                  <Text style={styles.grupoBadgeTexto}>Grupo {grupo.nome}</Text>
                </View>
                <Text style={styles.grupoInfo}>
                  {grupo.inscritos.length} jogadores • {numPartidas} partidas
                </Text>
                <TouchableOpacity
                  style={styles.grupoRemoverBtn}
                  onPress={() => removerGrupo(grupo.nome)}
                >
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              </View>

              {/* Inscritos do grupo */}
              {grupo.inscritos.map((inscrito, idx) => (
                <View key={inscrito.id} style={styles.grupoInscritoRow}>
                  <View style={styles.grupoInscritoNumero}>
                    <Text style={styles.grupoInscritoNumeroTexto}>{idx + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.grupoInscritoNome} numberOfLines={1}>
                      {inscrito.name}
                    </Text>
                    <Text style={styles.grupoInscritoElo}>ELO {inscrito.elo}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => removerDoGrupo(grupo.nome, inscrito.id)}
                  >
                    <Ionicons name="close-circle" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}

              {/* Botão adicionar ao grupo */}
              <TouchableOpacity
                style={styles.grupoAdicionarBtn}
                onPress={() => abrirModalGrupo(grupo.nome)}
                disabled={inscritosDisponiveis.length === 0}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={18}
                  color={inscritosDisponiveis.length === 0 ? "#D1D5DB" : "#7D3CFF"}
                />
                <Text
                  style={[
                    styles.grupoAdicionarTexto,
                    inscritosDisponiveis.length === 0 && { color: "#D1D5DB" },
                  ]}
                >
                  Adicionar jogador
                </Text>
              </TouchableOpacity>

              {/* Preview das partidas do grupo */}
              {grupo.inscritos.length >= 2 && (
                <View style={styles.grupoPartidasPreview}>
                  <Text style={styles.grupoPartidasTitulo}>Partidas do grupo:</Text>
                  {gerarPartidasRoundRobin(grupo.inscritos).map(([p1, p2], idx) => (
                    <Text key={idx} style={styles.grupoPartidaTexto}>
                      {p1.name.split(" / ")[0]} vs {p2.name.split(" / ")[0]}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}

        {/* Botão adicionar grupo */}
        <TouchableOpacity style={styles.botaoAdicionarGrupo} onPress={adicionarGrupo}>
          <Ionicons name="add-circle-outline" size={20} color="#7D3CFF" />
          <Text style={styles.botaoAdicionarGrupoTexto}>Adicionar Grupo</Text>
        </TouchableOpacity>

        {/* Botão salvar */}
        <TouchableOpacity
          style={[styles.botaoSalvar, loading && styles.botaoDesabilitado]}
          onPress={salvarGrupos}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="save" size={20} color="white" />
              <Text style={styles.botaoSalvarTexto}>Salvar Chave de Grupos</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Botão gerar semifinais */}
        <TouchableOpacity
          style={[styles.botaoGerarSemifinais, loading && styles.botaoDesabilitado]}
          onPress={gerarSemifinaisDoGrupo}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="git-branch" size={20} color="white" />
              <Text style={styles.botaoGerarFinaisTexto}>Gerar Semifinais</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Botão gerar finais */}
        <TouchableOpacity
          style={[styles.botaoGerarFinais, loading && styles.botaoDesabilitado]}
          onPress={gerarFinaisDoGrupo}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="trophy" size={20} color="white" />
              <Text style={styles.botaoGerarFinaisTexto}>Gerar Finais</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  // ============================================================================
  // RENDER PRINCIPAL
  // ============================================================================
  if (carregando && categorias.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#7D3CFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Montar Chave Manual"
        subtitle="Posicione os jogadores manualmente"
        showBack={true}
      />

      {/* SELETOR DE CATEGORIA */}
      <View style={styles.categoriaBar}>
        <TouchableOpacity
          style={styles.categoriaSelector}
          onPress={() => setMostrarDropdownCat(!mostrarDropdownCat)}
        >
          <Ionicons name="list" size={16} color="#7D3CFF" />
          <Text style={styles.categoriaSelectorTexto} numberOfLines={1}>
            {formatarCategoria(categoriaSelecionada)}
          </Text>
          <Ionicons
            name={mostrarDropdownCat ? "chevron-up" : "chevron-down"}
            size={16}
            color="#7D3CFF"
          />
        </TouchableOpacity>

        {/* Toggle simples/duplas */}
        <View style={styles.modalidadeToggle}>
          <TouchableOpacity
            style={[
              styles.modalidadeBtn,
              modalidadeSelecionada === "simples" && styles.modalidadeBtnAtivo,
            ]}
            onPress={() => setModalidadeSelecionada("simples")}
          >
            <Text
              style={[
                styles.modalidadeBtnTexto,
                modalidadeSelecionada === "simples" && styles.modalidadeBtnTextoAtivo,
              ]}
            >
              Simples
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalidadeBtn,
              modalidadeSelecionada === "duplas" && styles.modalidadeBtnAtivo,
            ]}
            onPress={() => setModalidadeSelecionada("duplas")}
          >
            <Text
              style={[
                styles.modalidadeBtnTexto,
                modalidadeSelecionada === "duplas" && styles.modalidadeBtnTextoAtivo,
              ]}
            >
              Duplas
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Dropdown de categorias */}
      {mostrarDropdownCat && (
        <View style={styles.dropdown}>
          {categorias.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.dropdownItem,
                categoriaSelecionada === cat && styles.dropdownItemAtivo,
              ]}
              onPress={() => {
                setCategoriaSelecionada(cat);
                setMostrarDropdownCat(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemTexto,
                  categoriaSelecionada === cat && styles.dropdownItemTextoAtivo,
                ]}
              >
                {formatarCategoria(cat)}
              </Text>
              {categoriaSelecionada === cat && (
                <Ionicons name="checkmark" size={16} color="#7D3CFF" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ABAS */}
      <View style={styles.tabsContainer}>
        {(["eliminatorio", "grupos"] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, abaAtiva === tab && styles.tabActive]}
            onPress={() => setAbaAtiva(tab)}
          >
            <Ionicons
              name={tab === "eliminatorio" ? "git-branch" : "grid"}
              size={18}
              color={abaAtiva === tab ? "#7D3CFF" : "#9CA3AF"}
            />
            <Text style={[styles.tabText, abaAtiva === tab && styles.tabTextActive]}>
              {tab === "eliminatorio" ? "Eliminatório" : "Grupos"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Indicador de carregamento */}
      {carregando && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color="#7D3CFF" />
          <Text style={styles.loadingTexto}>Carregando inscritos...</Text>
        </View>
      )}

      {/* CONTEÚDO DAS ABAS */}
      {!carregando && abaAtiva === "eliminatorio" && renderEliminatorio()}
      {!carregando && abaAtiva === "grupos" && renderGrupos()}

      {/* MODAL DE SELEÇÃO DE INSCRITO */}
      <Modal
        visible={modalSelecionarAberto}
        transparent
        animationType="slide"
        onRequestClose={() => setModalSelecionarAberto(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>
                {grupoParaAtribuir
                  ? `Adicionar ao Grupo ${grupoParaAtribuir}`
                  : `Posição ${posicaoParaAtribuir}`}
              </Text>
              <TouchableOpacity onPress={() => setModalSelecionarAberto(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalLista}>
              {getInscritosParaModal().length === 0 ? (
                <View style={styles.modalVazio}>
                  <Ionicons name="people-outline" size={40} color="#D1D5DB" />
                  <Text style={styles.modalVazioTexto}>
                    Nenhum inscrito disponível
                  </Text>
                  <Text style={styles.modalVazioSubtexto}>
                    Todos os inscritos já foram alocados
                  </Text>
                </View>
              ) : (
                getInscritosParaModal().map((inscrito) => (
                  <TouchableOpacity
                    key={inscrito.id}
                    style={styles.modalInscritoItem}
                    onPress={() => {
                      if (grupoParaAtribuir !== null) {
                        atribuirInscritoGrupo(inscrito);
                      } else {
                        atribuirInscritoPosicao(inscrito);
                      }
                    }}
                  >
                    <View style={styles.modalInscritoAvatar}>
                      <Ionicons name="person" size={20} color="#7D3CFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalInscritoNome} numberOfLines={1}>
                        {inscrito.name}
                      </Text>
                      {modalidadeSelecionada === "duplas" && inscrito.parceiro_name && (
                        <Text style={styles.modalInscritoParceiro} numberOfLines={1}>
                          Parceiro: {inscrito.parceiro_name}
                        </Text>
                      )}
                    </View>
                    <View style={styles.modalInscritoElo}>
                      <Text style={styles.modalInscritoEloTexto}>{inscrito.elo}</Text>
                      <Text style={styles.modalInscritoEloLabel}>ELO</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ============================================================================
// ESTILOS
// ============================================================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  // Barra de categoria
  categoriaBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    gap: 8,
  },
  categoriaSelector: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F0FF",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  categoriaSelectorTexto: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  // Toggle modalidade
  modalidadeToggle: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    padding: 2,
  },
  modalidadeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  modalidadeBtnAtivo: {
    backgroundColor: "#7D3CFF",
  },
  modalidadeBtnTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  modalidadeBtnTextoAtivo: {
    color: "#fff",
  },
  // Dropdown
  dropdown: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    zIndex: 100,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  dropdownItemAtivo: {
    backgroundColor: "#F5F0FF",
  },
  dropdownItemTexto: {
    fontSize: 14,
    color: "#374151",
  },
  dropdownItemTextoAtivo: {
    color: "#7D3CFF",
    fontWeight: "600",
  },
  // Abas
  tabsContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: {
    borderBottomColor: "#7D3CFF",
  },
  tabText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#9CA3AF",
  },
  tabTextActive: {
    color: "#7D3CFF",
    fontWeight: "700",
  },
  // Conteúdo das abas
  abaContent: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 12,
  },
  dica: {
    fontSize: 12,
    color: "#6B7280",
    backgroundColor: "#F5F0FF",
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  // Botões de número de posições
  botoesNumero: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  botaoNumero: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  botaoNumeroAtivo: {
    backgroundColor: "#7D3CFF",
  },
  botaoNumeroTexto: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
  },
  botaoNumeroTextoAtivo: {
    color: "#fff",
  },
  // Cabeçalho da chave
  chaveHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 4,
  },
  chaveHeaderTexto: {
    fontSize: 11,
    fontWeight: "600",
    color: "#9CA3AF",
    textTransform: "uppercase",
    width: 36,
  },
  // Par de posições
  parContainer: {
    marginBottom: 12,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  parLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7D3CFF",
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  posicaoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  posicaoPreenchida: {
    backgroundColor: "#fff",
  },
  posicaoVazia: {
    backgroundColor: "#FAFAFA",
  },
  posicaoNumero: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F0FF",
    alignItems: "center",
    justifyContent: "center",
  },
  posicaoNumeroTexto: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  posicaoInfo: {
    flex: 1,
  },
  posicaoNome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  posicaoParceiro: {
    fontSize: 12,
    color: "#6B7280",
  },
  posicaoVaziaTexto: {
    fontSize: 13,
    color: "#9CA3AF",
    fontStyle: "italic",
  },
  posicaoElo: {
    backgroundColor: "#F3F4F6",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  posicaoEloTexto: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
  },
  posicaoRemover: {
    padding: 2,
  },
  // Grupos
  grupoContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  grupoHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F5F0FF",
    gap: 8,
  },
  grupoBadge: {
    backgroundColor: "#7D3CFF",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  grupoBadgeTexto: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },
  grupoInfo: {
    flex: 1,
    fontSize: 12,
    color: "#6B7280",
  },
  grupoRemoverBtn: {
    padding: 4,
  },
  grupoInscritoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 8,
  },
  grupoInscritoNumero: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  grupoInscritoNumeroTexto: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
  },
  grupoInscritoNome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  grupoInscritoElo: {
    fontSize: 12,
    color: "#6B7280",
  },
  grupoAdicionarBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  grupoAdicionarTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  grupoPartidasPreview: {
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  grupoPartidasTitulo: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  grupoPartidaTexto: {
    fontSize: 12,
    color: "#374151",
    paddingVertical: 2,
  },
  // Inscritos disponíveis
  inscritoDisponivel: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 10,
  },
  inscritoAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F5F0FF",
    alignItems: "center",
    justifyContent: "center",
  },
  inscritoNome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  inscritoElo: {
    fontSize: 12,
    color: "#6B7280",
  },
  // Botão adicionar grupo
  botaoAdicionarGrupo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    borderStyle: "dashed",
    gap: 8,
  },
  botaoAdicionarGrupoTexto: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  // Botão salvar
  botaoSalvar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
    marginBottom: 8,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  botaoSalvarTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  botaoGerarSemifinais: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6366F1",
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
    marginBottom: 8,
  },
  botaoGerarFinais: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F59E0B",
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
    marginBottom: 8,
  },
  botaoGerarFinaisTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  // Loading overlay
  loadingOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingTexto: {
    fontSize: 14,
    color: "#6B7280",
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "75%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalLista: {
    padding: 16,
  },
  modalVazio: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 8,
  },
  modalVazioTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  modalVazioSubtexto: {
    fontSize: 13,
    color: "#9CA3AF",
  },
  modalInscritoItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 12,
  },
  modalInscritoAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5F0FF",
    alignItems: "center",
    justifyContent: "center",
  },
  modalInscritoNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
  },
  modalInscritoParceiro: {
    fontSize: 12,
    color: "#6B7280",
  },
  modalInscritoElo: {
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalInscritoEloTexto: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalInscritoEloLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    textTransform: "uppercase",
  },
});
