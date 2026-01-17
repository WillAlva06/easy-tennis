// app/torneios/[id].tsx
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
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
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { useElo } from "../../hooks/useElo";
import { getCategoriaByElo } from "../../utils/eloCategory";
import { notifyTournamentRegistration } from "../../lib/notifications";
import BottomTabBar from '@/components/BottomTabBar';

type Tournament = {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  sistema_disputa: string;
  categorias_aceitas: string[];
  visibilidade: "publico" | "privado";
  tipo_inscricao: "livre" | "por_elo";
  inscricoes_abertas: boolean;
  empresa_id: string;
  config: {
    taxa_inscricao?: number;
    taxa_inscricao_simples?: number;
    taxa_inscricao_duplas?: number;
    taxa_inscricao_ambos?: number;
    periodo_inscricao_inicio?: string;
    periodo_inscricao_fim?: string;
  };
  empresa: {
    nome: string;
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

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  const [minhaInscricao, setMinhaInscricao] = useState<Inscricao | null>(null);
  const [categoriasComChaves, setCategoriasComChaves] = useState<string[]>([]);

  // Modais
  const [showAccessDeniedModal, setShowAccessDeniedModal] = useState(false);
  const [showSolicitacaoModal, setShowSolicitacaoModal] = useState(false);
  const [showInscricaoModal, setShowInscricaoModal] = useState(false);
  const [showAvisoNivelModal, setShowAvisoNivelModal] = useState(false);
  const [mensagemSolicitacao, setMensagemSolicitacao] = useState("");
  const [justificativaInscricao, setJustificativaInscricao] = useState("");

  // Inscrição
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [tipoInscricao, setTipoInscricao] = useState<"simples" | "duplas" | "ambos">("simples");

  useEffect(() => {
    loadTournamentData();
  }, [id]);

  async function loadTournamentData() {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from("torneios")
        .select(
          `
          *,
          empresa:empresas!empresa_id(nome, logo_url)
        `
        )
        .eq("id", id)
        .single();

      if (error) {
        return;
      }

      const tournamentData = {
        ...data,
        empresa: Array.isArray(data.empresa) ? data.empresa[0] : data.empresa,
      };

      setTournament(tournamentData);

      // VERIFICAR ACESSO A TORNEIOS PRIVADOS
      if (tournamentData.visibilidade === "privado") {
        let userHasAccess = false;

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
    } catch (error) {
    } finally {
      setLoading(false);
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

    try {
      const categoriaElo = getCategoriaByElo(currentElo);
      const categoriaSugerida = getCategoriaSugerida();
      const nivelSelecionado = getNivelDaCategoria(categoriaSelecionada);
      const nivelSugerido = getNivelDaCategoria(categoriaSugerida);
      
      // Determinar status da inscrição
      let status = "aprovada";
      
      if (tournament.tipo_inscricao === "livre") {
        status = "aprovada";
      } else if (tournament.tipo_inscricao === "por_elo") {
        // Aprova automaticamente se categoria >= sugerida
        // Fica pendente se categoria < sugerida
        status = nivelSelecionado >= nivelSugerido ? "aprovada" : "pendente";
      }
      
      const { error } = await supabase.from("torneio_inscricoes").insert({
        torneio_id: id,
        jogador_id: user.id,
        categoria: categoriaSelecionada,
        tipo_inscricao: tipoInscricao,
        status: status,
        elo_no_momento: currentElo,
        categoria_sugerida: categoriaElo,
        observacoes: justificativaInscricao.trim() || null,
      });

      if (error) {
        if (error.code === "23505") {
          Alert.alert("Aviso", "Você já está inscrito nesta categoria.");
        } else {
          throw error;
        }
        return;
      }

      setShowInscricaoModal(false);
      setShowAvisoNivelModal(false);
      setJustificativaInscricao("");

      const mensagem =
        status === "aprovada"
          ? "Inscrição realizada com sucesso!"
          : "Inscrição enviada! Aguarde aprovação do organizador (categoria abaixo do seu nível).";

      // Enviar notificação de confirmação
      if (status === "aprovada") {
        notifyTournamentRegistration(
          user.id,
          tournament.nome,
          id as string
        ).catch(console.error);
      }

      Alert.alert("Sucesso", mensagem);
      loadTournamentData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível realizar a inscrição. Tente novamente.");
    }
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function formatarCategoria(cat: string): string {
    if (cat.startsWith("custom_")) {
      const partes = cat.split("_");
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
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  if (!tournament) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.emptyText}>Torneio não encontrado</Text>
        </View>
      </View>
    );
  }

  // Modal de Acesso Negado
  if (showAccessDeniedModal) {
    return (
      <Modal visible={true} animationType="slide" transparent={false}>
        <View style={styles.modalContainer}>
          <View style={styles.accessDeniedContent}>
            <Ionicons name="lock-closed" size={80} color="#FF9500" />
            <Text style={styles.accessDeniedTitle}>Torneio Privado</Text>
            <Text style={styles.accessDeniedText}>
              Este é um torneio privado. Você precisa solicitar acesso ao organizador para
              visualizar os detalhes e se inscrever.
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
      <Modal visible={true} animationType="slide" transparent={true}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalOverlay}>
              <View style={styles.solicitacaoModal}>
                <Text style={styles.solicitacaoTitle}>Solicitar Acesso</Text>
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

  // Modal de Inscrição
  if (showInscricaoModal) {
    const categoriaSugerida = getCategoriaSugerida();
    const categoriaElo = getCategoriaByElo(currentElo);

    return (
      <Modal visible={true} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.inscricaoModal}>
            <Text style={styles.inscricaoTitle}>Inscrever-se no Torneio</Text>

            {tournament.tipo_inscricao === "por_elo" && (
              <View style={styles.eloInfo}>
                <Ionicons name="information-circle" size={20} color="#7D3CFF" />
                <Text style={styles.eloInfoText}>
                  Seu ELO: {currentElo} ({categoriaElo})
                </Text>
              </View>
            )}

            <Text style={styles.inscricaoLabel}>Selecione a categoria:</Text>
            <ScrollView style={styles.categoriasList}>
              {tournament.categorias_aceitas.map((cat) => (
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

            <Text style={styles.inscricaoLabel}>Tipo de inscrição:</Text>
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
          </View>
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

  return (
    <View style={styles.container}>
      <AppHeader
        title={tournament.nome}
        subtitle={tournament.empresa.nome}
        showBack
      />
      <ScrollView>

        {/* Informações do Torneio */}
        <View style={styles.content}>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="business" size={20} color="#666" />
              <Text style={styles.infoText}>{tournament.empresa.nome}</Text>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="location" size={20} color="#666" />
              <Text style={styles.infoText}>{tournament.local}</Text>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="calendar" size={20} color="#666" />
              <Text style={styles.infoText}>
                {formatarData(tournament.data_inicio)} a {formatarData(tournament.data_fim)}
              </Text>
            </View>

            {tournament.config?.periodo_inscricao_inicio &&
              tournament.config?.periodo_inscricao_fim && (
                <View style={styles.infoRow}>
                  <Ionicons name="clipboard" size={20} color="#666" />
                  <View>
                    <Text style={styles.infoLabel}>Período de inscrição:</Text>
                    <Text style={styles.infoText}>
                      {formatarData(tournament.config.periodo_inscricao_inicio)} a{" "}
                      {formatarData(tournament.config.periodo_inscricao_fim)}
                    </Text>
                  </View>
                </View>
              )}
          </View>

          {/* Botão de Inscrição */}
          {tournament.inscricoes_abertas && (
            <>
              {/* Categorias - Só mostra se NÃO estiver inscrito */}
              {!minhaInscricao && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Categorias Aceitas</Text>
                  <View style={styles.categoriaChips}>
                    {tournament.categorias_aceitas.map((cat) => (
                      <View key={cat} style={styles.categoriaChip}>
                        <Text style={styles.categoriaChipText}>{formatarCategoria(cat)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            <View style={styles.inscricaoSection}>
              {minhaInscricao ? (
                <View style={styles.inscritoCard}>
                  <View style={styles.inscritoHeader}>
                    <Ionicons name="checkmark-circle" size={48} color="#27C46E" />
                    <Text style={styles.inscritoTitle}>Você está inscrito!</Text>
                  </View>
                  
                  <View style={styles.inscritoInfo}>
                    <View style={styles.inscritoRow}>
                      <Ionicons name="trophy" size={18} color="#666" />
                      <Text style={styles.inscritoLabel}>Categoria:</Text>
                      <Text style={styles.inscritoValue}>{formatarCategoria(minhaInscricao.categoria)}</Text>
                    </View>
                    
                    <View style={styles.inscritoRow}>
                      <Ionicons name="information-circle" size={18} color="#666" />
                      <Text style={styles.inscritoLabel}>Status:</Text>
                      <Text style={[styles.inscritoValue, {
                        color: minhaInscricao.status === "aprovada" ? "#27C46E" : 
                               minhaInscricao.status === "pendente" ? "#FFB800" : "#FF6B6B"
                      }]}>
                        {minhaInscricao.status === "aprovada"
                          ? "Aprovada"
                          : minhaInscricao.status === "pendente"
                          ? "Aguardando aprovação"
                          : "Rejeitada"}
                      </Text>
                    </View>
                  </View>
                  
                  {categoriasComChaves.includes(minhaInscricao.categoria) ? (
                    <TouchableOpacity
                      style={styles.verChavesButton}
                      onPress={() => router.push(`/torneios/${id}/chaves/${minhaInscricao.categoria}` as any)}
                    >
                      <Ionicons name="git-network" size={20} color="#FFF" />
                      <Text style={styles.verChavesButtonText}>Ver Chaves</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.inscritoAviso}>
                      <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                      <Text style={styles.inscritoAvisoText}>
                        Em breve as chaves e horários estarão disponíveis!
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.inscreverButton}
                  onPress={() => setShowInscricaoModal(true)}
                >
                  <Ionicons name="add-circle" size={24} color="#FFF" />
                  <Text style={styles.inscreverButtonText}>Inscrever-se</Text>
                </TouchableOpacity>
              )}
            </View>
            </>
          )}
        </View>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
  },
  content: {
    padding: 16,
  },
  infoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#999",
    marginBottom: 2,
  },
  infoText: {
    fontSize: 14,
    color: "#333",
  },
  section: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 12,
  },
  categoriaChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    backgroundColor: "#F0EBFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  categoriaChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  inscricaoSection: {
    marginTop: 8,
  },
  inscritoCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: "#27C46E",
  },
  inscritoHeader: {
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  inscritoTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#27C46E",
  },
  inscritoInfo: {
    gap: 12,
    marginBottom: 16,
  },
  inscritoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inscritoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  inscritoValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    flex: 1,
  },
  verChavesButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 12,
    padding: 14,
    gap: 8,
    marginTop: 4,
  },
  verChavesButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
  inscritoAviso: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0EBFF",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  inscritoAvisoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7D3CFF",
    flex: 1,
    lineHeight: 18,
  },
  inscreverButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  inscreverButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  // Modal de Acesso Negado
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  accessDeniedContent: {
    alignItems: "center",
    gap: 16,
  },
  accessDeniedTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
  },
  accessDeniedText: {
    fontSize: 16,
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
    marginTop: 8,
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
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginTop: 16,
    width: "100%",
  },
  solicitarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
  },
  voltarButton: {
    marginTop: 16,
    padding: 12,
  },
  voltarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  // Modal de Solicitação
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  solicitacaoModal: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
  },
  solicitacaoTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  solicitacaoSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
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
    maxHeight: "80%",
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
    maxHeight: 200,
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
});
