// app/empresa/professor/clinicas/[id].tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import AppHeader from "@/components/AppHeader";
import { LinearGradient } from "expo-linear-gradient";

interface Inscricao {
  id: string;
  status: string;
  pagamento_status: string;
  created_at: string;
  profiles: {
    id: string;
    name: string;
    foto_url?: string;
    categoria?: string;
    category?: string;
    telefone?: string;
  };
}

interface Clinica {
  id: string;
  titulo: string;
  descricao?: string;
  data_hora: string;
  duracao_minutos: number;
  localizacao?: string;
  preco: number;
  vagas_total: number;
  vagas_disponiveis: number;
  nivel_minimo?: string;
  nivel_maximo?: string;
  status: string;
}

export default function VerInscritosClinicaScreen() {
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clinica, setClinica] = useState<Clinica | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<"todos" | "pendente" | "aprovado">("todos");

  useEffect(() => {
    carregarDados();
  }, [id]);

  async function carregarDados() {
    try {
      // Buscar clínica
      const { data: clinicaData, error: clinicaError } = await supabase
        .from("clinicas")
        .select("*")
        .eq("id", id)
        .single();

      if (clinicaError) throw clinicaError;
      setClinica(clinicaData);

      // Buscar inscrições com dados dos alunos
      const { data: inscricoesData, error: inscricoesError } = await supabase
        .from("clinica_inscricoes")
        .select(`
          id,
          status,
          pagamento_status,
          created_at,
          profiles!aluno_id (
            id,
            name,
            foto_url,
            categoria,
            category,
            telefone
          )
        `)
        .eq("clinica_id", id)
        .order("created_at", { ascending: false });

      if (inscricoesError) throw inscricoesError;
      
      // Transformar dados: garantir que profiles seja objeto único, não array
      const inscricoesTransformadas = (inscricoesData || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      }));
      
      setInscricoes(inscricoesTransformadas);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os inscritos");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function aprovarInscricao(inscricaoId: string) {
    Alert.alert(
      "Aprovar Inscrição",
      "Deseja aprovar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aprovar",
          onPress: async () => {
            const { data, error } = await supabase
              .from("clinica_inscricoes")
              .update({ status: "aprovado" })
              .eq("id", inscricaoId)
              .select();

            if (error) {
              Alert.alert("Erro", `Não foi possível aprovar: ${error.message}`);
            } else {
              Alert.alert("Sucesso", "Inscrição aprovada!");
              carregarDados();
            }
          },
        },
      ]
    );
  }

  async function recusarInscricao(inscricaoId: string) {
    Alert.alert(
      "Recusar Inscrição",
      "Deseja recusar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Recusar",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase
              .from("clinica_inscricoes")
              .update({ status: "recusado" })
              .eq("id", inscricaoId);

            if (error) {
              Alert.alert("Erro", "Não foi possível recusar a inscrição");
            } else {
              Alert.alert("Sucesso", "Inscrição recusada");
              carregarDados();
            }
          },
        },
      ]
    );
  }

  async function removerInscricao(inscricaoId: string) {
    Alert.alert(
      "Remover Inscrito",
      "Deseja remover este inscrito? Esta ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("clinica_inscricoes")
                .delete()
                .eq("id", inscricaoId);

              if (error) {
                Alert.alert("Erro", `Não foi possível remover: ${error.message}`);
                console.error("Erro ao deletar:", error);
              } else {
                Alert.alert("Sucesso", "Inscrito removido");
                carregarDados();
              }
            } catch (err) {
              Alert.alert("Erro", "Erro ao remover inscrito");
              console.error("Erro catch:", err);
            }
          },
        },
      ]
    );
  }

  // ✅ NOVO: Função para abrir WhatsApp
  function abrirWhatsApp(phone?: string, nome?: string) {
    if (!phone) {
      Alert.alert("Aviso", "Telefone não disponível para este usuário");
      return;
    }

    // Limpar o telefone (remover caracteres especiais)
    const telefoneLimpo = phone.replace(/\D/g, "");
    
    // Se não começar com 55 (código do Brasil), adicionar
    const telefoneFormatado = telefoneLimpo.startsWith("55") 
      ? telefoneLimpo 
      : "55" + telefoneLimpo;

    const mensagem = `Olá, ${nome}! Tudo bem? Fico feliz que tenha se inscrito na clínica. Vamos ajustar os detalhes?`;
    const url = `https://wa.me/${telefoneFormatado}?text=${encodeURIComponent(mensagem)}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp");
    });
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "pendente": return "#F59E0B";
      case "aprovado": return "#10B981";
      case "recusado": return "#EF4444";
      default: return "#6B7280";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "pendente": return "Pendente";
      case "aprovado": return "Aprovado";
      case "recusado": return "Recusado";
      default: return status;
    }
  }

  function formatarData(dataString: string) {
    const data = new Date(dataString);
    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const inscricoesFiltradas = inscricoes.filter((i) => {
    if (filtroStatus === "todos") return true;
    return i.status === filtroStatus;
  });

  const totalInscritos = inscricoes.length;
  const aprovados = inscricoes.filter((i) => i.status === "aprovado").length;
  const pendentes = inscricoes.filter((i) => i.status === "pendente").length;

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Inscritos" subtitle="Carregando..." showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!clinica) {
    return (
      <View style={styles.container}>
        <AppHeader title="Inscritos" subtitle="Clínica não encontrada" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyText}>Clínica não encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title={clinica.titulo}
        subtitle={`${aprovados}/${clinica.vagas_total} inscritos aprovados`}
        showBack
      />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarDados();
            }}
            colors={["#6D4AFF"]}
          />
        }
      >
        {/* Card da Clínica com Gradient */}
        <LinearGradient
          colors={["#2a0a65ff", "#6338beff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.clinicaCard}
        >
          <View style={styles.clinicaHeader}>
            <Ionicons name="medical" size={32} color="#FFF" />
            <View style={styles.clinicaInfo}>
              <Text style={styles.clinicaTitulo}>{clinica.titulo}</Text>
              <Text style={styles.clinicaSubtitulo}>
                {new Date(clinica.data_hora).toLocaleDateString("pt-BR")} • {new Date(clinica.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          </View>

          <View style={styles.clinicaDetalhes}>
            {clinica.localizacao && (
              <View style={styles.detalheItem}>
                <Ionicons name="location" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>{clinica.localizacao}</Text>
              </View>
            )}
            {clinica.duracao_minutos && (
              <View style={styles.detalheItem}>
                <Ionicons name="time" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>{clinica.duracao_minutos} min</Text>
              </View>
            )}
            {clinica.preco && (
              <View style={styles.detalheItem}>
                <Ionicons name="cash" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>R$ {clinica.preco.toFixed(2)}</Text>
              </View>
            )}
          </View>

          <View style={styles.vagasInfo}>
            <Text style={styles.vagasTexto}>
              {clinica.vagas_disponiveis} de {clinica.vagas_total} vagas disponíveis
            </Text>
          </View>
        </LinearGradient>

        {/* Estatísticas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalInscritos}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#F59E0B" }]}>{pendentes}</Text>
            <Text style={styles.statLabel}>Pendentes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#10B981" }]}>{aprovados}</Text>
            <Text style={styles.statLabel}>Aprovados</Text>
          </View>
        </View>



        {/* Lista de inscritos */}
        {inscricoesFiltradas.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={80} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Nenhum inscrito</Text>
            <Text style={styles.emptyText}>
              {filtroStatus === "todos"
                ? "Ainda não há inscritos nesta clínica"
                : `Não há inscritos ${filtroStatus === "pendente" ? "pendentes" : "aprovados"}`}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {inscricoesFiltradas.map((inscricao) => (
              <View key={inscricao.id} style={styles.inscritoCard}>
                <View style={styles.inscritoHeader}>
                  <Image
                    source={{
                      uri: inscricao.profiles.foto_url || "https://via.placeholder.com/60",
                    }}
                    style={styles.inscritoFoto}
                  />
                  <View style={styles.inscritoInfo}>
                    <Text style={styles.inscritoNome}>{inscricao.profiles.name}</Text>
                    <Text style={styles.inscritoCategoria}>
                      {inscricao.profiles.categoria || inscricao.profiles.category || "Sem categoria"}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(inscricao.status) + "20" }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(inscricao.status) }]}>
                        {getStatusLabel(inscricao.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* ✅ 3 Botões - Aprovar, Recusar, WhatsApp */}
                {inscricao.status === "pendente" && (
                  <View style={styles.acoesContainer}>
                    <TouchableOpacity
                      style={[styles.acaoBtn, styles.aprovarBtn]}
                      onPress={() => aprovarInscricao(inscricao.id)}
                    >
                      <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                      <Text style={styles.acaoBtnTexto}>Aprovar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.acaoBtn, styles.recusarBtn]}
                      onPress={() => recusarInscricao(inscricao.id)}
                    >
                      <Ionicons name="close-circle" size={18} color="#FFF" />
                      <Text style={styles.acaoBtnTexto}>Recusar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.acaoBtn, styles.whatsappBtn]}
                      onPress={() => abrirWhatsApp(inscricao.profiles.telefone, inscricao.profiles.name)}
                    >
                      <Ionicons name="logo-whatsapp" size={18} color="#FFF" />
                      <Text style={styles.acaoBtnTexto}>Chat</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {inscricao.status === "aprovado" && (
                  <View style={styles.acoesContainer}>
                    <TouchableOpacity
                      style={[styles.acaoBtn, styles.whatsappBtn]}
                      onPress={() => abrirWhatsApp(inscricao.profiles.telefone, inscricao.profiles.name)}
                    >
                      <Ionicons name="logo-whatsapp" size={18} color="#FFF" />
                      <Text style={styles.acaoBtnTexto}>Chat</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.acaoBtn, styles.removerBtn]}
                      onPress={() => removerInscricao(inscricao.id)}
                    >
                      <Ionicons name="trash" size={18} color="#FFF" />
                      <Text style={styles.acaoBtnTexto}>Remover</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  clinicaCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  clinicaHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  clinicaInfo: {
    marginLeft: 12,
    flex: 1,
  },
  clinicaTitulo: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 4,
  },
  clinicaSubtitulo: {
    fontSize: 14,
    color: "#E5E7EB",
  },
  clinicaDetalhes: {
    marginBottom: 12,
  },
  detalheItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  detalheTexto: {
    fontSize: 14,
    color: "#FFF",
    marginLeft: 8,
  },
  vagasInfo: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.2)",
  },
  vagasTexto: {
    fontSize: 14,
    color: "#FFF",
    fontWeight: "600",
  },
  statsContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    padding: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  filtrosContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#FFF",
    marginBottom: 8,
  },
  filtroChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#E5E7EB",
  },
  filtroChipAtivo: {
    backgroundColor: "#6D4AFF",
  },
  filtroChipText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#6B7280",
  },
  filtroChipTextAtivo: {
    color: "#FFF",
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  inscritoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  inscritoHeader: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  inscritoFoto: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E5E7EB",
  },
  inscritoInfo: {
    flex: 1,
    justifyContent: "center",
  },
  inscritoNome: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  inscritoCategoria: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "500",
  },
  acoesContainer: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  acaoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  aprovarBtn: {
    backgroundColor: "#10B981",
  },
  recusarBtn: {
    backgroundColor: "#EF4444",
  },
  whatsappBtn: {
    backgroundColor: "#25D366",
  },
  removerBtn: {
    backgroundColor: "#DC2626",
  },
  acaoBtnTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
