// app/empresa/loja/notificacoes.tsx
import React, { useState, useEffect } from "react";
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
import AppHeader from "../../../components/AppHeader";

interface Notificacao {
  id: string;
  titulo: string;
  mensagem: string;
  tipo: string;
  lida: boolean;
  data: string;
  created_at: string;
}

export default function NotificacoesLojaScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);

  useEffect(() => {
    carregarNotificacoes();
    const interval = setInterval(carregarNotificacoes, 10000);
    return () => clearInterval(interval);
  }, []);

  async function carregarNotificacoes() {
    try {
      const { data, error } = await supabase
        .from("notificacoes")
        .select("*")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setNotificacoes(data || []);
    } catch (error) {
      console.error("Erro ao carregar notificações:", error);
    } finally {
      setLoading(false);
    }
  }

  async function marcarComoLida(notificacaoId: string) {
    try {
      const { error } = await supabase
        .from("notificacoes")
        .update({ lida: true })
        .eq("id", notificacaoId);

      if (error) throw error;
      carregarNotificacoes();
    } catch (error) {
      console.error("Erro ao marcar como lida:", error);
    }
  }

  async function deletarNotificacao(notificacaoId: string) {
    try {
      const { error } = await supabase
        .from("notificacoes")
        .delete()
        .eq("id", notificacaoId);

      if (error) throw error;
      carregarNotificacoes();
    } catch (error) {
      console.error("Erro ao deletar notificação:", error);
    }
  }

  const getIcone = (tipo: string) => {
    switch (tipo) {
      case "promocao":
        return "megaphone";
      case "qr_code":
        return "qr-code";
      case "venda":
        return "bag-check";
      case "avaliacao":
        return "star";
      case "mensagem":
        return "mail";
      default:
        return "notifications";
    }
  };

  const getCor = (tipo: string) => {
    switch (tipo) {
      case "promocao":
        return "#6D4AFF";
      case "qr_code":
        return "#10B981";
      case "venda":
        return "#F59E0B";
      case "avaliacao":
        return "#EC4899";
      default:
        return "#6B7280";
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Notificações" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Notificações" showBack />

      <ScrollView style={styles.scrollView}>
        {notificacoes.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="notifications-off" size={48} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>Nenhuma notificação</Text>
            <Text style={styles.emptyStateSubtext}>
              Você receberá notificações sobre promoções, QR codes e vendas
            </Text>
          </View>
        ) : (
          <View style={styles.notificacoesList}>
            {notificacoes.map((notif) => (
              <View
                key={notif.id}
                style={[
                  styles.notificacaoCard,
                  !notif.lida && styles.notificacaoCardNaoLida,
                ]}
              >
                <View style={styles.notificacaoContent}>
                  <View style={styles.notificacaoHeader}>
                    <View
                      style={[
                        styles.notificacaoIcone,
                        { backgroundColor: getCor(notif.tipo) + "20" },
                      ]}
                    >
                      <Ionicons
                        name={getIcone(notif.tipo) as any}
                        size={20}
                        color={getCor(notif.tipo)}
                      />
                    </View>
                    <View style={styles.notificacaoTexto}>
                      <Text style={styles.notificacaoTitulo}>{notif.titulo}</Text>
                      <Text style={styles.notificacaoMensagem}>
                        {notif.mensagem}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.notificacaoData}>
                    {new Date(notif.created_at).toLocaleDateString("pt-BR")}
                  </Text>
                </View>

                <View style={styles.notificacaoAcoes}>
                  {!notif.lida && (
                    <TouchableOpacity
                      onPress={() => marcarComoLida(notif.id)}
                      style={styles.acaoBotao}
                    >
                      <Ionicons name="checkmark" size={18} color="#10B981" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => deletarNotificacao(notif.id)}
                    style={styles.acaoBotao}
                  >
                    <Ionicons name="trash" size={18} color="#EF4444" />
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  notificacoesList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  notificacaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  notificacaoCardNaoLida: {
    backgroundColor: "#F3F4F6",
    borderColor: "#D1D5DB",
  },
  notificacaoContent: {
    flex: 1,
    gap: 8,
  },
  notificacaoHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  notificacaoIcone: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  notificacaoTexto: {
    flex: 1,
    gap: 2,
  },
  notificacaoTitulo: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
  },
  notificacaoMensagem: {
    fontSize: 12,
    color: "#6B7280",
  },
  notificacaoData: {
    fontSize: 11,
    color: "#9CA3AF",
    marginLeft: 50,
  },
  notificacaoAcoes: {
    flexDirection: "row",
    gap: 8,
    marginLeft: 8,
  },
  acaoBotao: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  emptyStateSubtext: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 20,
  },
});
