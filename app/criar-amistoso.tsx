// app/criar-amistoso.tsx
import { Ionicons } from "@expo/vector-icons";
import DatePickerModal from "../components/DatePickerModal";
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
  Modal,
} from "react-native";
import AppHeader from "../components/AppHeader";
import { supabase } from "../lib/supabase";
import { useAmistosos } from "../hooks/useAmistosos";
import { usePlano } from "../hooks/usePlano";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import BottomTabBar from '@/components/BottomTabBar';
import { sendEventConfirmationEmail } from "../services/emailService"; // 📧 NOVO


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

  // Dropdown state
  const [showCategoriesDropdown, setShowCategoriesDropdown] = useState(false);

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
    console.log("🔵 1. Iniciando handleCriar");
    
    // ⭐ VERIFICAR LIMITE ANTES DE CRIAR
    if (!podeEnviar) {
      console.log("🔴 2. Limite atingido");
      setShowUpgradeModal(true);
      return;
    }

    // Validações
    if (!local.trim()) {
      console.log("🔴 3. Local vazio");
      Alert.alert("Erro", "Informe o local do jogo");
      return;
    }

    if (categoriasSelecionadas.length === 0) {
      console.log("🔴 4. Nenhuma categoria selecionada");
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
      return;
    }

    // Verificar se a data não é no passado
    if (data < new Date()) {
      console.log("🔴 5. Data no passado");
      Alert.alert("Erro", "A data não pode ser no passado");
      return;
    }

    setLoading(true);
    console.log("🔵 6. Loading ativado");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      console.log("🔵 7. User:", user?.id);

      if (!user) {
        console.log("🔴 8. Usuário não logado");
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // 📧 Buscar dados do perfil para enviar email
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("name, email")
        .eq("id", user.id)
        .single();
      
      console.log("🔵 9. Profile:", profile);
      console.log("🔵 10. Profile Error:", profileError);

      // ⭐ CORRIGIR TIMEZONE: Salvar em formato que preserva o horário local
      const year = data.getFullYear();
      const month = String(data.getMonth() + 1).padStart(2, '0');
      const day = String(data.getDate()).padStart(2, '0');
      const hours = String(data.getHours()).padStart(2, '0');
      const minutes = String(data.getMinutes()).padStart(2, '0');
      const seconds = String(data.getSeconds()).padStart(2, '0');
      
      const dataLocal = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
      console.log("🔵 11. Data formatada:", dataLocal);

      // Criar amistoso
      const { error } = await supabase.from("amistosos").insert({
        creator_id: user.id,
        data: dataLocal,
        local,
        categorias: categoriasSelecionadas,
        tipo_quadra: tipoQuadra,
        descricao: descricao.trim() || null,
        status: "aberto",
      });

      console.log("🔵 12. Insert Error:", error);

      if (error) {
        console.log("🔴 13. Erro ao inserir:", JSON.stringify(error));
        Alert.alert("Erro", "Não foi possível criar o convite");
        return;
      }

      console.log("🔵 14. Amistoso criado com sucesso!");

      // ✅ Notificar jogadores das categorias selecionadas via database trigger
      try {
        const { data: jogadoresDaCategoria } = await supabase
          .from("profiles")
          .select("id")
          .overlaps("categorias", categoriasSelecionadas)
          .neq("id", user.id)
          .limit(100);

        if (jogadoresDaCategoria && jogadoresDaCategoria.length > 0) {
          const categoriasTexto = categoriasSelecionadas.join(", ");
          const mensagem = `${profile?.name || "Um jogador"} criou um amistoso aberto para ${categoriasTexto}. Quer jogar?`;
          
          // Inserir notificações na tabela - o trigger automático enviará push
          for (const jogador of jogadoresDaCategoria) {
            await supabase.from("notificacoes").insert({
              usuario_id: jogador.id,
              titulo: "🎾 Convite de Amistoso!",
              mensagem: mensagem,
              tipo: "amistosos_convites",
              dados: { type: "friendly", action: "open_invite" },
            });
          }
        }
      } catch (notifError) {
        console.warn("⚠️ Erro ao notificar jogadores da categoria:", notifError);
      }
      

      // ⭐ INCREMENTAR CONTADOR (só para Free)
      await incrementarAmistoso();
      console.log("🔵 15. Contador incrementado");

      // 📧 ENVIAR EMAIL DE CONFIRMAÇÃO
      try {
        await sendEventConfirmationEmail(
          profile?.email || "",
          profile?.name || "Jogador",
          {
            type: "amistoso",
            title: `Amistoso em ${local}`,
            date: data.toLocaleDateString("pt-BR"),
            time: `${hours}:${minutes}`,
            location: local,
            opponent: `Categorias: ${categoriasSelecionadas.join(", ")} | ${tipoQuadra}`,
          }
        );
        console.log("✅ Email de confirmação enviado!");
      } catch (emailError) {
        console.error("❌ Erro ao enviar email:", emailError);
        // Não bloqueia o fluxo se o email falhar
      }

      Alert.alert("Sucesso!", "Convite criado! Você receberá um email com os detalhes 🎾", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (err) {
      console.log("🔴 16. Erro catch:", err);
      Alert.alert("Erro", "Ocorreu um erro inesperado");
    } finally {
      setLoading(false);
      console.log("🔵 17. Loading desativado");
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
        <DatePickerModal showTime 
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

        {/* Categorias - Dropdown Múltiplo */}
        <View style={styles.section}>
          <Text style={styles.label}>Categorias que deseja jogar</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setShowCategoriesDropdown(!showCategoriesDropdown)}
          >
            <View style={styles.dropdownButtonContent}>
              <Ionicons name="list-outline" size={18} color="#6D4AFF" />
              <View style={styles.dropdownButtonText}>
                <Text style={styles.dropdownLabel}>
                  {categoriasSelecionadas.length === 0
                    ? "Selecione categorias"
                    : `${categoriasSelecionadas.length} categoria${categoriasSelecionadas.length !== 1 ? "s" : ""} selecionada${categoriasSelecionadas.length !== 1 ? "s" : ""}`}
                </Text>
                {categoriasSelecionadas.length > 0 && (
                  <Text style={styles.dropdownSelectedText}>
                    {categoriasSelecionadas.join(", ")}
                  </Text>
                )}
              </View>
            </View>
            <Ionicons
              name={showCategoriesDropdown ? "chevron-up" : "chevron-down"}
              size={20}
              color="#9CA3AF"
            />
          </TouchableOpacity>

          {/* Dropdown Menu - Abre pra Baixo */}
          {showCategoriesDropdown && (
            <View style={styles.dropdownMenuOpen}>
              {CATEGORIAS.map((categoria) => (
                <TouchableOpacity
                  key={categoria}
                  style={styles.dropdownItem}
                  onPress={() => toggleCategoria(categoria)}
                >
                  <View style={styles.dropdownItemContent}>
                    <View
                      style={[
                        styles.checkbox,
                        categoriasSelecionadas.includes(categoria) &&
                          styles.checkboxSelected,
                      ]}
                    >
                      {categoriasSelecionadas.includes(categoria) && (
                        <Ionicons
                          name="checkmark"
                          size={14}
                          color="#FFF"
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.dropdownItemText,
                        categoriasSelecionadas.includes(categoria) &&
                          styles.dropdownItemTextSelected,
                      ]}
                    >
                      {categoria}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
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

  // Dropdown Styles
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 10,
  },
  dropdownButtonContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dropdownButtonText: {
    flex: 1,
  },
  dropdownLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  dropdownSelectedText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  dropdownMenuOpen: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 4,
    overflow: "hidden",
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  dropdownItemContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxSelected: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  dropdownItemText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
    flex: 1,
  },
  dropdownItemTextSelected: {
    color: "#1F2937",
    fontWeight: "600",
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
