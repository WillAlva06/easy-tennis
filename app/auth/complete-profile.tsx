import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { supabase } from "../../lib/supabase";
import { CITIES, ESTADOS } from "../../utils/cities";
// XP será adicionado via RPC do Supabase

const categorias = [
  "Avançado",
  "Intermediário A",
  "Intermediário B",
  "Intermediário C",
  "Básico",
  "Iniciante",
].map((v) => ({ label: v, value: v }));

// Função para calcular ELO inicial baseado na categoria escolhida
// Sempre inicia com 50 pontos a mais que o mínimo da categoria
function getEloInicial(categoria: string): number {
  switch (categoria) {
    case "Iniciante":       return 950;   // 0-999 (inicia com 950)
    case "Básico":          return 1050;  // 1000-1199 (inicia com 1050)
    case "Intermediário C": return 1250;  // 1200-1399 (inicia com 1250)
    case "Intermediário B": return 1450;  // 1400-1599 (inicia com 1450)
    case "Intermediário A": return 1650;  // 1600-1799 (inicia com 1650)
    case "Avançado":        return 1850;  // 1800+ (inicia com 1850)
    default:                return 1050;  // Default: Básico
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
  { label: "Outro", value: "outro" },
  { label: "Prefiro não informar", value: "nao_informado" },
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
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [ano, setAno] = useState("");
  const [latitude, setLatitude] = useState<string | null>(null);
  const [longitude, setLongitude] = useState<string | null>(null);

  useEffect(() => {
    loadUser();
    obterLocalizacao();
  }, []);

  async function loadUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setUserId(user.id);
    }
  }

  async function obterLocalizacao() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLatitude(location.coords.latitude.toString());
      setLongitude(location.coords.longitude.toString());
    } catch (error) {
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

    // Gerar username a partir do nome (LIMITADO A 15 CARACTERES + 4 NÚMEROS)
    let username = name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");

    // ✅ CORREÇÃO: Limitar a 15 caracteres e adicionar 4 números aleatórios
    username = username.substring(0, 15);
    const randomNum = Math.floor(1000 + Math.random() * 9000); // 4 dígitos (1000-9999)
    username = username + "_" + randomNum;

    // Calcular ELO inicial baseado na categoria escolhida
    const eloInicial = getEloInicial(category);
    
    const payload = {
      id: userId,
      name,
      username,
      telefone: telefone || null,
      estado: state,
      cidade: city,
      categoria: category,
      elo_rating: eloInicial,  // ✅ Define ELO inicial correto
      elo: eloInicial,         // ✅ Define também o campo 'elo' (caso exista)
      forehand,
      backhand,
      racket,
      genero: genero || null,
      data_nascimento: (dia && mes && ano) ? `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}` : null,
      latitude: latitude || null,
      longitude: longitude || null,
      perfil_completo: true,
    };
    

    const { error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      Alert.alert("Erro", "Não foi possível completar o perfil");
      setLoading(false);
      return;
    }

    // Adiciona 50 XP por completar o perfil usando a função RPC do banco
    const { error: xpError } = await supabase.rpc('add_xp', {
      p_user_id: userId,
      p_xp_amount: 50,
      p_source: 'complete_profile'
    });

    if (xpError) {
    } else {
    }

    setLoading(false);

    // Mostrar mensagem final de sucesso
    Alert.alert(
      `🎉 Tudo pronto, ${name}!`,
      "Você está pronto para usar o Easy Tennis!\n\nComece registrando sua primeira partida ou explore os rankings da sua região.\n\nBoa sorte! 🎾",
      [
        {
          text: "Vamos lá!",
          onPress: () => router.push("/(tabs)/menu"),
        },
      ]
    );
  }

  function formatTelefone(text: string) {
    // Remove tudo que não é número
    const cleaned = text.replace(/\D/g, "");

    // Aplica máscara (XX) XXXXX-XXXX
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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Complete seu perfil</Text>
      <Text style={styles.subtitle}>
        Preencha as informações para começar a jogar
      </Text>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Nome completo *</Text>
        <TextInput
          style={styles.input}
          placeholder="Digite seu nome"
          value={name}
          onChangeText={setName}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Telefone (WhatsApp)</Text>
        <TextInput
          style={styles.input}
          placeholder="(11) 99999-9999"
          value={telefone}
          onChangeText={(text) => setTelefone(formatTelefone(text))}
          keyboardType="phone-pad"
          maxLength={15}
        />
        <Text style={styles.hint}>
          Usado para contato quando alguém aceitar seu convite
        </Text>
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Estado *</Text>
        <Dropdown
          data={ESTADOS}
          labelField="label"
          valueField="value"
          value={state}
          placeholder="Selecione seu estado"
          style={styles.dropdown}
          onChange={(item) => {
            setState(item.value);
            setCity("");
          }}
        />
      </View>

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
          style={styles.dropdown}
          onChange={(item) => setCity(item.value)}
          disable={!state}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Categoria *</Text>
        <Dropdown
          data={categorias}
          labelField="label"
          valueField="value"
          value={category}
          placeholder="Selecione sua categoria"
          style={styles.dropdown}
          onChange={(item) => setCategory(item.value)}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Forehand</Text>
        <Dropdown
          data={forehandOptions}
          labelField="label"
          valueField="value"
          value={forehand}
          placeholder="Selecione"
          style={styles.dropdown}
          onChange={(item) => setForehand(item.value)}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Backhand</Text>
        <Dropdown
          data={backhandOptions}
          labelField="label"
          valueField="value"
          value={backhand}
          placeholder="Selecione"
          style={styles.dropdown}
          onChange={(item) => setBackhand(item.value)}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Raquete</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Wilson Pro Staff"
          value={racket}
          onChangeText={setRacket}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Gênero</Text>
        <Dropdown
          data={generoOptions}
          labelField="label"
          valueField="value"
          value={genero}
          placeholder="Selecione seu gênero"
          style={styles.dropdown}
          onChange={(item) => setGenero(item.value)}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Data de Nascimento</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Dia"
            value={dia}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, '');
              if (cleaned.length <= 2 && parseInt(cleaned || '0') <= 31) {
                setDia(cleaned);
              }
            }}
            keyboardType="number-pad"
            maxLength={2}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="M\u00eas"
            value={mes}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, '');
              if (cleaned.length <= 2 && parseInt(cleaned || '0') <= 12) {
                setMes(cleaned);
              }
            }}
            keyboardType="number-pad"
            maxLength={2}
          />
          <TextInput
            style={[styles.input, { flex: 2 }]}
            placeholder="Ano"
            value={ano}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, '');
              if (cleaned.length <= 4) {
                setAno(cleaned);
              }
            }}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
        <Text style={styles.hint}>Formato: DD MM AAAA</Text>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={handleSubmit}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Salvando..." : "Completar perfil"}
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
    paddingTop: 60,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F1F3F6",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
  },
  hint: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },
  dropdown: {
    backgroundColor: "#F1F3F6",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  button: {
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
