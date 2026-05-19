// app/configuracoes/notificacoes.tsx
// ✅ VERSÃO MELHORADA - Com suporte completo a Rankings, Torneios e Amistosos

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import AppHeader from "@/components/AppHeader";
import BottomTabBar from "@/components/BottomTabBar";

interface Preferences {
  notificacoes_ativadas: boolean;
  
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
  
  // Rankings
  rankings_novos: boolean;
  rankings_desafios: boolean;
  rankings_resultados: boolean;
  rankings_lembretes: boolean;
  rankings_atualizacoes: boolean;
  
  // Aulas
  aulas_convites: boolean;
  aulas_confirmacoes: boolean;
  aulas_cancelamentos: boolean;
  aulas_lembretes: boolean;
  
  // Promoções
  promocoes_lojas: boolean;
  promocoes_eventos: boolean;
  promocoes_descontos: boolean;
  
  // Mensagens e Social
  mensagens_chat: boolean;
  mensagens_avisos: boolean;
  social_seguindo: boolean;
  social_curtidas: boolean;
}

export default function NotificacoesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>({
    notificacoes_ativadas: true,
    
    torneios_novos: true,
    torneios_inscricoes: true,
    torneios_resultados: true,
    torneios_lembretes: true,
    
    amistosos_convites: true,
    amistosos_confirmacoes: true,
    amistosos_cancelamentos: true,
    amistosos_lembretes: true,
    
    rankings_novos: true,
    rankings_desafios: true,
    rankings_resultados: true,
    rankings_lembretes: true,
    rankings_atualizacoes: true,
    
    aulas_convites: true,
    aulas_confirmacoes: true,
    aulas_cancelamentos: true,
    aulas_lembretes: true,
    
    promocoes_lojas: true,
    promocoes_eventos: true,
    promocoes_descontos: true,
    
    mensagens_chat: true,
    mensagens_avisos: true,
    social_seguindo: true,
    social_curtidas: true,
  });

  // Carregar preferências ao abrir
  useEffect(() => {
    loadPreferences();
  }, []);

  async function loadPreferences() {
    try {
      if (!user) return;

      setLoading(true);
      const { data, error } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error && error.code !== "PGRST116") {
        console.error("Erro ao carregar preferências:", error);
        return;
      }

      if (data) {
        setPreferences(data);
      }
    } catch (error) {
      console.error("Erro:", error);
    } finally {
      setLoading(false);
    }
  }

  async function updatePreference(key: keyof Preferences, value: boolean) {
    try {
      if (!user) return;

      setSaving(true);
      const newPreferences = { ...preferences, [key]: value };
      setPreferences(newPreferences);

      const { error } = await supabase
        .from("notification_preferences")
        .update({ [key]: value })
        .eq("user_id", user.id);

      if (error) {
        console.error("Erro ao salvar:", error);
        Alert.alert("Erro", "Não foi possível salvar a preferência");
        // Reverter
        setPreferences(preferences);
      }
    } catch (error) {
      console.error("Erro:", error);
      Alert.alert("Erro", "Ocorreu um erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  async function desativarTodas() {
    try {
      if (!user) return;

      setSaving(true);
      const newPreferences: Preferences = {
        ...preferences,
        notificacoes_ativadas: false,
      };
      setPreferences(newPreferences);

      const { error } = await supabase
        .from("notification_preferences")
        .update({ notificacoes_ativadas: false })
        .eq("user_id", user.id);

      if (error) {
        console.error("Erro:", error);
        Alert.alert("Erro", "Não foi possível desativar notificações");
        setPreferences(preferences);
      }
    } catch (error) {
      console.error("Erro:", error);
    } finally {
      setSaving(false);
    }
  }

  async function ativarTodas() {
    try {
      if (!user) return;

      setSaving(true);
      const newPreferences: Preferences = {
        ...preferences,
        notificacoes_ativadas: true,
      };
      setPreferences(newPreferences);

      const { error } = await supabase
        .from("notification_preferences")
        .update({ notificacoes_ativadas: true })
        .eq("user_id", user.id);

      if (error) {
        console.error("Erro:", error);
        Alert.alert("Erro", "Não foi possível ativar notificações");
        setPreferences(preferences);
      }
    } catch (error) {
      console.error("Erro:", error);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Notificações" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
        <BottomTabBar />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Notificações" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* SEÇÃO: CONTROLE GERAL */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="notifications" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Notificações Gerais</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>Ativar Notificações</Text>
                <Text style={styles.cardSubtitle}>
                  Receber todas as notificações
                </Text>
              </View>
              <Switch
                value={preferences.notificacoes_ativadas}
                onValueChange={(value) => {
                  if (value) {
                    ativarTodas();
                  } else {
                    desativarTodas();
                  }
                }}
                trackColor={{ false: "#D1D5DB", true: "#C4B5FD" }}
                thumbColor={preferences.notificacoes_ativadas ? "#6D4AFF" : "#9CA3AF"}
                disabled={saving}
              />
            </View>
          </View>

          {!preferences.notificacoes_ativadas && (
            <View style={styles.warningBox}>
              <Ionicons name="warning" size={20} color="#F59E0B" />
              <Text style={styles.warningText}>
                Todas as notificações estão desativadas
              </Text>
            </View>
          )}
        </View>

        {/* SEÇÃO: TORNEIOS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="trophy" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Torneios</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="star"
              title="Novos Torneios"
              subtitle="Notificado quando novos torneios são criados"
              value={preferences.torneios_novos}
              onToggle={(value) => updatePreference("torneios_novos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="checkmark-circle"
              title="Confirmação de Inscrição"
              subtitle="Quando sua inscrição é confirmada"
              value={preferences.torneios_inscricoes}
              onToggle={(value) => updatePreference("torneios_inscricoes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="flag"
              title="Resultados"
              subtitle="Resultados de partidas do torneio"
              value={preferences.torneios_resultados}
              onToggle={(value) => updatePreference("torneios_resultados", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="alarm"
              title="Lembretes"
              subtitle="Lembrete antes de suas partidas"
              value={preferences.torneios_lembretes}
              onToggle={(value) => updatePreference("torneios_lembretes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* SEÇÃO: RANKINGS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="podium" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Rankings</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="star"
              title="Novos Rankings"
              subtitle="Notificado quando novos rankings são criados"
              value={preferences.rankings_novos}
              onToggle={(value) => updatePreference("rankings_novos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="flame"
              title="Desafios"
              subtitle="Quando alguém te desafia no ranking"
              value={preferences.rankings_desafios}
              onToggle={(value) => updatePreference("rankings_desafios", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="flag"
              title="Resultados"
              subtitle="Resultados de partidas de ranking"
              value={preferences.rankings_resultados}
              onToggle={(value) => updatePreference("rankings_resultados", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="alarm"
              title="Lembretes"
              subtitle="Lembrete antes de suas partidas"
              value={preferences.rankings_lembretes}
              onToggle={(value) => updatePreference("rankings_lembretes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="refresh"
              title="Atualizações de Ranking"
              subtitle="Quando o ranking é atualizado no final do mês"
              value={preferences.rankings_atualizacoes}
              onToggle={(value) => updatePreference("rankings_atualizacoes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* SEÇÃO: AMISTOSOS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Amistosos</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="mail"
              title="Convites"
              subtitle="Receber convites para amistosos"
              value={preferences.amistosos_convites}
              onToggle={(value) => updatePreference("amistosos_convites", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="checkmark-circle"
              title="Confirmações"
              subtitle="Quando alguém confirma sua presença"
              value={preferences.amistosos_confirmacoes}
              onToggle={(value) =>
                updatePreference("amistosos_confirmacoes", value)
              }
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="close-circle"
              title="Cancelamentos"
              subtitle="Quando um amistoso é cancelado"
              value={preferences.amistosos_cancelamentos}
              onToggle={(value) =>
                updatePreference("amistosos_cancelamentos", value)
              }
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="alarm"
              title="Lembretes"
              subtitle="Lembrete antes do amistoso"
              value={preferences.amistosos_lembretes}
              onToggle={(value) => updatePreference("amistosos_lembretes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* SEÇÃO: AULAS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="school" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Aulas</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="mail"
              title="Convites"
              subtitle="Receber convites para aulas"
              value={preferences.aulas_convites}
              onToggle={(value) => updatePreference("aulas_convites", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="checkmark-circle"
              title="Confirmações"
              subtitle="Quando aula é confirmada"
              value={preferences.aulas_confirmacoes}
              onToggle={(value) => updatePreference("aulas_confirmacoes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="close-circle"
              title="Cancelamentos"
              subtitle="Quando uma aula é cancelada"
              value={preferences.aulas_cancelamentos}
              onToggle={(value) => updatePreference("aulas_cancelamentos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="alarm"
              title="Lembretes"
              subtitle="Lembrete antes da aula"
              value={preferences.aulas_lembretes}
              onToggle={(value) => updatePreference("aulas_lembretes", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* SEÇÃO: PROMOÇÕES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="pricetag" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Promoções</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="storefront"
              title="Promoções de Lojas"
              subtitle="Novas promoções de lojas parceiras"
              value={preferences.promocoes_lojas}
              onToggle={(value) => updatePreference("promocoes_lojas", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="star"
              title="Eventos Especiais"
              subtitle="Eventos e promoções especiais"
              value={preferences.promocoes_eventos}
              onToggle={(value) => updatePreference("promocoes_eventos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="gift"
              title="Descontos"
              subtitle="Descontos exclusivos para você"
              value={preferences.promocoes_descontos}
              onToggle={(value) => updatePreference("promocoes_descontos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* SEÇÃO: MENSAGENS E SOCIAL */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="chatbubbles" size={24} color="#6D4AFF" />
            <Text style={styles.sectionTitle}>Mensagens e Social</Text>
          </View>

          <View style={styles.card}>
            <PreferenceRow
              icon="chatbubble"
              title="Chat"
              subtitle="Novas mensagens no chat"
              value={preferences.mensagens_chat}
              onToggle={(value) => updatePreference("mensagens_chat", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="megaphone"
              title="Avisos do Sistema"
              subtitle="Avisos importantes do app"
              value={preferences.mensagens_avisos}
              onToggle={(value) => updatePreference("mensagens_avisos", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="person-add"
              title="Atividades de Seguidos"
              subtitle="Atividades de quem você segue"
              value={preferences.social_seguindo}
              onToggle={(value) => updatePreference("social_seguindo", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
            />
            <PreferenceRow
              icon="heart"
              title="Curtidas"
              subtitle="Quando alguém curte suas publicações"
              value={preferences.social_curtidas}
              onToggle={(value) => updatePreference("social_curtidas", value)}
              disabled={!preferences.notificacoes_ativadas || saving}
              isLast
            />
          </View>
        </View>

        {/* ESPAÇO INFERIOR */}
        <View style={styles.spacer} />
      </ScrollView>

      <BottomTabBar />
    </View>
  );
}

// ============================================
// COMPONENTE: Linha de Preferência
// ============================================

interface PreferenceRowProps {
  icon: string;
  title: string;
  subtitle: string;
  value: boolean;
  onToggle: (value: boolean) => void;
  disabled?: boolean;
  isLast?: boolean;
}

function PreferenceRow({
  icon,
  title,
  subtitle,
  value,
  onToggle,
  disabled,
  isLast,
}: PreferenceRowProps) {
  return (
    <View style={[styles.preferenceRow, isLast && styles.preferenceRowLast]}>
      <View style={styles.preferenceContent}>
        <View style={styles.preferenceIcon}>
          <Ionicons name={icon as any} size={20} color="#6D4AFF" />
        </View>
        <View style={styles.preferenceText}>
          <Text style={styles.preferenceTitle}>{title}</Text>
          <Text style={styles.preferenceSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        disabled={disabled}
        trackColor={{ false: "#D1D5DB", true: "#C4B5FD" }}
        thumbColor={value ? "#6D4AFF" : "#9CA3AF"}
      />
    </View>
  );
}

// ============================================
// ESTILOS
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    gap: 8,
  },
  warningText: {
    fontSize: 13,
    color: "#92400E",
    flex: 1,
  },
  preferenceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  preferenceRowLast: {
    borderBottomWidth: 0,
  },
  preferenceContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  preferenceIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  preferenceText: {
    flex: 1,
  },
  preferenceTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  preferenceSubtitle: {
    fontSize: 12,
    color: "#6B7280",
  },
  spacer: {
    height: 40,
  },
});
