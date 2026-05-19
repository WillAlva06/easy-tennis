// app/empresa/criar-ranking.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

const TIPOS_ACESSO = [
  { id: "aberto", label: "Aberto", descricao: "Qualquer jogador pode se inscrever no ranking", icon: "earth-outline" },
  { id: "privado", label: "Privado", descricao: "Apenas jogadores autorizados pelo organizador", icon: "lock-closed-outline" },
];

export default function CriarRankingScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [etapa, setEtapa] = useState(1); // 1: Básico, 2: Configurações, 3: Acesso

  // Etapa 1
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [formato, setFormato] = useState<"simples" | "atp">("simples");

  // Etapa 3
  const [tipoAcesso, setTipoAcesso] = useState("aberto");
  const [regras, setRegras] = useState("");

  // ── Configurações SIMPLES ──────────────────────────────────────────────────
  const [simplesMaxAtletas, setSimplesMaxAtletas] = useState("");
  const [simplesModoSorteio, setSimplesModoSorteio] = useState<"livre" | "sorteio">("livre");
  const [simplesLimiteJogosMes, setSimplesLimiteJogosMes] = useState("3");
  const [simplesModoPontos, setSimplesModoPontos] = useState<"fixo" | "elastico">("fixo");
  const [simplesPerdedorGames, setSimplesPerdedorGames] = useState(false);
  const [simplesPontosFixo, setSimplesPontosFixo] = useState("10");
  const [simplesPontosDominante, setSimplesPontosDominante] = useState("10"); // 6-0, 6-1, 6-2
  const [simplesPontosNormal, setSimplesPontosNormal] = useState("8");       // 6-3 pra cima

  // ── Configurações ATP ──────────────────────────────────────────────────────
  const ATP_CATEGORIAS = [
    "Grand Slam", "Master 1000", "ATP 500", "ATP 250", "Challenger", "Qualifying"
  ];
  const [atpTamanhoBloco, setAtpTamanhoBloco] = useState<4 | 8>(8);
  const [atpModoBloco8, setAtpModoBloco8] = useState<"sorteio" | "livre">("sorteio");
  const [atpLimiteJogosMes, setAtpLimiteJogosMes] = useState("3");
  const [atpModoPontos, setAtpModoPontos] = useState<"fixo" | "elastico">("fixo");
  const [atpPerdedorGames, setAtpPerdedorGames] = useState(false);
  const [atpPontosFixo, setAtpPontosFixo] = useState("10");
  const [atpPontosDominante, setAtpPontosDominante] = useState("10");
  const [atpPontosNormal, setAtpPontosNormal] = useState("8");

  // ── Validações ─────────────────────────────────────────────────────────────
  function validarEtapa1(): boolean {
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome do ranking");
      return false;
    }
    return true;
  }

  function validarEtapa2(): boolean {
    if (formato === "simples") {
      if (!simplesMaxAtletas || parseInt(simplesMaxAtletas) < 2) {
        Alert.alert("Erro", "Defina um limite de atletas válido (mínimo 2)");
        return false;
      }
    }
    return true;
  }

  // ── Salvar ─────────────────────────────────────────────────────────────────
  async function handleCriarRanking() {
    if (!validarEtapa2()) return;
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      let config: any = {};

      if (formato === "simples") {
        config = {
          formato: "simples",
          max_atletas: parseInt(simplesMaxAtletas) || 0,
          modo_sorteio: simplesModoSorteio,
          limite_jogos_mes: parseInt(simplesLimiteJogosMes) || 3,
          modo_pontos: simplesModoPontos,
          pontos_vitoria: simplesModoPontos === "fixo"
            ? parseInt(simplesPontosFixo) || 10
            : null,
          pontos_vitoria_dominante: simplesModoPontos === "elastico"
            ? parseInt(simplesPontosDominante) || 10
            : null,
          pontos_vitoria_normal: simplesModoPontos === "elastico"
            ? parseInt(simplesPontosNormal) || 8
            : null,
          perdedor_pontua_games: simplesPerdedorGames,
        };
      } else {
          config = {
          formato: "atp",
          categorias: ATP_CATEGORIAS.map(nome => ({ nome, maxAtletas: 8 })),
          tamanho_bloco: atpTamanhoBloco,
          modo_bloco8: atpTamanhoBloco === 8 ? atpModoBloco8 : null,
          limite_jogos_mes: 3,
          modo_pontos: atpModoPontos,
          pontos_vitoria: atpModoPontos === "fixo"
            ? parseInt(atpPontosFixo) || 10
            : null,
          pontos_vitoria_dominante: atpModoPontos === "elastico"
            ? parseInt(atpPontosDominante) || 10
            : null,
          pontos_vitoria_normal: atpModoPontos === "elastico"
            ? parseInt(atpPontosNormal) || 8
            : null,
          perdedor_pontua_games: atpPerdedorGames,
        };
      }

      const { error } = await supabase.from("rankings").insert({
        nome: nome.trim(),
        descricao: descricao.trim(),
        formato,
        tipo_acesso: tipoAcesso,
        regras: regras.trim(),
        config,
        criado_por: user.id,
        ativo: true,
      });

      if (error) throw error;

      Alert.alert("Sucesso", "Ranking criado com sucesso!", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert("Erro", err.message || "Não foi possível criar o ranking");
    } finally {
      setLoading(false);
    }
  }

  // ── Render helpers ─────────────────────────────────────────────────────────
  function renderEtapa1() {
    return (
      <View style={styles.etapaContainer}>
        <Text style={styles.etapaTitulo}>Informações Básicas</Text>

        <Text style={styles.label}>Nome do Ranking <Text style={styles.required}>*</Text></Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Ranking Clube Maui"
          value={nome}
          onChangeText={setNome}
        />

        <Text style={styles.label}>Descrição</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: "top" }]}
          placeholder="Descreva brevemente o ranking..."
          value={descricao}
          onChangeText={setDescricao}
          multiline
        />

        <Text style={styles.label}>Formato <Text style={styles.required}>*</Text></Text>

        {/* Card Simples */}
        <TouchableOpacity
          style={[styles.formatoCard, formato === "simples" && styles.formatoCardAtivo]}
          onPress={() => setFormato("simples")}
        >
          <View style={styles.formatoHeader}>
            <Ionicons
              name={formato === "simples" ? "radio-button-on" : "radio-button-off"}
              size={22}
              color={formato === "simples" ? "#7D3CFF" : "#9CA3AF"}
            />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={[styles.formatoNome, formato === "simples" && styles.formatoNomeAtivo]}>
                Simples
              </Text>
              <Text style={styles.formatoDesc}>
                Ranking livre sem categorias. Todos os atletas competem no mesmo ranking.
              </Text>
            </View>
          </View>
          {formato === "simples" && (
            <View style={styles.formatoDetalhe}>
              <Text style={styles.formatoDetalheItem}>✓ Sem divisão por categorias</Text>
              <Text style={styles.formatoDetalheItem}>✓ Pontuação acumulada por vitórias</Text>
              <Text style={styles.formatoDetalheItem}>✓ Reorganização mensal por pontos</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Card ATP */}
        <TouchableOpacity
          style={[styles.formatoCard, formato === "atp" && styles.formatoCardAtivo]}
          onPress={() => setFormato("atp")}
        >
          <View style={styles.formatoHeader}>
            <Ionicons
              name={formato === "atp" ? "radio-button-on" : "radio-button-off"}
              size={22}
              color={formato === "atp" ? "#7D3CFF" : "#9CA3AF"}
            />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={[styles.formatoNome, formato === "atp" && styles.formatoNomeAtivo]}>
                ATP
              </Text>
              <Text style={styles.formatoDesc}>
                Ranking por categorias com blocos de atletas. Promoção e rebaixamento automáticos ao final de cada mês.
              </Text>
            </View>
          </View>
          {formato === "atp" && (
            <View style={styles.formatoDetalhe}>
              <Text style={styles.formatoDetalheItem}>✓ Categorias com blocos de 4 ou 8 atletas</Text>
              <Text style={styles.formatoDetalheItem}>✓ Promoção/rebaixamento mensal automático</Text>
              <Text style={styles.formatoDetalheItem}>✓ Sorteio de confrontos ou jogos livres</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  function renderPontuacao(
    modoPontos: "fixo" | "elastico",
    setModoPontos: (v: "fixo" | "elastico") => void,
    pontosFixo: string,
    setPontosFixo: (v: string) => void,
    pontosDominante: string,
    setPontosDominante: (v: string) => void,
    pontosNormal: string,
    setPontosNormal: (v: string) => void,
    perdedorGames: boolean,
    setPerdedorGames: (v: boolean) => void
  ) {
    return (
      <View style={styles.configCard}>
        <Text style={styles.configTitulo}>Pontuação por Vitória</Text>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[styles.segBtn, modoPontos === "fixo" && styles.segBtnAtivo]}
            onPress={() => setModoPontos("fixo")}
          >
            <Text style={[styles.segBtnText, modoPontos === "fixo" && styles.segBtnTextAtivo]}>
              Fixo
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, modoPontos === "elastico" && styles.segBtnAtivo]}
            onPress={() => setModoPontos("elastico")}
          >
            <Text style={[styles.segBtnText, modoPontos === "elastico" && styles.segBtnTextAtivo]}>
              Elástico
            </Text>
          </TouchableOpacity>
        </View>

        {modoPontos === "fixo" ? (
          <>
            <Text style={styles.configHint}>
              Qualquer vitória vale o mesmo número de pontos, independente do placar.
            </Text>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Pontos por vitória</Text>
              <TextInput
                style={styles.configInput}
                value={pontosFixo}
                onChangeText={setPontosFixo}
                keyboardType="number-pad"
                placeholder="Ex: 10"
              />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.configHint}>
              Vitória dominante (6-0, 6-1 ou 6-2) vale mais pontos do que uma vitória normal (6-3 ou mais).
            </Text>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Vitória dominante (6-0, 6-1, 6-2)</Text>
              <TextInput
                style={styles.configInput}
                value={pontosDominante}
                onChangeText={setPontosDominante}
                keyboardType="number-pad"
                placeholder="Ex: 10"
              />
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Vitória normal (6-3 ou mais)</Text>
              <TextInput
                style={styles.configInput}
                value={pontosNormal}
                onChangeText={setPontosNormal}
                keyboardType="number-pad"
                placeholder="Ex: 8"
              />
            </View>
          </>
        )}

        <View style={[styles.configRow, { marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.configLabel}>Perdedor pontua games feitos</Text>
            <Text style={styles.configHint}>
              O perdedor ganha pontos equivalentes aos games que fez. Ex: perdeu 4-6, ganha 4 pts.
            </Text>
          </View>
          <Switch
            value={perdedorGames}
            onValueChange={setPerdedorGames}
            trackColor={{ false: "#e5e7eb", true: "#7C3AED" }}
            thumbColor={perdedorGames ? "#fff" : "#9ca3af"}
          />
        </View>
      </View>
    );
  }

  function renderEtapa2() {
    if (formato === "simples") {
      return (
        <View style={styles.etapaContainer}>
          <Text style={styles.etapaTitulo}>Configurações — Simples</Text>

          {/* Limite de atletas */}
          <View style={styles.configCard}>
            <Text style={styles.configTitulo}>Atletas</Text>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Limite de atletas</Text>
              <TextInput
                style={styles.configInput}
                value={simplesMaxAtletas}
                onChangeText={setSimplesMaxAtletas}
                keyboardType="number-pad"
                placeholder="Ex: 32"
              />
            </View>
            <Text style={styles.configHint}>Número máximo de atletas no ranking.</Text>
          </View>

          {/* Limite de jogos por mês */}
          <View style={styles.configCard}>
            <Text style={styles.configTitulo}>Limite de Jogos por Mês</Text>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Máx. jogos por atleta/mês</Text>
              <TextInput
                style={styles.configInput}
                value={simplesLimiteJogosMes}
                onChangeText={setSimplesLimiteJogosMes}
                keyboardType="number-pad"
                placeholder="Ex: 3"
              />
            </View>
            <Text style={styles.configHint}>
              Apenas os primeiros X jogos do mês contam para o ranking. 0 = sem limite.
            </Text>
          </View>

          {/* Modo de sorteio */}
          <View style={styles.configCard}>
            <Text style={styles.configTitulo}>Modo de Confrontos</Text>

            <TouchableOpacity
              style={[styles.opcaoCard, simplesModoSorteio === "livre" && styles.opcaoCardAtivo]}
              onPress={() => setSimplesModoSorteio("livre")}
            >
              <View style={styles.opcaoHeader}>
                <Ionicons
                  name={simplesModoSorteio === "livre" ? "radio-button-on" : "radio-button-off"}
                  size={20}
                  color={simplesModoSorteio === "livre" ? "#7D3CFF" : "#9CA3AF"}
                />
                <Text style={[styles.opcaoLabel, simplesModoSorteio === "livre" && styles.opcaoLabelAtivo]}>
                  Jogos Livres
                </Text>
              </View>
              <Text style={styles.opcaoDesc}>
                Cada atleta escolhe com quem quer jogar dentro do ranking, respeitando o limite mensal.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.opcaoCard, simplesModoSorteio === "sorteio" && styles.opcaoCardAtivo]}
              onPress={() => setSimplesModoSorteio("sorteio")}
            >
              <View style={styles.opcaoHeader}>
                <Ionicons
                  name={simplesModoSorteio === "sorteio" ? "radio-button-on" : "radio-button-off"}
                  size={20}
                  color={simplesModoSorteio === "sorteio" ? "#7D3CFF" : "#9CA3AF"}
                />
                <Text style={[styles.opcaoLabel, simplesModoSorteio === "sorteio" && styles.opcaoLabelAtivo]}>
                  Sorteio Automático
                </Text>
              </View>
              <Text style={styles.opcaoDesc}>
                No início de cada mês, os confrontos são sorteados automaticamente pelo sistema.
              </Text>
            </TouchableOpacity>
          </View>

          {/* Pontuação */}
          {renderPontuacao(
            simplesModoPontos, setSimplesModoPontos,
            simplesPontosFixo, setSimplesPontosFixo,
            simplesPontosDominante, setSimplesPontosDominante,
            simplesPontosNormal, setSimplesPontosNormal,
            simplesPerdedorGames, setSimplesPerdedorGames
          )}

          {/* Info reorganização */}
          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#7D3CFF" />
            <Text style={styles.infoBoxText}>
              Ao final de cada mês, o ranking é reorganizado automaticamente de acordo com a pontuação acumulada.
            </Text>
          </View>
        </View>
      );
    }

    // ATP
    return (
      <View style={styles.etapaContainer}>
        <Text style={styles.etapaTitulo}>Configurações — ATP</Text>

        {/* Categorias */}
        <View style={styles.configCard}>
          <Text style={styles.configTitulo}>Categorias</Text>
          <Text style={styles.configHint}>
            Cada categoria comporta 8 atletas. Ao final de cada mês, os atletas sobem ou descem de categoria automaticamente conforme a pontuação.
          </Text>
          {["Grand Slam", "Master 1000", "ATP 500", "ATP 250", "Challenger", "Qualifying"].map((cat, idx) => (
            <View key={idx} style={styles.categoriaRow}>
              <Text style={styles.categoriaNome}>{cat}</Text>
              <Text style={[styles.configHint, { color: "#7D3CFF", fontWeight: "600" }]}>8 atletas</Text>
            </View>
          ))}
        </View>

        {/* Tamanho do bloco */}
        <View style={styles.configCard}>
          <Text style={styles.configTitulo}>Tamanho do Bloco por Categoria</Text>

          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[styles.segBtn, atpTamanhoBloco === 4 && styles.segBtnAtivo]}
              onPress={() => setAtpTamanhoBloco(4)}
            >
              <Text style={[styles.segBtnText, atpTamanhoBloco === 4 && styles.segBtnTextAtivo]}>
                Bloco de 4
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segBtn, atpTamanhoBloco === 8 && styles.segBtnAtivo]}
              onPress={() => setAtpTamanhoBloco(8)}
            >
              <Text style={[styles.segBtnText, atpTamanhoBloco === 8 && styles.segBtnTextAtivo]}>
                Bloco de 8
              </Text>
            </TouchableOpacity>
          </View>

          {atpTamanhoBloco === 4 ? (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={20} color="#7D3CFF" />
              <Text style={styles.infoBoxText}>
                Com bloco de 4, todos os atletas da categoria jogam entre si no mesmo mês (round-robin). Cada atleta faz exatamente 3 jogos.
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.configHint, { marginTop: 12 }]}>
                Com bloco de 8, escolha como os confrontos serão definidos:
              </Text>

              <TouchableOpacity
                style={[styles.opcaoCard, atpModoBloco8 === "sorteio" && styles.opcaoCardAtivo]}
                onPress={() => setAtpModoBloco8("sorteio")}
              >
                <View style={styles.opcaoHeader}>
                  <Ionicons
                    name={atpModoBloco8 === "sorteio" ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={atpModoBloco8 === "sorteio" ? "#7D3CFF" : "#9CA3AF"}
                  />
                  <Text style={[styles.opcaoLabel, atpModoBloco8 === "sorteio" && styles.opcaoLabelAtivo]}>
                    Sorteio Automático
                  </Text>
                </View>
                <Text style={styles.opcaoDesc}>
                  No início do mês, o sistema sorteia os confrontos de cada atleta dentro da sua categoria.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.opcaoCard, atpModoBloco8 === "livre" && styles.opcaoCardAtivo]}
                onPress={() => setAtpModoBloco8("livre")}
              >
                <View style={styles.opcaoHeader}>
                  <Ionicons
                    name={atpModoBloco8 === "livre" ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={atpModoBloco8 === "livre" ? "#7D3CFF" : "#9CA3AF"}
                  />
                  <Text style={[styles.opcaoLabel, atpModoBloco8 === "livre" && styles.opcaoLabelAtivo]}>
                    Jogos Livres
                  </Text>
                </View>
                <Text style={styles.opcaoDesc}>
                  Cada atleta vê quem está na sua categoria e marca o jogo com quem quiser, respeitando o limite mensal.
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Limite de jogos por mês — fixo em 3 */}
        <View style={styles.infoBox}>
          <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
          <Text style={styles.infoBoxText}>
            {atpTamanhoBloco === 4
              ? "No bloco de 4, cada atleta joga exatamente 3 jogos por mês (round-robin completo)."
              : "Limite fixo de 3 jogos por atleta por mês. Apenas esses jogos contam para o ranking."}
          </Text>
        </View>

        {/* Pontuação */}
        {renderPontuacao(
          atpModoPontos, setAtpModoPontos,
          atpPontosFixo, setAtpPontosFixo,
          atpPontosDominante, setAtpPontosDominante,
          atpPontosNormal, setAtpPontosNormal,
          atpPerdedorGames, setAtpPerdedorGames
        )}

        {/* Info reorganização */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#7D3CFF" />
          <Text style={styles.infoBoxText}>
            Ao final de cada mês, o ranking é reorganizado automaticamente. Os atletas com mais pontos sobem de categoria e os com menos pontos descem.
          </Text>
        </View>
      </View>
    );
  }

  function renderEtapa3() {
    return (
      <View style={styles.etapaContainer}>
        <Text style={styles.etapaTitulo}>Acesso e Regras</Text>

        <Text style={styles.label}>Tipo de Acesso <Text style={styles.required}>*</Text></Text>
        {TIPOS_ACESSO.map((ta) => (
          <TouchableOpacity
            key={ta.id}
            style={[styles.opcaoCard, tipoAcesso === ta.id && styles.opcaoCardAtivo]}
            onPress={() => setTipoAcesso(ta.id)}
          >
            <View style={styles.opcaoHeader}>
              <Ionicons
                name={tipoAcesso === ta.id ? "radio-button-on" : "radio-button-off"}
                size={20}
                color={tipoAcesso === ta.id ? "#7D3CFF" : "#9CA3AF"}
              />
              <Ionicons name={ta.icon as any} size={18} color={tipoAcesso === ta.id ? "#7D3CFF" : "#6B7280"} style={{ marginLeft: 8 }} />
              <Text style={[styles.opcaoLabel, tipoAcesso === ta.id && styles.opcaoLabelAtivo, { marginLeft: 6 }]}>
                {ta.label}
              </Text>
            </View>
            <Text style={styles.opcaoDesc}>{ta.descricao}</Text>
          </TouchableOpacity>
        ))}

        <Text style={[styles.label, { marginTop: 20 }]}>Regras do Ranking</Text>
        <TextInput
          style={[styles.input, { height: 120, textAlignVertical: "top" }]}
          placeholder="Descreva as regras específicas do seu ranking (opcional)..."
          value={regras}
          onChangeText={setRegras}
          multiline
        />
      </View>
    );
  }

  // ── Render principal ───────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <AppHeader title={`Criar Ranking — ${etapa}/3`} showBack />

      {/* Indicador de progresso */}
      <View style={styles.progressBar}>
        {[1, 2, 3].map((e) => (
          <View
            key={e}
            style={[styles.progressStep, etapa >= e && styles.progressStepAtivo]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {etapa === 1 && renderEtapa1()}
        {etapa === 2 && renderEtapa2()}
        {etapa === 3 && renderEtapa3()}
      </ScrollView>

      {/* Botões de navegação */}
      <View style={styles.navContainer}>
        {etapa > 1 && (
          <TouchableOpacity
            style={[styles.navBtn, styles.navBtnSecundario]}
            onPress={() => setEtapa((e) => (e - 1) as 1 | 2 | 3)}
          >
            <Ionicons name="chevron-back" size={20} color="#7D3CFF" />
            <Text style={styles.navBtnTextSecundario}>Anterior</Text>
          </TouchableOpacity>
        )}

        {etapa < 3 ? (
          <TouchableOpacity
            style={[styles.navBtn, styles.navBtnPrimario, etapa === 1 && { flex: 1 }]}
            onPress={() => {
              if (etapa === 1 && !validarEtapa1()) return;
              if (etapa === 2 && !validarEtapa2()) return;
              setEtapa((e) => (e + 1) as 1 | 2 | 3);
            }}
          >
            <Text style={styles.navBtnTextPrimario}>Próximo</Text>
            <Ionicons name="chevron-forward" size={20} color="#FFF" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.navBtn, styles.navBtnPrimario]}
            onPress={handleCriarRanking}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
                <Text style={styles.navBtnTextPrimario}>Criar Ranking</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  scroll: { padding: 20, paddingBottom: 40 },

  progressBar: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  progressStep: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
  },
  progressStepAtivo: {
    backgroundColor: "#7D3CFF",
  },

  etapaContainer: { gap: 4 },
  etapaTitulo: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },

  label: { fontSize: 14, fontWeight: "600", color: "#374151", marginTop: 16, marginBottom: 6 },
  required: { color: "#EF4444" },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    backgroundColor: "#FFF",
    color: "#111827",
  },

  // Formato cards
  formatoCard: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    backgroundColor: "#FFF",
  },
  formatoCardAtivo: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  formatoHeader: { flexDirection: "row", alignItems: "flex-start" },
  formatoNome: { fontSize: 16, fontWeight: "700", color: "#374151" },
  formatoNomeAtivo: { color: "#7D3CFF" },
  formatoDesc: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  formatoDetalhe: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#EDE9FE", gap: 4 },
  formatoDetalheItem: { fontSize: 12, color: "#6D28D9" },

  // Config cards
  configCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 8,
  },
  configTitulo: { fontSize: 15, fontWeight: "700", color: "#111827", marginBottom: 4 },
  configRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  configLabel: { fontSize: 14, color: "#374151", flex: 1, marginRight: 12 },
  configInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    width: 80,
    textAlign: "center",
    backgroundColor: "#F9FAFB",
    color: "#111827",
  },
  configHint: { fontSize: 12, color: "#6B7280" },

  // Segmented control
  segmentRow: {
    flexDirection: "row",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    overflow: "hidden",
    marginTop: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  segBtnAtivo: { backgroundColor: "#7D3CFF" },
  segBtnText: { fontSize: 13, fontWeight: "600", color: "#6B7280" },
  segBtnTextAtivo: { color: "#FFF" },

  // Opção cards (radio)
  opcaoCard: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    backgroundColor: "#FFF",
  },
  opcaoCardAtivo: { borderColor: "#7D3CFF", backgroundColor: "#F5F3FF" },
  opcaoHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  opcaoLabel: { fontSize: 14, fontWeight: "600", color: "#374151" },
  opcaoLabelAtivo: { color: "#7D3CFF" },
  opcaoDesc: { fontSize: 12, color: "#6B7280", marginTop: 4, marginLeft: 28 },

  // Categorias ATP
  categoriaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  categoriaNome: { fontSize: 14, color: "#374151", fontWeight: "500" },
  categoriaInputWrap: { flexDirection: "row", alignItems: "center" },

  // Info box
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  infoBoxText: { fontSize: 13, color: "#6D28D9", flex: 1 },

  // Navegação
  navContainer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
  },
  navBtnPrimario: { backgroundColor: "#7D3CFF" },
  navBtnSecundario: { backgroundColor: "#FFF", borderWidth: 1.5, borderColor: "#7D3CFF" },
  navBtnTextPrimario: { fontSize: 15, fontWeight: "700", color: "#FFF" },
  navBtnTextSecundario: { fontSize: 15, fontWeight: "700", color: "#7D3CFF" },
});
