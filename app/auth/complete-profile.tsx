import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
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
import { Dropdown } from "react-native-element-dropdown";
import DateTimePicker from "@react-native-community/datetimepicker";
import { supabase } from "../../lib/supabase";
import { CITIES, ESTADOS } from "../../utils/cities";
import { getDescricaoCategoria } from "../../utils/categoriasDescricoes"; // ✅ NOVO: Import de categorias
import { converterParaWhatsApp } from "../../utils/whatsapp_formatter";

const categorias = [
  "Avançado",
  "Intermediário A",
  "Intermediário B",
  "Intermediário C",
  "Básico",
  "Iniciante",
].map((v) => ({ label: v, value: v }));

// ✅ CORREÇÃO: Função para calcular ELO inicial baseado na categoria escolhida
function getEloInicial(categoria: string): number {
  switch (categoria) {
    case "Iniciante":       return 950;
    case "Básico":          return 1050;
    case "Intermediário C": return 1250;
    case "Intermediário B": return 1450;
    case "Intermediário A": return 1650;
    case "Avançado":        return 1850;
    default:                return 1050;
  }
}

const forehandOptions = [
  { label: "Destro", value: "Destro" },
  { label: "Canhoto", value: "Canhoto" },
];

const backhandOptions = [
  { label: "Uma mão", value: "Uma mão" },
  { label: "Duas mãos", value: "Duas mãos" },
];

const generoOptions = [
  { label: "Masculino", value: "masculino" },
  { label: "Feminino", value: "feminino" },
];

export default function CompleteProfileScreen() {
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [telefone, setTelefone] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [forehand, setForehand] = useState("");
  const [backhand, setBackhand] = useState("");
  const [racket, setRacket] = useState("");
  const [genero, setGenero] = useState("");
  const [dataNascimento, setDataNascimento] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    loadUser();
  }, []);

  async function loadUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setUserId(user.id);
      if (user.user_metadata?.name) {
        setName(user.user_metadata.name);
        console.log("✅ Nome pré-preenchido:", user.user_metadata.name);
      }
    }
  }

  const availableCities = state ? CITIES[state] || [] : [];

  async function handleSubmit() {
    if (!name || !category || !state || !city) {
      Alert.alert("Atenção", "Preencha todos os campos obrigatórios");
      return;
    }

    if (!userId) {
      Alert.alert("Erro", "Usuário não encontrado");
      return;
    }

    setLoading(true);

    let username = name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "")
      .replace(/\s+/g, "");

    username = username.substring(0, 20);
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    username = username + "_" + randomNum;

    const eloInicial = getEloInicial(category);

    console.log("📊 ELO Calculado:", {
      categoria: category,
      elo: eloInicial,
    });

    const payload = {
      id: userId,
      name,
      username,
      telefone: telefone || null,
      whatsapp: telefone ? converterParaWhatsApp(telefone) : null,
      estado: state,
      cidade: city,
      categoria: category,
      elo_rating: eloInicial,
      elo: eloInicial,
      forehand,
      backhand,
      racket,
      genero: genero || null,
      data_nascimento: dataNascimento ? dataNascimento.toISOString().split('T')[0] : null,
      perfil_completo: true,
    };

    console.log("💾 Payload:", payload);

    const { error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      console.log("Erro ao salvar perfil:", error);
      Alert.alert("Erro", "Não foi possível completar o perfil");
      setLoading(false);
      return;
    }

    const { error: xpError } = await supabase.rpc("add_xp", {
      p_user_id: userId,
      p_xp_amount: 50,
      p_source: "complete_profile",
    });

    if (xpError) {
      console.log("⚠️ Erro ao adicionar XP:", xpError.message);
    } else {
      console.log("✅ 50 XP adicionado por completar perfil!");
    }

    setLoading(false);

    Alert.alert(
      `🎉 Tudo pronto, ${name}!`,
      "Você está pronto para usar o +Tennis!\n\nComece registrando sua primeira partida ou explore os rankings da sua região.\n\nBoa sorte! 🎾",
      [
        {
          text: "Vamos lá!",
          onPress: () => router.replace("/(tabs)/menu"),
        },
      ]
    );
  }

  function formatTelefone(text: string) {
    const cleaned = text.replace(/\D/g, "");

    if (cleaned.length <= 2) {
      return cleaned;
    } else if (cleaned.length <= 7) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`;
    } else if (cleaned.length <= 11) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
    } else {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`;
    }
  }

  function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function handleDateChange(event: any, selectedDate?: Date) {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    
    if (selectedDate) {
      setDataNascimento(selectedDate);
      if (Platform.OS === 'ios') {
        setShowDatePicker(false);
      }
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Header com ícone */}
      <View style={styles.header}>
        <Ionicons name="tennisball" size={40} color="#6D4AFF" />
        <Text style={styles.title}>Complete seu Perfil</Text>
        <Text style={styles.subtitle}>
          Preencha as informações para começar a jogar
        </Text>
      </View>

      {/* Nome completo */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Nome completo *</Text>
        <TextInput
          style={styles.input}
          placeholder="Nome e sobrenome"
          value={name}
          onChangeText={setName}
          placeholderTextColor="#999"
        />
      </View>

      {/* Telefone */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Telefone (WhatsApp)</Text>
        <TextInput
          style={styles.input}
          placeholder="(11) 99999-9999"
          value={telefone}
          onChangeText={(text) => setTelefone(formatTelefone(text))}
          keyboardType="phone-pad"
          maxLength={15}
          placeholderTextColor="#999"
        />
        <Text style={styles.hint}>
          Usado para contato quando alguém aceitar seu convite
        </Text>
      </View>

      {/* Gênero */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Gênero</Text>
        <Dropdown
          data={generoOptions}
          labelField="label"
          valueField="value"
          value={genero}
          placeholder="Selecione"
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => setGenero(item.value)}
        />
      </View>

      {/* Data de Nascimento */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Data de Nascimento</Text>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowDatePicker(true)}
        >
          <Text style={dataNascimento ? styles.dateText : styles.datePlaceholder}>
            {dataNascimento ? formatDate(dataNascimento) : "Selecione a data"}
          </Text>
          <Ionicons name="calendar-outline" size={20} color="#6D4AFF" />
        </TouchableOpacity>
        
        {showDatePicker && (
          <View style={styles.datePickerContainer}>
            <DateTimePicker
              value={dataNascimento || new Date(1992, 7, 6)}
              mode="date"
              display={Platform.OS === "ios" ? "inline" : "default"}
              onChange={handleDateChange}
              maximumDate={new Date()}
              minimumDate={new Date(1920, 0, 1)}
              textColor="#1A1A1A"
              themeVariant="light"
            />
            {Platform.OS === "ios" && (
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.datePickerButtonText}>Confirmar</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Estado */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Estado *</Text>
        <Dropdown
          data={ESTADOS}
          labelField="label"
          valueField="value"
          value={state}
          placeholder="Selecione seu estado"
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => {
            setState(item.value);
            setCity("");
          }}
        />
      </View>

      {/* Cidade */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Cidade *</Text>
        <Dropdown
          data={availableCities}
          labelField="label"
          valueField="value"
          value={city}
          placeholder={
            state ? "Selecione sua cidade" : "Selecione o estado primeiro"
          }
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => setCity(item.value)}
          disable={!state}
        />
      </View>

      {/* ✅ NOVO: Categoria com descrição */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Categoria *</Text>
        <Dropdown
          data={categorias}
          labelField="label"
          valueField="value"
          value={category}
          placeholder="Selecione sua categoria"
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => setCategory(item.value)}
        />

        {/* ✅ NOVO: Mostrar descrição da categoria quando selecionada */}
        {category && (() => {
          const descricao = getDescricaoCategoria(category);
          if (!descricao) return null;

          return (
            <View
              style={[
                styles.categoryInfo,
                { backgroundColor: descricao.cores.bg },
              ]}
            >
              {/* HEADER COM TÍTULO */}
              <View
                style={[
                  styles.categoryHeader,
                  { borderLeftColor: descricao.cores.border },
                ]}
              >
                <Text
                  style={[
                    styles.categoryTitle,
                    { color: descricao.cores.text },
                  ]}
                >
                  {descricao.label}
                </Text>
                <Text style={styles.categorySubtitle}>
                  {descricao.descricao}
                </Text>
              </View>

              {/* DETALHES */}
              <View style={styles.categoryDetails}>
                {descricao.detalhes.map((detalhe, index) => (
                  <Text key={index} style={styles.detalheText}>
                    {detalhe}
                  </Text>
                ))}
              </View>

              {/* ELO INFO */}
              <View style={styles.eloInfo}>
                <Text style={styles.eloText}>
                  🎾 ELO Inicial: {descricao.elo}
                </Text>
                <Text style={styles.eloSubtext}>
                  Seu ELO será ajustado conforme você joga partidas
                </Text>
              </View>
            </View>
          );
        })()}
      </View>

      {/* Forehand */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Forehand</Text>
        <Dropdown
          data={forehandOptions}
          labelField="label"
          valueField="value"
          value={forehand}
          placeholder="Selecione"
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => setForehand(item.value)}
        />
      </View>

      {/* Backhand */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Backhand</Text>
        <Dropdown
          data={backhandOptions}
          labelField="label"
          valueField="value"
          value={backhand}
          placeholder="Selecione"
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          style={styles.dropdown}
          containerStyle={styles.dropdownContainer}
          onChange={(item) => setBackhand(item.value)}
        />
      </View>

      {/* Raquete */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Raquete</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Wilson Pro Staff"
          value={racket}
          onChangeText={setRacket}
          placeholderTextColor="#999"
        />
      </View>

      {/* Botão Salvar */}
      <TouchableOpacity
        style={styles.button}
        onPress={handleSubmit}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Salvando..." : "Completar Perfil"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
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
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#1A1A1A",
  },
  hint: {
    fontSize: 12,
    color: "#999",
    marginTop: 6,
  },
  dropdown: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dropdownContainer: {
    borderRadius: 12,
    borderColor: "#E0E0E0",
  },
  placeholderStyle: {
    fontSize: 16,
    color: "#999",
  },
  selectedTextStyle: {
    fontSize: 16,
    color: "#1A1A1A",
  },
  dateButton: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: {
    fontSize: 16,
    color: "#1A1A1A",
  },
  datePlaceholder: {
    fontSize: 16,
    color: "#999",
  },
  // ✅ NOVOS ESTILOS PARA CATEGORIAS
  categoryInfo: {
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
  },
  categoryHeader: {
    marginBottom: 12,
    paddingLeft: 12,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  categorySubtitle: {
    fontSize: 13,
    color: "#666",
    fontStyle: "italic",
  },
  categoryDetails: {
    marginBottom: 12,
    paddingVertical: 8,
  },
  detalheText: {
    fontSize: 13,
    color: "#333",
    marginBottom: 6,
    lineHeight: 18,
    fontWeight: "500",
  },
  eloInfo: {
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
  },
  eloText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  eloSubtext: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
  },
  datePickerContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  datePickerButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
  },
  datePickerButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
