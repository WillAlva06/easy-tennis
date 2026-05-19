// components/TimelineDragDrop.tsx
// Timeline com Exibição de Chaveamento

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";

const { width } = Dimensions.get("window");

interface Partida {
  id: string;
  categoria: string;
  player1_name: string;
  player2_name: string;
  data_hora: string;
  quadra: string;
  status: string;
  fase: string;
  posicao_chave: number;
}

interface TimelineDragDropProps {
  torneioId: string;
  categoriaSelecionada?: string;
}

export default function TimelineDragDrop({
  torneioId,
  categoriaSelecionada,
}: TimelineDragDropProps) {
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    carregarPartidas();
  }, [torneioId, categoriaSelecionada]);

  async function carregarPartidas() {
    try {
      setLoading(true);

      let query = supabase
        .from("partidas_torneio")
        .select("*")
        .eq("torneio_id", torneioId)
        .eq("tipo_partida", "chave")
        .order("data_hora", { ascending: true })
        .order("posicao_chave", { ascending: true });

      if (categoriaSelecionada) {
        query = query.eq("categoria", categoriaSelecionada);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Erro ao carregar partidas:", error);
        return;
      }

      setPartidas(data || []);
    } catch (erro) {
      console.error("Erro:", erro);
    } finally {
      setLoading(false);
    }
  }

  // Agrupar partidas por data e quadra
  const partidasAgrupadas = partidas.reduce((acc, partida) => {
    const data = partida.data_hora.split(" ")[0]; // "2026-04-23"
    const quadra = partida.quadra; // "Quadra 1"
    const key = `${data}-${quadra}`;

    if (!acc[key]) {
      acc[key] = { data, quadra, partidas: [] };
    }
    acc[key].partidas.push(partida);
    return acc;
  }, {} as Record<string, { data: string; quadra: string; partidas: Partida[] }>);

  const grupos = Object.values(partidasAgrupadas);
  const diasUnicos = [...new Set(partidas.map((p) => p.data_hora.split(" ")[0]))].sort();
  const quadrasUnicas = [...new Set(partidas.map((p) => p.quadra))].sort();

  function formatarHora(dataHora: string): string {
    const [data, hora] = dataHora.split(" ");
    return hora ? hora.substring(0, 5) : "00:00"; // "15:00"
  }

  function formatarData(data: string): string {
    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
  }

  function obterCorStatus(status: string): string {
    switch (status) {
      case "finalizada":
        return "#D4EDDA"; // Verde claro
      case "pendente":
        return "#FFF3CD"; // Amarelo claro
      case "cancelada":
        return "#F8D7DA"; // Vermelho claro
      default:
        return "#E7E7E7"; // Cinza
    }
  }

  function obterIconeStatus(status: string): string {
    switch (status) {
      case "finalizada":
        return "checkmark-circle";
      case "pendente":
        return "time";
      case "cancelada":
        return "close-circle";
      default:
        return "help-circle";
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#7D3CFF" />
      </View>
    );
  }

  if (partidas.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="alert-circle" size={48} color="#D1D5DB" />
          <Text style={styles.emptyStateText}>Nenhuma partida agendada</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={true}>
      <View style={styles.content}>
        <Text style={styles.titulo}>Chaveamento - Timeline</Text>

        {/* Agrupar por dia */}
        {diasUnicos.map((dia) => (
          <View key={dia} style={styles.diaSection}>
            <Text style={styles.diaLabel}>{formatarData(dia)}</Text>

            {/* Agrupar por quadra dentro do dia */}
            {quadrasUnicas.map((quadra) => {
              const partidasDoDia = partidas.filter(
                (p) => p.data_hora.split(" ")[0] === dia && p.quadra === quadra
              );

              if (partidasDoDia.length === 0) return null;

              return (
                <View key={`${dia}-${quadra}`} style={styles.quadraSection}>
                  <Text style={styles.quadraLabel}>{quadra}</Text>

                  {partidasDoDia.map((partida) => (
                    <TouchableOpacity
                      key={partida.id}
                      style={[
                        styles.partidaCard,
                        { backgroundColor: obterCorStatus(partida.status) },
                      ]}
                      activeOpacity={0.7}
                    >
                      <View style={styles.partidaHeader}>
                        <Text style={styles.hora}>{formatarHora(partida.data_hora)}</Text>
                        <Ionicons
                          name={obterIconeStatus(partida.status) as any}
                          size={16}
                          color={
                            partida.status === "finalizada"
                              ? "#28A745"
                              : partida.status === "pendente"
                              ? "#FFC107"
                              : "#DC3545"
                          }
                        />
                      </View>

                      <View style={styles.partidaContent}>
                        <Text style={styles.jogador} numberOfLines={1}>
                          {partida.player1_name}
                        </Text>
                        <Text style={styles.vs}>vs</Text>
                        <Text style={styles.jogador} numberOfLines={1}>
                          {partida.player2_name}
                        </Text>
                      </View>

                      <View style={styles.partidaFooter}>
                        <Text style={styles.fase}>{partida.fase}</Text>
                        <Text style={styles.status}>{partida.status}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    padding: 16,
  },
  titulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 14,
    color: "#999",
    marginTop: 12,
  },
  diaSection: {
    marginBottom: 24,
  },
  diaLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7D3CFF",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: "#7D3CFF",
  },
  quadraSection: {
    marginBottom: 16,
  },
  quadraLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#555",
    marginBottom: 8,
    marginLeft: 8,
  },
  partidaCard: {
    marginBottom: 8,
    marginLeft: 8,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  partidaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  hora: {
    fontSize: 13,
    fontWeight: "700",
    color: "#333",
  },
  partidaContent: {
    marginBottom: 8,
  },
  jogador: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
  },
  vs: {
    fontSize: 10,
    color: "#999",
    textAlign: "center",
    marginVertical: 2,
  },
  partidaFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fase: {
    fontSize: 10,
    fontWeight: "600",
    color: "#7D3CFF",
    textTransform: "capitalize",
  },
  status: {
    fontSize: 9,
    color: "#666",
    fontStyle: "italic",
    textTransform: "capitalize",
  },
});
