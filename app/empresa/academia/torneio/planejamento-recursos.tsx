// app/empresa/academia/torneio/[id]/planejamento-recursos.tsx
// PÁGINA 1: PLANEJAMENTO DE RECURSOS (Pilar 1)
// Organizador define: Quadras, Datas, Horários, Intervalo
// Sistema gera automaticamente a grade de slots

import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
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
import {
  gerarGradeDeSlots,
  salvarSlotsNoBanco,
  ConfiguracaoAgendamento,
} from "../../../../utils/scheduler-algoritmo";

export default function PlanejamentoRecursos() {
  const { user } = useAuth();
  const { id: torneioId } = useLocalSearchParams();

  // Estados
  const [torneio, setTorneio] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [slotsGerados, setSlotsGerados] = useState(0);

  // Configuração
  const [numQuadras, setNumQuadras] = useState(4);
  const [dataInicio, setDataInicio] = useState(new Date());
  const [dataFim, setDataFim] = useState(
    new Date(new Date().getTime() + 3 * 24 * 60 * 60 * 1000)
  );
  const [horaInicio, setHoraInicio] = useState(
    new Date(new Date().setHours(8, 0, 0, 0))
  );
  const [horaFim, setHoraFim] = useState(
    new Date(new Date().setHours(20, 0, 0, 0))
  );
  const [intervaloMinutos, setIntervaloMinutos] = useState(60);

  // Pickers
  const [mostrarPickerDataInicio, setMostrarPickerDataInicio] = useState(false);
  const [mostrarPickerDataFim, setMostrarPickerDataFim] = useState(false);
  const [mostrarPickerHoraInicio, setMostrarPickerHoraInicio] = useState(false);
  const [mostrarPickerHoraFim, setMostrarPickerHoraFim] = useState(false);

  useEffect(() => {
    carregarTorneio();
  }, [torneioId]);

  async function carregarTorneio() {
    try {
      const { data } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", torneioId as string)
        .single();

      if (data) {
        setTorneio(data);
        setDataInicio(new Date(data.data_inicio));
        setDataFim(new Date(data.data_fim));

        // Carregar configuração existente
        const { data: config } = await supabase
          .from("torneio_quadras_config")
          .select("*")
          .eq("torneio_id", torneioId as string)
          .single();

        if (config) {
          setNumQuadras(config.num_quadras);
          setIntervaloMinutos(config.intervalo_minutos);
          const [h1, m1] = config.hora_inicio.split(":").map(Number);
          setHoraInicio(new Date(new Date().setHours(h1, m1)));
          const [h2, m2] = config.hora_fim.split(":").map(Number);
          setHoraFim(new Date(new Date().setHours(h2, m2)));

          // Contar slots gerados
          const { count } = await supabase
            .from("torneio_quadras_agenda")
            .select("*", { count: "exact" })
            .eq("torneio_id", torneioId as string);

          setSlotsGerados(count || 0);
        }
      }
    } catch (erro) {
      console.error("Erro ao carregar torneio:", erro);
    }
  }

  function formatarData(data: Date): string {
    return data.toLocaleDateString("pt-BR");
  }

  function formatarHora(data: Date): string {
    return data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatarDataISO(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  function formatarHoraISO(data: Date): string {
    const h = String(data.getHours()).padStart(2, "0");
    const m = String(data.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  }

  function calcularTotalSlots(): number {
    const dias = Math.ceil(
      (dataFim.getTime() - dataInicio.getTime()) / (1000 * 60 * 60 * 24)
    ) + 1;
    const horaInicioMin = horaInicio.getHours() * 60 + horaInicio.getMinutes();
    const horaFimMin = horaFim.getHours() * 60 + horaFim.getMinutes();
    const slotsPerDia = Math.ceil((horaFimMin - horaInicioMin) / intervaloMinutos);
    return dias * slotsPerDia * numQuadras;
  }

  async function gerarSlotsHandler() {
    setLoading(true);
    try {
      // 1. Salvar configuração
      const config: ConfiguracaoAgendamento = {
        data_inicio: formatarDataISO(dataInicio),
        data_fim: formatarDataISO(dataFim),
        hora_inicio: formatarHoraISO(horaInicio),
        hora_fim: formatarHoraISO(horaFim),
        num_quadras: numQuadras,
        intervalo_minutos: intervaloMinutos,
      };

      // Verificar se já existe configuração
      const { data: configExistente } = await supabase
        .from("torneio_quadras_config")
        .select("id")
        .eq("torneio_id", torneioId as string)
        .single();

      let configId: string;

      if (configExistente) {
        // Atualizar
        const { error: erroUpdate } = await supabase
          .from("torneio_quadras_config")
          .update({
            num_quadras: config.num_quadras,
            data_inicio: config.data_inicio,
            data_fim: config.data_fim,
            hora_inicio: config.hora_inicio,
            hora_fim: config.hora_fim,
            intervalo_minutos: config.intervalo_minutos,
          })
          .eq("torneio_id", torneioId as string);

        if (erroUpdate) throw erroUpdate;
        configId = configExistente.id;

        // Deletar slots antigos
        await supabase
          .from("torneio_quadras_agenda")
          .delete()
          .eq("torneio_id", torneioId as string);
      } else {
        // Criar nova
        const { data: novaConfig, error: erroInsert } = await supabase
          .from("torneio_quadras_config")
          .insert({
            torneio_id: torneioId,
            num_quadras: config.num_quadras,
            data_inicio: config.data_inicio,
            data_fim: config.data_fim,
            hora_inicio: config.hora_inicio,
            hora_fim: config.hora_fim,
            intervalo_minutos: config.intervalo_minutos,
          })
          .select("id")
          .single();

        if (erroInsert || !novaConfig) throw erroInsert;
        configId = novaConfig.id;
      }

      // 2. Gerar slots
      const slots = gerarGradeDeSlots(config);

      // 3. Salvar no banco
      const dadosParaInserir = slots.map((slot) => ({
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

      setSlotsGerados(slots.length);

      Alert.alert(
        "Sucesso!",
        `${slots.length} slots gerados!\n\n${numQuadras} quadras\n${formatarData(dataInicio)} - ${formatarData(dataFim)}\n${formatarHora(horaInicio)} - ${formatarHora(horaFim)}`,
        [
          {
            text: "Próximo: Auto-Schedule",
            onPress: () => {
              router.push(`/torneios/${torneioId}/scheduler-inteligente`);
            },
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

  return (
    <View style={styles.container}>
      <AppHeader
        title="Planejamento de Recursos"
        subtitle="Defina quadras, datas e horários"
        showBack={true}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* 📌 RESUMO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumo da Configuração</Text>
          <View style={styles.resumoCard}>
            <View style={styles.resumoRow}>
              <View style={styles.resumoItem}>
                <Ionicons name="square" size={24} color="#7D3CFF" />
                <View style={styles.resumoTexto}>
                  <Text style={styles.resumoLabel}>Quadras</Text>
                  <Text style={styles.resumoValor}>{numQuadras}</Text>
                </View>
              </View>

              <View style={styles.resumoItem}>
                <Ionicons name="calendar" size={24} color="#7D3CFF" />
                <View style={styles.resumoTexto}>
                  <Text style={styles.resumoLabel}>Dias</Text>
                  <Text style={styles.resumoValor}>
                    {Math.ceil(
                      (dataFim.getTime() - dataInicio.getTime()) /
                        (1000 * 60 * 60 * 24)
                    ) + 1}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.resumoRow}>
              <View style={styles.resumoItem}>
                <Ionicons name="time" size={24} color="#7D3CFF" />
                <View style={styles.resumoTexto}>
                  <Text style={styles.resumoLabel}>Intervalo</Text>
                  <Text style={styles.resumoValor}>{intervaloMinutos}min</Text>
                </View>
              </View>

              <View style={styles.resumoItem}>
                <Ionicons name="grid" size={24} color="#10B981" />
                <View style={styles.resumoTexto}>
                  <Text style={styles.resumoLabel}>Total de Slots</Text>
                  <Text style={styles.resumoValor}>{calcularTotalSlots()}</Text>
                </View>
              </View>
            </View>

            {slotsGerados > 0 && (
              <View style={styles.resumoRowFull}>
                <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                <View style={styles.resumoTexto}>
                  <Text style={styles.resumoLabel}>Slots Gerados</Text>
                  <Text style={styles.resumoValor}>{slotsGerados}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* 🏸 QUADRAS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quantidade de Quadras</Text>

          <View style={styles.quadrasContainer}>
            {[1, 2, 3, 4, 5, 6, 8, 10].map((num) => (
              <TouchableOpacity
                key={num}
                style={[
                  styles.quadrasButton,
                  numQuadras === num && styles.quadrasButtonAtivo,
                ]}
                onPress={() => setNumQuadras(num)}
              >
                <Text
                  style={[
                    styles.quadrasButtonText,
                    numQuadras === num && styles.quadrasButtonTextAtivo,
                  ]}
                >
                  {num}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 📅 PERÍODO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Período do Torneio</Text>

          <TouchableOpacity
            style={styles.inputButton}
            onPress={() => setMostrarPickerDataInicio(true)}
          >
            <Ionicons name="calendar" size={20} color="#7D3CFF" />
            <View style={styles.inputTexto}>
              <Text style={styles.inputLabel}>Data de Início</Text>
              <Text style={styles.inputValor}>{formatarData(dataInicio)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          {mostrarPickerDataInicio && (
            <DateTimePicker
              value={dataInicio}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) setDataInicio(selectedDate);
                setMostrarPickerDataInicio(false);
              }}
            />
          )}

          <TouchableOpacity
            style={styles.inputButton}
            onPress={() => setMostrarPickerDataFim(true)}
          >
            <Ionicons name="calendar" size={20} color="#7D3CFF" />
            <View style={styles.inputTexto}>
              <Text style={styles.inputLabel}>Data de Fim</Text>
              <Text style={styles.inputValor}>{formatarData(dataFim)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          {mostrarPickerDataFim && (
            <DateTimePicker
              value={dataFim}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) setDataFim(selectedDate);
                setMostrarPickerDataFim(false);
              }}
            />
          )}
        </View>

        {/* ⏰ HORÁRIOS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horários de Funcionamento</Text>

          <TouchableOpacity
            style={styles.inputButton}
            onPress={() => setMostrarPickerHoraInicio(true)}
          >
            <Ionicons name="time" size={20} color="#7D3CFF" />
            <View style={styles.inputTexto}>
              <Text style={styles.inputLabel}>Horário de Início</Text>
              <Text style={styles.inputValor}>{formatarHora(horaInicio)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          {mostrarPickerHoraInicio && (
            <DateTimePicker
              value={horaInicio}
              mode="time"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) setHoraInicio(selectedDate);
                setMostrarPickerHoraInicio(false);
              }}
            />
          )}

          <TouchableOpacity
            style={styles.inputButton}
            onPress={() => setMostrarPickerHoraFim(true)}
          >
            <Ionicons name="time" size={20} color="#7D3CFF" />
            <View style={styles.inputTexto}>
              <Text style={styles.inputLabel}>Horário de Fim</Text>
              <Text style={styles.inputValor}>{formatarHora(horaFim)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </TouchableOpacity>

          {mostrarPickerHoraFim && (
            <DateTimePicker
              value={horaFim}
              mode="time"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (selectedDate) setHoraFim(selectedDate);
                setMostrarPickerHoraFim(false);
              }}
            />
          )}
        </View>

        {/* ⏱️ INTERVALO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Intervalo entre Jogos</Text>

          <View style={styles.intervaloContainer}>
            {[30, 45, 60, 90, 120].map((minutos) => (
              <TouchableOpacity
                key={minutos}
                style={[
                  styles.intervaloButton,
                  intervaloMinutos === minutos && styles.intervaloButtonAtivo,
                ]}
                onPress={() => setIntervaloMinutos(minutos)}
              >
                <Text
                  style={[
                    styles.intervaloButtonText,
                    intervaloMinutos === minutos &&
                      styles.intervaloButtonTextAtivo,
                  ]}
                >
                  {minutos}min
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 💡 DICA */}
        <View style={styles.dicaCard}>
          <Ionicons name="bulb" size={20} color="#F59E0B" />
          <View style={styles.dicaTexto}>
            <Text style={styles.dicaTitulo}>Dica</Text>
            <Text style={styles.dicaDescricao}>
              O sistema gerará automaticamente {calcularTotalSlots()} slots de
              agendamento. Estes slots serão preenchidos automaticamente na
              próxima etapa.
            </Text>
          </View>
        </View>

        {/* 🎬 BOTÃO GERAR */}
        <TouchableOpacity
          style={[styles.botaoGerar, loading && styles.botaoGerarDesabilitado]}
          onPress={gerarSlotsHandler}
          disabled={loading}
        >
          <Ionicons name="play" size={24} color="white" />
          <Text style={styles.botaoGerarTexto}>
            {loading ? "Gerando Slots..." : "Gerar Slots"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  content: {
    flex: 1,
    padding: 16,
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
  resumoCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  resumoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  resumoRowFull: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  resumoItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 12,
  },
  resumoTexto: {
    marginLeft: 12,
    flex: 1,
  },
  resumoLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  resumoValor: {
    fontSize: 20,
    fontWeight: "700",
    color: "#7D3CFF",
    marginTop: 4,
  },
  quadrasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quadrasButton: {
    width: "22%",
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
  },
  quadrasButtonAtivo: {
    backgroundColor: "#7D3CFF",
  },
  quadrasButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  quadrasButtonTextAtivo: {
    color: "white",
  },
  inputButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  inputTexto: {
    flex: 1,
    marginLeft: 12,
  },
  inputLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  inputValor: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 4,
  },
  intervaloContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  intervaloButton: {
    flex: 1,
    paddingVertical: 10,
    marginHorizontal: 4,
    borderRadius: 8,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
  },
  intervaloButtonAtivo: {
    backgroundColor: "#7D3CFF",
  },
  intervaloButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  intervaloButtonTextAtivo: {
    color: "white",
  },
  dicaCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#FFFBEB",
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#F59E0B",
    marginBottom: 24,
  },
  dicaTexto: {
    flex: 1,
  },
  dicaTitulo: {
    fontSize: 12,
    fontWeight: "700",
    color: "#D97706",
    marginBottom: 4,
  },
  dicaDescricao: {
    fontSize: 12,
    color: "#92400E",
    lineHeight: 16,
  },
  botaoGerar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    borderRadius: 8,
    paddingVertical: 14,
    marginBottom: 24,
  },
  botaoGerarDesabilitado: {
    opacity: 0.6,
  },
  botaoGerarTexto: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
    marginLeft: 8,
  },
});
