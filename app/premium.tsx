// app/premium.tsx
// Página de assinatura Premium

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

const BENEFICIOS = [
  { icon: "star", text: "Acesso ilimitado a todos os recursos" },
  { icon: "trophy", text: "Participação em torneios exclusivos" },
  { icon: "people", text: "Encontre parceiros de jogo facilmente" },
  { icon: "calendar", text: "Agendamento prioritário de quadras" },
  { icon: "analytics", text: "Estatísticas avançadas de desempenho" },
  { icon: "chatbubbles", text: "Suporte premium 24/7" },
];

export default function PremiumScreen() {
  const [loading, setLoading] = useState(false);

  async function handleAssinar() {
    Alert.alert(
      "Assinar Premium",
      "Deseja assinar o plano Premium por R$ 29,90/mês?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          onPress: async () => {
            setLoading(true);
            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (!user) return;

              const { error } = await supabase
                .from("profiles")
                .update({ plan: "premium" })
                .eq("id", user.id);

              if (error) throw error;

              Alert.alert(
                "Bem-vindo ao Premium! 🎉",
                "Sua assinatura foi ativada com sucesso!",
                [{ text: "OK", onPress: () => router.back() }]
              );
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível processar a assinatura");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Premium" subtitle="Desbloqueie todo o potencial" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="star" size={64} color="#FFD700" />
          </View>
          <Text style={styles.title}>Easy Tennis Premium</Text>
          <Text style={styles.subtitle}>
            Leve seu jogo para o próximo nível
          </Text>
        </View>

        {/* Preço */}
        <View style={styles.priceCard}>
          <Text style={styles.priceValue}>R$ 29,90</Text>
          <Text style={styles.pricePeriod}>por mês</Text>
        </View>

        {/* Benefícios */}
        <View style={styles.beneficiosContainer}>
          <Text style={styles.beneficiosTitle}>O que está incluído:</Text>
          {BENEFICIOS.map((beneficio, index) => (
            <View key={index} style={styles.beneficioItem}>
              <View style={styles.beneficioIcon}>
                <Ionicons name={beneficio.icon as any} size={24} color="#6D4AFF" />
              </View>
              <Text style={styles.beneficioText}>{beneficio.text}</Text>
            </View>
          ))}
        </View>

        {/* Botão Assinar */}
        <TouchableOpacity
          style={[styles.assinarButton, loading && styles.assinarButtonDisabled]}
          onPress={handleAssinar}
          disabled={loading}
        >
          <Ionicons name="star" size={20} color="#1F2937" />
          <Text style={styles.assinarButtonText}>
            {loading ? "Processando..." : "Assinar Agora"}
          </Text>
        </TouchableOpacity>

        {/* Garantia */}
        <Text style={styles.garantia}>
          Cancele quando quiser • Sem compromisso
        </Text>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 20,
  },
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#FFF9E6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
  },
  priceCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  priceValue: {
    fontSize: 48,
    fontWeight: "700",
    color: "#1F2937",
  },
  pricePeriod: {
    fontSize: 16,
    color: "#6B7280",
  },
  beneficiosContainer: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  beneficiosTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 20,
  },
  beneficioItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  beneficioIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  beneficioText: {
    flex: 1,
    fontSize: 16,
    color: "#1F2937",
  },
  assinarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFD700",
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  assinarButtonDisabled: {
    opacity: 0.6,
  },
  assinarButtonText: {
    color: "#1F2937",
    fontSize: 18,
    fontWeight: "700",
  },
  garantia: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
});
