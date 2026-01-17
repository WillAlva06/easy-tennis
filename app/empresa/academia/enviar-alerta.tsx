// app/empresa/academia/enviar-alerta.tsx
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Calendar, LocaleConfig } from "react-native-calendars";

// Configurar calendário em português
LocaleConfig.locales['pt-br'] = {
  monthNames: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
  monthNamesShort: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  dayNames: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje'
};
LocaleConfig.defaultLocale = 'pt-br';

import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

export default function EnviarAlertaScreen() {
  const [tipoAlerta, setTipoAlerta] = useState<"torneio" | "ranking" | "promocao">("torneio");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [dataEvento, setDataEvento] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [imagem, setImagem] = useState<string | null>(null);
  const [raioKm, setRaioKm] = useState(10);
  const [localizacao, setLocalizacao] = useState<{latitude: number, longitude: number} | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    obterLocalizacao();
  }, []);

  async function obterLocalizacao() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== "granted") {
        Alert.alert(
          "Permissão Negada",
          "Precisamos da sua localização para enviar alertas apenas para jogadores próximos."
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocalizacao({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      Alert.alert("Erro", "Não foi possível obter sua localização.");
    }
  }

  function formatarData(data: Date): string {
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  async function escolherImagem() {
    if (Platform.OS === "ios") {
      Alert.alert(
        "Escolher Imagem",
        "De onde deseja escolher a imagem?",
        [
          { text: "Câmera", onPress: abrirCamera },
          { text: "Galeria", onPress: abrirGaleria },
          { text: "Cancelar", style: "cancel" },
        ]
      );
    } else {
      Alert.alert(
        "Escolher Imagem",
        "De onde deseja escolher a imagem?",
        [
          { text: "Câmera", onPress: abrirCamera },
          { text: "Galeria", onPress: abrirGaleria },
          { text: "Cancelar", style: "cancel" },
        ]
      );
    }
  }

  async function abrirCamera() {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setImagem(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível abrir a câmera");
    }
  }

  async function abrirGaleria() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setImagem(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível abrir a galeria");
    }
  }

  async function uploadImagem(uri: string): Promise<string | null> {
    try {
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();

      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const fileName = `alerta_${timestamp}_${randomStr}.jpg`;

      const { data, error } = await supabase.storage
        .from("promocoes")
        .upload(fileName, arrayBuffer, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("promocoes")
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      return null;
    }
  }

  async function handleEnviarAlerta() {
    // Validações
    if (!titulo.trim()) {
      Alert.alert("Erro", "Digite um título para o alerta");
      return;
    }

    if (!descricao.trim()) {
      Alert.alert("Erro", "Digite uma descrição para o alerta");
      return;
    }

    if (!localizacao) {
      Alert.alert("Erro", "Não foi possível obter sua localização.");
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        setLoading(false);
        return;
      }

      // Verificar plano e limites
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (!profile) {
        Alert.alert("Erro", "Perfil não encontrado");
        setLoading(false);
        return;
      }

      // Verificar se é Premium
      const isPremium = profile.plano === "premium" || profile.plan_type === "premium";
      const isBasico = profile.plano === "basico" || profile.plan_type === "basico";

      if (!isPremium && !isBasico) {
        Alert.alert(
          "Recurso Premium",
          "O envio de alertas está disponível apenas para planos Básico e Premium.\\n\\nFaça upgrade para começar!",
          [
            { text: "Voltar" },
            { text: "Ver Planos", onPress: () => router.push("/premium" as any) },
          ]
        );
        setLoading(false);
        return;
      }

      // Verificar limite de alertas
      const hoje = new Date();
      const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

      const { count } = await supabase
        .from("promocoes")
        .select("*", { count: "exact", head: true })
        .eq("empresa_id", user.id)
        .eq("tipo_empresa", "academia")
        .gte("created_at", primeiroDiaMes.toISOString());

      const limiteAlertas = isPremium ? 10 : 2;

      if ((count || 0) >= limiteAlertas) {
        Alert.alert(
          "Limite Atingido",
          `Você atingiu o limite de ${limiteAlertas} alertas por mês do plano ${isPremium ? "Premium" : "Básico"}.\\n\\n${isPremium ? "Aguarde o próximo mês ou entre em contato para pacotes extras." : "Faça upgrade para Premium e envie até 10 alertas por mês!"}`,
          [
            { text: "Voltar" },
            ...(!isPremium ? [{ text: "Upgrade", onPress: () => router.push("/premium" as any) }] : []),
          ]
        );
        setLoading(false);
        return;
      }

      // Upload da imagem (se houver)
      let imagemUrl = null;
      if (imagem) {
        imagemUrl = await uploadImagem(imagem);
        if (!imagemUrl) {
          Alert.alert("Aviso", "Não foi possível fazer upload da imagem. O alerta será enviado sem imagem.");
        }
      }

      // Inserir alerta na tabela promocoes
      const { error: insertError } = await supabase
        .from("promocoes")
        .insert({
          empresa_id: user.id,
          titulo: titulo.trim(),
          descricao: descricao.trim(),
          tipo_conteudo: tipoAlerta,
          tipo_empresa: "academia",
          data_evento: dataEvento?.toISOString(),
          imagem_url: imagemUrl,
          raio_km: raioKm,
          latitude: localizacao.latitude,
          longitude: localizacao.longitude,
          ativa: true,
        });

      if (insertError) {
        Alert.alert("Erro", "Não foi possível enviar o alerta. Tente novamente.");
        setLoading(false);
        return;
      }

      // Buscar jogadores no raio e criar notificações
      try {
        // Buscar todos os jogadores com localização
        const { data: todosJogadores, error: jogadoresError } = await supabase
          .from('profiles')
          .select('id, name, latitude, longitude')
          .eq('tipo_conta', 'jogador')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null);

        if (jogadoresError) {
        }

        // Filtrar jogadores dentro do raio usando Haversine
        const jogadoresProximos = (todosJogadores || []).filter((jogador) => {
          const lat1 = localizacao.latitude;
          const lon1 = localizacao.longitude;
          const lat2 = parseFloat(jogador.latitude);
          const lon2 = parseFloat(jogador.longitude);

          // Fórmula de Haversine
          const R = 6371; // Raio da Terra em km
          const dLat = (lat2 - lat1) * (Math.PI / 180);
          const dLon = (lon2 - lon1) * (Math.PI / 180);
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * (Math.PI / 180)) *
              Math.cos(lat2 * (Math.PI / 180)) *
              Math.sin(dLon / 2) *
              Math.sin(dLon / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distancia = R * c;

          return distancia <= raioKm;
        });

        if (jogadoresProximos && jogadoresProximos.length > 0) {
          // Criar mensagem baseada no tipo
          const mensagensMap: Record<string, string> = {
            torneio: `🏆 Novo torneio próximo a você: ${titulo.trim()}`,
            ranking: `📊 Atualização de ranking: ${titulo.trim()}`,
            promocao: `🎾 Promoção especial: ${titulo.trim()}`,
          };

          const mensagem = mensagensMap[tipoAlerta] || `Novo alerta: ${titulo.trim()}`;

          // Criar notificações para cada jogador
          const notificacoes = jogadoresProximos.map((jogador: any) => ({
            user_id: jogador.id,
            empresa_id: user.id, // ID da academia que enviou
            tipo: 'alerta_academia',
            titulo: mensagem,
            mensagem: descricao.trim(),
            lida: false,
          }));

          // Inserir notificações em lote
          const { error: notifError } = await supabase
            .from('notificacoes')
            .insert(notificacoes);

          if (notifError) {
          }
        }
      } catch (notifError) {
        // Não bloqueia o sucesso do alerta
      }

      // Sucesso!
      Alert.alert(
        "Sucesso!",
        `Alerta enviado com sucesso!\n\nJogadores num raio de ${raioKm}km receberão a notificação.`,
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Ocorreu um erro ao enviar o alerta.");
    } finally {
      setLoading(false);
    }
  }

  const tiposAlerta = [
    { id: "torneio", label: "🏆 Torneio", icon: "trophy" },
    { id: "ranking", label: "📊 Ranking", icon: "podium" },
    { id: "promocao", label: "🎾 Promoção", icon: "pricetag" },
  ];

  return (
    <View style={styles.container}>
      <AppHeader title="Enviar Alerta" showBack={true} showNotifications={false} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Tipo de Alerta */}
          <View style={styles.section}>
            <Text style={styles.label}>Tipo de Alerta</Text>
            <View style={styles.tipoContainer}>
              {tiposAlerta.map((tipo) => (
                <TouchableOpacity
                  key={tipo.id}
                  style={[
                    styles.tipoButton,
                    tipoAlerta === tipo.id && styles.tipoButtonActive,
                  ]}
                  onPress={() => setTipoAlerta(tipo.id as any)}
                >
                  <Ionicons
                    name={tipo.icon as any}
                    size={20}
                    color={tipoAlerta === tipo.id ? "#FFF" : "#6B7280"}
                  />
                  <Text
                    style={[
                      styles.tipoText,
                      tipoAlerta === tipo.id && styles.tipoTextActive,
                    ]}
                  >
                    {tipo.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Título */}
          <View style={styles.section}>
            <Text style={styles.label}>Título</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Torneio de Duplas - Inscrições Abertas"
              value={titulo}
              onChangeText={setTitulo}
              maxLength={100}
            />
          </View>

          {/* Descrição */}
          <View style={styles.section}>
            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Descreva os detalhes do alerta..."
              value={descricao}
              onChangeText={setDescricao}
              multiline
              numberOfLines={4}
              maxLength={500}
            />
          </View>

          {/* Data do Evento (opcional) */}
          <View style={styles.section}>
            <Text style={styles.label}>Data do Evento (opcional)</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar" size={20} color="#6D4AFF" />
              <Text style={styles.dateButtonText}>
                {dataEvento ? formatarData(dataEvento) : "Selecionar data"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Imagem (opcional) */}
          <View style={styles.section}>
            <Text style={styles.label}>Imagem (opcional)</Text>
            {imagem ? (
              <View style={styles.imagemContainer}>
                <Image source={{ uri: imagem }} style={styles.imagemPreview} />
                <TouchableOpacity
                  style={styles.removerImagemButton}
                  onPress={() => setImagem(null)}
                >
                  <Ionicons name="close-circle" size={32} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.addImageButton} onPress={escolherImagem}>
                <Ionicons name="image-outline" size={32} color="#6D4AFF" />
                <Text style={styles.addImageText}>Adicionar Imagem</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Raio de Alcance */}
          <View style={styles.section}>
            <View style={styles.raioHeader}>
              <Ionicons name="location" size={20} color="#6D4AFF" />
              <Text style={styles.label}>Raio de Alcance</Text>
            </View>
            <Text style={styles.raioSubtitle}>
              Jogadores neste raio receberão o alerta
            </Text>

            <View style={styles.raioOptionsContainer}>
              {[5, 10, 15, 20, 30, 50].map((km) => (
                <TouchableOpacity
                  key={km}
                  style={[
                    styles.raioOption,
                    raioKm === km && styles.raioOptionSelected,
                  ]}
                  onPress={() => setRaioKm(km)}
                >
                  <Text
                    style={[
                      styles.raioOptionText,
                      raioKm === km && styles.raioOptionTextSelected,
                    ]}
                  >
                    {km} km
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Botão Enviar */}
          <TouchableOpacity
            style={[styles.enviarButton, loading && styles.enviarButtonDisabled]}
            onPress={handleEnviarAlerta}
            disabled={loading}
          >
            <Ionicons name="megaphone" size={24} color="#FFF" />
            <Text style={styles.enviarButtonText}>
              {loading ? "Enviando..." : "Enviar Alerta"}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Calendário */}
      <Modal visible={showDatePicker} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecionar Data</Text>
              <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                <Ionicons name="close" size={28} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <Calendar
              onDayPress={(day) => {
                setDataEvento(new Date(day.dateString));
                setShowDatePicker(false);
              }}
              markedDates={
                dataEvento
                  ? {
                      [dataEvento.toISOString().split("T")[0]]: {
                        selected: true,
                        selectedColor: "#6D4AFF",
                      },
                    }
                  : {}
              }
              minDate={new Date().toISOString().split("T")[0]}
              theme={{
                selectedDayBackgroundColor: "#6D4AFF",
                todayTextColor: "#6D4AFF",
                arrowColor: "#6D4AFF",
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  tipoContainer: {
    flexDirection: "row",
    gap: 8,
  },
  tipoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  tipoButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  tipoText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoTextActive: {
    color: "#FFF",
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    height: 120,
    textAlignVertical: "top",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateButtonText: {
    fontSize: 16,
    color: "#1F2937",
  },
  imagemContainer: {
    position: "relative",
  },
  imagemPreview: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
  removerImagemButton: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#FFF",
    borderRadius: 16,
  },
  addImageButton: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  addImageText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6D4AFF",
    marginTop: 8,
  },
  raioHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  raioSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 12,
  },
  raioOptionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  raioOption: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  raioOptionSelected: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  raioOptionText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  raioOptionTextSelected: {
    color: "#FFF",
  },
  enviarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#6D4AFF",
    borderRadius: 16,
    padding: 18,
    marginTop: 8,
  },
  enviarButtonDisabled: {
    opacity: 0.5,
  },
  enviarButtonText: {
    fontSize: 18,
    fontWeight: "700",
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
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
});
