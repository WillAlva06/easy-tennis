// app/empresa/criar-ranking.tsx
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

const CATEGORIAS = [
  { id: "grand_slam", label: "Grand Slam", nivel: "Avançado" },
  { id: "master_1000", label: "Master 1000", nivel: "Intermediário A" },
  { id: "atp_500", label: "ATP 500", nivel: "Intermediário B" },
  { id: "atp_250", label: "ATP 250", nivel: "Intermediário C" },
  { id: "challenger", label: "Challenger", nivel: "Básico" },
  { id: "qualifying", label: "Qualifying", nivel: "Iniciante" },
];

const FORMATOS = [
  {
    id: "atp",
    label: "ATP Style",
    descricao: "Sistema de pontos por vitória/derrota",
    icon: "trophy",
    explicacao: `**Como funciona:**

• Pontos fixos por vitória (ex: 100 pts)
• Pode limitar quantos jogos contam por mês
• Ranking único ou com categorias

**Ideal para:** Rankings simples e diretos

**Exemplo:**
- João ganha 3 jogos: 300 pts
- Maria ganha 5 jogos: 500 pts
- Maria lidera o ranking!`,
  },
  {
    id: "maui",
    label: "Maui",
    descricao: "6 categorias com promoção/rebaixamento",
    icon: "podium",
    explicacao: `**Como funciona:**

• 6 categorias (Grand Slam, Master 1000, ATP 500, ATP 250, Challenger, Qualifying)
• Pontos por vitória variam por categoria
• Promoção/rebaixamento mensal
• Saldo de games conta como desempate

**Ideal para:** Clubes com muitos jogadores de níveis diferentes

**Exemplo:**
- Top 2 de cada categoria sobem
- Bottom 2 de cada categoria descem
- Sistema dinâmico e competitivo!`,
  },
  {
    id: "avancado",
    label: "Avançado",
    descricao: "Pontos variáveis e bônus personalizáveis",
    icon: "star",
    explicacao: `**Como funciona:**

• Pontos variáveis por vitória
• Bônus por placar elástico (6-0, 6-1)
• Bônus por sequências de vitórias
• Penalidade por inatividade (opcional)

**Ideal para:** Quem quer um sistema mais complexo e motivador

**Exemplo:**
- Vitória normal: 10 pts
- Vitória 6-0 6-0: +5 pts bônus
- 3 vitórias seguidas: +3 pts bônus`,
  },
  {
    id: "elo",
    label: "ELO Rating",
    descricao: "Sistema de rating dinâmico",
    icon: "analytics",
    explicacao: `**Como funciona:**

• Cada jogador tem um "rating" (ex: 1500)
• Ganhar de alguém melhor = MUITOS pontos
• Ganhar de alguém pior = POUCOS pontos
• Ranking único, sem categorias fixas
• ELO específico do ranking (isolado do app)

**Ideal para:** Sistema justo que valoriza vitórias difíceis

**Exemplo:**
- João (1800) vs Pedro (1500)
- Se Pedro ganhar: +32 pts
- Se João ganhar: +8 pts`,
  },
];

const PERIODOS = [
  { id: "mensal", label: "Mensal" },
  { id: "trimestral", label: "Trimestral" },
  { id: "semestral", label: "Semestral" },
  { id: "anual", label: "Anual" },
  { id: "permanente", label: "Permanente" },
];

const TIPOS_ESTRUTURA = [
  { id: "unico", label: "Ranking Único", descricao: "Todos competem no mesmo ranking" },
  { id: "por_categoria", label: "Rankings por Categoria", descricao: "Cada categoria tem seu próprio ranking" },
];

const TIPOS_CONFRONTO = [
  { id: "livres", label: "Livres", descricao: "Qualquer jogador pode jogar contra qualquer jogador" },
  { id: "por_categoria", label: "Por Categoria", descricao: "Só pode jogar contra jogadores da mesma categoria" },
  { id: "por_faixa", label: "Por Faixa de Rating", descricao: "Grupos baseados no rating (apenas para ELO)" },
];

const TIPOS_ACESSO = [
  {
    id: "aberto",
    label: "Aberto",
    descricao: "Qualquer jogador pode se inscrever",
    icon: "earth",
  },
  {
    id: "privado",
    label: "Privado",
    descricao: "Apenas jogadores convidados",
    icon: "lock-closed",
  },
  {
    id: "por_convite",
    label: "Por Convite",
    descricao: "Inscrições precisam de aprovação",
    icon: "hand-left",
  },
];

export default function CriarRankingScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [etapa, setEtapa] = useState(1); // 1: Básico, 2: Configurações, 3: Acesso

  // Modal de explicação
  const [showExplicacaoModal, setShowExplicacaoModal] = useState(false);
  const [formatoExplicacao, setFormatoExplicacao] = useState<any>(null);

  // Etapa 1: Informações Básicas
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [formato, setFormato] = useState("atp");
  const [periodo, setPeriodo] = useState("mensal");

  // Etapa 2: Configurações
  const [categorias, setCategorias] = useState<string[]>([]);
  const [maximoJogadores, setMaximoJogadores] = useState("");
  const [maxJogosMesJogador, setMaxJogosMesJogador] = useState("");
  const [tipoPartida, setTipoPartida] = useState("ambos");
  
  // NOVOS: Estrutura e Tipo de Confronto
  const [estruturaRanking, setEstruturaRanking] = useState("unico");
  const [tipoConfronto, setTipoConfronto] = useState("livres");
  const [maxJogosPeriodo, setMaxJogosPeriodo] = useState("10");
  const [maxConfrontosRepetidos, setMaxConfrontosRepetidos] = useState("2");
  const [tamanhoGruposElo, setTamanhoGruposElo] = useState("4");

  // Etapa 3: Controle de Acesso
  const [tipoAcesso, setTipoAcesso] = useState("aberto");
  const [regras, setRegras] = useState("");

  // Configurações específicas por formato
  const [configATP, setConfigATP] = useState({
    pontos_vitoria: "100",
    pontos_derrota_forfeito: "0",
    limite_jogos_mes: "0", // 0 = sem limite
  });

  const [configMaui, setConfigMaui] = useState({
    max_jogos_mes: "6",
  });

  const [configAvancado, setConfigAvancado] = useState({
    pontos_vitoria_base: "10",
    bonus_placar_elastico: "5", // 6-0 ou 6-1
    bonus_sequencia_3: "3", // 3 vitórias seguidas
    bonus_sequencia_5: "5", // 5 vitórias seguidas
    penalidade_inatividade: "true",
    dias_inatividade: "30",
    percentual_penalidade: "10", // % de perda por mês
  });

  const [configElo, setConfigElo] = useState({
    valor_inicial_baseado_perfil: "true", // true = baseado na categoria do perfil
    valor_inicial_padrao: "1500",
    fator_k: "32",
    periodo_calibracao: "10", // primeiros 10 jogos
    fator_k_calibracao: "40", // K maior durante calibração
  });

  function toggleCategoria(id: string) {
    if (categorias.includes(id)) {
      setCategorias(categorias.filter((c) => c !== id));
    } else {
      setCategorias([...categorias, id]);
    }
  }

  function abrirExplicacao(fmt: any) {
    setFormatoExplicacao(fmt);
    setShowExplicacaoModal(true);
  }

  function validarEtapa1(): boolean {
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome do ranking");
      return false;
    }
    return true;
  }

  function validarEtapa2(): boolean {
    // Maui sempre tem 6 categorias fixas
    if (formato === "maui") {
      return true;
    }
    
    // ELO não precisa de categorias
    if (formato === "elo") {
      return true;
    }
    
    // Outros formatos precisam de pelo menos uma categoria
    if (categorias.length === 0) {
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
      return false;
    }
    
    return true;
  }

  async function handleCriarRanking() {
    if (!validarEtapa2()) return;

    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Usuário não autenticado");

      // Preparar configurações por formato
      let config_atp = null;
      let config_maui = null;
      let config_avancado = null;
      let config_elo = null;

      switch (formato) {
        case "atp":
          config_atp = {
            pontos_vitoria: parseInt(configATP.pontos_vitoria),
            pontos_derrota_forfeito: parseInt(configATP.pontos_derrota_forfeito),
            limite_jogos_mes: parseInt(configATP.limite_jogos_mes),
          };
          break;

        case "maui":
          config_maui = {
            max_jogos_mes: parseInt(configMaui.max_jogos_mes),
            categorias_maui: {
              "Grand Slam": { pontos_vitoria: 150, pontos_derrota: 0 },
              "Master 1000": { pontos_vitoria: 120, pontos_derrota: 0 },
              "ATP 500": { pontos_vitoria: 100, pontos_derrota: 0 },
              "ATP 250": { pontos_vitoria: 80, pontos_derrota: 0 },
              Challenger: { pontos_vitoria: 60, pontos_derrota: 0 },
              Qualifying: { pontos_vitoria: 40, pontos_derrota: 0 },
            },
          };
          break;

        case "avancado":
          config_avancado = {
            pontos_vitoria_base: parseInt(configAvancado.pontos_vitoria_base),
            bonus_placar_elastico: parseInt(configAvancado.bonus_placar_elastico),
            bonus_sequencia_3: parseInt(configAvancado.bonus_sequencia_3),
            bonus_sequencia_5: parseInt(configAvancado.bonus_sequencia_5),
            penalidade_inatividade: configAvancado.penalidade_inatividade === "true",
            dias_inatividade: parseInt(configAvancado.dias_inatividade),
            percentual_penalidade: parseInt(configAvancado.percentual_penalidade),
          };
          break;

        case "elo":
          config_elo = {
            valor_inicial_baseado_perfil: configElo.valor_inicial_baseado_perfil === "true",
            valor_inicial_padrao: parseInt(configElo.valor_inicial_padrao),
            fator_k: parseInt(configElo.fator_k),
            periodo_calibracao: parseInt(configElo.periodo_calibracao),
            fator_k_calibracao: parseInt(configElo.fator_k_calibracao),
            // Mapeamento de rating inicial por categoria
            rating_por_categoria: {
              grand_slam: 1800,
              master_1000: 1600,
              atp_500: 1400,
              atp_250: 1200,
              challenger: 1000,
              qualifying: 800,
            },
          };
          break;
      }

      // Criar ranking
      const { error } = await supabase.from("rankings").insert({
        profile_id: user.id,
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        formato,
        periodo,
        categorias: formato === "maui" ? ["grand_slam", "master_1000", "atp_500", "atp_250", "challenger", "qualifying"] : (formato === "elo" ? [] : categorias),
        maximo_jogadores: parseInt(maximoJogadores || "0"),
        max_jogos_mes_jogador: parseInt(maxJogosMesJogador || "0"),
        tipo_partida: tipoPartida,
        tipo_acesso: tipoAcesso,
        regras: regras.trim() || null,
        status: "ativo",
        // NOVOS CAMPOS
        estrutura_ranking: formato === "maui" ? "por_categoria" : (formato === "elo" ? "unico" : estruturaRanking),
        tipo_confronto: formato === "maui" ? "por_categoria" : tipoConfronto,
        max_jogos_periodo: parseInt(maxJogosPeriodo),
        max_confrontos_repetidos: parseInt(maxConfrontosRepetidos),
        tamanho_grupos_elo: formato === "elo" && tipoConfronto === "por_faixa" ? parseInt(tamanhoGruposElo) : null,
        config_atp,
        config_maui,
        config_avancado,
        config_elo,
      });

      if (error) throw error;

      Alert.alert("Sucesso!", "Ranking criado com sucesso!", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível criar o ranking");
    } finally {
      setLoading(false);
    }
  }

  function renderEtapa1() {
    return (
      <View>
        {/* Nome */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Nome do Ranking <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={nome}
            onChangeText={setNome}
            placeholder="Ex: Ranking Mensal do Condomínio"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Descrição */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={descricao}
            onChangeText={setDescricao}
            placeholder="Descreva o ranking..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Formato */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Formato <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.formatoGrid}>
            {FORMATOS.map((fmt) => (
              <View key={fmt.id} style={{ width: "48%" }}>
                <TouchableOpacity
                  style={[styles.formatoCard, formato === fmt.id && styles.formatoCardActive]}
                  onPress={() => setFormato(fmt.id)}
                >
                  <Ionicons
                    name={fmt.icon as any}
                    size={28}
                    color={formato === fmt.id ? "#FFF" : "#7D3CFF"}
                  />
                  <Text style={[styles.formatoLabel, formato === fmt.id && styles.formatoLabelActive]}>
                    {fmt.label}
                  </Text>
                  <Text style={[styles.formatoDesc, formato === fmt.id && styles.formatoDescActive]}>
                    {fmt.descricao}
                  </Text>
                </TouchableOpacity>
                
                {/* Botão "Como Funciona?" */}
                <TouchableOpacity
                  style={styles.infoButton}
                  onPress={() => abrirExplicacao(fmt)}
                >
                  <Ionicons name="information-circle-outline" size={16} color="#7D3CFF" />
                  <Text style={styles.infoButtonText}>Como funciona?</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        {/* Período */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Período <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.periodoButtons}>
            {PERIODOS.map((per) => (
              <TouchableOpacity
                key={per.id}
                style={[styles.periodoButton, periodo === per.id && styles.periodoButtonActive]}
                onPress={() => setPeriodo(per.id)}
              >
                <Text style={[styles.periodoButtonText, periodo === per.id && styles.periodoButtonTextActive]}>
                  {per.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={styles.nextButton}
          onPress={() => {
            if (validarEtapa1()) setEtapa(2);
          }}
        >
          <Text style={styles.nextButtonText}>Próximo</Text>
          <Ionicons name="arrow-forward" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
    );
  }

  function renderEtapa2() {
    // Maui tem configuração fixa
    const isMaui = formato === "maui";
    const isElo = formato === "elo";
    
    return (
      <View>
        {/* NOVO: Estrutura do Ranking (exceto Maui e ELO) */}
        {!isMaui && !isElo && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Estrutura do Ranking <Text style={styles.required}>*</Text>
            </Text>
            <Text style={styles.hint}>Como os jogadores serão organizados</Text>
            {TIPOS_ESTRUTURA.map((est) => (
              <TouchableOpacity
                key={est.id}
                style={[styles.optionCard, estruturaRanking === est.id && styles.optionCardActive]}
                onPress={() => setEstruturaRanking(est.id)}
              >
                <View style={styles.optionHeader}>
                  <Ionicons
                    name={estruturaRanking === est.id ? "radio-button-on" : "radio-button-off"}
                    size={24}
                    color={estruturaRanking === est.id ? "#7D3CFF" : "#9CA3AF"}
                  />
                  <Text style={[styles.optionLabel, estruturaRanking === est.id && styles.optionLabelActive]}>
                    {est.label}
                  </Text>
                </View>
                <Text style={styles.optionDesc}>{est.descricao}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* NOVO: Tipo de Confronto (exceto Maui) */}
        {!isMaui && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Tipo de Confronto <Text style={styles.required}>*</Text>
            </Text>
            <Text style={styles.hint}>Quem pode jogar contra quem</Text>
            {TIPOS_CONFRONTO.filter(tc => !isElo || tc.id !== "por_categoria").map((tc) => (
              <TouchableOpacity
                key={tc.id}
                style={[styles.optionCard, tipoConfronto === tc.id && styles.optionCardActive]}
                onPress={() => setTipoConfronto(tc.id)}
                disabled={tc.id === "por_faixa" && !isElo}
              >
                <View style={styles.optionHeader}>
                  <Ionicons
                    name={tipoConfronto === tc.id ? "radio-button-on" : "radio-button-off"}
                    size={24}
                    color={tipoConfronto === tc.id ? "#7D3CFF" : "#9CA3AF"}
                  />
                  <Text style={[styles.optionLabel, tipoConfronto === tc.id && styles.optionLabelActive]}>
                    {tc.label}
                  </Text>
                </View>
                <Text style={styles.optionDesc}>{tc.descricao}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* NOVO: Regras de Confronto */}
        {!isMaui && (
          <View style={styles.configCard}>
            <Text style={styles.configTitle}>⚙️ Regras de Confronto</Text>
            
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Máx. jogos por jogador/período</Text>
              <TextInput
                style={styles.configInput}
                value={maxJogosPeriodo}
                onChangeText={setMaxJogosPeriodo}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Limite de jogos que cada jogador pode fazer no período</Text>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Máx. confrontos repetidos</Text>
              <TextInput
                style={styles.configInput}
                value={maxConfrontosRepetidos}
                onChangeText={setMaxConfrontosRepetidos}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Quantas vezes pode jogar contra o mesmo adversário</Text>

            {/* Tamanho dos grupos ELO */}
            {isElo && tipoConfronto === "por_faixa" && (
              <>
                <View style={styles.configRow}>
                  <Text style={styles.configLabel}>Tamanho dos grupos</Text>
                  <View style={styles.segmentedControl}>
                    <TouchableOpacity
                      style={[styles.segmentButton, tamanhoGruposElo === "4" && styles.segmentButtonActive]}
                      onPress={() => setTamanhoGruposElo("4")}
                    >
                      <Text style={[styles.segmentText, tamanhoGruposElo === "4" && styles.segmentTextActive]}>
                        4
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.segmentButton, tamanhoGruposElo === "8" && styles.segmentButtonActive]}
                      onPress={() => setTamanhoGruposElo("8")}
                    >
                      <Text style={[styles.segmentText, tamanhoGruposElo === "8" && styles.segmentTextActive]}>
                        8
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.configHint}>Jogadores são agrupados por faixa de rating</Text>
              </>
            )}
          </View>
        )}

        {/* Categorias (exceto para ELO e Maui) */}
        {!isElo && !isMaui && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Categorias <Text style={styles.required}>*</Text>
            </Text>
            <Text style={styles.hint}>Selecione as categorias permitidas neste ranking</Text>
            <View style={styles.categoriasGrid}>
              {CATEGORIAS.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.categoriaChip, categorias.includes(cat.id) && styles.categoriaChipActive]}
                  onPress={() => toggleCategoria(cat.id)}
                >
                  <Ionicons
                    name={categorias.includes(cat.id) ? "checkmark-circle" : "ellipse-outline"}
                    size={18}
                    color={categorias.includes(cat.id) ? "#FFF" : "#7D3CFF"}
                  />
                  <View>
                    <Text style={[styles.categoriaChipText, categorias.includes(cat.id) && styles.categoriaChipTextActive]}>
                      {cat.label}
                    </Text>
                    <Text style={[styles.categoriaChipNivel, categorias.includes(cat.id) && styles.categoriaChipNivelActive]}>
                      {cat.nivel}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Mensagem informativa para Maui */}
        {isMaui && (
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={24} color="#7D3CFF" />
            <Text style={styles.infoBoxText}>
              O formato Maui utiliza automaticamente as 6 categorias padrão (Grand Slam, Master 1000, ATP 500, ATP 250, Challenger, Qualifying) com 8 jogadores por categoria.
            </Text>
          </View>
        )}

        {/* Mensagem informativa para ELO */}
        {isElo && (
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={24} color="#7D3CFF" />
            <Text style={styles.infoBoxText}>
              O ELO Rating utiliza um ranking único onde todos competem juntos. As faixas de rating são automáticas baseadas na pontuação de cada jogador.
            </Text>
          </View>
        )}

        {/* Configurações específicas por formato */}
        {formato === "atp" && (
          <View style={styles.configCard}>
            <Text style={styles.configTitle}>⚙️ Configurações ATP Style</Text>
            
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Pontos por vitória</Text>
              <TextInput
                style={styles.configInput}
                value={configATP.pontos_vitoria}
                onChangeText={(val) => setConfigATP({ ...configATP, pontos_vitoria: val })}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Limite de jogos/mês</Text>
              <TextInput
                style={styles.configInput}
                value={configATP.limite_jogos_mes}
                onChangeText={(val) => setConfigATP({ ...configATP, limite_jogos_mes: val })}
                keyboardType="number-pad"
                placeholder="0"
              />
            </View>
            <Text style={styles.configHint}>0 = sem limite (todos os jogos contam)</Text>
          </View>
        )}

        {formato === "maui" && (
          <View style={styles.configCard}>
            <Text style={styles.configTitle}>⚙️ Configurações Maui</Text>
            
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Máx. jogos por mês</Text>
              <TextInput
                style={styles.configInput}
                value={configMaui.max_jogos_mes}
                onChangeText={(val) => setConfigMaui({ ...configMaui, max_jogos_mes: val })}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Cada jogador pode fazer até este número de jogos por mês</Text>
          </View>
        )}

        {formato === "avancado" && (
          <View style={styles.configCard}>
            <Text style={styles.configTitle}>⚙️ Configurações Avançado</Text>
            
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Pontos base por vitória</Text>
              <TextInput
                style={styles.configInput}
                value={configAvancado.pontos_vitoria_base}
                onChangeText={(val) => setConfigAvancado({ ...configAvancado, pontos_vitoria_base: val })}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Bônus placar elástico</Text>
              <TextInput
                style={styles.configInput}
                value={configAvancado.bonus_placar_elastico}
                onChangeText={(val) => setConfigAvancado({ ...configAvancado, bonus_placar_elastico: val })}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Bônus por vitória 6-0 ou 6-1</Text>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Bônus 3 vitórias seguidas</Text>
              <TextInput
                style={styles.configInput}
                value={configAvancado.bonus_sequencia_3}
                onChangeText={(val) => setConfigAvancado({ ...configAvancado, bonus_sequencia_3: val })}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Bônus 5 vitórias seguidas</Text>
              <TextInput
                style={styles.configInput}
                value={configAvancado.bonus_sequencia_5}
                onChangeText={(val) => setConfigAvancado({ ...configAvancado, bonus_sequencia_5: val })}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Penalidade por inatividade</Text>
              <Switch
                value={configAvancado.penalidade_inatividade === "true"}
                onValueChange={(val) =>
                  setConfigAvancado({ ...configAvancado, penalidade_inatividade: val ? "true" : "false" })
                }
                trackColor={{ false: "#D1D5DB", true: "#7D3CFF" }}
                thumbColor="#FFF"
              />
            </View>

            {configAvancado.penalidade_inatividade === "true" && (
              <>
                <View style={styles.configRow}>
                  <Text style={styles.configLabel}>Dias de inatividade</Text>
                  <TextInput
                    style={styles.configInput}
                    value={configAvancado.dias_inatividade}
                    onChangeText={(val) => setConfigAvancado({ ...configAvancado, dias_inatividade: val })}
                    keyboardType="number-pad"
                  />
                </View>

                <View style={styles.configRow}>
                  <Text style={styles.configLabel}>% de perda por mês</Text>
                  <TextInput
                    style={styles.configInput}
                    value={configAvancado.percentual_penalidade}
                    onChangeText={(val) => setConfigAvancado({ ...configAvancado, percentual_penalidade: val })}
                    keyboardType="number-pad"
                  />
                </View>
              </>
            )}
          </View>
        )}

        {formato === "elo" && (
          <View style={styles.configCard}>
            <Text style={styles.configTitle}>⚙️ Configurações ELO Rating</Text>
            
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Rating inicial baseado no perfil</Text>
              <Switch
                value={configElo.valor_inicial_baseado_perfil === "true"}
                onValueChange={(val) =>
                  setConfigElo({ ...configElo, valor_inicial_baseado_perfil: val ? "true" : "false" })
                }
                trackColor={{ false: "#D1D5DB", true: "#7D3CFF" }}
                thumbColor="#FFF"
              />
            </View>
            <Text style={styles.configHint}>
              Se ativado, o rating inicial será baseado na categoria do perfil do jogador
            </Text>

            {configElo.valor_inicial_baseado_perfil === "false" && (
              <View style={styles.configRow}>
                <Text style={styles.configLabel}>Rating inicial padrão</Text>
                <TextInput
                  style={styles.configInput}
                  value={configElo.valor_inicial_padrao}
                  onChangeText={(val) => setConfigElo({ ...configElo, valor_inicial_padrao: val })}
                  keyboardType="number-pad"
                />
              </View>
            )}

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Fator K</Text>
              <TextInput
                style={styles.configInput}
                value={configElo.fator_k}
                onChangeText={(val) => setConfigElo({ ...configElo, fator_k: val })}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Quanto maior, mais pontos ganhos/perdidos por partida</Text>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Período de calibração (jogos)</Text>
              <TextInput
                style={styles.configInput}
                value={configElo.periodo_calibracao}
                onChangeText={(val) => setConfigElo({ ...configElo, periodo_calibracao: val })}
                keyboardType="number-pad"
              />
            </View>
            <Text style={styles.configHint}>Primeiros jogos com variação maior de rating</Text>
          </View>
        )}

        <View style={styles.navigationButtons}>
          <TouchableOpacity style={styles.backButton} onPress={() => setEtapa(1)}>
            <Ionicons name="arrow-back" size={20} color="#7D3CFF" />
            <Text style={styles.backButtonText}>Voltar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.nextButton}
            onPress={() => {
              if (validarEtapa2()) setEtapa(3);
            }}
          >
            <Text style={styles.nextButtonText}>Próximo</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  function renderEtapa3() {
    return (
      <View>
        {/* Tipo de Acesso */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Tipo de Acesso <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.acessoGrid}>
            {TIPOS_ACESSO.map((ta) => (
              <TouchableOpacity
                key={ta.id}
                style={[styles.acessoCard, tipoAcesso === ta.id && styles.acessoCardActive]}
                onPress={() => setTipoAcesso(ta.id)}
              >
                <Ionicons
                  name={ta.icon as any}
                  size={32}
                  color={tipoAcesso === ta.id ? "#FFF" : "#7D3CFF"}
                />
                <Text style={[styles.acessoLabel, tipoAcesso === ta.id && styles.acessoLabelActive]}>
                  {ta.label}
                </Text>
                <Text style={[styles.acessoDesc, tipoAcesso === ta.id && styles.acessoDescActive]}>
                  {ta.descricao}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Regras */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Regras do Ranking</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={regras}
            onChangeText={setRegras}
            placeholder="Digite as regras e orientações do ranking..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.navigationButtons}>
          <TouchableOpacity style={styles.backButton} onPress={() => setEtapa(2)}>
            <Ionicons name="arrow-back" size={20} color="#7D3CFF" />
            <Text style={styles.backButtonText}>Voltar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.createButton, loading && styles.createButtonDisabled]}
            onPress={handleCriarRanking}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <>
                <Text style={styles.createButtonText}>Criar Ranking</Text>
                <Ionicons name="checkmark-circle" size={20} color="#FFF" />
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Criar Ranking" />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Indicador de Etapas */}
        <View style={styles.stepsContainer}>
          <View style={styles.stepItem}>
            <View style={[styles.stepCircle, etapa >= 1 && styles.stepCircleActive]}>
              <Text style={[styles.stepNumber, etapa >= 1 && styles.stepNumberActive]}>1</Text>
            </View>
            <Text style={styles.stepLabel}>Básico</Text>
          </View>

          <View style={[styles.stepLine, etapa >= 2 && styles.stepLineActive]} />

          <View style={styles.stepItem}>
            <View style={[styles.stepCircle, etapa >= 2 && styles.stepCircleActive]}>
              <Text style={[styles.stepNumber, etapa >= 2 && styles.stepNumberActive]}>2</Text>
            </View>
            <Text style={styles.stepLabel}>Configurações</Text>
          </View>

          <View style={[styles.stepLine, etapa >= 3 && styles.stepLineActive]} />

          <View style={styles.stepItem}>
            <View style={[styles.stepCircle, etapa >= 3 && styles.stepCircleActive]}>
              <Text style={[styles.stepNumber, etapa >= 3 && styles.stepNumberActive]}>3</Text>
            </View>
            <Text style={styles.stepLabel}>Acesso</Text>
          </View>
        </View>

        {/* Conteúdo por Etapa */}
        {etapa === 1 && renderEtapa1()}
        {etapa === 2 && renderEtapa2()}
        {etapa === 3 && renderEtapa3()}
      </ScrollView>

      {/* Modal de Explicação */}
      <Modal visible={showExplicacaoModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Ionicons name={formatoExplicacao?.icon as any} size={28} color="#7D3CFF" />
              <Text style={styles.modalTitle}>{formatoExplicacao?.label}</Text>
            </View>
            
            <ScrollView style={styles.modalBody}>
              <Text style={styles.modalText}>{formatoExplicacao?.explicacao}</Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowExplicacaoModal(false)}
            >
              <Text style={styles.modalCloseText}>Entendi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ==================== ESTILOS ==================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  stepsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  stepItem: {
    alignItems: "center",
  },
  stepCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  stepCircleActive: {
    backgroundColor: "#7D3CFF",
  },
  stepNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  stepNumberActive: {
    color: "#FFF",
  },
  stepLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: "#7D3CFF",
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  required: {
    color: "#EF4444",
  },
  hint: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#FFF",
    padding: 14,
    borderRadius: 12,
    fontSize: 16,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  formatoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  formatoCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    minHeight: 140,
    justifyContent: "center",
  },
  formatoCardActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  formatoLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
    textAlign: "center",
  },
  formatoLabelActive: {
    color: "#FFF",
  },
  formatoDesc: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
  },
  formatoDescActive: {
    color: "#E0E7FF",
  },
  infoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 8,
    padding: 8,
  },
  infoButtonText: {
    fontSize: 13,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  periodoButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  periodoButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  periodoButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  periodoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  periodoButtonTextActive: {
    color: "#FFF",
  },
  optionCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  optionCardActive: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  optionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  optionLabelActive: {
    color: "#7D3CFF",
  },
  optionDesc: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 36,
  },
  categoriasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  categoriaChipActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  categoriaChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoriaChipTextActive: {
    color: "#FFF",
  },
  categoriaChipNivel: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  categoriaChipNivelActive: {
    color: "#E0E7FF",
  },
  infoBox: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#EEF2FF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#C7D2FE",
  },
  infoBoxText: {
    flex: 1,
    fontSize: 14,
    color: "#4338CA",
    lineHeight: 20,
  },
  configCard: {
    backgroundColor: "#F9FAFB",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  configTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  configRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  configLabel: {
    fontSize: 14,
    color: "#6B7280",
    flex: 1,
  },
  configInput: {
    width: 80,
    backgroundColor: "#FFF",
    padding: 8,
    borderRadius: 8,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  configHint: {
    fontSize: 12,
    color: "#9CA3AF",
    fontStyle: "italic",
    marginTop: -8,
    marginBottom: 8,
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    borderRadius: 8,
    padding: 2,
  },
  segmentButton: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  segmentButtonActive: {
    backgroundColor: "#7D3CFF",
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  segmentTextActive: {
    color: "#FFF",
  },
  acessoGrid: {
    gap: 12,
  },
  acessoCard: {
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  acessoCardActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  acessoLabel: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 12,
  },
  acessoLabelActive: {
    color: "#FFF",
  },
  acessoDesc: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
  },
  acessoDescActive: {
    color: "#E0E7FF",
  },
  navigationButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  backButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  nextButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  createButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#27C46E",
    padding: 16,
    borderRadius: 12,
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    maxHeight: 400,
  },
  modalText: {
    fontSize: 15,
    color: "#4B5563",
    lineHeight: 24,
  },
  modalCloseButton: {
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
    textAlign: "center",
  },
});
