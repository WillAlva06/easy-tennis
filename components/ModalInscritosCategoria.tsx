// ✅ COMPONENTE SIMPLES E LIMPO: ModalInscritosCategoria.tsx
import React from "react";
import { Modal, View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface Props {
  visible: boolean;
  categoria: string;
  inscritos: any[];
  onClose: () => void;
}

export default function ModalInscritosCategoria({ visible, categoria, inscritos, onClose }: Props) {
  // Calcular seeds (25% da chave)
  const totalInscritos = inscritos.length;
  const potencia = Math.ceil(Math.log2(totalInscritos || 1));
  const chaveTamanho = Math.pow(2, potencia);
  const numSeeds = Math.ceil(chaveTamanho * 0.25);

  // Ordenar por ELO
  const inscritosOrdenados = [...inscritos].sort((a, b) => {
    const eloA = a.jogador?.elo_rating || a.elo_duplas || 0;
    const eloB = b.jogador?.elo_rating || b.elo_duplas || 0;
    return eloB - eloA;
  });

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity 
        style={styles.overlay} 
        activeOpacity={1} 
        onPress={onClose}
      >
        <TouchableOpacity 
          style={styles.content} 
          activeOpacity={1} 
          onPress={() => {}}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{categoria}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          {/* Lista de Inscritos */}
          <ScrollView style={styles.scroll}>
            {inscritosOrdenados.map((inscrito, idx) => {
              const isSeed = idx < numSeeds;
              const isDupla = inscrito.tipo_inscricao === "duplas" || inscrito.tipo_inscricao === "ambos";
              
              return (
                <View key={inscrito.id || idx} style={styles.card}>
                  {/* Conteúdo Principal */}
                  <View style={styles.cardContent}>
                    {isDupla ? (
                      // DUPLAS: 2 nomes
                      <View style={styles.duplaContainer}>
                        <View style={styles.jogadorLine}>
                          <Text style={styles.nome} numberOfLines={1}>
                            {inscrito.jogador?.nome || "Jogador"}
                          </Text>
                          <Text style={styles.elo}>
                            {inscrito.jogador?.elo_duplas || 0} pts
                          </Text>
                        </View>
                        <View style={styles.jogadorLine}>
                          <Text style={styles.nome} numberOfLines={1}>
                            {inscrito.parceiro?.nome || "Parceiro"}
                          </Text>
                          <Text style={styles.elo}>
                            {inscrito.parceiro?.elo_duplas || 0} pts
                          </Text>
                        </View>
                      </View>
                    ) : (
                      // SIMPLES: 1 nome
                      <View style={styles.jogadorLine}>
                        <Text style={styles.nome} numberOfLines={1}>
                          {inscrito.jogador?.nome || "Jogador"}
                        </Text>
                        <Text style={styles.elo}>
                          {inscrito.jogador?.elo_rating || 0} pts
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Seed Badge */}
                  {isSeed && (
                    <View style={styles.seedBadge}>
                      <Text style={styles.seedNumber}>{idx + 1}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Total: {totalInscritos} | Seeds: {numSeeds}
            </Text>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    width: "90%",
    maxHeight: "80%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    flex: 1,
  },
  scroll: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginVertical: 4,
    backgroundColor: "#F9F9F9",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#7D3CFF",
  },
  cardContent: {
    flex: 1,
  },
  duplaContainer: {
    gap: 6,
  },
  jogadorLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  nome: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    flex: 1,
  },
  elo: {
    fontSize: 12,
    color: "#999",
    marginLeft: 8,
  },
  seedBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  seedNumber: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#EEE",
    backgroundColor: "#F9F9F9",
  },
  footerText: {
    fontSize: 12,
    color: "#666",
    textAlign: "center",
  },
});
