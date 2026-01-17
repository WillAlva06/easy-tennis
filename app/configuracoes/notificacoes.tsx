import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";

type NotificationPreferences = {
  // Torneios
  torneios_novos: boolean;
  torneios_inscricoes: boolean;
  torneios_resultados: boolean;
  torneios_lembretes: boolean;

  // Amistosos
  amistosos_convites: boolean;
  amistosos_confirmacoes: boolean;
  amistosos_cancelamentos: boolean;
  amistosos_lembretes: boolean;

  // Aulas
  aulas_convites: boolean;
  aulas_confirmacoes: boolean;
  aulas_cancelamentos: boolean;
  aulas_lembretes: boolean;

  // Promoções
  promocoes_lojas: boolean;
  promocoes_eventos: boolean;
  promocoes_descontos: boolean;

  // Mensagens
  mensagens_chat: boolean;
  mensagens_avisos: boolean;
  social_seguindo: boolean;
  social_curtidas: boolean;

  // Geral
  notificacoes_ativadas: boolean;
};

export default function NotificationsPreferencesScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    torneios_novos: true,
    torneios_inscricoes: true,
    torneios_resultados: true,
    torneios_lembretes: true,
    amistosos_convites: true,
    amistosos_confirmacoes: true,
    amistosos_cancelamentos: true,
    amistosos_lembretes: true,
    aulas_convites: true,
    aulas_confirmacoes: true,
    aulas_cancelamentos: true,
    aulas_lembretes: true,
    promocoes_lojas: true,
    promocoes_eventos: true,
    promocoes_descontos: false,
    mensagens_chat: true,
    mensagens_avisos: true,
    social_seguindo: true,
    social_curtidas: false,
    notificacoes_ativadas: true,
  });

  useEffect(() => {
    loadPreferences();
  }, []);

  async function loadPreferences() {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error && error.code !== "PGRST116") {
        throw error;
      }

      if (data) {
        setPreferences(data);
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar as preferências.");
    } finally {
      setLoading(false);
    }
  }

  async function updatePreference(key: keyof NotificationPreferences, value: boolean) {
    if (!user?.id) return;

    // Atualizar estado local imediatamente
    setPreferences((prev) => ({ ...prev, [key]: value }));

    // Salvar no banco
    try {
      const { error } = await supabase
        .from("notification_preferences")
        .upsert({
          user_id: user.id,
          [key]: value,
        });

      if (error) throw error;
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível salvar a preferência.");
      // Reverter mudança
      setPreferences((prev) => ({ ...prev, [key]: !value }));
    }
  }

  async function toggleAllNotifications(enabled: boolean) {
    if (!user?.id) return;

    setSaving(true);

    try {
      const updatedPrefs = {
        user_id: user.id,
        notificacoes_ativadas: enabled,
        torneios_novos: enabled,
        torneios_inscricoes: enabled,
        torneios_resultados: enabled,
        torneios_lembretes: enabled,
        amistosos_convites: enabled,
        amistosos_confirmacoes: enabled,
        amistosos_cancelamentos: enabled,
        amistosos_lembretes: enabled,
        aulas_convites: enabled,
        aulas_confirmacoes: enabled,
        aulas_cancelamentos: enabled,
        aulas_lembretes: enabled,
        promocoes_lojas: enabled,
        promocoes_eventos: enabled,
        promocoes_descontos: enabled,
        mensagens_chat: enabled,
        mensagens_avisos: enabled,
        social_seguindo: enabled,
        social_curtidas: enabled,
      };

      const { error } = await supabase
        .from("notification_preferences")
        .upsert(updatedPrefs);

      if (error) throw error;

      setPreferences(updatedPrefs as NotificationPreferences);
      Alert.alert(
        "Sucesso",
        enabled
          ? "Todas as notificações foram ativadas!"
          : "Todas as notificações foram desativadas!"
      );
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível atualizar as preferências.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notificações</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Switch Principal */}
        <View style={styles.mainSwitchCard}>
          <View style={styles.mainSwitchContent}>
            <Ionicons name="notifications" size={28} color="#6D4AFF" />
            <View style={styles.mainSwitchText}>
              <Text style={styles.mainSwitchTitle}>Notificações Push</Text>
              <Text style={styles.mainSwitchSubtitle}>
                {preferences.notificacoes_ativadas ? "Ativadas" : "Desativadas"}
              </Text>
            </View>
          </View>
          <Switch
            value={preferences.notificacoes_ativadas}
            onValueChange={(value) => toggleAllNotifications(value)}
            trackColor={{ false: "#D1D5DB", true: "#C4B5FD" }}
            thumbColor={preferences.notificacoes_ativadas ? "#6D4AFF" : "#F3F4F6"}
            disabled={saving}
          />
        </View>

        {preferences.notificacoes_ativadas && (
          <>
            {/* Torneios */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="trophy" size={22} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Torneios</Text>
              </View>

              <PreferenceItem
                title="Novos torneios"
                description="Quando novos torneios forem criados"
                value={preferences.torneios_novos}
                onValueChange={(v) => updatePreference("torneios_novos", v)}
              />
              <PreferenceItem
                title="Inscrições"
                description="Confirmações e atualizações de inscrições"
                value={preferences.torneios_inscricoes}
                onValueChange={(v) => updatePreference("torneios_inscricoes", v)}
              />
              <PreferenceItem
                title="Resultados"
                description="Resultados de partidas e classificações"
                value={preferences.torneios_resultados}
                onValueChange={(v) => updatePreference("torneios_resultados", v)}
              />
              <PreferenceItem
                title="Lembretes"
                description="Lembretes de partidas próximas"
                value={preferences.torneios_lembretes}
                onValueChange={(v) => updatePreference("torneios_lembretes", v)}
              />
            </View>

            {/* Amistosos */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="people" size={22} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Amistosos</Text>
              </View>

              <PreferenceItem
                title="Convites"
                description="Quando você receber convites para amistosos"
                value={preferences.amistosos_convites}
                onValueChange={(v) => updatePreference("amistosos_convites", v)}
              />
              <PreferenceItem
                title="Confirmações"
                description="Quando jogadores confirmarem presença"
                value={preferences.amistosos_confirmacoes}
                onValueChange={(v) => updatePreference("amistosos_confirmacoes", v)}
              />
              <PreferenceItem
                title="Cancelamentos"
                description="Quando amistosos forem cancelados"
                value={preferences.amistosos_cancelamentos}
                onValueChange={(v) => updatePreference("amistosos_cancelamentos", v)}
              />
              <PreferenceItem
                title="Lembretes"
                description="Lembretes de amistosos próximos"
                value={preferences.amistosos_lembretes}
                onValueChange={(v) => updatePreference("amistosos_lembretes", v)}
              />
            </View>

            {/* Aulas */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="school" size={22} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Aulas</Text>
              </View>

              <PreferenceItem
                title="Convites"
                description="Quando você receber convites para aulas"
                value={preferences.aulas_convites}
                onValueChange={(v) => updatePreference("aulas_convites", v)}
              />
              <PreferenceItem
                title="Confirmações"
                description="Quando aulas forem confirmadas"
                value={preferences.aulas_confirmacoes}
                onValueChange={(v) => updatePreference("aulas_confirmacoes", v)}
              />
              <PreferenceItem
                title="Cancelamentos"
                description="Quando aulas forem canceladas"
                value={preferences.aulas_cancelamentos}
                onValueChange={(v) => updatePreference("aulas_cancelamentos", v)}
              />
              <PreferenceItem
                title="Lembretes"
                description="Lembretes de aulas próximas"
                value={preferences.aulas_lembretes}
                onValueChange={(v) => updatePreference("aulas_lembretes", v)}
              />
            </View>

            {/* Promoções */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="pricetag" size={22} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Promoções e Eventos</Text>
              </View>

              <PreferenceItem
                title="Lojas e produtos"
                description="Novidades de lojas de tênis"
                value={preferences.promocoes_lojas}
                onValueChange={(v) => updatePreference("promocoes_lojas", v)}
              />
              <PreferenceItem
                title="Eventos especiais"
                description="Eventos e campeonatos especiais"
                value={preferences.promocoes_eventos}
                onValueChange={(v) => updatePreference("promocoes_eventos", v)}
              />
              <PreferenceItem
                title="Descontos"
                description="Ofertas e descontos exclusivos"
                value={preferences.promocoes_descontos}
                onValueChange={(v) => updatePreference("promocoes_descontos", v)}
              />
            </View>

            {/* Mensagens e Social */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="chatbubbles" size={22} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Mensagens e Social</Text>
              </View>

              <PreferenceItem
                title="Mensagens"
                description="Novas mensagens no chat"
                value={preferences.mensagens_chat}
                onValueChange={(v) => updatePreference("mensagens_chat", v)}
              />
              <PreferenceItem
                title="Avisos"
                description="Avisos importantes do sistema"
                value={preferences.mensagens_avisos}
                onValueChange={(v) => updatePreference("mensagens_avisos", v)}
              />
              <PreferenceItem
                title="Seguindo"
                description="Atividades de pessoas que você segue"
                value={preferences.social_seguindo}
                onValueChange={(v) => updatePreference("social_seguindo", v)}
              />
              <PreferenceItem
                title="Curtidas"
                description="Quando alguém curtir suas publicações"
                value={preferences.social_curtidas}
                onValueChange={(v) => updatePreference("social_curtidas", v)}
              />
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

/* ==================== COMPONENTE DE ITEM ==================== */
function PreferenceItem({
  title,
  description,
  value,
  onValueChange,
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.preferenceItem}>
      <View style={styles.preferenceText}>
        <Text style={styles.preferenceTitle}>{title}</Text>
        <Text style={styles.preferenceDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#D1D5DB", true: "#C4B5FD" }}
        thumbColor={value ? "#6D4AFF" : "#F3F4F6"}
      />
    </View>
  );
}

/* ==================== ESTILOS ==================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  backButton: {
    padding: 8,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    padding: 16,
  },

  mainSwitchCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },

  mainSwitchContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  mainSwitchText: {
    marginLeft: 16,
    flex: 1,
  },

  mainSwitchTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },

  mainSwitchSubtitle: {
    fontSize: 14,
    color: "#6B7280",
  },

  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 10,
  },

  preferenceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  preferenceText: {
    flex: 1,
    marginRight: 16,
  },

  preferenceTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },

  preferenceDescription: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
});
