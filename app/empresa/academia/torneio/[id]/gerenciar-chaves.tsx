// app/empresa/academia/torneio/[id]/gerenciar-chaves.tsx
// PÁGINA INTEGRADA: GERENCIAR CHAVES (3 Pilares em Abas)
// Versão Limpa: Sem erros de encoding

import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import BottomTabBar from "../../../../../components/BottomTabBar";
import DatePickerModal from "../../../../../components/DatePickerModal";
import { useAuth } from "../../../../../context/AuthContext";
import { supabase } from "../../../../../lib/supabase";
import { notifyTournamentBracketPublished } from "../../../../../lib/notifications";
import {
  carregarPartidas,
  carregarSlots,
} from "../../../../../utils/scheduler-db-integration";
import { gerarChavasAdaptativo } from "../../../../../utils/gerador-chaves-manual-utils";

const { width } = Dimensions.get("window");

type TabType = "planejamento" | "agendamento" | "cronograma";

interface HorarioDia {
  data: string;
  horaInicio: string;
  horaFim: string;
}

interface Categoria {
  nome: string;
  inscritos: number;
  duracao?: number;
}

interface Slot {
  id?: string;
  data: string;
  hora_inicio: string;
  hora_fim: string;
  quadra_numero: number;
  status: string;
  partida_id?: string;
}

export default function GerenciarChaves() {
  const { user } = useAuth();
  const { id: torneioId } = useLocalSearchParams();

  // Estados principais
  const [torneio, setTorneio] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<TabType>("planejamento");

  // Categorias
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string[]>([]);
  const [mostrarDropdownCategorias, setMostrarDropdownCategorias] = useState(false);
  const [marcarTodas, setMarcarTodas] = useState(false);

  // Configuracao de Recursos - Quadras
  const [numQuadras, setNumQuadras] = useState(1);
  const [mostrarSeletorQuadrasCustom, setMostrarSeletorQuadrasCustom] = useState(false);
  const [quadraCustom, setQuadraCustom] = useState("");

  // Datas - com modal picker
  const [dataInicio, setDataInicio] = useState(new Date());
  const [dataFim, setDataFim] = useState(new Date(new Date().getTime() + 3 * 24 * 60 * 60 * 1000));
  const [mostrarPickerDataInicio, setMostrarPickerDataInicio] = useState(false);
  const [mostrarPickerDataFim, setMostrarPickerDataFim] = useState(false);

  // Horarios por dia
  const [horariosPorDia, setHorariosPorDia] = useState<HorarioDia[]>([]);
  const [mostrarPickerHora, setMostrarPickerHora] = useState(false);
  const [pickerHoraIndex, setPickerHoraIndex] = useState(-1);
  const [pickerHoraType, setPickerHoraType] = useState<"inicio" | "fim">("inicio");
  const [horaTemp, setHoraTemp] = useState("08");
  const [minutoTemp, setMinutoTemp] = useState("00");

  // Slots e Scheduler
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsGerados, setSlotsGerados] = useState(0);

  // Timeline - Organizacao de Jogos
  const [categoriaSelecionadaPorSlot, setCategoriaSelecionadaPorSlot] = useState<Record<string, string>>({});
  const [jogoSelecionadoPorSlot, setJogoSelecionadoPorSlot] = useState<Record<string, string>>({});
  const [partidas, setPartidas] = useState<any[]>([]);
  const [loadingPartidas, setLoadingPartidas] = useState(false);
  const [mostrarModalSelecionarJogo, setMostrarModalSelecionarJogo] = useState(false);
  const [slotSelecionadoParaTroca, setSlotSelecionadoParaTroca] = useState<string>("");
  const [filtroCategoriasModal, setFiltroCategoriasModal] = useState<string>("todos");

  // Seletor de horário para slots do cronograma
  const [mostrarPickerHoraSlot, setMostrarPickerHoraSlot] = useState(false);
  const [slotSelecionadoParaEditar, setSlotSelecionadoParaEditar] = useState<string>("");
  const [horaTempSlot, setHoraTempSlot] = useState("08");
  const [minutoTempSlot, setMinutoTempSlot] = useState("00");

  // Agendamento - Categorias com chave pronta
  const [categoriasAgendamentoSelecionadas, setCategoriasAgendamentoSelecionadas] = useState<string[]>([]);

  // Criar novo slot manualmente
  const [mostrarModalCriarSlot, setMostrarModalCriarSlot] = useState(false);
  const [novoSlotData, setNovoSlotData] = useState("");
  const [novoSlotHoraInicio, setNovoSlotHoraInicio] = useState("08:00");
  const [novoSlotHoraFim, setNovoSlotHoraFim] = useState("09:00");
  const [novoSlotQuadra, setNovoSlotQuadra] = useState("1");

  // Editar resultado da partida (modal simples legado)
  const [mostrarModalEditarResultado, setMostrarModalEditarResultado] = useState(false);
  const [slotSelecionadoParaResultado, setSlotSelecionadoParaResultado] = useState<string>("");
  const [placarEditado, setPlacarEditado] = useState("");
  const [vencedorEditado, setVencedorEditado] = useState<string>("");

  // Modal completo de lançar resultado (organizador)
  const [mostrarModalLancarResultado, setMostrarModalLancarResultado] = useState(false);
  const [partidaParaResultado, setPartidaParaResultado] = useState<any>(null);
  const [gameFormatModal, setGameFormatModal] = useState<"melhor_de_1" | "melhor_de_3" | "match_tiebreak">("melhor_de_3");
  const [set1P1, setSet1P1] = useState("");
  const [set1P2, setSet1P2] = useState("");
  const [set1TbP1, setSet1TbP1] = useState("");
  const [set1TbP2, setSet1TbP2] = useState("");
  const [set2P1, setSet2P1] = useState("");
  const [set2P2, setSet2P2] = useState("");
  const [set2TbP1, setSet2TbP1] = useState("");
  const [set2TbP2, setSet2TbP2] = useState("");
  const [set3P1, setSet3P1] = useState("");
  const [set3P2, setSet3P2] = useState("");
  const [matchTbP1, setMatchTbP1] = useState("");
  const [matchTbP2, setMatchTbP2] = useState("");

  useEffect(() => {
    carregarDados();
  }, [torneioId]);

  useEffect(() => {
    if (abaAtiva === "agendamento" || abaAtiva === "cronograma") {
      carregarSlotsDoTorneio();
      carregarPartidasTimeline();
    }
  }, [abaAtiva]);

  // ============================================================================
  // FUNCOES DE CARREGAMENTO DE DADOS
  // ============================================================================

  async function carregarPartidasTimeline() {
    try {
      setLoadingPartidas(true);
      // Busca tanto tipo_partida='chave' quanto 'input_manual' (preliminares manuais)
      const { data, error } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .in("tipo_partida", ["chave", "input_manual"])
        .order("data_hora", { ascending: true });

      if (error) throw error;
      if (data) {
        setPartidas(data);
      }
    } catch (erro) {
      console.error("Erro ao carregar partidas:", erro);
    } finally {
      setLoadingPartidas(false);
    }
  }

  async function carregarSlotsDoTorneio() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("torneio_quadras_agenda")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .order("data", { ascending: true })
        .order("hora_inicio", { ascending: true });

      if (error) throw error;

      if (data) {
        setSlots(data);
        setSlotsGerados(data.length);
      }
    } catch (erro) {
      console.error("Erro ao carregar slots:", erro);
      Alert.alert("Erro", "Nao foi possivel carregar o cronograma.");
    } finally {
      setLoading(false);
    }
  }

  async function carregarDados() {
    try {
      const { data: torneioData } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", torneioId as string)
        .single();

      if (torneioData) {
        setTorneio(torneioData);
        const [anoInicio, mesInicio, diaInicio] = torneioData.data_inicio.split('-').map(Number);
        const dataInicioCorrigida = new Date(anoInicio, mesInicio - 1, diaInicio, 12, 0, 0);
        setDataInicio(dataInicioCorrigida);

        const [anoFim, mesFim, diaFim] = torneioData.data_fim.split('-').map(Number);
        const dataFimCorrigida = new Date(anoFim, mesFim - 1, diaFim, 12, 0, 0);
        setDataFim(dataFimCorrigida);
      }

      const { data: inscricoes } = await supabase
        .from("torneio_inscricoes")
        .select("categoria")
        .eq("torneio_id", torneioId as string);

      if (inscricoes) {
        const categoriasUnicas = [...new Set(inscricoes.map((i) => i.categoria))];
        const categoriasComInscritos = categoriasUnicas.map((cat) => ({
          nome: cat,
          inscritos: inscricoes.filter((i) => i.categoria === cat).length,
          duracao: 60,
        }));
        setCategorias(categoriasComInscritos);
      }
    } catch (erro) {
      console.error("Erro ao carregar dados:", erro);
    }
  }

  // ============================================================================
  // FUNCOES DE MANIPULACAO DE DADOS
  // ============================================================================

  function toggleCategoria(categoria: string) {
    if (categoriaSelecionada.includes(categoria)) {
      setCategoriaSelecionada(categoriaSelecionada.filter((c) => c !== categoria));
    } else {
      setCategoriaSelecionada([...categoriaSelecionada, categoria]);
    }
    setMarcarTodas(false);
  }

  function toggleMarcarTodas() {
    if (marcarTodas) {
      setCategoriaSelecionada([]);
    } else {
      setCategoriaSelecionada(categorias.map((c) => c.nome));
    }
    setMarcarTodas(!marcarTodas);
  }

  function atualizarDuracaoCategoria(categoria: string, duracao: number) {
    setCategorias(
      categorias.map((cat) =>
        cat.nome === categoria ? { ...cat, duracao } : cat
      )
    );
  }

  function formatarDataISO(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  function atualizarDatasFimGeraDias() {
    const dataInicioSemHora = new Date(dataInicio.getFullYear(), dataInicio.getMonth(), dataInicio.getDate());
    const dataFimSemHora = new Date(dataFim.getFullYear(), dataFim.getMonth(), dataFim.getDate());

    if (dataInicioSemHora > dataFimSemHora) {
      Alert.alert("Erro", "Data de inicio deve ser antes ou igual a data de fim");
      return;
    }

    const dias: HorarioDia[] = [];
    const dataAtual = new Date(dataInicioSemHora);

    // Gerar dias ate e incluindo a data final
    while (dataAtual <= dataFimSemHora) {
      const ano = dataAtual.getFullYear();
      const mes = String(dataAtual.getMonth() + 1).padStart(2, "0");
      const dia = String(dataAtual.getDate()).padStart(2, "0");
      const dataStr = `${ano}-${mes}-${dia}`;

      dias.push({
        data: dataStr,
        horaInicio: "08:00",
        horaFim: "22:00",
      });

      dataAtual.setDate(dataAtual.getDate() + 1);
    }

    setHorariosPorDia(dias);
  }

  function atualizarHorarioDia(index: number, tipo: "inicio" | "fim", hora: string, minuto: string) {
    const novoHorarios = [...horariosPorDia];
    const novaHora = `${hora}:${minuto}`;
    
    if (tipo === "inicio") {
      novoHorarios[index].horaInicio = novaHora;
    } else {
      novoHorarios[index].horaFim = novaHora;
    }
    setHorariosPorDia(novoHorarios);
  }

  function formatarData(date: Date): string {
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function formatarDataExibicao(data: string): string {
    const [ano, mes, dia] = data.split("-");
    const date = new Date(Number(ano), Number(mes) - 1, Number(dia), 12, 0, 0);
    const diaSemana = date.toLocaleDateString("pt-BR", { weekday: "long" });
    return `Dia ${dia}/${mes} (${diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1)})`;
  }

  function formatarNomeCategoria(categoria: string): string {
    return categoria
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  // ============================================================================
  // FUNCOES DE GERACAO DE SLOTS - CORRIGIDA (USANDO TORNEIO_QUADRAS_CONFIG)
  // ============================================================================

  async function gerarSlotsHandler() {
    if (categoriaSelecionada.length === 0) {
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
      return;
    }

    if (horariosPorDia.length === 0) {
      Alert.alert("Erro", "Configure os horarios dos dias");
      return;
    }

    setLoading(true);
    try {
      // Verificar se ja existe configuracao
      const { data: configExistente } = await supabase
        .from("torneio_quadras_config")
        .select("id")
        .eq("torneio_id", torneioId as string)
        .single();

      let configId: string;

      if (configExistente) {
        // Atualizar configuracao existente
        const { error: erroUpdate } = await supabase
          .from("torneio_quadras_config")
          .update({
            num_quadras: numQuadras,
            data_inicio: formatarDataISO(dataInicio),
            data_fim: formatarDataISO(dataFim),
            hora_inicio: horariosPorDia[0]?.horaInicio || "08:00",
            hora_fim: horariosPorDia[0]?.horaFim || "22:00",
            intervalo_minutos: 60,
          })
          .eq("torneio_id", torneioId as string);

        if (erroUpdate) throw erroUpdate;
        configId = configExistente.id;

        // Deletar slots antigos
        await supabase.from("torneio_quadras_agenda").delete().eq("torneio_id", torneioId as string);
      } else {
        // Criar nova configuracao
        const { data: novaConfig, error: erroInsert } = await supabase
          .from("torneio_quadras_config")
          .insert({
            torneio_id: torneioId,
            num_quadras: numQuadras,
            data_inicio: formatarDataISO(dataInicio),
            data_fim: formatarDataISO(dataFim),
            hora_inicio: horariosPorDia[0]?.horaInicio || "08:00",
            hora_fim: horariosPorDia[0]?.horaFim || "22:00",
            intervalo_minutos: 60,
          })
          .select("id")
          .single();

        if (erroInsert || !novaConfig) throw erroInsert;
        configId = novaConfig.id;
      }

      // Gerar slots respeitando duracao de cada categoria
      const novosSlotsData = gerarSlotsComDuracaoPorCategoria(
        horariosPorDia,
        numQuadras,
        categoriaSelecionada,
        categorias
      );

      const dadosParaInserir = novosSlotsData.map((slot: any) => ({
        torneio_id: torneioId,
        config_id: configId,
        data: slot.data,
        hora_inicio: slot.hora_inicio,
        hora_fim: slot.hora_fim,
        quadra_numero: slot.quadra_numero,
        status: "disponivel",
      }));

      const { error: erroInsertSlots } = await supabase
        .from("torneio_quadras_agenda")
        .insert(dadosParaInserir);

      if (erroInsertSlots) throw erroInsertSlots;

      setSlotsGerados(dadosParaInserir.length);

      const { data: slotsCarregados } = await supabase
        .from("torneio_quadras_agenda")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .order("data", { ascending: true });

      if (slotsCarregados) {
        setSlots(slotsCarregados);
      }

      Alert.alert(
        "Sucesso!",
        `${dadosParaInserir.length} slots gerados!\n\n${numQuadras} quadra(s)\n${categoriaSelecionada.length} categoria(s)`,
        [
          {
            text: "Proximo: Agendamento",
            onPress: () => setAbaAtiva("agendamento"),
          },
          { text: "OK", onPress: () => {} },
        ]
      );
    } catch (erro: any) {
      console.error("Erro ao gerar slots:", erro);
      Alert.alert("Erro", erro.message || "Erro ao gerar slots");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // FUNCOES DE AGENDAMENTO
  // ============================================================================

  async function distribuirAutomaticamente() {
    setLoading(true);
    try {
      console.log("=== INICIANDO DISTRIBUICAO AUTOMATICA ===");
      console.log("Torneio ID:", torneioId);

      const { data: todasPartidas, error: erroPartidas } = await supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .eq("tipo_partida", "chave")
        .order("fase", { ascending: true });

      console.log("Erro ao carregar partidas:", erroPartidas);
      console.log("Total de partidas encontradas:", todasPartidas?.length || 0);
      if (todasPartidas) {
        console.log("Partidas:", todasPartidas.map((p) => ({
          id: p.id,
          player1: p.player1_name,
          player2: p.player2_name,
          fase: p.fase,
          data_hora: p.data_hora,
        })));
      }

      if (!todasPartidas || todasPartidas.length === 0) {
        console.log("ERRO: Nenhuma partida encontrada");
        Alert.alert("Info", "Nenhuma partida disponivel para agendar!");
        setLoading(false);
        return;
      }

      const partidasReais = todasPartidas.filter(
        (p) =>
          p.player1_name !== "Bye" &&
          p.player2_name !== "Bye" &&
          p.status !== "finalizada" &&
          !p.data_hora  // já agendadas são ignoradas
      );

      console.log("Partidas pendentes (sem BYE, sem finalizadas, sem agendadas):", partidasReais.length);
      console.log("Partidas ignoradas:", todasPartidas.length - partidasReais.length);

      if (partidasReais.length === 0) {
        console.log("ERRO: Nenhuma partida real encontrada");
        Alert.alert("Info", "Nenhuma partida real disponivel para agendar.");
        setLoading(false);
        return;
      }

      const { data: todosSlots, error: erroSlots } = await supabase
        .from("torneio_quadras_agenda")
        .select("*")
        .eq("torneio_id", torneioId as string)
        .order("data", { ascending: true })
        .order("hora_inicio", { ascending: true });

      console.log("Erro ao carregar slots:", erroSlots);
      console.log("Total de slots encontrados:", todosSlots?.length || 0);
      if (todosSlots) {
        console.log("Slots:", todosSlots.map((s) => ({
          id: s.id,
          data: s.data,
          hora_inicio: s.hora_inicio,
          quadra_numero: s.quadra_numero,
          status: s.status,
          partida_id: s.partida_id,
        })));
      }

      if (!todosSlots || todosSlots.length === 0) {
        console.log("ERRO: Nenhum slot disponivel");
        Alert.alert("Erro", "Nenhum slot disponivel. Gere os slots primeiro!");
        setLoading(false);
        return;
      }

      const slotsDisponiveis = todosSlots.filter((s) => s.status !== "ocupado" && !s.partida_id);

      if (slotsDisponiveis.length < partidasReais.length) {
        const msg = "Nao ha slots suficientes. Slots livres: " + slotsDisponiveis.length + ", Partidas pendentes: " + partidasReais.length;
        console.log("ERRO:", msg);
        Alert.alert("Erro", msg);
        setLoading(false);
        return;
      }

      // Mapear ultimo horario que cada jogador jogou
      const ultimoHorarioJogador: Record<string, Date> = {};
      
      for (const partida of partidasReais) {
        if (partida.data_hora) {
          const dataHora = new Date(partida.data_hora);
          if (partida.player1_id) {
            if (!ultimoHorarioJogador[partida.player1_id] || dataHora > ultimoHorarioJogador[partida.player1_id]) {
              ultimoHorarioJogador[partida.player1_id] = dataHora;
            }
          }
          if (partida.player2_id) {
            if (!ultimoHorarioJogador[partida.player2_id] || dataHora > ultimoHorarioJogador[partida.player2_id]) {
              ultimoHorarioJogador[partida.player2_id] = dataHora;
            }
          }
        }
      }

      // Ordenar com logica de descanso
      const faseOrdem = ["32avos", "16avos", "oitavas", "quartas", "semis", "final"];
      const partidasOrdenadas = partidasReais.sort((a, b) => {
        const indexA = faseOrdem.indexOf(a.fase) !== -1 ? faseOrdem.indexOf(a.fase) : 999;
        const indexB = faseOrdem.indexOf(b.fase) !== -1 ? faseOrdem.indexOf(b.fase) : 999;
        
        // Prioridade 1: Fase (iniciais primeiro)
        if (indexA !== indexB) return indexA - indexB;
        
        // Prioridade 2: Partidas com confronto definido (ambos jogadores ja jogaram) vao pro final
        const aTemConfrontoDefinido = a.player1_id && a.player2_id && 
                                      ultimoHorarioJogador[a.player1_id] && 
                                      ultimoHorarioJogador[a.player2_id];
        const bTemConfrontoDefinido = b.player1_id && b.player2_id && 
                                      ultimoHorarioJogador[b.player1_id] && 
                                      ultimoHorarioJogador[b.player2_id];
        
        if (aTemConfrontoDefinido && !bTemConfrontoDefinido) return 1;
        if (!aTemConfrontoDefinido && bTemConfrontoDefinido) return -1;
        
        // Prioridade 3: Se mesma fase, ordenar por ID para consistencia
        return a.id.localeCompare(b.id);
      });

      console.log("Partidas ordenadas por fase:", partidasOrdenadas.map((p) => ({
        id: p.id,
        player1: p.player1_name,
        player2: p.player2_name,
        fase: p.fase,
      })));

      let agendadas = 0;
      let slotIndex = 0;

      for (const partida of partidasOrdenadas) {
        if (slotIndex >= slotsDisponiveis.length) {
          console.log("Aviso: Mais partidas que slots disponiveis");
          break;
        }

        const slot = slotsDisponiveis[slotIndex];
        // Converter para ISO 8601 corretamente
        // slot.data eh "2026-04-23", slot.hora_inicio eh "08:00:00"
        const [ano, mes, dia] = slot.data.split('-').map(Number);
        const [hora, minuto, segundo] = slot.hora_inicio.split(':').map(Number);
        // Usar UTC para evitar problemas de timezone
        const dataHora = new Date(Date.UTC(ano, mes - 1, dia, hora, minuto, segundo || 0)).toISOString();

        console.log(`Agendando partida ${agendadas + 1}:`, {
          partida_id: partida.id,
          player1: partida.player1_name,
          player2: partida.player2_name,
          slot_id: slot.id,
          data_hora: dataHora,
          quadra: slot.quadra_numero,
        });

        const { data: updatePartidaData, error: erroUpdatePartida } = await supabase
          .from("partidas_torneio")
          .update({
            data_hora: dataHora,
          })
          .eq("id", partida.id)
          .select();

        if (erroUpdatePartida) {
          console.error("ERRO ao atualizar partida:", erroUpdatePartida);
          throw new Error(`Falha ao atualizar partida ${partida.id}: ${erroUpdatePartida.message}`);
        } else {
          console.log("Partida atualizada com sucesso:", updatePartidaData);
        }

        const { data: updateSlotData, error: erroUpdateSlot } = await supabase
          .from("torneio_quadras_agenda")
          .update({ status: "ocupado", partida_id: partida.id })
          .eq("id", slot.id)
          .select();

        if (erroUpdateSlot) {
          console.error("ERRO ao atualizar slot:", erroUpdateSlot);
          throw new Error(`Falha ao atualizar slot ${slot.id}: ${erroUpdateSlot.message}`);
        } else {
          console.log("Slot atualizado com sucesso:", updateSlotData);
        }

        agendadas++;
        slotIndex++;
      }

      console.log("=== DISTRIBUICAO CONCLUIDA ===");
      console.log("Total de partidas agendadas:", agendadas);

      const msg = agendadas + " partida(s) agendada(s) automaticamente!";
      Alert.alert("Sucesso", msg);
      
      console.log("Recarregando dados...");
      await carregarPartidasTimeline();
      await carregarSlotsDoTorneio();
      console.log("Dados recarregados");
    } catch (erro) {
      console.error("Erro no auto-scheduler:", erro);
      Alert.alert("Erro", "Nao foi possivel agendar as partidas.");
    } finally {
      setLoading(false);
    }
  }

  async function publicarChave() {
    setLoading(true);
    try {
      // Atualizar todas as partidas do torneio para publicado = true
      const { error } = await supabase
        .from("partidas_torneio")
        .update({ publicado: true })
        .eq("torneio_id", torneioId as string)
        .eq("tipo_partida", "chave");

      if (error) {
        throw error;
      }

      // Recarregar todos os dados para atualizar a timeline
      await carregarPartidasTimeline();
      await carregarSlotsDoTorneio();

      // Notificar atletas inscritos sobre a divulgação da chave (fluxo 3)
      try {
        const { data: inscritosData } = await supabase
          .from("torneio_inscricoes")
          .select("jogador_id")
          .eq("torneio_id", torneioId as string)
          .eq("status", "aprovada");

        const { data: torneioData } = await supabase
          .from("torneios")
          .select("nome")
          .eq("id", torneioId as string)
          .single();

        if (inscritosData && torneioData) {
          const userIds = [...new Set(inscritosData.map((i: any) => i.jogador_id))] as string[];
          notifyTournamentBracketPublished(
            userIds,
            torneioData.nome,
            torneioId as string
          ).catch(console.error);
        }
      } catch (e) {
        console.warn("⚠️ Erro ao notificar atletas sobre chave:", e);
      }

      Alert.alert("Sucesso", "Chave atualizada e divulgada com sucesso!");
    } catch (erro) {
      console.error("Erro ao divulgar chave:", erro);
      Alert.alert("Erro", "Nao foi possivel divulgar a chave.");
    } finally {
      setLoading(false);
    }
  }

  async function gerarChavasHandler() {
    setLoading(true);
    try {
      for (const categoria of categoriaSelecionada) {
        try {
          console.log("🔍 DEBUG: Gerando chaves para categoria:", categoria);
          await gerarChavasAdaptativo(
            torneioId as string,
            categoria,
            "elo",
            dataInicio,
            horariosPorDia[0] ? new Date(`2000-01-01T${horariosPorDia[0].horaInicio}`) : new Date("2000-01-01T08:00"),
            horariosPorDia[0] ? new Date(`2000-01-01T${horariosPorDia[0].horaFim}`) : new Date("2000-01-01T20:00"),
            60
          );
        } catch (erro) {
          console.error(`Erro ao gerar chaves para ${categoria}:`, erro);
        }
      }

      Alert.alert(
        "Sucesso!",
        "Chaves geradas!"
      );
      carregarPartidasTimeline();
    } catch (erro: any) {
      Alert.alert("Erro", erro.message || "Erro ao gerar chaves");
    } finally {
      setLoading(false);
    }
  }

  async function trocarPosicaoJogo(slotId1: string, slotId2: string) {
    try {
      setLoading(true);

      const slot1 = slots.find((s) => s.id === slotId1);
      const slot2 = slots.find((s) => s.id === slotId2);

      if (!slot1 || !slot2) {
        Alert.alert("Erro", "Slots nao encontrados");
        return;
      }

      const partidaId1 = slot1.partida_id;
      const partidaId2 = slot2.partida_id;

      if (partidaId1) {
        await supabase
          .from("torneio_quadras_agenda")
          .update({ partida_id: partidaId2 || null })
          .eq("id", slotId1);
      }

      if (partidaId2) {
        await supabase
          .from("torneio_quadras_agenda")
          .update({ partida_id: partidaId1 || null })
          .eq("id", slotId2);
      }

      Alert.alert("Sucesso", "Posicoes trocadas!");
      carregarSlotsDoTorneio();
      carregarPartidasTimeline();
    } catch (erro) {
      console.error("Erro ao trocar posicao:", erro);
      Alert.alert("Erro", "Nao foi possivel trocar as posicoes.");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // FUNCOES AUXILIARES - TIME PICKER
  // ============================================================================

  function abrirTimePickerModal(index: number, tipo: "inicio" | "fim") {
    const horario = horariosPorDia[index];
    const horaAtual = tipo === "inicio" ? horario.horaInicio : horario.horaFim;
    const [h, m] = horaAtual.split(":").map(String);
    
    setPickerHoraIndex(index);
    setPickerHoraType(tipo);
    setHoraTemp(h);
    setMinutoTemp(m);
    setMostrarPickerHora(true);
  }

  function confirmarHora() {
    if (pickerHoraIndex >= 0) {
      atualizarHorarioDia(pickerHoraIndex, pickerHoraType, horaTemp, minutoTemp);
    }
    setMostrarPickerHora(false);
  }

  async function confirmarHoraSlot() {
    if (!slotSelecionadoParaEditar) {
      Alert.alert("Erro", "Nenhum slot selecionado");
      return;
    }

    try {
      setLoading(true);
      const novaHora = `${horaTempSlot}:${minutoTempSlot}:00`;

      // Atualizar o slot no banco
      const { error } = await supabase
        .from("torneio_quadras_agenda")
        .update({ hora_inicio: novaHora })
        .eq("id", slotSelecionadoParaEditar);

      if (error) throw error;

      // TRIGGER: Atualizar data_hora da partida com o novo horário
      const slotAtualizado = slots.find((s) => s.id === slotSelecionadoParaEditar);
      if (slotAtualizado?.partida_id) {
        // Construir a nova data_hora no formato ISO 8601
        const novaDataHora = `${slotAtualizado.data} ${novaHora}`;
        

        await supabase
          .from("partidas_torneio")
          .update({ 
            data_hora: novaDataHora,
            updated_at: new Date().toISOString() 
          })
          .eq("id", slotAtualizado.partida_id);
      }

      // Recarregar slots para atualizar UI
      await carregarSlotsDoTorneio();
      await carregarPartidasTimeline();

      Alert.alert("Sucesso", "Horario atualizado!");
      setMostrarPickerHoraSlot(false);
      setSlotSelecionadoParaEditar("");
    } catch (erro) {
      console.error("Erro ao atualizar horario:", erro);
      Alert.alert("Erro", "Nao foi possivel atualizar o horario");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // RENDERIZACAO DE ABAS
  // ============================================================================

    async function deletarPartidasPorCategoria(categoria: string) {
    Alert.alert(
      "Confirmar Exclusão",
      `Deletar todas as partidas de ${categoria}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Deletar",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              await supabase
                .from("partidas_torneio")
                .delete()
                .eq("torneio_id", torneioId as string)
                .eq("categoria", categoria)
                .eq("tipo_partida", "chave");

              await supabase
                .from("torneio_chaves_config")
                .delete()
                .eq("torneio_id", torneioId as string)
                .eq("categoria", categoria);

              Alert.alert("Sucesso", "Partidas deletadas!");
              carregarPartidasTimeline();
              carregarSlotsDoTorneio();
            } catch (erro: any) {
              Alert.alert("Erro", "Não foi possível deletar.");
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  }


  // Criar novo slot manualmente
  async function criarNovoSlot() {
    try {
      if (!novoSlotData || !novoSlotHoraInicio || !novoSlotHoraFim || !novoSlotQuadra) {
        Alert.alert("Erro", "Preencha todos os campos");
        return;
      }

      setLoading(true);

      // Buscar o config_id do torneio
      const { data: configData, error: configError } = await supabase
        .from("torneio_quadras_config")
        .select("id")
        .eq("torneio_id", torneioId as string)
        .single();

      if (configError || !configData) {
        Alert.alert("Erro", "Configuração de quadras não encontrada para este torneio");
        setLoading(false);
        return;
      }

      const { error } = await supabase
        .from("torneio_quadras_agenda")
        .insert([
          {
            torneio_id: torneioId as string,
            config_id: configData.id,
            data: novoSlotData,
            hora_inicio: novoSlotHoraInicio,
            hora_fim: novoSlotHoraFim,
            quadra_numero: parseInt(novoSlotQuadra),
            status: "disponivel",
            partida_id: null,
          },
        ]);

      if (error) throw error;

      Alert.alert("Sucesso", "Slot criado com sucesso!");
      setMostrarModalCriarSlot(false);
      setNovoSlotData("");
      setNovoSlotHoraInicio("08:00");
      setNovoSlotHoraFim("09:00");
      setNovoSlotQuadra("1");
      await carregarSlotsDoTorneio();
    } catch (erro) {
      console.error("Erro ao criar slot:", erro);
      Alert.alert("Erro", "Não foi possível criar o slot");
    } finally {
      setLoading(false);
    }
  }

  // Obter descrição melhorada do jogo
  function obterDescricaoJogo(partida: any): string {
    if (!partida) return "Selecione...";
    
    // Se tem ambos os jogadores, mostra nomes
    if (partida.player1_name && partida.player2_name && 
        partida.player1_name !== "Bye" && partida.player2_name !== "Bye") {
      return `${partida.fase} - ${partida.player1_name} vs ${partida.player2_name}`;
    }
    
    // Se não tem jogadores definidos, mostra fase + posição
    if (partida.fase && partida.posicao_chave) {
      return `${partida.fase} - Jogo ${partida.posicao_chave}`;
    }
    
    // Fallback
    return `${partida.fase || "Jogo"} - Aguardando adversários`;
  }

  // Salvar resultado da partida
  async function salvarResultadoPartida() {
    try {
      if (!slotSelecionadoParaResultado || !placarEditado || !vencedorEditado) {
        Alert.alert("Erro", "Preencha todos os campos");
        return;
      }

      setLoading(true);

      // Encontrar a partida para pegar o ID correto
      const slot = slots.find((s: any) => s.id === slotSelecionadoParaResultado);
      if (!slot || !slot.partida_id) {
        Alert.alert("Erro", "Partida não encontrada");
        return;
      }

      // Atualizar a partida com o resultado
      const { error } = await supabase
        .from("partidas_torneio")
        .update({
          placar: placarEditado,
          vencedor_id: vencedorEditado,
          status: "finalizada",
          resultado_confirmado: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", slot.partida_id);

      if (error) throw error;

      Alert.alert("Sucesso", "Resultado registrado!");
      setMostrarModalEditarResultado(false);
      setPlacarEditado("");
      setVencedorEditado("");
      setSlotSelecionadoParaResultado("");
      await carregarPartidasTimeline();
    } catch (erro) {
      console.error("Erro ao salvar resultado:", erro);
      Alert.alert("Erro", "Não foi possível salvar o resultado");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // FUNCAO: LANCAR RESULTADO PELO ORGANIZADOR (modal completo)
  // ============================================================================

  function abrirModalLancarResultado(partida: any) {
    setPartidaParaResultado(partida);
    setGameFormatModal("melhor_de_3");
    setSet1P1(""); setSet1P2(""); setSet1TbP1(""); setSet1TbP2("");
    setSet2P1(""); setSet2P2(""); setSet2TbP1(""); setSet2TbP2("");
    setSet3P1(""); setSet3P2("");
    setMatchTbP1(""); setMatchTbP2("");
    setMostrarModalLancarResultado(true);
  }

  function determinarVencedorModal(): string | null {
    if (!partidaParaResultado) return null;
    let p1Sets = 0, p2Sets = 0;

    if (gameFormatModal === "melhor_de_1") {
      if (parseInt(set1P1) > parseInt(set1P2)) return partidaParaResultado.player1_id;
      if (parseInt(set1P2) > parseInt(set1P1)) return partidaParaResultado.player2_id;
    } else if (gameFormatModal === "melhor_de_3") {
      if (parseInt(set1P1) > parseInt(set1P2)) p1Sets++; else p2Sets++;
      if (parseInt(set2P1) > parseInt(set2P2)) p1Sets++; else p2Sets++;
      if (set3P1 && set3P2) {
        if (parseInt(set3P1) > parseInt(set3P2)) p1Sets++; else p2Sets++;
      }
      if (p1Sets > p2Sets) return partidaParaResultado.player1_id;
      if (p2Sets > p1Sets) return partidaParaResultado.player2_id;
    } else if (gameFormatModal === "match_tiebreak") {
      if (parseInt(set1P1) > parseInt(set1P2)) p1Sets++; else p2Sets++;
      if (parseInt(set2P1) > parseInt(set2P2)) p1Sets++; else p2Sets++;
      if (p1Sets === 1 && p2Sets === 1) {
        if (parseInt(matchTbP1) > parseInt(matchTbP2)) return partidaParaResultado.player1_id;
        if (parseInt(matchTbP2) > parseInt(matchTbP1)) return partidaParaResultado.player2_id;
      } else {
        if (p1Sets > p2Sets) return partidaParaResultado.player1_id;
        if (p2Sets > p1Sets) return partidaParaResultado.player2_id;
      }
    }
    return null;
  }

  function montarPlacarModal(): string {
    let placar = "";
    if (gameFormatModal === "melhor_de_1") {
      placar = `${set1P1}-${set1P2}`;
      if (set1TbP1 && set1TbP2) placar += ` (${set1TbP1}-${set1TbP2})`;
    } else if (gameFormatModal === "melhor_de_3") {
      placar = `${set1P1}-${set1P2}`;
      if (set1TbP1 && set1TbP2) placar += ` (${set1TbP1}-${set1TbP2})`;
      placar += `, ${set2P1}-${set2P2}`;
      if (set2TbP1 && set2TbP2) placar += ` (${set2TbP1}-${set2TbP2})`;
      if (set3P1 && set3P2) placar += `, ${set3P1}-${set3P2}`;
    } else if (gameFormatModal === "match_tiebreak") {
      placar = `${set1P1}-${set1P2}`;
      if (set1TbP1 && set1TbP2) placar += ` (${set1TbP1}-${set1TbP2})`;
      placar += `, ${set2P1}-${set2P2}`;
      if (set2TbP1 && set2TbP2) placar += ` (${set2TbP1}-${set2TbP2})`;
      if (matchTbP1 && matchTbP2) placar += `, ${matchTbP1}-${matchTbP2}`;
    }
    return placar;
  }

  async function confirmarLancarResultado() {
    if (!partidaParaResultado) return;

    // Validar campos obrigatórios
    if (!set1P1 || !set1P2) {
      Alert.alert("Erro", "Preencha o placar do 1º set");
      return;
    }
    if ((gameFormatModal === "melhor_de_3" || gameFormatModal === "match_tiebreak") && (!set2P1 || !set2P2)) {
      Alert.alert("Erro", "Preencha o placar do 2º set");
      return;
    }

    const vencedorId = determinarVencedorModal();
    if (!vencedorId) {
      Alert.alert("Erro", "Não foi possível determinar o vencedor. Verifique o placar.");
      return;
    }

    const placarFinal = montarPlacarModal();
    const vencedorNome = vencedorId === partidaParaResultado.player1_id
      ? partidaParaResultado.player1_name
      : partidaParaResultado.player2_name;

    try {
      setLoading(true);

      // 1. Atualizar partidas_torneio
      const { error: erroPartida } = await supabase
        .from("partidas_torneio")
        .update({
          placar: placarFinal,
          vencedor_id: vencedorId,
          status: "finalizada",
          resultado_lancado_por: user?.id,
          resultado_confirmado: true,
          data_finalizacao: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", partidaParaResultado.id);

      if (erroPartida) throw erroPartida;

      // 2. Buscar nome do torneio para inserir em matches
      const { data: torneioData } = await supabase
        .from("torneios")
        .select("nome")
        .eq("id", torneioId as string)
        .single();

      // 3. Inserir em matches para aparecer no feed e calcular ELO
      const isDuplas = partidaParaResultado.modalidade === "duplas";
      const matchData = {
        player1_id: partidaParaResultado.player1_id,
        player1_name: partidaParaResultado.player1_name,
        player2_id: partidaParaResultado.player2_id,
        player2_name: partidaParaResultado.player2_name,
        score: placarFinal,
        winner_id: vencedorId,
        winner_name: vencedorNome,
        match_type: "torneio",
        tipo: "torneio",
        game_format: torneioData?.nome || "Torneio",
        status: "pending", // Insere como pending primeiro
        tournament_id: torneioId as string,
        match_date: new Date().toISOString(),
        date: new Date().toISOString(),
        modalidade: isDuplas ? "duplas" : "simples",
        tipo_jogo: isDuplas ? "duplas" : "simples",
        resultado_lancado_por: user?.id,
        // Parceiros para duplas
        parceiro_id: isDuplas ? (partidaParaResultado.parceiro_id || null) : null,
        parceiro_nome: isDuplas ? (partidaParaResultado.parceiro_name || null) : null,
        jogador3_id: isDuplas ? (partidaParaResultado.jogador3_id || null) : null,
        jogador3_nome: isDuplas ? (partidaParaResultado.jogador3_name || null) : null,
      };

      const { data: insertedMatch, error: erroMatch } = await supabase
        .from("matches")
        .insert(matchData)
        .select()
        .single();

      if (erroMatch) {
        console.error("Erro ao inserir em matches:", erroMatch);
      } else if (insertedMatch) {
        // 4. Atualiza para confirmed para disparar o trigger de ELO no banco
        const { error: erroUpdateMatch } = await supabase
          .from("matches")
          .update({ status: "confirmed" })
          .eq("id", insertedMatch.id);
          
        if (erroUpdateMatch) {
          console.error("Erro ao confirmar match para ELO:", erroUpdateMatch);
        }
      }

      // 4. Recarregar dados
      await carregarPartidasTimeline();
      await carregarSlotsDoTorneio();

      setMostrarModalLancarResultado(false);
      setPartidaParaResultado(null);

      Alert.alert(
        "Resultado Lançado!",
        `Vencedor: ${vencedorNome}\nPlacar: ${placarFinal}\n\n✅ Resultado salvo e enviado para o feed!`
      );
    } catch (erro: any) {
      console.error("Erro ao lançar resultado:", erro);
      Alert.alert("Erro", erro?.message || "Não foi possível salvar o resultado");
    } finally {
      setLoading(false);
    }
  }

function renderAbaPlanejamento() {
    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {/* 1. SELETOR DE CATEGORIAS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Categorias</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setMostrarDropdownCategorias(!mostrarDropdownCategorias)}
          >
            <Text style={styles.dropdownButtonText}>
              {marcarTodas ? "Todas as Categorias" : categoriaSelecionada.length > 0 ? `${categoriaSelecionada.length} selecionadas` : "Selecione categorias"}
            </Text>
            <Ionicons name={mostrarDropdownCategorias ? "chevron-up" : "chevron-down"} size={20} color="#7D3CFF" />
          </TouchableOpacity>

          {mostrarDropdownCategorias && (
            <View style={styles.dropdownContent}>
              <TouchableOpacity style={styles.dropdownItem} onPress={toggleMarcarTodas}>
                <View style={[styles.checkbox, marcarTodas && styles.checkboxChecked]}>
                  {marcarTodas && <Ionicons name="checkmark" size={14} color="white" />}
                </View>
                <Text style={styles.dropdownItemText}>Marcar Todas</Text>
              </TouchableOpacity>

              <View style={styles.dropdownDivisor} />

              {categorias.map((cat) => (
                <TouchableOpacity
                  key={cat.nome}
                  style={styles.dropdownItem}
                  onPress={() => toggleCategoria(cat.nome)}
                >
                  <View style={[styles.checkbox, categoriaSelecionada.includes(cat.nome) && styles.checkboxChecked]}>
                    {categoriaSelecionada.includes(cat.nome) && <Ionicons name="checkmark" size={14} color="white" />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropdownItemText}>{formatarNomeCategoria(cat.nome)}</Text>
                    <Text style={styles.dropdownItemSubtext}>{cat.inscritos} inscritos</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* 2. NUMERO DE QUADRAS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Número de quadras</Text>
          <View style={styles.quadrasButtonGroup}>
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <TouchableOpacity
                key={num}
                style={[styles.quadrasButton, numQuadras === num && styles.quadrasButtonActive]}
                onPress={() => setNumQuadras(num)}
              >
                <Text style={[styles.quadrasButtonText, numQuadras === num && styles.quadrasButtonTextActive]}>
                  {num}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.quadrasButton, numQuadras > 6 && styles.quadrasButtonActive]}
              onPress={() => setMostrarSeletorQuadrasCustom(!mostrarSeletorQuadrasCustom)}
            >
              <Text style={[styles.quadrasButtonText, numQuadras > 6 && styles.quadrasButtonTextActive]}>
                +
              </Text>
            </TouchableOpacity>
          </View>

          {mostrarSeletorQuadrasCustom && (
            <View style={styles.customQuadrasContainer}>
              <TextInput
                style={styles.customQuadrasInput}
                placeholder="Digite o numero de quadras"
                keyboardType="number-pad"
                value={quadraCustom}
                onChangeText={setQuadraCustom}
              />
              <TouchableOpacity
                style={styles.customQuadrasButton}
                onPress={() => {
                  const num = parseInt(quadraCustom);
                  if (num > 0) {
                    setNumQuadras(num);
                    setQuadraCustom("");
                    setMostrarSeletorQuadrasCustom(false);
                  }
                }}
              >
                <Text style={styles.customQuadrasButtonText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          )}
          {numQuadras > 6 && (
            <View style={{ marginTop: 12, padding: 12, backgroundColor: "#F0F0F0", borderRadius: 8, alignItems: "center" }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#7D3CFF" }}>{numQuadras} quadras selecionadas</Text>
            </View>
          )}
        </View>

        {/* 3. DURACAO DE JOGO POR CATEGORIA */}
        {categoriaSelecionada.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>3. Duração de jogo por categoria (em minutos)</Text>
            <View style={styles.duracaoTabelaContainer}>
              {categorias
                .filter((cat) => categoriaSelecionada.includes(cat.nome))
                .map((cat) => (
                  <View key={cat.nome} style={styles.duracaoTabelaRow}>
                    <Text style={styles.duracaoTabelaNome}>{formatarNomeCategoria(cat.nome)}</Text>
                    <View style={styles.duracaoTabelaBotoes}>
                      {[50, 60, 75, 90].map((min) => (
                        <TouchableOpacity
                          key={min}
                          style={[
                            styles.duracaoTabelaBotao,
                            (cat.duracao || 60) === min && styles.duracaoTabelaBotaoActive,
                          ]}
                          onPress={() => atualizarDuracaoCategoria(cat.nome, min)}
                        >
                          <Text
                            style={[
                              styles.duracaoTabelaBotaoText,
                              (cat.duracao || 60) === min && styles.duracaoTabelaBotaoTextActive,
                            ]}
                          >
                            {min}
                          </Text>
                        </TouchableOpacity>
                      ))}

                    </View>
                  </View>
                ))}
            </View>
          </View>
        )}

        {/* 4. ESCOLHA DE DATAS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Escolha das Datas</Text>
          <View style={styles.datasContainer}>
            <TouchableOpacity
              style={styles.dataButton}
              onPress={() => setMostrarPickerDataInicio(true)}
            >
              <Ionicons name="calendar" size={18} color="#7D3CFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.dataButtonLabel}>Data de início</Text>
                <Text style={styles.dataButtonValue}>{formatarData(dataInicio)}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dataButton}
              onPress={() => setMostrarPickerDataFim(true)}
            >
              <Ionicons name="calendar" size={18} color="#7D3CFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.dataButtonLabel}>Data fim</Text>
                <Text style={styles.dataButtonValue}>{formatarData(dataFim)}</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Gerar dias automaticamente */}
          <TouchableOpacity
            style={styles.botaoGerarDias}
            onPress={atualizarDatasFimGeraDias}
          >
            <Ionicons name="refresh" size={16} color="white" />
            <Text style={styles.botaoGerarDiasText}>Gerar dias</Text>
          </TouchableOpacity>

          {/* Editar horarios por dia */}
          {horariosPorDia.length > 0 && (
            <View style={styles.horariosDiasContainer}>
              <Text style={styles.horariosDiasTitle}>Editar Horarios por Dia</Text>
              {horariosPorDia.map((horario, index) => (
                <View key={horario.data} style={styles.horarioDiaCard}>
                  <Text style={styles.horarioDiaData}>{formatarDataExibicao(horario.data)}</Text>

                  <View style={styles.horarioDiaRow}>
                    <TouchableOpacity
                      style={styles.horarioDiaButton}
                      onPress={() => abrirTimePickerModal(index, "inicio")}
                    >
                      <Ionicons name="time" size={16} color="#7D3CFF" />
                      <Text style={styles.horarioDiaButtonText}>{horario.horaInicio}</Text>
                    </TouchableOpacity>

                    <Text style={styles.horarioDiaSeparador}>ate</Text>

                    <TouchableOpacity
                      style={styles.horarioDiaButton}
                      onPress={() => abrirTimePickerModal(index, "fim")}
                    >
                      <Ionicons name="time" size={16} color="#7D3CFF" />
                      <Text style={styles.horarioDiaButtonText}>{horario.horaFim}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 5. BOTOES DE ACAO - GERAR CHAVES */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>7. Gerar Chaves</Text>
          <View style={styles.botoesGeracaoContainer}>
            <TouchableOpacity
              style={[styles.botaoPrincipal, styles.botaoAutomatico, loading && styles.botaoPrincipalDisabled]}
              onPress={gerarChavasHandler}
              disabled={loading || categoriaSelecionada.length === 0}
            >
              <Ionicons name="shuffle" size={20} color="white" />
              <Text style={styles.botaoPrincipalText}>Automática</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.botaoPrincipal, styles.botaoManual, loading && styles.botaoPrincipalDisabled]}
              onPress={() => {
                if (categoriaSelecionada.length === 0) {
                  Alert.alert("Erro", "Selecione pelo menos uma categoria");
                  return;
                }
                router.push({
                  pathname: "/empresa/academia/torneio/[id]/montar-chave-manual",
                  params: { id: String(torneioId), categoria: categoriaSelecionada[0] },
                });
              }}
              disabled={loading || categoriaSelecionada.length === 0}
            >
              <Ionicons name="hand-left" size={20} color="white" />
              <Text style={styles.botaoPrincipalText}>Manual</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.botaoPrincipal, loading && styles.botaoPrincipalDisabled]}
          onPress={gerarSlotsHandler}
          disabled={loading}
        >
          <Ionicons name="play" size={20} color="white" />
          <Text style={styles.botaoPrincipalText}>
            {loading ? "Gerando..." : "Gerar slots"}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  function renderAbaAgendamento() {
    // Obter categorias com chave pronta
    const categoriasComChave = [...new Set(partidas.map((p) => p.categoria))]
      .filter((cat) => {
        const partidasDaCategoria = partidas.filter((p) => p.categoria === cat);
        return partidasDaCategoria.length > 0;
      })
      .sort();

    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={false}>
        {/* Botão de Limpeza Discreto */}
        

        {/* SEÇÃO: CATEGORIAS COM CHAVE PRONTA */}
        {categoriasComChave.length > 0 && (
          <View>
<View style={styles.section}>
            <Text style={styles.sectionTitle}>Categorias com chave pronta</Text>
            <View style={styles.categoriasChaveProntaContainer}>
              {categoriasComChave.map((cat) => {
                const tipoChave = partidas.find((p) => p.categoria === cat)?.tipo_partida === "manual" ? "Manual" : "Automático";
                const numPartidas = partidas.filter((p) => p.categoria === cat).length;
                const isSelected = categoriasAgendamentoSelecionadas.includes(cat);

                return (
                  <View key={cat} style={[
                    styles.categoriasChaveProntaCard,
                    isSelected && styles.categoriasChaveProntaCardSelected,
                  ]}>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                      onPress={() => {
                        if (isSelected) {
                          setCategoriasAgendamentoSelecionadas(
                            categoriasAgendamentoSelecionadas.filter((c) => c !== cat)
                          );
                        } else {
                          setCategoriasAgendamentoSelecionadas([...categoriasAgendamentoSelecionadas, cat]);
                        }
                      }}
                    >
                      <View style={styles.categoriasChaveProntaCheckbox}>
                        {isSelected && <Ionicons name="checkmark" size={16} color="white" />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.categoriasChaveProntaNome}>{formatarNomeCategoria(cat)}</Text>
                        <Text style={styles.categoriasChaveProntaInfo}>
                          {numPartidas} partida(s) • {tipoChave}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ padding: 8 }}
                      onPress={() => deletarPartidasPorCategoria(cat)}
                    >
                      <Ionicons name="trash" size={18} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
            {categoriasAgendamentoSelecionadas.length > 0 && (
              <TouchableOpacity
                style={[styles.botaoPrincipal, loading && styles.botaoPrincipalDisabled]}
                onPress={() => {
                  // Aqui você pode adicionar lógica para publicar apenas as categorias selecionadas
                  Alert.alert("Aviso", `${categoriasAgendamentoSelecionadas.length} categoria(s) selecionada(s) para agendamento`);
                }}
                disabled={loading}
              >
                <Ionicons name="checkmark-circle" size={20} color="white" />
                <Text style={styles.botaoPrincipalText}>Agendar Selecionadas</Text>
              </TouchableOpacity>
            )}
          </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Agendamento inteligente</Text>

          {slotsGerados === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="alert-circle" size={48} color="#D1D5DB" />
              <Text style={styles.emptyStateText}>Gere os slots primeiro</Text>
            </View>
          ) : (
            <>
              <View style={styles.infoCard}>
                <Ionicons name="grid" size={24} color="#7D3CFF" />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.infoCardLabel}>Slots Disponiveis</Text>
                  <Text style={styles.infoCardValue}>{slotsGerados} vagas</Text>
                </View>
              </View>

              <View style={styles.distribuicaoButtonsContainer}>
                <TouchableOpacity
                  style={[styles.botaoPrincipal, loading && styles.botaoPrincipalDisabled]}
                  onPress={distribuirAutomaticamente}
                  disabled={loading}
                >
                  <Ionicons name="flash" size={20} color="white" />
                  <Text style={styles.botaoPrincipalText}>Automática</Text>
                </TouchableOpacity>


              </View>

               <TouchableOpacity
                style={[styles.botaoPrincipal, { backgroundColor: "#10B981" }]}
                onPress={() => setAbaAtiva("cronograma")}
              >
                <Ionicons name="arrow-forward" size={20} color="white" />
                <Text style={styles.botaoPrincipalText}>Próximo: Cronograma</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    );
  }

  function obterPartidadasDisponiveis(categoria: string): any[] {
    return partidas.filter(
      (p) =>
        p.categoria === categoria &&
        p.status !== "finalizada" &&
        !Object.values(jogoSelecionadoPorSlot).includes(p.id)
    );
  }

  const slotsPorData = slots.reduce((acc: Record<string, any[]>, slot) => {
    if (!acc[slot.data]) {
      acc[slot.data] = [];
    }
    acc[slot.data].push(slot);
    return acc;
  }, {});

  const datasOrdenadas = Object.keys(slotsPorData).sort();

  function renderAbaCronograma() {
    if (loading || loadingPartidas) {
      return (
        <View style={[styles.abaContent, { justifyContent: "center", alignItems: "center" }]}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={{ marginTop: 12, color: "#666" }}>Carregando...</Text>
        </View>
      );
    }

    // IDs de partidas já alocadas em algum slot
    const partidasJaAlocadas = new Set(
      slots.filter((s) => s.partida_id).map((s) => s.partida_id)
    );

    // Categorias únicas das partidas
    const categoriasUnicas = [...new Set(partidas.map((p: any) => p.categoria))]
      .filter((cat) => partidas.some((p: any) => p.categoria === cat))
      .sort();

    const slotsPorDia = slots.reduce((acc, slot) => {
      if (!acc[slot.data]) acc[slot.data] = [];
      acc[slot.data].push(slot);
      return acc;
    }, {} as Record<string, any[]>);

    // Contadores para o header
    const totalSlots = slots.length;
    const slotsOcupados = slots.filter((s) => s.partida_id).length;
    const slotsVazios = totalSlots - slotsOcupados;

    return (
      <ScrollView style={styles.abaContent} showsVerticalScrollIndicator={true}>
        <View style={styles.section}>
          {/* Header com resumo e ações */}
          <View style={styles.cronogramaHeaderRow}>
            <Text style={styles.sectionTitle}>Cronograma</Text>
          </View>

          {/* Resumo de slots */}
          {totalSlots > 0 && (
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              <View style={{ flex: 1, backgroundColor: "#F3F4F6", borderRadius: 8, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#1F2937" }}>{totalSlots}</Text>
                <Text style={{ fontSize: 11, color: "#6B7280" }}>Total</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: "#EDE9FE", borderRadius: 8, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#7D3CFF" }}>{slotsOcupados}</Text>
                <Text style={{ fontSize: 11, color: "#7D3CFF" }}>Atribuídos</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: slotsVazios > 0 ? "#FEF3C7" : "#D1FAE5", borderRadius: 8, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: slotsVazios > 0 ? "#D97706" : "#059669" }}>{slotsVazios}</Text>
                <Text style={{ fontSize: 11, color: slotsVazios > 0 ? "#D97706" : "#059669" }}>Vazios</Text>
              </View>
            </View>
          )}

          {/* Botões de ação */}
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            <TouchableOpacity
              style={[styles.botaoDivulgarPequeno, { backgroundColor: "#7D3CFF" }]}
              onPress={() => setMostrarModalCriarSlot(true)}
              disabled={loading}
            >
              <Ionicons name="add-circle" size={16} color="white" />
              <Text style={styles.botaoDivulgarPequenoText}>Novo Slot</Text>
            </TouchableOpacity>
            {slots.length > 0 && (
              <TouchableOpacity
                style={styles.botaoDivulgarPequeno}
                onPress={publicarChave}
                disabled={loading}
              >
                <Ionicons name="share-social" size={16} color="white" />
                <Text style={styles.botaoDivulgarPequenoText}>Divulgar e Atualizar</Text>
              </TouchableOpacity>
            )}
          </View>

          {slots.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="alert-circle" size={48} color="#D1D5DB" />
              <Text style={styles.emptyStateText}>Nenhum slot disponível</Text>
              <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4, textAlign: "center" }}>
                Vá em Planejamento para gerar os slots
              </Text>
            </View>
          ) : (
            Object.entries(slotsPorDia)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([dia, slotsDoDia]) => (
                <View key={dia} style={styles.diaContainer}>
                  <Text style={styles.diaLabel}>{formatarDataExibicao(dia)}</Text>

                  {slotsDoDia
                    .sort((a, b) => {
                      const hA = a.hora_inicio || "";
                      const hB = b.hora_inicio || "";
                      if (hA !== hB) return hA.localeCompare(hB);
                      return (a.quadra_numero || 0) - (b.quadra_numero || 0);
                    })
                    .map((slot) => {
                      const jogoAtual = slot.partida_id
                        ? partidas.find((p) => p.id === slot.partida_id)
                        : null;
                      const isVazio = !slot.partida_id;
                      const isFinalizado = jogoAtual?.status === "finalizada";

                      // Cor da borda esquerda por status
                      const bordaColor = isFinalizado
                        ? "#10B981"
                        : isVazio
                        ? "#D1D5DB"
                        : "#7D3CFF";

                      // Helper: monta linha de jogadores (suporte a duplas)
                      // Campos do banco: player1_name + parceiro_name = dupla 1
                      //                  player2_name + jogador3_name = dupla 2
                      const isDuplas = jogoAtual?.modalidade === "duplas" ||
                        jogoAtual?.categoria?.includes("duplas");
                      const linha1 = isDuplas && jogoAtual?.parceiro_name
                        ? `${jogoAtual.player1_name} / ${jogoAtual.parceiro_name}`
                        : jogoAtual?.player1_name || "";
                      const linha2 = isDuplas && jogoAtual?.jogador3_name
                        ? `${jogoAtual.player2_name} / ${jogoAtual.jogador3_name}`
                        : jogoAtual?.player2_name || "";

                      return (
                        <View
                          key={slot.id}
                          style={{
                            backgroundColor: "#FFF",
                            borderRadius: 10,
                            marginBottom: 8,
                            borderLeftWidth: 4,
                            borderLeftColor: bordaColor,
                            shadowColor: "#000",
                            shadowOffset: { width: 0, height: 1 },
                            shadowOpacity: 0.06,
                            shadowRadius: 3,
                            elevation: 2,
                            overflow: "hidden",
                          }}
                        >
                          {/* Linha superior: horário + quadra + status + ações */}
                          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
                            {/* Horário */}
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minWidth: 68 }}>
                              <Text style={{ fontSize: 15, fontWeight: "700", color: "#1F2937" }}>
                                {slot.hora_inicio.substring(0, 5)}
                              </Text>
                              <TouchableOpacity
                                style={{ padding: 3 }}
                                onPress={() => {
                                  const [hora, minuto] = slot.hora_inicio.substring(0, 5).split(":");
                                  setHoraTempSlot(hora);
                                  setMinutoTempSlot(minuto);
                                  setSlotSelecionadoParaEditar(slot.id);
                                  setMostrarPickerHoraSlot(true);
                                }}
                              >
                                <Ionicons name="pencil" size={12} color="#9CA3AF" />
                              </TouchableOpacity>
                            </View>

                            {/* Quadra */}
                            <View style={{ backgroundColor: "#F3F4F6", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginRight: 8 }}>
                              <Text style={{ fontSize: 11, fontWeight: "700", color: "#374151" }}>Q{slot.quadra_numero}</Text>
                            </View>

                            {/* Badge de status */}
                            <View style={{ flex: 1 }}>
                              {isFinalizado ? (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                                  <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                                  <Text style={{ fontSize: 11, color: "#10B981", fontWeight: "600" }}>Finalizado</Text>
                                </View>
                              ) : isVazio ? (
                                <Text style={{ fontSize: 11, color: "#9CA3AF" }}>Slot vazio</Text>
                              ) : (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#7D3CFF" }} />
                                  <Text style={{ fontSize: 11, color: "#7D3CFF", fontWeight: "600" }} numberOfLines={1}>
                                    {jogoAtual?.categoria ? formatarNomeCategoria(jogoAtual.categoria) : ""}
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* Botão lançar resultado */}
                            {slot.partida_id && !isFinalizado && (
                              <TouchableOpacity
                                style={{ padding: 6, backgroundColor: "#EDE9FE", borderRadius: 6, marginRight: 4 }}
                                onPress={async () => {
                                  if (jogoAtual) {
                                    abrirModalLancarResultado(jogoAtual);
                                  } else {
                                    const { data } = await supabase
                                      .from("partidas_torneio")
                                      .select("*")
                                      .eq("id", slot.partida_id)
                                      .single();
                                    if (data) abrirModalLancarResultado(data);
                                  }
                                }}
                              >
                                <Ionicons name="tennisball" size={16} color="#7D3CFF" />
                              </TouchableOpacity>
                            )}

                            {/* Botão deletar slot */}
                            <TouchableOpacity
                              style={{ padding: 6 }}
                              onPress={() => {
                                Alert.alert(
                                  "Confirmar",
                                  "Deseja deletar este slot?",
                                  [
                                    { text: "Cancelar", style: "cancel" },
                                    {
                                      text: "Deletar",
                                      style: "destructive",
                                      onPress: async () => {
                                        try {
                                          setLoading(true);
                                          await supabase
                                            .from("torneio_quadras_agenda")
                                            .delete()
                                            .eq("id", slot.id);
                                          await carregarSlotsDoTorneio();
                                        } catch {
                                          Alert.alert("Erro", "Erro ao deletar slot");
                                        } finally {
                                          setLoading(false);
                                        }
                                      },
                                    },
                                  ]
                                );
                              }}
                            >
                              <Ionicons name="trash" size={16} color="#EF4444" />
                            </TouchableOpacity>
                          </View>

                          {/* Linha inferior: info do jogo ou botão atribuir */}
                          <View style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
                            {jogoAtual ? (
                              // Slot com jogo atribuído
                              <TouchableOpacity
                                style={{
                                  backgroundColor: isFinalizado ? "#F0FDF4" : "#F5F3FF",
                                  borderRadius: 7,
                                  paddingHorizontal: 10,
                                  paddingVertical: 8,
                                  gap: 3,
                                }}
                                onPress={() => {
                                  if (!isFinalizado) {
                                    setSlotSelecionadoParaTroca(slot.id);
                                    setFiltroCategoriasModal(jogoAtual.categoria || "todos");
                                    setMostrarModalSelecionarJogo(true);
                                  }
                                }}
                                disabled={isFinalizado}
                              >
                                {/* Dupla 1 */}
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                  <Ionicons
                                    name={isFinalizado ? "checkmark-circle" : "swap-horizontal"}
                                    size={14}
                                    color={isFinalizado ? "#10B981" : "#7D3CFF"}
                                  />
                                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#1F2937", flex: 1 }} numberOfLines={1}>
                                    {linha1}
                                  </Text>
                                  {!isFinalizado && (
                                    <Ionicons name="chevron-down" size={13} color="#9CA3AF" />
                                  )}
                                </View>
                                {/* VS */}
                                <Text style={{ fontSize: 10, fontWeight: "600", color: "#9CA3AF", marginLeft: 20 }}>vs</Text>
                                {/* Dupla 2 */}
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                  <View style={{ width: 14 }} />
                                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#1F2937", flex: 1 }} numberOfLines={1}>
                                    {linha2}
                                  </Text>
                                </View>
                                {/* Fase e placar */}
                                <Text style={{ fontSize: 10, color: "#6B7280", marginLeft: 20, marginTop: 1 }}>
                                  {jogoAtual.fase}{jogoAtual.placar ? ` · ${jogoAtual.placar}` : ""}
                                </Text>
                              </TouchableOpacity>
                            ) : (
                              // Slot vazio — botão único para atribuir jogo
                              <TouchableOpacity
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  backgroundColor: "#F9FAFB",
                                  borderRadius: 7,
                                  borderWidth: 1,
                                  borderColor: "#E5E7EB",
                                  borderStyle: "dashed",
                                  paddingVertical: 11,
                                  gap: 6,
                                }}
                                onPress={() => {
                                  setSlotSelecionadoParaTroca(slot.id);
                                  setFiltroCategoriasModal("todos");
                                  setMostrarModalSelecionarJogo(true);
                                }}
                              >
                                <Ionicons name="add-circle-outline" size={18} color="#7D3CFF" />
                                <Text style={{ fontSize: 13, fontWeight: "600", color: "#7D3CFF" }}>Atribuir Jogo</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      );
                    })}
                </View>
              ))
          )}
        </View>
      </ScrollView>
    );
  }

  // Deletar slot
  async function deletarSlot(slotId: string) {
    Alert.alert(
      "Confirmar",
      "Deseja deletar este slot?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Deletar",
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true);
              await supabase
                .from("torneio_quadras_agenda")
                .delete()
                .eq("id", slotId);
              await carregarSlotsDoTorneio();
              Alert.alert("Sucesso", "Slot deletado!");
            } catch (erro) {
              Alert.alert("Erro", "Erro ao deletar slot");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }

  // Trocar jogo de posicao no slot
  const trocarJogoDeSlot = async (slotId: string, novoJogoId: string) => {
    try {
      setLoading(true);

      // 1. Buscar o slot de destino
      const { data: slotData } = await supabase
        .from("torneio_quadras_agenda")
        .select("*")
        .eq("id", slotId)
        .single();

      if (!slotData) throw new Error("Slot nao encontrado");

      // 2. Verificar se o jogo já estava em outro slot e limpar o slot de origem
      const slotOrigem = slots.find((s) => s.partida_id === novoJogoId && s.id !== slotId);
      if (slotOrigem) {
        const { error: erroLimpar } = await supabase
          .from("torneio_quadras_agenda")
          .update({ partida_id: null })
          .eq("id", slotOrigem.id);
        if (erroLimpar) throw erroLimpar;
      }

      // 3. Converter data/hora do slot destino para ISO 8601
      const [ano, mes, dia] = slotData.data.split('-').map(Number);
      const [hora, minuto, segundo] = slotData.hora_inicio.split(':').map(Number);
      const novaDataHora = new Date(Date.UTC(ano, mes - 1, dia, hora, minuto, segundo || 0)).toISOString();

      // 4. Atualizar o slot destino com o novo partida_id
      const { error: erroSlot } = await supabase
        .from("torneio_quadras_agenda")
        .update({ partida_id: novoJogoId })
        .eq("id", slotId);

      if (erroSlot) throw erroSlot;

      // 5. Atualizar a partida com o novo data_hora
      const { error: erroPartida } = await supabase
        .from("partidas_torneio")
        .update({ data_hora: novaDataHora })
        .eq("id", novoJogoId);

      if (erroPartida) throw erroPartida;

      // 6. Recarregar os slots e partidas para atualizar a UI
      await carregarSlotsDoTorneio();
      await carregarPartidasTimeline();

      Alert.alert("Sucesso", "Jogo atribuído com sucesso!");
    } catch (err) {
      console.error("Erro ao trocar jogo:", err);
      Alert.alert("Erro", "Nao foi possivel atribuir o jogo");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================================
  // RENDERIZACAO PRINCIPAL
  // ============================================================================

  return (
    <View style={styles.container}>
      <AppHeader
        title="Gerenciar Chaves"
        subtitle="Planejamento, Agendamento e Cronograma"
        showBack={true}
      />

      {/* ABAS */}
      <View style={styles.tabsContainer}>
        {(["planejamento", "agendamento", "cronograma"] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, abaAtiva === tab && styles.tabActive]}
            onPress={() => setAbaAtiva(tab)}
          >
            <Ionicons
              name={
                tab === "planejamento"
                  ? "settings"
                  : tab === "agendamento"
                    ? "shuffle"
                    : "calendar"
              }
              size={18}
              color={abaAtiva === tab ? "#7D3CFF" : "#9CA3AF"}
            />
            <Text style={[styles.tabText, abaAtiva === tab && styles.tabTextActive]}>
              {tab === "planejamento"
                ? "Planejamento"
                : tab === "agendamento"
                  ? "Agendamento"
                  : "Cronograma"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* CONTEUDO DAS ABAS */}
      {abaAtiva === "planejamento" && renderAbaPlanejamento()}
      {abaAtiva === "agendamento" && renderAbaAgendamento()}
      {abaAtiva === "cronograma" && renderAbaCronograma()}

      {/* MODAL SELECIONAR JOGO — redesenhado */}
      <Modal
        visible={mostrarModalSelecionarJogo}
        transparent
        animationType="slide"
        onRequestClose={() => setMostrarModalSelecionarJogo(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#FFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%", paddingBottom: 24 }}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Atribuir Jogo</Text>
                <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                  {(() => {
                    const slotAtual = slots.find((s) => s.id === slotSelecionadoParaTroca);
                    return slotAtual ? `${slotAtual.hora_inicio.substring(0, 5)} · Q${slotAtual.quadra_numero}` : "";
                  })()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setMostrarModalSelecionarJogo(false)} style={styles.modalCloseButton}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            {/* Chips de filtro por categoria */}
            {(() => {
              const cats = [...new Set(partidas
                .filter((p) => p.player1_name !== "Bye" && p.player2_name !== "Bye")
                .map((p: any) => p.categoria)
              )].sort();
              if (cats.length <= 1) return null;
              return (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ borderBottomWidth: 1, borderBottomColor: "#F3F4F6" }}
                  contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
                >
                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
                      backgroundColor: filtroCategoriasModal === "todos" ? "#7D3CFF" : "#F3F4F6",
                    }}
                    onPress={() => setFiltroCategoriasModal("todos")}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: filtroCategoriasModal === "todos" ? "#FFF" : "#374151" }}>Todos</Text>
                  </TouchableOpacity>
                  {cats.map((cat: any) => (
                    <TouchableOpacity
                      key={cat}
                      style={{
                        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
                        backgroundColor: filtroCategoriasModal === cat ? "#7D3CFF" : "#F3F4F6",
                      }}
                      onPress={() => setFiltroCategoriasModal(cat)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "600", color: filtroCategoriasModal === cat ? "#FFF" : "#374151" }}>
                        {formatarNomeCategoria(cat)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              );
            })()}

            {/* Lista de jogos */}
            <ScrollView style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              {(() => {
                // IDs já alocados (exceto o slot atual que está sendo editado)
                const alocados = new Set(
                  slots
                    .filter((s) => s.partida_id && s.id !== slotSelecionadoParaTroca)
                    .map((s) => s.partida_id)
                );

                const jogosFiltrados = partidas.filter((p) => {
                  if (p.player1_name === "Bye" || p.player2_name === "Bye") return false;
                  if (p.status === "finalizada") return false;
                  if (filtroCategoriasModal !== "todos" && p.categoria !== filtroCategoriasModal) return false;
                  return true;
                });

                const jogosDisponiveis = jogosFiltrados.filter((p) => !alocados.has(p.id));
                const jogosJaAlocados = jogosFiltrados.filter((p) => alocados.has(p.id));

                if (jogosFiltrados.length === 0) {
                  return (
                    <View style={{ paddingVertical: 32, alignItems: "center" }}>
                      <Ionicons name="tennisball-outline" size={40} color="#D1D5DB" />
                      <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 12 }}>Nenhum jogo disponível</Text>
                      <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4 }}>Todos os jogos desta categoria já foram alocados ou finalizados</Text>
                    </View>
                  );
                }

                return (
                  <View style={{ paddingBottom: 16 }}>
                    {/* Jogos disponíveis */}
                    {jogosDisponiveis.length > 0 && (
                      <>
                        <Text style={{ fontSize: 11, fontWeight: "700", color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, marginTop: 4 }}>Disponíveis ({jogosDisponiveis.length})</Text>
                        {jogosDisponiveis.map((jogo) => (
                          <TouchableOpacity
                            key={jogo.id}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              backgroundColor: "#F9FAFB",
                              borderRadius: 10,
                              padding: 12,
                              marginBottom: 8,
                              borderLeftWidth: 4,
                              borderLeftColor: "#7D3CFF",
                              gap: 10,
                            }}
                            onPress={() => {
                              trocarJogoDeSlot(slotSelecionadoParaTroca, jogo.id);
                              setMostrarModalSelecionarJogo(false);
                            }}
                          >
                            <Ionicons name="tennisball" size={20} color="#7D3CFF" />
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 14, fontWeight: "700", color: "#1F2937" }} numberOfLines={1}>
                                {jogo.player1_name} vs {jogo.player2_name}
                              </Text>
                              <Text style={{ fontSize: 11, color: "#6B7280", marginTop: 2 }}>
                                {formatarNomeCategoria(jogo.categoria)} · {jogo.fase}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
                          </TouchableOpacity>
                        ))}
                      </>
                    )}

                    {/* Jogos já alocados em outro slot */}
                    {jogosJaAlocados.length > 0 && (
                      <>
                        <Text style={{ fontSize: 11, fontWeight: "700", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, marginTop: 12 }}>Já alocados em outro slot ({jogosJaAlocados.length})</Text>
                        {jogosJaAlocados.map((jogo) => (
                          <TouchableOpacity
                            key={jogo.id}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              backgroundColor: "#F9FAFB",
                              borderRadius: 10,
                              padding: 12,
                              marginBottom: 8,
                              borderLeftWidth: 4,
                              borderLeftColor: "#D1D5DB",
                              gap: 10,
                              opacity: 0.7,
                            }}
                            onPress={() => {
                              Alert.alert(
                                "Jogo já alocado",
                                `"${jogo.player1_name} vs ${jogo.player2_name}" já está em outro slot. Deseja mover para este slot?`,
                                [
                                  { text: "Cancelar", style: "cancel" },
                                  {
                                    text: "Mover aqui",
                                    onPress: () => {
                                      trocarJogoDeSlot(slotSelecionadoParaTroca, jogo.id);
                                      setMostrarModalSelecionarJogo(false);
                                    },
                                  },
                                ]
                              );
                            }}
                          >
                            <Ionicons name="swap-horizontal" size={20} color="#9CA3AF" />
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 14, fontWeight: "700", color: "#6B7280" }} numberOfLines={1}>
                                {jogo.player1_name} vs {jogo.player2_name}
                              </Text>
                              <Text style={{ fontSize: 11, color: "#9CA3AF", marginTop: 2 }}>
                                {formatarNomeCategoria(jogo.categoria)} · {jogo.fase} · já alocado
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                  </View>
                );
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* DATE PICKER MODAL */}
      <DatePickerModal
        visible={mostrarPickerDataInicio}
        onClose={() => setMostrarPickerDataInicio(false)}
        onConfirm={(date) => {
          setDataInicio(date);
          setMostrarPickerDataInicio(false);
        }}
        initialDate={dataInicio}
      />

      <DatePickerModal
        visible={mostrarPickerDataFim}
        onClose={() => setMostrarPickerDataFim(false)}
        onConfirm={(date) => {
          setDataFim(date);
          setMostrarPickerDataFim(false);
        }}
        initialDate={dataFim}
      />

      {/* TIME PICKER MODAL - NOVO DESIGN */}
      <Modal
        visible={mostrarPickerHora}
        transparent
        animationType="slide"
        onRequestClose={() => setMostrarPickerHora(false)}
      >
        <View style={styles.timePickerOverlay}>
          <View style={styles.timePickerContainer}>
            {/* Header */}
            <View style={styles.timePickerHeader}>
              <TouchableOpacity onPress={() => setMostrarPickerHora(false)}>
                <Text style={styles.timePickerHeaderButton}>Cancelar</Text>
              </TouchableOpacity>
              <Text style={styles.timePickerHeaderTitle}>
                {pickerHoraType === "inicio" ? "Hora de Inicio" : "Hora de Fim"}
              </Text>
              <TouchableOpacity onPress={confirmarHora}>
                <Text style={styles.timePickerHeaderButtonConfirm}>Confirmar</Text>
              </TouchableOpacity>
            </View>

            {/* Time Picker Content */}
            <View style={styles.timePickerContent}>
              {/* Hora */}
              <View style={styles.timePickerColumn}>
                <Text style={styles.timePickerLabel}>Hora</Text>
                <View style={styles.timePickerInputContainer}>
                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const h = parseInt(horaTemp) - 1;
                      if (h >= 0) setHoraTemp(String(h).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-up" size={24} color="#7D3CFF" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.timePickerInput}
                    value={horaTemp}
                    onChangeText={(text) => {
                      if (text.length <= 2 && /^\d*$/.test(text)) {
                        const num = parseInt(text) || 0;
                        if (num <= 23) setHoraTemp(text.padStart(2, "0"));
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                  />

                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const h = parseInt(horaTemp) + 1;
                      if (h <= 23) setHoraTemp(String(h).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-down" size={24} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Separador */}
              <Text style={styles.timePickerSeparator}>:</Text>

              {/* Minuto */}
              <View style={styles.timePickerColumn}>
                <Text style={styles.timePickerLabel}>Minuto</Text>
                <View style={styles.timePickerInputContainer}>
                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const m = parseInt(minutoTemp) - 5;
                      if (m >= 0) setMinutoTemp(String(m).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-up" size={24} color="#7D3CFF" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.timePickerInput}
                    value={minutoTemp}
                    onChangeText={(text) => {
                      if (text.length <= 2 && /^\d*$/.test(text)) {
                        const num = parseInt(text) || 0;
                        if (num <= 59) setMinutoTemp(text.padStart(2, "0"));
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                  />

                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const m = parseInt(minutoTemp) + 5;
                      if (m <= 59) setMinutoTemp(String(m).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-down" size={24} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Preview */}
            <View style={styles.timePickerPreview}>
              <Text style={styles.timePickerPreviewText}>
                {horaTemp}:{minutoTemp}
              </Text>
            </View>

            {/* Buttons */}
            <View style={styles.timePickerButtons}>
              <TouchableOpacity
                style={styles.timePickerCancelButton}
                onPress={() => setMostrarPickerHora(false)}
              >
                <Text style={styles.timePickerCancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.timePickerConfirmButton}
                onPress={confirmarHora}
              >
                <Text style={styles.timePickerConfirmButtonText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* TIME PICKER MODAL - EDITAR HORARIO DO SLOT */}
      <Modal
        visible={mostrarPickerHoraSlot}
        transparent
        animationType="slide"
        onRequestClose={() => setMostrarPickerHoraSlot(false)}
      >
        <View style={styles.timePickerOverlay}>
          <View style={styles.timePickerContainer}>
            {/* Header */}
            <View style={styles.timePickerHeader}>
              <TouchableOpacity onPress={() => setMostrarPickerHoraSlot(false)}>
                <Text style={styles.timePickerHeaderButton}>Cancelar</Text>
              </TouchableOpacity>
              <Text style={styles.timePickerHeaderTitle}>Editar Horario</Text>
              <TouchableOpacity onPress={confirmarHoraSlot}>
                <Text style={styles.timePickerHeaderButtonConfirm}>Confirmar</Text>
              </TouchableOpacity>
            </View>

            {/* Time Picker Content */}
            <View style={styles.timePickerContent}>
              {/* Hora */}
              <View style={styles.timePickerColumn}>
                <Text style={styles.timePickerLabel}>Hora</Text>
                <View style={styles.timePickerInputContainer}>
                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const h = parseInt(horaTempSlot) - 1;
                      if (h >= 0) setHoraTempSlot(String(h).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-up" size={24} color="#7D3CFF" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.timePickerInput}
                    value={horaTempSlot}
                    onChangeText={(text) => {
                      if (text.length <= 2 && /^\d*$/.test(text)) {
                        const num = parseInt(text) || 0;
                        if (num <= 23) setHoraTempSlot(text.padStart(2, "0"));
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                  />

                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const h = parseInt(horaTempSlot) + 1;
                      if (h <= 23) setHoraTempSlot(String(h).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-down" size={24} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Separador */}
              <Text style={styles.timePickerSeparator}>:</Text>

              {/* Minuto */}
              <View style={styles.timePickerColumn}>
                <Text style={styles.timePickerLabel}>Minuto</Text>
                <View style={styles.timePickerInputContainer}>
                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const m = parseInt(minutoTempSlot) - 5;
                      if (m >= 0) setMinutoTempSlot(String(m).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-up" size={24} color="#7D3CFF" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.timePickerInput}
                    value={minutoTempSlot}
                    onChangeText={(text) => {
                      if (text.length <= 2 && /^\d*$/.test(text)) {
                        const num = parseInt(text) || 0;
                        if (num <= 59) setMinutoTempSlot(text.padStart(2, "0"));
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                  />

                  <TouchableOpacity
                    style={styles.timePickerArrowButton}
                    onPress={() => {
                      const m = parseInt(minutoTempSlot) + 5;
                      if (m <= 59) setMinutoTempSlot(String(m).padStart(2, "0"));
                    }}
                  >
                    <Ionicons name="chevron-down" size={24} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Preview */}
            <View style={styles.timePickerPreview}>
              <Text style={styles.timePickerPreviewText}>
                {horaTempSlot}:{minutoTempSlot}
              </Text>
            </View>

            {/* Buttons */}
            <View style={styles.timePickerButtons}>
              <TouchableOpacity
                style={styles.timePickerCancelButton}
                onPress={() => setMostrarPickerHoraSlot(false)}
              >
                <Text style={styles.timePickerCancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.timePickerConfirmButton}
                onPress={confirmarHoraSlot}
              >
                <Text style={styles.timePickerConfirmButtonText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>


      {/* MODAL CRIAR NOVO SLOT */}
      <Modal
        visible={mostrarModalCriarSlot}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarModalCriarSlot(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Criar Novo Slot</Text>
              <TouchableOpacity
                onPress={() => setMostrarModalCriarSlot(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <View style={{ padding: 16, gap: 16 }}>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 12, color: "#1F2937" }}>Data</Text>
                  <TouchableOpacity
                    style={{ backgroundColor: "#F3F4F6", borderRadius: 8, padding: 12, borderWidth: 1, borderColor: "#E5E7EB", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
                    onPress={() => setMostrarPickerDataInicio(true)}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "600", color: "#1F2937" }}>
                      {novoSlotData ? formatarDataExibicao(novoSlotData) : "Selecione a data"}
                    </Text>
                    <Ionicons name="calendar" size={20} color="#7D3CFF" />
                  </TouchableOpacity>
                </View>

                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 12, color: "#1F2937" }}>Hora Início</Text>
                  <TextInput
                    style={[styles.seletorDropdown, { paddingHorizontal: 12, paddingVertical: 10 }]}
                    placeholder="HH:MM"
                    value={novoSlotHoraInicio}
                    onChangeText={setNovoSlotHoraInicio}
                  />
                </View>

                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 12, color: "#1F2937" }}>Hora Fim</Text>
                  <TextInput
                    style={[styles.seletorDropdown, { paddingHorizontal: 12, paddingVertical: 10 }]}
                    placeholder="HH:MM"
                    value={novoSlotHoraFim}
                    onChangeText={setNovoSlotHoraFim}
                  />
                </View>

                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 12, color: "#1F2937" }}>Quadra</Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {[1, 2, 3, 4, 5].map((quadra) => (
                      <TouchableOpacity
                        key={quadra}
                        style={{
                          flex: 1,
                          paddingVertical: 12,
                          borderRadius: 8,
                          backgroundColor: novoSlotQuadra === String(quadra) ? "#7D3CFF" : "#F3F4F6",
                          borderWidth: 1,
                          borderColor: novoSlotQuadra === String(quadra) ? "#7D3CFF" : "#E5E7EB",
                          alignItems: "center",
                        }}
                        onPress={() => setNovoSlotQuadra(String(quadra))}
                      >
                        <Text style={{ fontSize: 14, fontWeight: "600", color: novoSlotQuadra === String(quadra) ? "#FFF" : "#1F2937" }}>
                          Q{quadra}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1, backgroundColor: "#F3F4F6" }]}
                    onPress={() => setMostrarModalCriarSlot(false)}
                  >
                    <Text style={[styles.botaoPrincipalText, { color: "#6B7280" }]}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1 }]}
                    onPress={criarNovoSlot}
                    disabled={loading}
                  >
                    <Ionicons name="checkmark-circle" size={20} color="white" />
                    <Text style={styles.botaoPrincipalText}>Criar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* DATE PICKER PARA CRIAR SLOT */}
      <DatePickerModal
        visible={mostrarPickerDataInicio && mostrarModalCriarSlot}
        onClose={() => setMostrarPickerDataInicio(false)}
        onConfirm={(date) => {
          setNovoSlotData(formatarDataISO(date));
          setMostrarPickerDataInicio(false);
        }}
        initialDate={novoSlotData ? new Date(novoSlotData) : new Date()}
      />

      {/* MODAL LANÇAR RESULTADO */}
      <Modal
        visible={mostrarModalEditarResultado}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarModalEditarResultado(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Lançar Resultado</Text>
              <TouchableOpacity
                onPress={() => setMostrarModalEditarResultado(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <View style={{ padding: 16, gap: 16 }}>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#1F2937" }}>Placar (ex: 6-4 6-3)</Text>


                  <TextInput
                    style={[styles.seletorDropdown, { paddingHorizontal: 12, paddingVertical: 10 }]}
                    placeholder="6-4 6-3"
                    value={placarEditado}
                    onChangeText={setPlacarEditado}
                  />
                </View>

                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 12, color: "#1F2937" }}>Vencedor</Text>
                  <TextInput
                    style={[styles.seletorDropdown, { paddingHorizontal: 12, paddingVertical: 10 }]}
                    placeholder="ID do jogador vencedor"
                    value={vencedorEditado}
                    onChangeText={setVencedorEditado}
                  />
                </View>

                <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1, backgroundColor: "#F3F4F6" }]}
                    onPress={() => setMostrarModalEditarResultado(false)}
                  >
                    <Text style={[styles.botaoPrincipalText, { color: "#6B7280" }]}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1 }]}
                    onPress={salvarResultadoPartida}
                    disabled={loading}
                  >
                    <Ionicons name="checkmark-circle" size={20} color="white" />
                    <Text style={styles.botaoPrincipalText}>Salvar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL COMPLETO LANÇAR RESULTADO - ORGANIZADOR */}
      <Modal
        visible={mostrarModalLancarResultado}
        transparent
        animationType="slide"
        onRequestClose={() => setMostrarModalLancarResultado(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainerCenter, { maxHeight: "90%" }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="tennisball" size={20} color="#7D3CFF" />
                <Text style={styles.modalTitle}>Lançar Resultado</Text>
              </View>
              <TouchableOpacity
                onPress={() => setMostrarModalLancarResultado(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              <View style={{ padding: 16, gap: 16 }}>

                {/* Jogadores */}
                {partidaParaResultado && (
                  <View style={{ backgroundColor: "#F3F4F6", borderRadius: 12, padding: 12 }}>
                    <Text style={{ fontSize: 13, color: "#6B7280", marginBottom: 4 }}>
                      {partidaParaResultado.fase} · {formatarNomeCategoria(partidaParaResultado.categoria || "")}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: "700", color: "#1F2937" }}>
                      {partidaParaResultado.player1_name} vs {partidaParaResultado.player2_name}
                    </Text>
                  </View>
                )}

                {/* Formato */}
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#1F2937" }}>Formato</Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {(["melhor_de_1", "melhor_de_3", "match_tiebreak"] as const).map((fmt) => (
                      <TouchableOpacity
                        key={fmt}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 8,
                          backgroundColor: gameFormatModal === fmt ? "#7D3CFF" : "#F3F4F6",
                          borderWidth: 1,
                          borderColor: gameFormatModal === fmt ? "#7D3CFF" : "#E5E7EB",
                          alignItems: "center",
                        }}
                        onPress={() => setGameFormatModal(fmt)}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "600", color: gameFormatModal === fmt ? "#FFF" : "#374151", textAlign: "center" }}>
                          {fmt === "melhor_de_1" ? "1 Set" : fmt === "melhor_de_3" ? "Melhor de 3" : "Match TB"}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* 1º Set */}
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#1F2937" }}>1º Set</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <TextInput
                      style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                      placeholder={partidaParaResultado?.player1_name?.split(" ")[0] || "P1"}
                      keyboardType="numeric"
                      maxLength={2}
                      value={set1P1}
                      onChangeText={setSet1P1}
                    />
                    <Text style={{ fontSize: 18, fontWeight: "700", color: "#6B7280" }}>-</Text>
                    <TextInput
                      style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                      placeholder={partidaParaResultado?.player2_name?.split(" ")[0] || "P2"}
                      keyboardType="numeric"
                      maxLength={2}
                      value={set1P2}
                      onChangeText={setSet1P2}
                    />
                  </View>
                  {((set1P1 === "7" && set1P2 === "6") || (set1P1 === "6" && set1P2 === "7")) && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                      <Text style={{ fontSize: 12, color: "#6B7280", width: 60 }}>Tiebreak:</Text>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 8 }]}
                        placeholder="P1"
                        keyboardType="numeric"
                        maxLength={2}
                        value={set1TbP1}
                        onChangeText={setSet1TbP1}
                      />
                      <Text style={{ fontSize: 16, color: "#6B7280" }}>-</Text>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 8 }]}
                        placeholder="P2"
                        keyboardType="numeric"
                        maxLength={2}
                        value={set1TbP2}
                        onChangeText={setSet1TbP2}
                      />
                    </View>
                  )}
                </View>

                {/* 2º Set */}
                {(gameFormatModal === "melhor_de_3" || gameFormatModal === "match_tiebreak") && (
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#1F2937" }}>2º Set</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player1_name?.split(" ")[0] || "P1"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={set2P1}
                        onChangeText={setSet2P1}
                      />
                      <Text style={{ fontSize: 18, fontWeight: "700", color: "#6B7280" }}>-</Text>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player2_name?.split(" ")[0] || "P2"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={set2P2}
                        onChangeText={setSet2P2}
                      />
                    </View>
                    {((set2P1 === "7" && set2P2 === "6") || (set2P1 === "6" && set2P2 === "7")) && (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                        <Text style={{ fontSize: 12, color: "#6B7280", width: 60 }}>Tiebreak:</Text>
                        <TextInput
                          style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 8 }]}
                          placeholder="P1"
                          keyboardType="numeric"
                          maxLength={2}
                          value={set2TbP1}
                          onChangeText={setSet2TbP1}
                        />
                        <Text style={{ fontSize: 16, color: "#6B7280" }}>-</Text>
                        <TextInput
                          style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 8 }]}
                          placeholder="P2"
                          keyboardType="numeric"
                          maxLength={2}
                          value={set2TbP2}
                          onChangeText={setSet2TbP2}
                        />
                      </View>
                    )}
                  </View>
                )}

                {/* 3º Set (melhor de 3 quando 1x1) */}
                {gameFormatModal === "melhor_de_3" && set1P1 && set1P2 && set2P1 && set2P2 &&
                  (parseInt(set1P1) > parseInt(set1P2) ? 1 : 0) + (parseInt(set2P1) > parseInt(set2P2) ? 1 : 0) === 1 && (
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#1F2937" }}>3º Set</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player1_name?.split(" ")[0] || "P1"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={set3P1}
                        onChangeText={setSet3P1}
                      />
                      <Text style={{ fontSize: 18, fontWeight: "700", color: "#6B7280" }}>-</Text>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player2_name?.split(" ")[0] || "P2"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={set3P2}
                        onChangeText={setSet3P2}
                      />
                    </View>
                  </View>
                )}

                {/* Match Tiebreak (quando 1x1 no match_tiebreak) */}
                {gameFormatModal === "match_tiebreak" && set1P1 && set1P2 && set2P1 && set2P2 &&
                  (parseInt(set1P1) > parseInt(set1P2) ? 1 : 0) + (parseInt(set2P1) > parseInt(set2P2) ? 1 : 0) === 1 && (
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: "#7D3CFF" }}>Match Tiebreak</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player1_name?.split(" ")[0] || "P1"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={matchTbP1}
                        onChangeText={setMatchTbP1}
                      />
                      <Text style={{ fontSize: 18, fontWeight: "700", color: "#6B7280" }}>-</Text>
                      <TextInput
                        style={[styles.seletorDropdown, { flex: 1, textAlign: "center", paddingVertical: 10 }]}
                        placeholder={partidaParaResultado?.player2_name?.split(" ")[0] || "P2"}
                        keyboardType="numeric"
                        maxLength={2}
                        value={matchTbP2}
                        onChangeText={setMatchTbP2}
                      />
                    </View>
                  </View>
                )}

                {/* Botões */}
                <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1, backgroundColor: "#F3F4F6" }]}
                    onPress={() => setMostrarModalLancarResultado(false)}
                  >
                    <Text style={[styles.botaoPrincipalText, { color: "#6B7280" }]}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.botaoPrincipal, { flex: 1 }, loading && styles.botaoPrincipalDisabled]}
                    onPress={confirmarLancarResultado}
                    disabled={loading}
                  >
                    <Ionicons name="tennisball" size={20} color="white" />
                    <Text style={styles.botaoPrincipalText}>{loading ? "Salvando..." : "Confirmar"}</Text>
                  </TouchableOpacity>
                </View>

              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <BottomTabBar />
    </View>
  );
}

// ============================================================================
// FUNCAO: GERAR SLOTS COM DURACAO POR CATEGORIA
// ============================================================================

function gerarSlotsComDuracaoPorCategoria(
  horariosPorDia: any[],
  numQuadras: number,
  categoriaSelecionada: string[],
  categorias: any[]
): any[] {
  const slots: any[] = [];
  const duracaoPorCategoria = new Map<string, number>();

  categorias.forEach((cat) => {
    if (categoriaSelecionada.includes(cat.nome)) {
      duracaoPorCategoria.set(cat.nome, cat.duracao || 60);
    }
  });

  const duracaoMedia = Math.max(
    ...Array.from(duracaoPorCategoria.values()),
    60
  );

  horariosPorDia.forEach((horario) => {
    const [h1, m1] = horario.horaInicio.split(":").map(Number);
    const [h2, m2] = horario.horaFim.split(":").map(Number);

    let hora = h1 * 60 + m1;
    const horaFimMin = h2 * 60 + m2;

    while (hora < horaFimMin) {
      const horaStr = String(Math.floor(hora / 60)).padStart(2, "0");
      const minStr = String(hora % 60).padStart(2, "0");
      const horaFimStr = String(Math.floor((hora + duracaoMedia) / 60)).padStart(2, "0");
      const minFimStr = String((hora + duracaoMedia) % 60).padStart(2, "0");

      for (let q = 1; q <= numQuadras; q++) {
        slots.push({
          data: horario.data,
          hora_inicio: `${horaStr}:${minStr}`,
          hora_fim: `${horaFimStr}:${minFimStr}`,
          quadra_numero: q,
        });
      }

      hora += duracaoMedia;
    }
  });

  return slots;
}

// ============================================================================
// ESTILOS
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  tabsContainer: {
    flexDirection: "row",
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
    gap: 6,
  },
  tabActive: {
    borderBottomColor: "#7D3CFF",
  },
  tabText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#9CA3AF",
  },
  tabTextActive: {
    color: "#7D3CFF",
    fontWeight: "600",
  },
  abaContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "white",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dropdownButtonText: {
    fontSize: 14,
    color: "#374151",
    fontWeight: "500",
  },
  dropdownContent: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 8,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  dropdownItemText: {
    fontSize: 14,
    color: "#374151",
    fontWeight: "500",
  },
  dropdownItemSubtext: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  dropdownDivisor: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  quadrasButtonGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quadrasButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "white",
  },
  quadrasButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  quadrasButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  quadrasButtonTextActive: {
    color: "white",
  },
  duracaoBotaoGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  duracaoBotao: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "white",
    flex: 1,
    minWidth: 50,
    alignItems: "center",
  },
  duracaoBotaoActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  duracaoBotaoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  duracaoBotaoTextActive: {
    color: "white",
  },
  customQuadrasContainer: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8,
  },
  customQuadrasInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  customQuadrasButton: {
    backgroundColor: "#7D3CFF",
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  customQuadrasButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 12,
  },
  duracaoTabelaContainer: {
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 12,
  },
  duracaoTabelaRow: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  duracaoTabelaNome: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  duracaoTabelaBotoes: {
    flexDirection: "row",
    gap: 6,
  },
  duracaoTabelaBotao: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "white",
    alignItems: "center",
  },
  duracaoTabelaBotaoActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  duracaoTabelaBotaoText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
  },
  duracaoTabelaBotaoTextActive: {
    color: "white",
  },
  datasContainer: {
    gap: 12,
  },
  dataButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 12,
  },
  dataButtonLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  dataButtonValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 2,
  },
  botaoGerarDias: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 24,
    paddingVertical: 10,
    gap: 6,
    marginTop: 12,
  },
  botaoGerarDiasText: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
  },
  horariosDiasContainer: {
    marginTop: 16,
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  horariosDiasTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  horarioDiaCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  horarioDiaData: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  horarioDiaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  horarioDiaButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "white",
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  horarioDiaButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
  },
  horarioDiaSeparador: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  botaoPrincipal: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 24,
    paddingVertical: 12,
    gap: 8,
    marginBottom: 16,
  },
  botaoSecundario: {
    backgroundColor: "#10B981",
  },
  botaoPrincipalDisabled: {
    opacity: 0.5,
  },
  botaoPrincipalText: {
    fontSize: 14,
    fontWeight: "600",
    color: "white",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 12,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  infoCardLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  infoCardValue: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  distribuicaoButtonsContainer: {
    marginBottom: 16,
  },
  cronogramaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cronogramaButtons: {
    flexDirection: "row",
    gap: 8,
  },
  iconButton: {
    padding: 8,
    backgroundColor: "#7D3CFF",
    borderRadius: 6,
  },
  diaContainer: {
    marginBottom: 24,
  },
  diaLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: "#7D3CFF",
  },
  tabelaHeaderText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  tabelaHeader: {
    flexDirection: "row",
    backgroundColor: "#374151",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginBottom: 0,
  },
  tabelaLinhaEven: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    minHeight: 60,
    backgroundColor: "#F9FAFB",
  },
  tabelaLinhaOdd: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    minHeight: 60,
    backgroundColor: "#FFFFFF",
  },
  tabelaLinha: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    minHeight: 60,
  },
  tabelaCelula: {
    justifyContent: "center",
    borderRightWidth: 1,
    borderRightColor: "#E5E7EB",
    paddingHorizontal: 8,
  },
  tabelaCelulaUltima: {
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  colunaHorario: {
    flex: 0.8,
  },
  colunaCategoria: {
    flex: 1.2,
  },
  colunaJogo: {
    flex: 2,
  },
  horarioText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
  },
  quadraText: {
    fontSize: 10,
    color: "#6B7280",
    marginTop: 2,
  },
  seletorDropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: "#F9FAFB",
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  seletorText: {
    fontSize: 11,
    color: "#374151",
    flex: 1,
  },
  // TIME PICKER STYLES
  timePickerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  timePickerContainer: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
  },
  timePickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  timePickerHeaderButton: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  timePickerHeaderButtonConfirm: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  timePickerHeaderTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  timePickerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    gap: 12,
  },
  timePickerColumn: {
    alignItems: "center",
  },
  timePickerLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  timePickerInputContainer: {
    alignItems: "center",
  },
  timePickerArrowButton: {
    padding: 8,
  },
  timePickerInput: {
    width: 80,
    height: 60,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    textAlign: "center",
    fontSize: 32,
    fontWeight: "700",
    color: "#1F2937",
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  timePickerSeparator: {
    fontSize: 36,
    fontWeight: "700",
    color: "#1F2937",
  },
  timePickerPreview: {
    alignItems: "center",
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  timePickerPreviewText: {
    fontSize: 28,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
    paddingBottom: 20,
  },
  modalContainerCenter: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    maxHeight: "75%",
    width: "100%",
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalCloseButton: {
    padding: 8,
  },
  modalContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalGameItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  modalGameText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  cronogramaHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  botaoDivulgarPequeno: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#10B981",
    borderRadius: 6,
  },
  botaoDivulgarPequenoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
  },
  botoesGeracaoContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  botaoAutomatico: {
    flex: 1,
    backgroundColor: "#3B82F6",
  },
  botaoManual: {
    flex: 1,
    backgroundColor: "#10B981",
  },
  botaoDeletarSlot: {
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  timePickerButtons: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  timePickerCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  timePickerCancelButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
  },
  timePickerConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#7D3CFF",
    alignItems: "center",
  },
  timePickerConfirmButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  cardPartida: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardConteudo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardHorario: {
    fontSize: 16,
    fontWeight: "700",
    color: "#7D3CFF",
    minWidth: 50,
  },
  cardInfo: {
    flex: 1,
  },
  cardCategoria: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  cardJogadores: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  botaoEditar: {
    flexDirection: "row",
    backgroundColor: "#7D3CFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: "center",
    gap: 4,
  },
  botaoEditarText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  duracaoTabelaCustom: {
    paddingHorizontal: 8,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoriasChaveProntaContainer: {
    gap: 8,
    marginBottom: 12,
  },
  categoriasChaveProntaCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 12,
  },
  categoriasChaveProntaCardSelected: {
    backgroundColor: "#F3F4F6",
    borderColor: "#7D3CFF",
  },
  categoriasChaveProntaCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  categoriasChaveProntaNome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  categoriasChaveProntaInfo: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },

  botaoLimpezaDiscreta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    borderRadius: 4,
    backgroundColor: "#F5F5F5",
    gap: 4,
    alignSelf: "flex-end",
    marginRight: 16,
  },
  botaoLimpezaDiscretaText: {
    fontSize: 11,
    color: "#999",
    fontWeight: "500",
  },
});