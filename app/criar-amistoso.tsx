// app/criar-amistoso.tsx
import { Ionicons } from "@expo/vector-icons";
import DateTimePickerModal from "../components/DateTimePickerModal";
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
import AppHeader from "../components/AppHeader";
import { supabase } from "../lib/supabase";
import { useAmistosos } from "../hooks/useAmistosos";
import { usePlano } from "../hooks/usePlano";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import BottomTabBar from '@/components/BottomTabBar';

const CATEGORIAS = ["Avançado", "Intermediário A", "Intermediário B", "Intermediário C", "Básico", "Iniciante"];
const TIPOS_QUADRA = ["Saibro", "Rápida", "Grama"];

export default function CriarAmistosoScreen() {
  const router = useRouter();
  const { isPremium } = usePlano();
  const { podeEnviar, incrementarAmistoso } = useAmistosos();
  
  const [loading, setLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  // Dados do amistoso
  const [data, setData] = useState(new Date());
  const [showDateTimeModal, setShowDateTimeModal] = useState(false);
  const [local, setLocal] = useState("");
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([]);
  const [tipoQuadra, setTipoQuadra] = useState<string>("Saibro");
  const [descricao, setDescricao] = useState("");

  function toggleCategoria(categoria: string) {
    if (categoriasSelecionadas.includes(categoria)) {
      setCategoriasSelecionadas(categoriasSelecionadas.filter((c) => c !== categoria));
    } else {
      setCategoriasSelecionadas([...categoriasSelecionadas, categoria]);
    }
  }

  function handleDateTimeConfirm(selectedDate: Date) {
    setData(selectedDate);
  }

  async function handleCriar() {
    // ⭐ VERIFICAR LIMITE ANTES DE CRIAR
    if (!podeEnviar) {
      setShowUpgradeModal(true);
      return;
    }

    // Validações
    if (!local.trim()) {
      Alert.alert("Erro", "Informe o local do jogo");
      return;
    }

    if (categoriasSelecionadas.length === 0) {
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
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

      // ⭐ CORRIGIR TIMEZONE: Salvar em formato que preserva o horário local
      // Criar string no formato ISO mas sem conversão UTC
      const year = data.getFullYear();
      const month = String(data.getMonth() + 1).padStart(2, '0');
      const day = String(data.getDate()).padStart(2, '0');
      const hours = String(data.getHours()).padStart(2, '0');
      const minutes = String(data.getMinutes()).padStart(2, '0');
      const seconds = String(data.getSeconds()).padStart(2, '0');
      
      // Formato: YYYY-MM-DD HH:MM:SS (sem timezone, será interpretado como local pelo Postgres)
      const dataLocal = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

      // Criar amistoso
      const { error } = await supabase.from("amistosos").insert({
        creator_id: user.id,
        data: dataLocal, // ⭐ Usar formato local ao invés de toISOString()
        local,
        categorias: categoriasSelecionadas,
        tipo_quadra: tipoQuadra,
        descricao: descricao.trim() || null,
        status: "aberto",
      });

      if (error) {
        Alert.alert("Erro", "Não foi possível criar o convite");
        return;
      }

      // ⭐ INCREMENTAR CONTADOR (só para Free)
      await incrementarAmistoso();

      Alert.alert("Sucesso!", "Convite criado! Aguarde alguém aceitar 🎾", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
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
      <AppHeader title="Criar Convite" subtitle="Convide outros jogadores" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Data e Hora */}
        <View style={styles.section}>
          <Text style={styles.label}>Data e Horário</Text>
          <TouchableOpacity
            style={styles.dateTimeButtonFull}
            onPress={() => setShowDateTimeModal(true)}
          >
            <Ionicons name="calendar-outline" size={24} color="#6D4AFF" />
            <View style={styles.dateTimeInfo}>
              <Text style={styles.dateTimeTextLarge}>
                {formatDate(data)} às {formatTime(data)}
              </Text>
              <Text style={styles.dateTimeHint}>Toque para alterar</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Modal de Seleção */}
        <DateTimePickerModal
          visible={showDateTimeModal}
          onClose={() => setShowDateTimeModal(false)}
          onConfirm={handleDateTimeConfirm}
          initialDate={data}
          minimumDate={new Date()}
        />

        {/* Local */}
        <View style={styles.section}>
          <Text style={styles.label}>Local</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Clube Pinheiros, Quadra 3"
            value={local}
            onChangeText={setLocal}
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Tipo de Quadra */}
        <View style={styles.section}>
          <Text style={styles.label}>Tipo de Quadra</Text>
          <View style={styles.tiposContainer}>
            {TIPOS_QUADRA.map((tipo) => (
              <TouchableOpacity
                key={tipo}
                style={[
                  styles.tipoCard,
                  tipoQuadra === tipo && styles.tipoCardSelected,
                ]}
                onPress={() => setTipoQuadra(tipo)}
              >
                <Text
                  style={[
                    styles.tipoText,
                    tipoQuadra === tipo && styles.tipoTextSelected,
                  ]}
                >
                  {tipo}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Categorias */}
        <View style={styles.section}>
          <Text style={styles.label}>Categorias Aceitas</Text>
          <View style={styles.categoriasContainer}>
            {CATEGORIAS.map((categoria) => (
              <TouchableOpacity
                key={categoria}
                style={[
                  styles.categoriaChip,
                  categoriasSelecionadas.includes(categoria) &&
                    styles.categoriaChipSelected,
                ]}
                onPress={() => toggleCategoria(categoria)}
              >
                {categoriasSelecionadas.includes(categoria) && (
                  <Ionicons name="checkmark-circle" size={18} color="#7D3CFF" />
                )}
                <Text
                  style={[
                    styles.categoriaText,
                    categoriasSelecionadas.includes(categoria) &&
                      styles.categoriaTextSelected,
                  ]}
                >
                  {categoria}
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
            placeholder="Informações adicionais sobre o jogo..."
            value={descricao}
            onChangeText={setDescricao}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Botão Criar */}
        <TouchableOpacity
          style={[styles.createButton, loading && styles.createButtonDisabled]}
          onPress={handleCriar}
          disabled={loading}
        >
          <Text style={styles.createButtonText}>
            {loading ? "Criando..." : "Criar Convite"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ⭐ MODAL DE UPGRADE */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Amistosos Ilimitados"
      />
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: 50,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  dateTimeButtonFull: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateTimeInfo: {
    flex: 1,
  },
  dateTimeTextLarge: {
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "700",
  },
  dateTimeHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  input: {
    backgroundColor: "#FFF",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    color: "#1F2937",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  tiposContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tipoCard: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  tipoCardSelected: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  tipoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoTextSelected: {
    color: "#7D3CFF",
  },
  categoriasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  categoriaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  categoriaChipSelected: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  categoriaText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoriaTextSelected: {
    color: "#7D3CFF",
  },
  createButton: {
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
