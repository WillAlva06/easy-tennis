// app/empresa/professor/assinatura.tsx — ATUALIZADO COM MODAL
import React, { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../context/AuthContext";
import { ProfessorPlanService } from "../../../services/ProfessorPlanService";
import AppHeader from "../../../components/AppHeader";
import UpgradeModalProfessor from "../../../components/UpgradeModalProfessor";

interface AssinaturaInfo {
  plano: string;
  dataInicio: string | null;
  dataExpiracao: string | null;
  convitesUsados: number;
  convitesLimite: number;
  clinicasUsadas: number;
  clinicasLimite: number;
  alunosAtivos: number;
  alunosLimite: number;
}

const PLANO_BENEFICIOS = {
  free: [
    { texto: "2 convites de aula por mês", incluso: true },
    { texto: "Até 3 alunos cadastrados", incluso: true },
    { texto: "Agenda (limitada aos 3 alunos)", incluso: true },
    { texto: "Comissão de 10% sobre alunos Premium", incluso: true },
    { texto: "Criação de clínicas", incluso: false },
    { texto: "Destaque na lista de professores", incluso: false },
  ],
  premium: [
    { texto: "10 convites de aula por mês", incluso: true },
    { texto: "Alunos ilimitados", incluso: true },
    { texto: "Agenda e controle completo de aulas", incluso: true },
    { texto: "Comissão de 20% sobre alunos Premium", incluso: true },
    { texto: "Até 2 clínicas por mês", incluso: true },
    { texto: "Destaque na lista de professores", incluso: true },
  ],
};

export default function AssinaturaProfessorScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [assinatura, setAssinatura] = useState<AssinaturaInfo>({
    plano: "free",
    dataInicio: null,
    dataExpiracao: null,
    convitesUsados: 0,
    convitesLimite: 2,
    clinicasUsadas: 0,
    clinicasLimite: 0,
    alunosAtivos: 0,
    alunosLimite: 3,
  });

  useEffect(() => {
    if (user) {
      carregarAssinatura();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function carregarAssinatura() {
    try {
      const userId = user!.id;

      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_type, plano_expira_em, created_at")
        .eq("id", userId)
        .single();

      const { count: alunosCount } = await supabase
        .from("professor_alunos")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", userId);

      const planType = profile?.plan_type || "free";
      const isPremium = planType === "premium";

      let convitesUsados = 0;
      let clinicasUsadas = 0;
      try {
        const limites = await ProfessorPlanService.getConvitesLimite(userId);
        convitesUsados = limites?.convites_aula_usados || 0;
        clinicasUsadas = limites?.clinicas_usadas || 0;
      } catch {
        // tabela pode não existir ainda
      }

      // Calcular data de expiração: se Premium, data_inicio + 1 ano
      let dataExpiracao: string | null = null;
      if (isPremium && profile?.created_at) {
        const dataInicio = new Date(profile.created_at);
        const dataExpira = new Date(dataInicio);
        dataExpira.setFullYear(dataExpira.getFullYear() + 1);
        dataExpiracao = dataExpira.toISOString();
      } else if (profile?.plano_expira_em) {
        dataExpiracao = profile.plano_expira_em;
      }

      setAssinatura({
        plano: planType,
        dataInicio: profile?.created_at || null,
        dataExpiracao,
        convitesUsados,
        convitesLimite: isPremium ? 10 : 2,
        clinicasUsadas,
        clinicasLimite: isPremium ? 2 : 0,
        alunosAtivos: alunosCount || 0,
        alunosLimite: isPremium ? 999 : 3,
      });
    } catch (error) {
      console.error("Erro ao carregar assinatura:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatarData(data: string | null) {
    if (!data) return "—";
    return new Date(data).toLocaleDateString("pt-BR");
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Assinatura" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  const isPremium = assinatura.plano === "premium";
  const beneficios = isPremium ? PLANO_BENEFICIOS.premium : PLANO_BENEFICIOS.free;

  return (
    <View style={styles.container}>
      <AppHeader title="Assinatura" showBack />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>

          {/* Header do Plano */}
          <View style={[styles.planoHeader, isPremium ? styles.planoHeaderPremium : styles.planoHeaderFree]}>
            <View style={styles.planoHeaderIcone}>
              <Ionicons
                name={isPremium ? "tennisball" : "person-circle-outline"}
                size={32}
                color={isPremium ? "#6D4AFF" : "#6B7280"}
              />
            </View>
            <Text style={styles.planoHeaderLabel}>Plano atual</Text>
            <Text style={[styles.planoHeaderTitulo, isPremium ? styles.planoHeaderTituloPremium : {}]}>
              {isPremium ? "Premium" : "Free"}
            </Text>
            {!isPremium && (
              <TouchableOpacity
                style={styles.upgradeBtn}
                onPress={() => setShowUpgradeModal(true)}
              >
                <Ionicons name="arrow-up-circle" size={16} color="#FFF" />
                <Text style={styles.upgradeBtnText}>Fazer Upgrade</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Datas */}
          <View style={styles.card}>
            <Text style={styles.cardTitulo}>Detalhes</Text>
            <View style={styles.datasRow}>
              <View style={styles.dataItem}>
                <Ionicons name="calendar-outline" size={18} color="#6D4AFF" />
                <Text style={styles.dataLabel}>Membro desde</Text>
                <Text style={styles.dataValor}>{formatarData(assinatura.dataInicio)}</Text>
              </View>
              <View style={styles.dataDivisor} />
              <View style={styles.dataItem}>
                <Ionicons name="time-outline" size={18} color={assinatura.dataExpiracao ? "#EF4444" : "#9CA3AF"} />
                <Text style={styles.dataLabel}>Expira em</Text>
                <Text style={[styles.dataValor, !assinatura.dataExpiracao && { color: "#9CA3AF" }]}>
                  {assinatura.dataExpiracao ? formatarData(assinatura.dataExpiracao) : "Sem expiração"}
                </Text>
              </View>
            </View>
          </View>

          {/* Uso do mês */}
          <View style={styles.card}>
            <Text style={styles.cardTitulo}>Uso este mês</Text>

            <View style={styles.limiteItem}>
              <View style={styles.limiteIconRow}>
                <Ionicons name="mail-outline" size={16} color="#6D4AFF" />
                <Text style={styles.limiteLabel}>Convites enviados</Text>
                <Text style={[
                  styles.limiteValor,
                  assinatura.convitesUsados >= assinatura.convitesLimite && styles.limiteValorEsgotado
                ]}>
                  {assinatura.convitesUsados}/{assinatura.convitesLimite}
                </Text>
              </View>
              <View style={styles.limiteBar}>
                <View style={[styles.limiteBarFill, {
                  width: `${Math.min((assinatura.convitesUsados / assinatura.convitesLimite) * 100, 100)}%` as any,
                  backgroundColor: assinatura.convitesUsados >= assinatura.convitesLimite ? "#EF4444" : "#6D4AFF",
                }]} />
              </View>
              {assinatura.convitesUsados >= assinatura.convitesLimite && (
                <Text style={styles.limiteEsgotadoMsg}>Limite atingido — compre convites avulsos</Text>
              )}
            </View>

            {isPremium && (
              <View style={styles.limiteItem}>
                <View style={styles.limiteIconRow}>
                  <Ionicons name="fitness-outline" size={16} color="#6D4AFF" />
                  <Text style={styles.limiteLabel}>Clínicas criadas</Text>
                  <Text style={[
                    styles.limiteValor,
                    assinatura.clinicasUsadas >= assinatura.clinicasLimite && styles.limiteValorEsgotado
                  ]}>
                    {assinatura.clinicasUsadas}/{assinatura.clinicasLimite}
                  </Text>
                </View>
                <View style={styles.limiteBar}>
                  <View style={[styles.limiteBarFill, {
                    width: `${Math.min((assinatura.clinicasUsadas / assinatura.clinicasLimite) * 100, 100)}%` as any,
                    backgroundColor: assinatura.clinicasUsadas >= assinatura.clinicasLimite ? "#EF4444" : "#6D4AFF",
                  }]} />
                </View>
              </View>
            )}

            <View style={styles.limiteItem}>
              <View style={styles.limiteIconRow}>
                <Ionicons name="people-outline" size={16} color="#6D4AFF" />
                <Text style={styles.limiteLabel}>Alunos cadastrados</Text>
                <Text style={[
                  styles.limiteValor,
                  assinatura.alunosLimite !== 999 && assinatura.alunosAtivos >= assinatura.alunosLimite && styles.limiteValorEsgotado
                ]}>
                  {assinatura.alunosAtivos}/{assinatura.alunosLimite === 999 ? "Ilimitado" : assinatura.alunosLimite}
                </Text>
              </View>
              {assinatura.alunosLimite !== 999 && (
                <View style={styles.limiteBar}>
                  <View style={[styles.limiteBarFill, {
                    width: `${Math.min((assinatura.alunosAtivos / assinatura.alunosLimite) * 100, 100)}%` as any,
                    backgroundColor: assinatura.alunosAtivos >= assinatura.alunosLimite ? "#EF4444" : "#6D4AFF",
                  }]} />
                </View>
              )}
            </View>
          </View>

          {/* Benefícios */}
          <View style={styles.card}>
            <Text style={styles.cardTitulo}>
              {isPremium ? "Seus benefícios" : "O que está incluído"}
            </Text>
            <View style={styles.beneficiosList}>
              {beneficios.map((b, i) => (
                <View key={i} style={styles.beneficioItem}>
                  <View style={[styles.beneficioIcone, b.incluso ? styles.beneficioIconeAtivo : styles.beneficioIconeInativo]}>
                    <Ionicons
                      name={b.incluso ? "checkmark" : "close"}
                      size={13}
                      color={b.incluso ? "#10B981" : "#9CA3AF"}
                    />
                  </View>
                  <Text style={[styles.beneficioTexto, !b.incluso && styles.beneficioTextoInativo]}>
                    {b.texto}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Modal de Upgrade */}
      <UpgradeModalProfessor
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  scrollView: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },

  planoHeader: {
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
  },
  planoHeaderFree: {
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  planoHeaderPremium: {
    borderColor: "#6D4AFF",
    backgroundColor: "#FFF",
  },
  planoHeaderIcone: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(109, 74, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  planoHeaderLabel: { fontSize: 12, color: "#9CA3AF", fontWeight: "500" },
  planoHeaderTitulo: { fontSize: 28, fontWeight: "800", color: "#1F2937" },
  planoHeaderTituloPremium: { color: "#6D4AFF" },

  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 8,
  },
  upgradeBtnText: { color: "#FFF", fontSize: 14, fontWeight: "700" },

  card: { backgroundColor: "#FFF", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 12 },
  cardTitulo: { fontSize: 16, fontWeight: "700", color: "#1F2937" },

  datasRow: { flexDirection: "row", gap: 16 },
  dataItem: { flex: 1, gap: 6 },
  dataDivisor: { width: 1, backgroundColor: "#E5E7EB" },
  dataLabel: { fontSize: 12, color: "#6B7280", fontWeight: "500" },
  dataValor: { fontSize: 14, fontWeight: "700", color: "#1F2937" },

  limiteItem: { gap: 8, marginBottom: 16 },
  limiteIconRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  limiteLabel: { fontSize: 14, color: "#374151", flex: 1 },
  limiteValor: { fontSize: 14, fontWeight: "700", color: "#1F2937" },
  limiteValorEsgotado: { color: "#EF4444" },
  limiteEsgotadoMsg: { fontSize: 11, color: "#EF4444", marginTop: 2 },
  limiteBar: { height: 5, backgroundColor: "#F3F4F6", borderRadius: 3, overflow: "hidden" },
  limiteBarFill: { height: "100%", borderRadius: 3 },

  beneficiosList: { gap: 12 },
  beneficioItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  beneficioIcone: { width: 24, height: 24, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  beneficioIconeAtivo: { backgroundColor: "#D1FAE5" },
  beneficioIconeInativo: { backgroundColor: "#F3F4F6" },
  beneficioTexto: { fontSize: 14, color: "#374151", flex: 1 },
  beneficioTextoInativo: { color: "#9CA3AF" },
});
