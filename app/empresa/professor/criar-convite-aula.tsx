// app/criar-convite-aula/index.tsx
// Página para professores criarem convites para aulas

import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

const CATEGORIAS = ["Avançado", "Intermediário A", "Intermediário B", "Intermediário C", "Básico", "Iniciante"];
const TIPOS_AULA = ["Individual", "Dupla", "Grupo (3-4 alunos)", "Grupo (5+ alunos)"];

export default function CriarConviteAulaScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Dados da aula
  const [data, setData] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [local, setLocal] = useState("");
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([]);
  const [tipoAula, setTipoAula] = useState<string>("Individual");
  const [duracao, setDuracao] = useState("60"); // minutos
  const [preco, setPreco] = useState("");
  const [descricao, setDescricao] = useState("");
  const [vagasDisponiveis, setVagasDisponiveis] = useState("1");

  function toggleCategoria(categoria: string) {
    if (categoriasSelecionadas.includes(categoria)) {
      setCategoriasSelecionadas(categoriasSelecionadas.filter((c) => c !== categoria));
    } else {
      setCategoriasSelecionadas([...categoriasSelecionadas, categoria]);
    }
  }

  function onDateChange(event: any, selectedDate?: Date) {
    setShowDatePicker(false);
    if (selectedDate) {
      setData(selectedDate);
    }
  }

  function onTimeChange(event: any, selectedTime?: Date) {
    setShowTimePicker(false);
    if (selectedTime) {
      const newDate = new Date(data);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setData(newDate);
    }
  }

  async function handleCriar() {
    // Validações
    if (!local.trim()) {
      Alert.alert("Erro", "Informe o local da aula");
      return;
    }

    if (categoriasSelecionadas.length === 0) {
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
      return;
    }

    if (!preco.trim() || isNaN(Number(preco))) {
      Alert.alert("Erro", "Informe um preço válido");
      return;
    }

    // Verificar se a data não é no passado
    if (data < new Date()) {
      Alert.alert("Erro", "A data não pode ser no passado");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // Verificar se é professor
      const { data: profile } = await supabase
        .from("profiles")
        .select("tipo_conta")
        .eq("id", user.id)
        .single();

      if (profile?.tipo_conta !== "empresa") {
        Alert.alert("Erro", "Apenas professores podem criar convites para aula");
        setLoading(false);
        return;
      }

      // Criar convite para aula
      const { data: aulaData, error } = await supabase
        .from("convites_aula")
        .insert({
          professor_id: user.id,
          data: data.toISOString(),
          local,
          categorias: categoriasSelecionadas,
          tipo_aula: tipoAula,
          duracao: parseInt(duracao),
          preco: parseFloat(preco),
          descricao: descricao.trim() || null,
          vagas_disponiveis: parseInt(vagasDisponiveis),
          status: "aberto",
        })
        .select()
        .single();

      if (error) {
        Alert.alert("Erro", error.message || "Não foi possível criar o convite");
        return;
      }

      // Buscar nome do professor
      const { data: professorData } = await supabase
        .from("profiles")
        .select("name, nome")
        .eq("id", user.id)
        .single();

      const nomeProfessor = professorData?.name || professorData?.nome || "Um professor";

      // Buscar usuários das categorias selecionadas
      const { data: usuarios } = await supabase
        .from("profiles")
        .select("id, category, categoria")
        .or("tipo_conta.is.null,tipo_conta.neq.empresa");

      // Filtrar usuários que correspondem às categorias
      const usuariosFiltrados = usuarios?.filter((u) => {
        const catUsuario = u.category || u.categoria;
        return catUsuario && categoriasSelecionadas.includes(catUsuario);
      });

      // Enviar notificação para usuários das categorias
      if (usuariosFiltrados && usuariosFiltrados.length > 0) {
        const notificacoes = usuariosFiltrados.map((usuario) => ({
          user_id: usuario.id,
          tipo: "convite_aula",
          titulo: "Nova aula disponível! 🎾",
          mensagem: `${tipoAula} • ${formatDate(data)} às ${formatTime(data)} • ${local} • R$ ${parseFloat(preco).toFixed(2)}${descricao.trim() ? ' • ' + descricao.trim().substring(0, 40) + '...' : ''}`,
          data: {
            convite_id: aulaData.id,
            professor_id: user.id,
            data: data.toISOString(),
            preco: parseFloat(preco),
          },
        }));

        await supabase.from("notificacoes").insert(notificacoes);
      }

      Alert.alert(
        "Sucesso! 🎾",
        `Convite criado e enviado para ${usuariosFiltrados?.length || 0} alunos!`,
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro inesperado");
    } finally {
      setLoading(false);
    }
  }

  function formatDate(date: Date) {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function formatTime(date: Date) {
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Criar Convite para Aula"
        subtitle="Ofereça aulas para alunos"
        showBack
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="school-outline" size={32} color="#7D3CFF" />
          <Text style={styles.infoText}>
            Seu convite será enviado para alunos das categorias selecionadas!
          </Text>
        </View>

        {/* Data e Hora */}
        <View style={styles.section}>
          <Text style={styles.label}>Data e Hora *</Text>
          <View style={styles.dateTimeContainer}>
            <TouchableOpacity
              style={styles.dateTimeButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
              <Text style={styles.dateTimeText}>{formatDate(data)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateTimeButton}
              onPress={() => setShowTimePicker(true)}
            >
              <Ionicons name="time-outline" size={20} color="#7D3CFF" />
              <Text style={styles.dateTimeText}>{formatTime(data)}</Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={data}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={onDateChange}
              minimumDate={new Date()}
            />
          )}

          {showTimePicker && (
            <DateTimePicker
              value={data}
              mode="time"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={onTimeChange}
            />
          )}
        </View>

        {/* Local */}
        <View style={styles.section}>
          <Text style={styles.label}>Local *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Clube de Tênis Central"
            value={local}
            onChangeText={setLocal}
          />
        </View>

        {/* Tipo de Aula */}
        <View style={styles.section}>
          <Text style={styles.label}>Tipo de Aula *</Text>
          <View style={styles.tiposContainer}>
            {TIPOS_AULA.map((tipo) => (
              <TouchableOpacity
                key={tipo}
                style={[
                  styles.tipoChip,
                  tipoAula === tipo && styles.tipoChipActive,
                ]}
                onPress={() => setTipoAula(tipo)}
              >
                <Text
                  style={[
                    styles.tipoText,
                    tipoAula === tipo && styles.tipoTextActive,
                  ]}
                >
                  {tipo}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Duração e Preço */}
        <View style={styles.row}>
          <View style={[styles.section, { flex: 1 }]}>
            <Text style={styles.label}>Duração (min) *</Text>
            <TextInput
              style={styles.input}
              placeholder="60"
              value={duracao}
              onChangeText={setDuracao}
              keyboardType="number-pad"
            />
          </View>

          <View style={[styles.section, { flex: 1 }]}>
            <Text style={styles.label}>Preço (R$) *</Text>
            <TextInput
              style={styles.input}
              placeholder="100.00"
              value={preco}
              onChangeText={setPreco}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Vagas Disponíveis */}
        <View style={styles.section}>
          <Text style={styles.label}>Vagas Disponíveis *</Text>
          <TextInput
            style={styles.input}
            placeholder="1"
            value={vagasDisponiveis}
            onChangeText={setVagasDisponiveis}
            keyboardType="number-pad"
          />
        </View>

        {/* Categorias */}
        <View style={styles.section}>
          <Text style={styles.label}>Categorias Aceitas *</Text>
          <View style={styles.categoriasContainer}>
            {CATEGORIAS.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoriaChip,
                  categoriasSelecionadas.includes(cat) &&
                    styles.categoriaChipActive,
                ]}
                onPress={() => toggleCategoria(cat)}
              >
                <Text
                  style={[
                    styles.categoriaText,
                    categoriasSelecionadas.includes(cat) &&
                      styles.categoriaTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Descrição */}
        <View style={styles.section}>
          <Text style={styles.label}>Descrição (opcional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Detalhes sobre a aula, foco, equipamentos necessários..."
            value={descricao}
            onChangeText={setDescricao}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Botão Criar */}
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleCriar}
          disabled={loading}
        >
          <Ionicons name="checkmark-circle" size={24} color="#FFF" />
          <Text style={styles.buttonText}>
            {loading ? "Criando..." : "Criar Convite"}
          </Text>
        </TouchableOpacity>
      </ScrollView>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F5F3FF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E9D5FF",
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  dateTimeContainer: {
    flexDirection: "row",
    gap: 12,
  },
  dateTimeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateTimeText: {
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "600",
  },
  tiposContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tipoChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  tipoChipActive: {
    backgroundColor: "#F5F3FF",
    borderColor: "#7D3CFF",
  },
  tipoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoTextActive: {
    color: "#7D3CFF",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  categoriasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  categoriaChipActive: {
    backgroundColor: "#F5F3FF",
    borderColor: "#7D3CFF",
  },
  categoriaText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoriaTextActive: {
    color: "#7D3CFF",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
