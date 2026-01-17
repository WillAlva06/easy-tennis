// app/empresa/enviar-promocao.tsx
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActionSheetIOS,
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
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

export default function EnviarPromocaoScreen() {
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [desconto, setDesconto] = useState("");
  const [validade, setValidade] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [imagem, setImagem] = useState<string | null>(null);
  const [raioKm, setRaioKm] = useState(10); // Padrão 10km
  const [localizacao, setLocalizacao] = useState<{latitude: number, longitude: number} | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    obterLocalizacao();
  }, []);

  async function obterLocalizacao() {
    try {
      // Pedir permissão de localização
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== "granted") {
        Alert.alert(
          "Permissão Negada",
          "Precisamos da sua localização para enviar promoções apenas para clientes próximos."
        );
        return;
      }

      // Obter localização atual
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocalizacao({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      Alert.alert(
        "Erro",
        "Não foi possível obter sua localização. Verifique se o GPS está ativado."
      );
    }
  }

  function formatarData(data: Date): string {
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function onDateChange(event: any, selectedDate?: Date) {
    setShowDatePicker(Platform.OS === "ios");
    if (selectedDate) {
      setValidade(selectedDate);
    }
  }

  async function escolherImagem() {
    // Pedir permissões
    const { status: cameraStatus } =
      await ImagePicker.requestCameraPermissionsAsync();
    const { status: galleryStatus } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (Platform.OS === "ios") {
      // iOS: Action Sheet
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Cancelar", "Tirar Foto", "Escolher da Galeria"],
          cancelButtonIndex: 0,
        },
        async (buttonIndex) => {
          if (buttonIndex === 1) {
            abrirCamera();
          } else if (buttonIndex === 2) {
            abrirGaleria();
          }
        }
      );
    } else {
      // Android: Alert
      Alert.alert(
        "Escolher Imagem",
        "De onde você quer escolher a imagem?",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Câmera", onPress: abrirCamera },
          { text: "Galeria", onPress: abrirGaleria },
        ]
      );
    }
  }

  async function abrirCamera() {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false, // SEM CROP!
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
        allowsEditing: false, // SEM CROP!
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
      // Converter URI para ArrayBuffer (funciona melhor no React Native)
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();

      // Gerar nome único
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const fileName = `promocao_${timestamp}_${randomStr}.jpg`;

      // Upload para Supabase Storage usando ArrayBuffer
      const { data, error } = await supabase.storage
        .from("promocoes")
        .upload(fileName, arrayBuffer, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

      if (error) {
        throw error;
      }

      // Obter URL pública
      const { data: urlData } = supabase.storage
        .from("promocoes")
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      throw error;
    }
  }

  async function handleEnviarPromocao() {
    // Validações
    if (!titulo.trim()) {
      Alert.alert("Erro", "Digite um título para a promoção");
      return;
    }

    if (!descricao.trim()) {
      Alert.alert("Erro", "Digite uma descrição para a promoção");
      return;
    }

    // Validar que tem PREÇO ou DESCONTO (pelo menos um)
    if (!preco.trim() && !desconto.trim()) {
      Alert.alert("Erro", "Informe o preço OU o desconto da promoção");
      return;
    }

    // Validar desconto se preenchido
    if (desconto.trim()) {
      const descontoNum = Number(desconto);
      if (isNaN(descontoNum) || descontoNum < 1 || descontoNum > 100) {
        Alert.alert("Erro", "O desconto deve ser entre 1% e 100%");
        return;
      }
    }

    // Validar localização
    if (!localizacao) {
      Alert.alert(
        "Erro",
        "Não foi possível obter sua localização. Tente novamente ou ative o GPS."
      );
      return;
    }

    setLoading(true);

    try {
      // Pegar ID do usuário logado
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        setLoading(false);
        return;
      }

      // Verificar se é empresa
      const { data: profile } = await supabase
        .from("profiles")
        .select("tipo_conta")
        .eq("id", user.id)
        .single();

      if (profile?.tipo_conta !== "empresa") {
        Alert.alert("Erro", "Apenas empresas podem enviar promoções");
        setLoading(false);
        return;
      }

      // Upload da imagem (se houver)
      let imagemUrl = null;
      if (imagem) {
        try {
          imagemUrl = await uploadImagem(imagem);
        } catch (error) {
          Alert.alert(
            "Erro",
            "Não foi possível fazer upload da imagem. Tente novamente."
          );
          setLoading(false);
          return;
        }
      }

      // Converter data de validade para formato SQL (YYYY-MM-DD)
      let dataValidade = null;
      if (validade) {
        const ano = validade.getFullYear();
        const mes = String(validade.getMonth() + 1).padStart(2, "0");
        const dia = String(validade.getDate()).padStart(2, "0");
        dataValidade = `${ano}-${mes}-${dia}`;
      }

      // Criar promoção
      const { error } = await supabase.from("promocoes").insert({
        empresa_id: user.id,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        preco: preco.trim() || null,
        desconto: desconto.trim() ? Number(desconto) : null,
        imagem_url: imagemUrl,
        data_validade: dataValidade, // CORRIGIDO!
        raio_km: raioKm,
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        ativa: true,
      });

      if (error) {
        Alert.alert("Erro", "Não foi possível enviar a promoção");
        setLoading(false);
        return;
      }

      // Buscar nome da empresa
      const { data: empresaData } = await supabase
        .from("profiles")
        .select("name, nome")
        .eq("id", user.id)
        .single();

      const nomeEmpresa =
        empresaData?.name || empresaData?.nome || "Uma empresa";

      // Enviar notificação para jogadores próximos
      const { data: jogadoresProximos } = await supabase.rpc(
        "buscar_jogadores_proximos",
        {
          lat: localizacao.latitude,
          lng: localizacao.longitude,
          raio: raioKm,
        }
      );

      if (jogadoresProximos && jogadoresProximos.length > 0) {
        // Criar notificações
        const notificacoes = jogadoresProximos.map((jogador: any) => ({
          user_id: jogador.id,
          tipo: "promocao",
          titulo: `🎁 ${titulo}`,
          mensagem: desconto
            ? `🔥 ${desconto}% OFF em ${nomeEmpresa}! ${descricao}`
            : `💰 ${preco} em ${nomeEmpresa}! ${descricao}`,
          data: {
            empresa_id: user.id,
            empresa_nome: nomeEmpresa,
            titulo: titulo,
            descricao: descricao,
            preco: preco.trim() || null,
            desconto: desconto.trim() ? Number(desconto) : null,
            imagem_url: imagemUrl,
            validade: dataValidade,
          },
        }));

        await supabase.from("notificacoes").insert(notificacoes);
      }

      Alert.alert(
        "Sucesso! 🎉",
        `Promoção enviada para ${jogadoresProximos?.length || 0} jogadores em um raio de ${raioKm}km!`,
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Ocorreu um erro ao enviar a promoção");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Enviar Promoção" subtitle="Atraia novos clientes" showBack />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Card de Informação */}
          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={24} color="#6D4AFF" />
            <Text style={styles.infoText}>
              Sua promoção será enviada apenas para jogadores próximos à sua loja
            </Text>
          </View>

          {/* Foto */}
          <View style={styles.section}>
            <Text style={styles.label}>
              Foto do Produto <Text style={styles.optional}>(opcional)</Text>
            </Text>
            <TouchableOpacity
              style={styles.imagePicker}
              onPress={escolherImagem}
            >
              {imagem ? (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: imagem }} style={styles.imagePreview} />
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => setImagem(null)}
                  >
                    <Ionicons name="close-circle" size={28} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.imagePickerContent}>
                  <Ionicons name="camera-outline" size={40} color="#9CA3AF" />
                  <Text style={styles.imagePickerText}>
                    Tirar Foto ou Escolher da Galeria
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Título */}
          <View style={styles.section}>
            <Text style={styles.label}>Título da Promoção *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Tubo de Bola Wilson"
              value={titulo}
              onChangeText={setTitulo}
              maxLength={50}
            />
          </View>

          {/* Descrição */}
          <View style={styles.section}>
            <Text style={styles.label}>Descrição *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Descreva os detalhes da promoção"
              value={descricao}
              onChangeText={setDescricao}
              multiline
              numberOfLines={4}
              maxLength={200}
            />
          </View>

          {/* Preço e Desconto */}
          <View style={styles.row}>
            <View style={[styles.section, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>
                Preço <Text style={styles.optional}>(opcional)</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="R$ 49,90"
                value={preco}
                onChangeText={setPreco}
                maxLength={20}
              />
            </View>

            <View style={[styles.section, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>
                Desconto (%) <Text style={styles.optional}>(opcional)</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="30"
                value={desconto}
                onChangeText={setDesconto}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
          </View>

          {/* Raio de Distância */}
          <View style={styles.section}>
            <View style={styles.labelRow}>
              <Ionicons name="location-outline" size={20} color="#6D4AFF" />
              <Text style={[styles.label, { marginLeft: 8, marginBottom: 0 }]}>
                Raio de Alcance
              </Text>
            </View>
            <Text style={styles.raioSubtitle}>
              {localizacao
                ? "Jogadores neste raio receberão a promoção"
                : "Obtendo sua localização..."}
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

          {/* Validade */}
          <View style={styles.section}>
            <Text style={styles.label}>
              Válido até <Text style={styles.optional}>(opcional)</Text>
            </Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={20} color="#6B7280" />
              <Text style={styles.dateButtonText}>
                {validade ? formatarData(validade) : "Selecionar data"}
              </Text>
            </TouchableOpacity>

            {/* Modal do Calendário */}
            <Modal
              visible={showDatePicker}
              transparent={true}
              animationType="slide"
              onRequestClose={() => setShowDatePicker(false)}
            >
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Selecionar Data</Text>
                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                      <Ionicons name="close" size={28} color="#6B7280" />
                    </TouchableOpacity>
                  </View>
                  
                  <Calendar
                    onDayPress={(day) => {
                      setValidade(new Date(day.dateString));
                      setShowDatePicker(false);
                    }}
                    markedDates={validade ? {
                      [validade.toISOString().split('T')[0]]: {
                        selected: true,
                        selectedColor: '#6D4AFF'
                      }
                    } : {}}
                    minDate={new Date().toISOString().split('T')[0]}
                    theme={{
                      selectedDayBackgroundColor: '#6D4AFF',
                      selectedDayTextColor: '#FFF',
                      todayTextColor: '#6D4AFF',
                      arrowColor: '#6D4AFF',
                      monthTextColor: '#1F2937',
                      textMonthFontWeight: 'bold',
                      textDayFontSize: 16,
                      textMonthFontSize: 18,
                    }}
                  />
                  
                  <TouchableOpacity
                    style={styles.modalButton}
                    onPress={() => setShowDatePicker(false)}
                  >
                    <Text style={styles.modalButtonText}>Fechar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          </View>

          {/* Botão Enviar */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleEnviarPromocao}
            disabled={loading}
          >
            {loading ? (
              <Text style={styles.submitButtonText}>Enviando...</Text>
            ) : (
              <>
                <Ionicons name="megaphone-outline" size={24} color="#FFF" />
                <Text style={styles.submitButtonText}>Enviar Promoção</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f6f6f3ff",
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  infoCard: {
    flexDirection: "row",
    backgroundColor: "#EEF2FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C7D2FE",
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#4338CA",
    marginLeft: 12,
    lineHeight: 20,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  optional: {
    fontSize: 12,
    fontWeight: "400",
    color: "#9CA3AF",
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    padding: 14,
    fontSize: 15,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
  },
  imagePicker: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
    overflow: "hidden",
  },
  imagePickerContent: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  imagePickerText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 12,
    textAlign: "center",
  },
  imagePreviewContainer: {
    position: "relative",
  },
  imagePreview: {
    width: "100%",
    height: 300,
    resizeMode: "contain",
    backgroundColor: "#F3F4F6",
  },
  removeImageButton: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#FFF",
    borderRadius: 14,
  },
  raioSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
    marginBottom: 12,
  },
  raioOptionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  raioOption: {
    flex: 1,
    minWidth: "30%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  raioOptionSelected: {
    backgroundColor: "#EEF2FF",
    borderColor: "#6D4AFF",
  },
  raioOptionText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  raioOptionTextSelected: {
    color: "#6D4AFF",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateButtonText: {
    fontSize: 15,
    color: "#1F2937",
    marginLeft: 12,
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
    width: "100%",
    maxWidth: 400,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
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
  modalButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 20,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  submitButton: {
    flexDirection: "row",
    backgroundColor: "#452bacff",
    borderRadius: 24,
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: "#9CA3AF",
    shadowOpacity: 0,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFF",
    marginLeft: 12,
  },
});
