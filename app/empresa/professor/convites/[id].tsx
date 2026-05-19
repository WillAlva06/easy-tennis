// app/empresa/professor/convites/[id].tsx
// Página para gerenciar aceites de um convite de aula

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

interface Aceite {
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

interface Convite {
  id: string;
  data_aula: string;
  horario: string;
  local?: string;
  tipo_aula?: string;
  duracao?: number;
  preco?: number;
  vagas_total?: number;
  vagas_disponiveis?: number;
  categorias?: string[];
}

export default function GestaoConviteScreen() {
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [convite, setConvite] = useState<Convite | null>(null);
  const [aceites, setAceites] = useState<Aceite[]>([]);
  const [filtro, setFiltro] = useState<"todos" | "pendente" | "aprovado">("todos");

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      setLoading(true);

      // Buscar dados do convite
      const { data: conviteData, error: conviteError } = await supabase
        .from("convites_aula")
        .select("*")
        .eq("id", id)
        .single();

      if (conviteError) {
        // Se não encontrou, pode ser que o convite esteja fechado
        // Tenta novamente sem filtro de status
        console.log('Convite não encontrado, tentando novamente...');
        throw conviteError;
      }
      setConvite(conviteData);

      // Buscar aceites com dados dos alunos
      const { data: aceitesData, error: aceitesError } = await supabase
        .from("convite_aula_aceites")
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
        .eq("convite_id", id)
        .order("created_at", { ascending: false });

      if (aceitesError) throw aceitesError;
      
      // Transformar dados: garantir que profiles seja objeto único, não array
      const aceitesTransformados = (aceitesData || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      }));
      
      setAceites(aceitesTransformados);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function aprovarAceite(aceiteId: string) {
    Alert.alert(
      "Aprovar Inscrição",
      "Deseja aprovar esta inscrição?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aprovar",
          onPress: async () => {
            const { data, error } = await supabase
              .from("convite_aula_aceites")
              .update({ status: "aprovado" })
              .eq("id", aceiteId)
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

  async function recusarAceite(aceiteId: string) {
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
              .from("convite_aula_aceites")
              .update({ status: "recusado" })
              .eq("id", aceiteId);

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

    const mensagem = `Olá, ${nome}! Tudo bem? Fico feliz que tenha se inscrito na aula. Vamos ajustar os detalhes?`;
    const url = `https://wa.me/${telefoneFormatado}?text=${encodeURIComponent(mensagem)}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp");
    });
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "pendente":
        return "#F59E0B";
      case "aprovado":
        return "#10B981";
      case "recusado":
        return "#EF4444";
      case "cancelado":
        return "#6B7280";
      default:
        return "#9CA3AF";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "pendente":
        return "Pendente";
      case "aprovado":
        return "Aprovado";
      case "recusado":
        return "Recusado";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  }

  const aceitesFiltrados = aceites.filter((a) => {
    if (filtro === "todos") return true;
    return a.status === filtro;
  });

  const totalPendentes = aceites.filter((a) => a.status === "pendente").length;
  const totalAprovados = aceites.filter((a) => a.status === "aprovado").length;

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Inscrições" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!convite) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Inscrições" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#9CA3AF" />
          <Text style={styles.emptyText}>Convite não encontrado</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Gerenciar Inscrições" showBack />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregarDados(); }} />
        }
      >
        {/* Card do Convite */}
        <LinearGradient
          colors={["#2a0a65ff", "#6338beff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.conviteCard}
        >
          <View style={styles.conviteHeader}>
            <Ionicons name="school" size={32} color="#FFF" />
            <View style={styles.conviteInfo}>
              <Text style={styles.conviteTitulo}>{convite.tipo_aula || "Aula de Tênis"}</Text>
              <Text style={styles.conviteSubtitulo}>
                {new Date(convite.data_aula).toLocaleDateString("pt-BR")} • {convite.horario.substring(0, 5)}
              </Text>
            </View>
          </View>

          <View style={styles.conviteDetalhes}>
            {convite.local && (
              <View style={styles.detalheItem}>
                <Ionicons name="location" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>{convite.local}</Text>
              </View>
            )}
            {convite.duracao && (
              <View style={styles.detalheItem}>
                <Ionicons name="time" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>{convite.duracao} min</Text>
              </View>
            )}
            {convite.preco && (
              <View style={styles.detalheItem}>
                <Ionicons name="cash" size={16} color="#FFF" />
                <Text style={styles.detalheTexto}>R$ {convite.preco.toFixed(2)}</Text>
              </View>
            )}
          </View>

          <View style={styles.vagasInfo}>
            <Text style={styles.vagasTexto}>
              {convite.vagas_disponiveis} de {convite.vagas_total} vagas disponíveis
            </Text>
          </View>
        </LinearGradient>

        {/* Estatísticas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalPendentes}</Text>
            <Text style={styles.statLabel}>Pendentes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalAprovados}</Text>
            <Text style={styles.statLabel}>Aprovados</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{aceites.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
        </View>

        {/* Filtros */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[styles.filtroBtn, filtro === "todos" && styles.filtroBtnAtivo]}
            onPress={() => setFiltro("todos")}
          >
            <Text style={[styles.filtroBtnTexto, filtro === "todos" && styles.filtroBtnTextoAtivo]}>
              Todos
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filtroBtn, filtro === "pendente" && styles.filtroBtnAtivo]}
            onPress={() => setFiltro("pendente")}
          >
            <Text style={[styles.filtroBtnTexto, filtro === "pendente" && styles.filtroBtnTextoAtivo]}>
              Pendentes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filtroBtn, filtro === "aprovado" && styles.filtroBtnAtivo]}
            onPress={() => setFiltro("aprovado")}
          >
            <Text style={[styles.filtroBtnTexto, filtro === "aprovado" && styles.filtroBtnTextoAtivo]}>
              Aprovados
            </Text>
          </TouchableOpacity>
        </View>

        {/* Lista de Inscritos */}
        {aceitesFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#9CA3AF" />
            <Text style={styles.emptyText}>Nenhuma inscrição encontrada</Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {aceitesFiltrados.map((aceite) => (
              <View key={aceite.id} style={styles.aceitoCard}>
                <View style={styles.aceitoHeader}>
                  <Image
                    source={{
                      uri: aceite.profiles.foto_url || "https://via.placeholder.com/60",
                    }}
                    style={styles.aceitoFoto}
                  />
                  <View style={styles.aceitoInfo}>
                    <Text style={styles.aceitoNome}>{aceite.profiles.name}</Text>
                    <Text style={styles.aceitoCategoria}>
                      {aceite.profiles.categoria || aceite.profiles.category || "Sem categoria"}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(aceite.status) + "20" }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(aceite.status) }]}>
                        {getStatusLabel(aceite.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* ✅ NOVO: 3 Botões - Aprovar, Recusar, WhatsApp */}
                <View style={styles.acoesContainer}>
                  <TouchableOpacity
                    style={[styles.acaoBtn, styles.aprovarBtn]}
                    onPress={() => aprovarAceite(aceite.id)}
                  >
                    <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                    <Text style={styles.acaoBtnTexto}>Aprovar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.acaoBtn, styles.recusarBtn]}
                    onPress={() => recusarAceite(aceite.id)}
                  >
                    <Ionicons name="close-circle" size={18} color="#FFF" />
                    <Text style={styles.acaoBtnTexto}>Recusar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.acaoBtn, styles.whatsappBtn]}
                    onPress={() => abrirWhatsApp(
                      aceite.profiles.telefone,
                      aceite.profiles.name
                    )}
                  >
                    <Ionicons name="logo-whatsapp" size={18} color="#FFF" />
                    <Text style={styles.acaoBtnTexto}>Chat</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  conviteCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  conviteHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  conviteInfo: {
    marginLeft: 12,
    flex: 1,
  },
  conviteTitulo: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 4,
  },
  conviteSubtitulo: {
    fontSize: 14,
    color: "#E5E7EB",
  },
  conviteDetalhes: {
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
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#6D4AFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
  },
  filtrosContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  filtroBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#FFF",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtroBtnAtivo: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filtroBtnTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroBtnTextoAtivo: {
    color: "#FFF",
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  aceitoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  aceitoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  aceitoFoto: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E5E7EB",
  },
  aceitoInfo: {
    marginLeft: 12,
    flex: 1,
  },
  aceitoNome: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 4,
  },
  aceitoCategoria: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 6,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  // ✅ NOVO: Estilos para 3 botões
  acoesContainer: {
    flexDirection: "row",
    gap: 8,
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
    backgroundColor: "#25D366", // Cor do WhatsApp
  },
  acaoBtnTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
  },
});
