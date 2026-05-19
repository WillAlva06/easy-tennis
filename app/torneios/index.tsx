// app/torneios/index.tsx - VERSÃO COMPLETA E CORRIGIDA
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

type Torneio = {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  descricao: string;
  categorias_aceitas: string[];
  max_inscritos_por_categoria: number;
  status: string;
  inscricoes_abertas: boolean;
  visibilidade: "publico" | "privado";
  tipo_inscricao: "livre" | "por_elo";
  config: {
    foto?: string;
    taxa_inscricao?: number;
    taxa_inscricao_simples?: number;
    taxa_inscricao_duplas?: number;
    taxa_inscricao_ambos?: number;
    formato_jogo?: string;
    periodo_inscricao_inicio?: string;
    periodo_inscricao_fim?: string;
    maximo_inscritos?: number;
  };
  empresa: {
    nome: string;
    logo_url: string | null;
  };
};

type TabType = "proximos" | "inscritos" | "finalizados";

// 🔗 Links das lojas — atualize após publicar o app
const APP_STORE_URL = "https://apps.apple.com/app/id_DO_APP";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.seuapp";

const RAIO_OPTIONS = [
  { label: "Sem filtro", value: "" },
  { label: "5 km", value: "5" },
  { label: "10 km", value: "10" },
  { label: "25 km", value: "25" },
  { label: "50 km", value: "50" },
  { label: "100 km", value: "100" },
];

const INSCRICOES_OPTIONS = [
  { label: "Todas", value: "" },
  { label: "Abertas", value: "abertas" },
  { label: "Fechadas", value: "fechadas" },
];

export default function TorneiosScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [torneios, setTorneios] = useState<Torneio[]>([]);
  const [filtro, setFiltro] = useState("");
  const [abaSelecionada, setAbaSelecionada] = useState<TabType>("proximos");
  const [filtroLocal, setFiltroLocal] = useState("");
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [selectedRaio, setSelectedRaio] = useState("");
  const [selectedEstado, setSelectedEstado] = useState("");
  const [selectedCidade, setSelectedCidade] = useState("");
  const [selectedInscricoes, setSelectedInscricoes] = useState("");
  const [estadosUnicos, setEstadosUnicos] = useState<string[]>([]);
  const [cidadesUnicos, setCidadesUnicos] = useState<string[]>([]);

  useEffect(() => {
    carregarTorneios();
  }, [abaSelecionada]);

  async function carregarTorneios() {
    try {
      setLoading(true);

      let query = supabase
        .from("torneios")
        .select(
          `
          *,
          empresa:empresas!empresa_id(nome, logo_url)
        `
        )
        .order("data_inicio", { ascending: false });

      // Filtrar por aba
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const hojeStr = hoje.toISOString().split('T')[0]; // "YYYY-MM-DD"

      if (abaSelecionada === "proximos") {
        // Mostra todos os torneios: sem filtro de data para preservar edições passadas
        // Ativos primeiro (data_fim >= hoje), encerrados por último
      } else if (abaSelecionada === "inscritos") {
        // Será filtrado no frontend após carregar dados do usuário
      } else if (abaSelecionada === "finalizados") {
        query = query.lt("data_fim", hojeStr);
      }
      
      const { data, error } = await query;

      if (error) {
        return;
      }

      // Processar dados
      const torneiosProcessados = (data || []).map((t: any) => ({
        ...t,
        empresa: Array.isArray(t.empresa) ? t.empresa[0] : t.empresa,
      }));

      setTorneios(torneiosProcessados);

      // Extrair estados e cidades únicos
      const estados = Array.from(new Set(torneiosProcessados.map((t: any) => t.estado || "").filter(Boolean))).sort();
      setEstadosUnicos(estados as string[]);

      // Extrair cidades do estado selecionado
      if (selectedEstado) {
        const cidades = Array.from(new Set(
          torneiosProcessados
            .filter((t: any) => t.estado === selectedEstado)
            .map((t: any) => t.cidade || "")
            .filter(Boolean)
        )).sort();
        setCidadesUnicos(cidades as string[]);
      }
    } catch (error) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    carregarTorneios();
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr + "T00:00:00Z");
    const dia = String(data.getUTCDate()).padStart(2, "0");
    const mes = String(data.getUTCMonth() + 1).padStart(2, "0");
    return `${dia}/${mes}`;
  }

  function calcularDiasRestantes(dataFim: string): number {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const fim = new Date(dataFim + "T00:00:00Z");
    const diff = fim.getTime() - hoje.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  // Filtrar torneios
  const torneiosFiltradosBase = torneios.filter((t) => {
    const matchFiltro = 
      t.nome.toLowerCase().includes(filtro.toLowerCase()) ||
      t.local.toLowerCase().includes(filtro.toLowerCase());
    
    const matchLocal = !filtroLocal || 
      t.local.toLowerCase().includes(filtroLocal.toLowerCase());
    
    return matchFiltro && matchLocal;
  });

  // Ordenar: ativos primeiro, encerrados por último
  const agora = new Date();
  const torneiosFiltrados = [...torneiosFiltradosBase].sort((a, b) => {
    const aEncerrado = new Date(a.data_fim + "T23:59:59Z") < agora;
    const bEncerrado = new Date(b.data_fim + "T23:59:59Z") < agora;
    if (aEncerrado && !bEncerrado) return 1;
    if (!aEncerrado && bEncerrado) return -1;
    return new Date(b.data_inicio).getTime() - new Date(a.data_inicio).getTime();
  });

  // Obter locais únicos para filtro
  const locaisUnicos = Array.from(new Set(torneios.map(t => t.local))).sort();

  function renderTorneio({ item }: { item: Torneio }) {
    const agora = new Date();
    // Verificar se o torneio já encerrou
    const torneioEncerrado = new Date(item.data_fim + "T23:59:59Z") < agora;
    const periodoInscricaoInicio = item.config?.periodo_inscricao_inicio 
      ? new Date(item.config.periodo_inscricao_inicio + "T00:00:00Z")
      : null;
    const periodoInscricaoFim = item.config?.periodo_inscricao_fim
      ? new Date(item.config.periodo_inscricao_fim + "T00:00:00Z")
      : null;
    
    // Determinar status das inscrições
    let statusInscricoes: "abertas" | "em_breve" | "encerradas" = "encerradas";
    
    if (item.inscricoes_abertas) {
      if (!periodoInscricaoInicio || agora >= periodoInscricaoInicio) {
        if (!periodoInscricaoFim || agora <= periodoInscricaoFim) {
          statusInscricoes = "abertas";
        } else {
          statusInscricoes = "encerradas";
        }
      } else {
        statusInscricoes = "em_breve";
      }
    } else {
      statusInscricoes = "encerradas";
    }
    
    // Calcular dias restantes
    function calcularDiasRestantes(dataFim: Date | null): number {
      if (!dataFim) return 0;
      const hoje = new Date();
      hoje.setUTCHours(0, 0, 0, 0);
      const fim = new Date(dataFim);
      fim.setUTCHours(0, 0, 0, 0);
      const diff = fim.getTime() - hoje.getTime();
      return Math.ceil(diff / (1000 * 60 * 60 * 24));
    }
    
    const diasAteAbertura = periodoInscricaoInicio ? calcularDiasRestantes(periodoInscricaoInicio) : 0;
    const diasAteEncerramento = periodoInscricaoFim ? calcularDiasRestantes(periodoInscricaoFim) : 0;
    
    const inscricoesAbertas = statusInscricoes === "abertas";

    return (
      <TouchableOpacity
        style={[styles.torneioCard, torneioEncerrado && { opacity: 0.75 }]}
        onPress={() => router.push(`/torneios/${item.id}` as any)}
        activeOpacity={0.7}
      >
        {item.config?.foto ? (
          <View>
            <Image
              source={{ uri: normalizeImageUrl(item.config.foto, "fotos")! }}
              style={styles.torneioFoto}
            />
            {torneioEncerrado && (
              <View style={{
                position: 'absolute', top: 10, left: 10,
                backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6,
                paddingHorizontal: 10, paddingVertical: 4,
                flexDirection: 'row', alignItems: 'center', gap: 4
              }}>
                <Ionicons name="flag" size={12} color="#FFF" />
                <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>ENCERRADO</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={[styles.torneioFoto, styles.torneioFotoPlaceholder]}>
            <Ionicons name="trophy" size={40} color={torneioEncerrado ? "#BBB" : "#999"} />
            {torneioEncerrado && (
              <View style={{
                position: 'absolute', top: 8, left: 8,
                backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6,
                paddingHorizontal: 10, paddingVertical: 4,
                flexDirection: 'row', alignItems: 'center', gap: 4
              }}>
                <Ionicons name="flag" size={12} color="#FFF" />
                <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>ENCERRADO</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.torneioInfo}>
          {/* Tags de Visibilidade e Tipo + Badge */}
          <View style={styles.tagsRowWithBadge}>
            <View style={styles.tagsRow}>
            <View style={[
              styles.tag,
              item.visibilidade === "publico" ? styles.tagPublico : styles.tagPrivado
            ]}>
              <Text style={[
                styles.tagText,
                item.visibilidade === "publico" ? styles.tagTextoPublico : styles.tagTextoPrivado
              ]}>
                {item.visibilidade === "publico" ? "Público" : "Privado"}
              </Text>
            </View>
            <View style={[
              styles.tag,
              item.tipo_inscricao === "livre" ? styles.tagLivre : styles.tagElo
            ]}>
              <Text style={[
                styles.tagText,
                item.tipo_inscricao === "livre" ? styles.tagTextoLivre : styles.tagTextoElo
              ]}>
                {item.tipo_inscricao === "livre" ? "Livre" : "ELO"}
              </Text>
            </View>
            </View>
            {statusInscricoes === "abertas" && (
              <View style={styles.badgeAberto}>
                <Text style={styles.badgeAbertoText}>Inscrições Abertas</Text>
              </View>
            )}
            {statusInscricoes === "em_breve" && (
              <View style={styles.badgeEmBreve}>
                <Text style={styles.badgeEmBreveText}>Inscrições em Breve</Text>
              </View>
            )}
            {statusInscricoes === "encerradas" && (
              <View style={styles.badgeEncerradas}>
                <Text style={styles.badgeEncerradasText}>Inscrições Encerradas</Text>
              </View>
            )}
          </View>

          {/* Título */}
          <Text style={styles.torneioNome} numberOfLines={2}>
            {item.nome}
          </Text>

          {/* Descrição */}
          {item.descricao && (
            <Text style={styles.descricao} numberOfLines={2}>
              {item.descricao}
            </Text>
          )}

          {/* Divisor */}
          <View style={styles.divisor} />

          {/* Informações principais */}
          <View style={styles.infoSection}>
            <View style={styles.infoItem}>
              <Ionicons name="business-outline" size={14} color="#999" />
              <Text style={styles.infoLabel}>Realização:</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {item.empresa?.nome || "N/A"}
              </Text>
            </View>

            <View style={styles.infoItem}>
              <Ionicons name="calendar-outline" size={14} color="#999" />
              <Text style={styles.infoLabel}>Data:</Text>
              <Text style={styles.infoValue}>
                {formatarData(item.data_inicio)} a {formatarData(item.data_fim)}
              </Text>
            </View>

            {item.config?.periodo_inscricao_inicio && (
              <View style={styles.infoItem}>
                <Ionicons name="document-text-outline" size={14} color="#999" />
                <Text style={styles.infoLabel}>Inscrições:</Text>
                <Text style={styles.infoValue}>
                  {formatarData(item.config.periodo_inscricao_inicio)} a {formatarData(item.config.periodo_inscricao_fim || item.data_inicio)}
                </Text>
              </View>
            )}
          </View>

          {/* Footer com preço, tempo restante e compartilhar */}
          <View style={styles.torneioFooter}>
            <View style={styles.torneioPreco}>
              <Text style={styles.torneioPrecoLabel}>A partir de</Text>
              <Text style={styles.torneioPrecoValor}>
                R$ {Math.min(
                  item.config?.taxa_inscricao_simples || item.config?.taxa_inscricao || 0,
                  item.config?.taxa_inscricao_duplas || item.config?.taxa_inscricao || 0,
                  item.config?.taxa_inscricao_ambos || item.config?.taxa_inscricao || 0
                ).toFixed(2)}
              </Text>
            </View>

            <View style={styles.torneioFooterRight}>
              {statusInscricoes === "abertas" && (
                <View style={styles.torneioInscricoes}>
                  <Ionicons name="time-outline" size={14} color="#FF9500" />
                  <Text style={styles.torneioInscricoesText}>
                    {diasAteEncerramento <= 0 ? "Fecha hoje" : diasAteEncerramento === 1 ? "Fecha amanhã" : `Fecha em ${diasAteEncerramento} dias`}
                  </Text>
                </View>
              )}
              {statusInscricoes === "em_breve" && (
                <View style={styles.torneioInscricoes}>
                  <Ionicons name="time-outline" size={14} color="#FF9500" />
                  <Text style={styles.torneioInscricoesText}>
                    {diasAteAbertura <= 0 ? "Abre hoje" : diasAteAbertura === 1 ? "Abre amanhã" : `Abre em ${diasAteAbertura} dias`}
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.shareButton}
                onPress={(e) => {
                  e.stopPropagation();
                  Share.share({
                    title: item.nome,
                    message: `🎾 ${item.nome}\n📅 ${formatarData(item.data_inicio)} a ${formatarData(item.data_fim)}\n📍 ${item.local}\n\nInscreva-se pelo app +Tennis:\n🍎 iOS: ${APP_STORE_URL}\n🤖 Android: ${PLAY_STORE_URL}`,
                  });
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="share-social-outline" size={20} color="#7D3CFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Torneios" subtitle="Encontre competições" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando torneios...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Torneios" subtitle="Encontre competições" showBack />

      <View style={styles.content}>
        {/* Busca + Botão de Filtro */}
        <View style={styles.searchFilterRow}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar torneios..."
              placeholderTextColor="#999"
              value={filtro}
              onChangeText={setFiltro}
            />
          </View>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={() => setShowFiltersModal(true)}
          >
            <Ionicons name="filter" size={20} color="#7D3CFF" />
          </TouchableOpacity>
        </View>

        {/* Lista de Torneios */}
        {torneiosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={64} color="#CCC" />
            <Text style={styles.emptyTitle}>Nenhum torneio encontrado</Text>
            <Text style={styles.emptyText}>
              {filtro
                ? "Tente ajustar sua busca"
                : "Novos torneios serão exibidos aqui"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={torneiosFiltrados}
            renderItem={renderTorneio}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl 
                refreshing={refreshing} 
                onRefresh={onRefresh}
                tintColor="#7D3CFF"
              />
            }
          />
        )}
      </View>

      {/* Modal de Filtros */}
      <Modal
        visible={showFiltersModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFiltersModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header do Modal */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setShowFiltersModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {/* Conteúdo dos Filtros */}
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Estado</Text>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  inputSearchStyle={styles.inputSearchStyle}
                  iconStyle={styles.iconStyle}
                  data={estadosUnicos.map(e => ({ label: e, value: e }))}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder="Selecione"
                  search
                  value={selectedEstado}
                  onChange={(item) => {
                    setSelectedEstado(item.value);
                    setSelectedCidade("");
                  }}
                />
              </View>

              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Cidade</Text>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  inputSearchStyle={styles.inputSearchStyle}
                  iconStyle={styles.iconStyle}
                  data={cidadesUnicos.map(c => ({ label: c, value: c }))}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder="Selecione"
                  search
                  value={selectedCidade}
                  onChange={(item) => setSelectedCidade(item.value)}
                  disable={!selectedEstado}
                />
              </View>

              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Raio de Busca</Text>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  inputSearchStyle={styles.inputSearchStyle}
                  iconStyle={styles.iconStyle}
                  data={RAIO_OPTIONS}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder="Selecione"
                  value={selectedRaio}
                  onChange={(item) => setSelectedRaio(item.value)}
                />
              </View>

              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Inscricoes</Text>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  inputSearchStyle={styles.inputSearchStyle}
                  iconStyle={styles.iconStyle}
                  data={INSCRICOES_OPTIONS}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder="Selecione"
                  value={selectedInscricoes}
                  onChange={(item) => setSelectedInscricoes(item.value)}
                />
              </View>
            </ScrollView>

            {/* Footer do Modal */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.clearButton}
                onPress={() => {
                  setSelectedRaio("");
                  setSelectedEstado("");
                  setSelectedCidade("");
                  setSelectedInscricoes("");
                  setFiltro("");
                }}
              >
                <Text style={styles.clearButtonText}>Limpar Filtros</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyButton}
                onPress={() => setShowFiltersModal(false)}
              >
                <Text style={styles.applyButtonText}>Aplicar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
  searchFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#F8F9FA",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: "#FFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filterButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F0E8FF",
    borderRadius: 24,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#333",
  },
  abasContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  abasContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  abaButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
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
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  abaTextActive: {
    color: "#7D3CFF",
  },
  filtrosWrapper: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  filtrosContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filtroChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filtroChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  filtroChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  filtroChipTextActive: {
    color: "#7D3CFF",
  },
  listContent: {
    padding: 20,
    gap: 16,
  },
  torneioCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  torneioFoto: {
    width: "100%",
    height: 160,
    backgroundColor: "#F8F9FA",
  },
  torneioFotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  tagsRowWithBadge: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 4,
  },
  badgeAberto: {
    backgroundColor: "#34C759",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#15802f",
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    height: 24,
    justifyContent: "center",
  },
  badgeAbertoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  badgeEmBreve: {
    backgroundColor: "#FF9500",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#CC7700",
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    height: 24,
    justifyContent: "center",
  },
  badgeEmBreveText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  badgeEncerradas: {
    backgroundColor: "#999",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#666",
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    height: 24,
    justifyContent: "center",
  },
  badgeEncerradasText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  torneioInfo: {
    padding: 16,
    gap: 4,
  },
  torneioNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 2,
  },
  tagsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 24,
    borderWidth: 1,
    height: 24,
    justifyContent: "center",
  },
  tagPublico: {
    backgroundColor: "#E8F5E9",
    borderColor: "#34C759",
  },
  tagPrivado: {
    backgroundColor: "#f78383",
    borderColor: "#921212",
  },
  tagLivre: {
    backgroundColor: "#E3F2FD",
    borderColor: "#007AFF",
  },
  tagElo: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
  },
  tagTextoPublico: {
    color: "#34C759",
  },
  tagTextoPrivado: {
    color: "#ffffff",
  },
  tagTextoLivre: {
    color: "#007AFF",
  },
  tagTextoElo: {
    color: "#7D3CFF",
  },
  infoSection: {
    gap: 4,
    marginVertical: 0,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoLabel: {
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
    marginRight: 2,
  },
  infoValue: {
    fontSize: 12,
    color: "#888888",
    fontWeight: "600",
  },
  descricao: {
    fontSize: 13,
    color: "#777",
    lineHeight: 18,
    marginTop: 0,
    marginBottom: 0,
  },
  divisor: {
    height: 1,
    backgroundColor: "#E0E0E0",
    marginVertical: 8,
  },
  torneioFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  torneioPreco: {
    gap: 2,
  },
  torneioPrecoLabel: {
    fontSize: 12,
    color: "#999",
  },
  torneioPrecoValor: {
    fontSize: 18,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  torneioFooterRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shareButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F0FF",
    justifyContent: "center",
    alignItems: "center",
  },
  torneioInscricoes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  torneioInscricoesText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FF9500",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "90%",
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  filterGroup: {
    marginBottom: 20,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  dropdown: {
    backgroundColor: "#F8F9FA",
    borderColor: "#E0E0E0",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    height: 44,
  },
  placeholderStyle: {
    fontSize: 14,
    color: "#999",
  },
  selectedTextStyle: {
    fontSize: 14,
    color: "#333",
  },
  inputSearchStyle: {
    fontSize: 14,
    borderRadius: 12,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  clearButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#F8F9FA",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    justifyContent: "center",
    alignItems: "center",
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  applyButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#7D3CFF",
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  applyButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
});
