// app/empresa/loja/estatisticas.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

const { width } = Dimensions.get("window");

type Period = "7d" | "30d" | "90d";

export default function EstatisticasScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>("30d");
  const [stats, setStats] = useState({
    visualizacoes: 0,
    visualizacoesAnterior: 0,
    cliquesWhatsapp: 0,
    cliquesWhatsappAnterior: 0,
    qrValidados: 0,
    qrValidadosAnterior: 0,
    avaliacaoMedia: 0,
    totalAvaliacoes: 0,
    promocoesEnviadas: 0,
    taxaConversao: 0,
  });

  const [visualizacoesPorDia, setVisualizacoesPorDia] = useState<number[]>([]);
  const [horarioPico, setHorarioPico] = useState<{ hora: number; count: number }[]>([]);

  useEffect(() => {
    loadEstatisticas();
  }, [period]);

  async function loadEstatisticas() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Calcular datas
      const now = new Date();
      const daysAgo = period === "7d" ? 7 : period === "30d" ? 30 : 90;
      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - daysAgo);

      // Período anterior para comparação
      const previousStartDate = new Date(startDate);
      previousStartDate.setDate(previousStartDate.getDate() - daysAgo);

      // TODO: Implementar queries reais quando tiver tracking
      // Por enquanto, dados simulados para demonstração
      
      setStats({
        visualizacoes: Math.floor(Math.random() * 500) + 100,
        visualizacoesAnterior: Math.floor(Math.random() * 400) + 80,
        cliquesWhatsapp: Math.floor(Math.random() * 50) + 10,
        cliquesWhatsappAnterior: Math.floor(Math.random() * 40) + 8,
        qrValidados: Math.floor(Math.random() * 30) + 5,
        qrValidadosAnterior: Math.floor(Math.random() * 25) + 3,
        avaliacaoMedia: 4.7,
        totalAvaliacoes: 23,
        promocoesEnviadas: 5,
        taxaConversao: 8.5,
      });

      // Gerar dados para gráfico (simulado)
      const dias = period === "7d" ? 7 : period === "30d" ? 30 : 90;
      const dadosGrafico = Array.from({ length: dias }, () => 
        Math.floor(Math.random() * 30) + 5
      );
      setVisualizacoesPorDia(dadosGrafico);

      // Horários de pico (simulado)
      const horarios = [
        { hora: 9, count: 45 },
        { hora: 12, count: 67 },
        { hora: 14, count: 52 },
        { hora: 18, count: 89 },
        { hora: 20, count: 71 },
      ];
      setHorarioPico(horarios);

    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  function calcularVariacao(atual: number, anterior: number): number {
    if (anterior === 0) return 100;
    return ((atual - anterior) / anterior) * 100;
  }

  function renderGrafico() {
    const maxValue = Math.max(...visualizacoesPorDia);
    const chartHeight = 150;
    const barWidth = (width - 80) / visualizacoesPorDia.length;

    return (
      <View style={styles.chartContainer}>
        <View style={styles.chart}>
          {visualizacoesPorDia.map((value, index) => {
            const barHeight = (value / maxValue) * chartHeight;
            return (
              <View key={index} style={styles.barContainer}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: barHeight,
                      width: barWidth - 4,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
        <Text style={styles.chartLabel}>
          Visualizações nos últimos {period === "7d" ? "7" : period === "30d" ? "30" : "90"} dias
        </Text>
      </View>
    );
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
      <AppHeader title="Estatísticas Avançadas" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Seletor de Período */}
        <View style={styles.periodSelector}>
          <TouchableOpacity
            style={[styles.periodButton, period === "7d" && styles.periodButtonActive]}
            onPress={() => setPeriod("7d")}
          >
            <Text style={[styles.periodButtonText, period === "7d" && styles.periodButtonTextActive]}>
              7 dias
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodButton, period === "30d" && styles.periodButtonActive]}
            onPress={() => setPeriod("30d")}
          >
            <Text style={[styles.periodButtonText, period === "30d" && styles.periodButtonTextActive]}>
              30 dias
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodButton, period === "90d" && styles.periodButtonActive]}
            onPress={() => setPeriod("90d")}
          >
            <Text style={[styles.periodButtonText, period === "90d" && styles.periodButtonTextActive]}>
              90 dias
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cards de Métricas */}
        <View style={styles.metricsGrid}>
          {/* Visualizações */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <Ionicons name="eye-outline" size={24} color="#6D4AFF" />
              <View style={[
                styles.variationBadge,
                calcularVariacao(stats.visualizacoes, stats.visualizacoesAnterior) >= 0
                  ? styles.variationBadgePositive
                  : styles.variationBadgeNegative
              ]}>
                <Ionicons
                  name={calcularVariacao(stats.visualizacoes, stats.visualizacoesAnterior) >= 0 ? "arrow-up" : "arrow-down"}
                  size={12}
                  color={calcularVariacao(stats.visualizacoes, stats.visualizacoesAnterior) >= 0 ? "#10B981" : "#EF4444"}
                />
                <Text style={[
                  styles.variationText,
                  calcularVariacao(stats.visualizacoes, stats.visualizacoesAnterior) >= 0
                    ? styles.variationTextPositive
                    : styles.variationTextNegative
                ]}>
                  {Math.abs(calcularVariacao(stats.visualizacoes, stats.visualizacoesAnterior)).toFixed(1)}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{stats.visualizacoes}</Text>
            <Text style={styles.metricLabel}>Visualizações</Text>
          </View>

          {/* Cliques WhatsApp */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <Ionicons name="logo-whatsapp" size={24} color="#25D366" />
              <View style={[
                styles.variationBadge,
                calcularVariacao(stats.cliquesWhatsapp, stats.cliquesWhatsappAnterior) >= 0
                  ? styles.variationBadgePositive
                  : styles.variationBadgeNegative
              ]}>
                <Ionicons
                  name={calcularVariacao(stats.cliquesWhatsapp, stats.cliquesWhatsappAnterior) >= 0 ? "arrow-up" : "arrow-down"}
                  size={12}
                  color={calcularVariacao(stats.cliquesWhatsapp, stats.cliquesWhatsappAnterior) >= 0 ? "#10B981" : "#EF4444"}
                />
                <Text style={[
                  styles.variationText,
                  calcularVariacao(stats.cliquesWhatsapp, stats.cliquesWhatsappAnterior) >= 0
                    ? styles.variationTextPositive
                    : styles.variationTextNegative
                ]}>
                  {Math.abs(calcularVariacao(stats.cliquesWhatsapp, stats.cliquesWhatsappAnterior)).toFixed(1)}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{stats.cliquesWhatsapp}</Text>
            <Text style={styles.metricLabel}>Cliques WhatsApp</Text>
          </View>

          {/* QR Validados */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <Ionicons name="qr-code-outline" size={24} color="#F59E0B" />
              <View style={[
                styles.variationBadge,
                calcularVariacao(stats.qrValidados, stats.qrValidadosAnterior) >= 0
                  ? styles.variationBadgePositive
                  : styles.variationBadgeNegative
              ]}>
                <Ionicons
                  name={calcularVariacao(stats.qrValidados, stats.qrValidadosAnterior) >= 0 ? "arrow-up" : "arrow-down"}
                  size={12}
                  color={calcularVariacao(stats.qrValidados, stats.qrValidadosAnterior) >= 0 ? "#10B981" : "#EF4444"}
                />
                <Text style={[
                  styles.variationText,
                  calcularVariacao(stats.qrValidados, stats.qrValidadosAnterior) >= 0
                    ? styles.variationTextPositive
                    : styles.variationTextNegative
                ]}>
                  {Math.abs(calcularVariacao(stats.qrValidados, stats.qrValidadosAnterior)).toFixed(1)}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{stats.qrValidados}</Text>
            <Text style={styles.metricLabel}>Compras Validadas</Text>
          </View>

          {/* Taxa de Conversão */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <Ionicons name="trending-up-outline" size={24} color="#10B981" />
            </View>
            <Text style={styles.metricValue}>{stats.taxaConversao}%</Text>
            <Text style={styles.metricLabel}>Taxa de Conversão</Text>
          </View>
        </View>

        {/* Gráfico de Visualizações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Visualizações ao Longo do Tempo</Text>
          {renderGrafico()}
        </View>

        {/* Horários de Pico */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horários de Pico</Text>
          <View style={styles.horariosContainer}>
            {horarioPico.map((item, index) => (
              <View key={index} style={styles.horarioItem}>
                <View style={styles.horarioInfo}>
                  <Ionicons name="time-outline" size={20} color="#6D4AFF" />
                  <Text style={styles.horarioText}>{item.hora}:00</Text>
                </View>
                <View style={styles.horarioBar}>
                  <View
                    style={[
                      styles.horarioBarFill,
                      { width: `${(item.count / Math.max(...horarioPico.map(h => h.count))) * 100}%` }
                    ]}
                  />
                  <Text style={styles.horarioCount}>{item.count}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Resumo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumo do Período</Text>
          <View style={styles.resumoCard}>
            <View style={styles.resumoItem}>
              <Text style={styles.resumoLabel}>Avaliação Média</Text>
              <View style={styles.resumoValue}>
                <Ionicons name="star" size={20} color="#FFB800" />
                <Text style={styles.resumoValueText}>{stats.avaliacaoMedia}</Text>
                <Text style={styles.resumoValueSubtext}>({stats.totalAvaliacoes} avaliações)</Text>
              </View>
            </View>
            <View style={styles.resumoDivider} />
            <View style={styles.resumoItem}>
              <Text style={styles.resumoLabel}>Promoções Enviadas</Text>
              <Text style={styles.resumoValueText}>{stats.promocoesEnviadas}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  scrollContent: {
    padding: 20,
  },
  periodSelector: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  periodButtonActive: {
    backgroundColor: "#6D4AFF",
  },
  periodButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  periodButtonTextActive: {
    color: "#FFF",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  metricHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  variationBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 2,
  },
  variationBadgePositive: {
    backgroundColor: "#D1FAE5",
  },
  variationBadgeNegative: {
    backgroundColor: "#FEE2E2",
  },
  variationText: {
    fontSize: 11,
    fontWeight: "600",
  },
  variationTextPositive: {
    color: "#10B981",
  },
  variationTextNegative: {
    color: "#EF4444",
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 13,
    color: "#6B7280",
  },
  section: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  chartContainer: {
    alignItems: "center",
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 150,
    width: "100%",
    marginBottom: 8,
  },
  barContainer: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bar: {
    backgroundColor: "#6D4AFF",
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  chartLabel: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  horariosContainer: {
    gap: 12,
  },
  horarioItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  horarioInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    width: 80,
  },
  horarioText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  horarioBar: {
    flex: 1,
    height: 32,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  horarioBarFill: {
    height: "100%",
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
  },
  horarioCount: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 8,
  },
  resumoCard: {
    gap: 16,
  },
  resumoItem: {
    gap: 8,
  },
  resumoLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  resumoValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  resumoValueText: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  resumoValueSubtext: {
    fontSize: 13,
    color: "#9CA3AF",
    marginLeft: 4,
  },
  resumoDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
});
