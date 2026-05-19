// components/ConquistasModal.tsx
// Modal completo de conquistas com grid de badges e detalhes

import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

const { width, height } = Dimensions.get("window");

interface Conquista {
  icone: string;
  titulo: string;
  descricao: string;
  xp?: number;
  data?: string;
  count?: number;
}

interface ConquistasModalProps {
  visible: boolean;
  onClose: () => void;
  conquistas: Conquista[];
  nomeJogador?: string;
}

// Mapa de cores por tipo de conquista
function getBadgeColor(titulo: string): { bg: string; icon: string; glow: string } {
  if (titulo.includes("Campeão")) return { bg: "#FFF9E6", icon: "#F59E0B", glow: "#FCD34D" };
  if (titulo.includes("Vice-Campeão")) return { bg: "#F0F9FF", icon: "#0EA5E9", glow: "#7DD3FC" };
  if (titulo.includes("Torneio")) return { bg: "#FFF7ED", icon: "#F97316", glow: "#FDBA74" };
  if (titulo.includes("Lendário") || titulo.includes("Imbatível") || titulo.includes("Profissional")) return { bg: "#FAF5FF", icon: "#9333EA", glow: "#C084FC" };
  if (titulo.includes("Dominante") || titulo.includes("Em Chamas")) return { bg: "#FEF2F2", icon: "#EF4444", glow: "#FCA5A5" };
  if (titulo.includes("Hat-trick")) return { bg: "#FFFBEB", icon: "#F59E0B", glow: "#FCD34D" };
  if (titulo.includes("Vitória") || titulo.includes("Ranking")) return { bg: "#ECFDF5", icon: "#10B981", glow: "#6EE7B7" };
  if (titulo.includes("Aula") || titulo.includes("Aluno") || titulo.includes("Mestre") || titulo.includes("Doutor")) return { bg: "#EFF6FF", icon: "#3B82F6", glow: "#93C5FD" };
  if (titulo.includes("Quadra") || titulo.includes("Clínica")) return { bg: "#F0FDFA", icon: "#14B8A6", glow: "#5EEAD4" };
  if (titulo.includes("Perfil") || titulo.includes("Amistoso")) return { bg: "#F5F3FF", icon: "#6D4AFF", glow: "#A78BFA" };
  return { bg: "#F3F4F6", icon: "#6B7280", glow: "#D1D5DB" };
}

// Mapa de ícones melhorados por condition_key / título
function getIcone(titulo: string, iconeOriginal: string): string {
  if (titulo.includes("Campeão de Torneio")) return "trophy";
  if (titulo.includes("Vice-Campeão") && titulo.includes("Duplas")) return "people-outline";
  if (titulo.includes("Vice-Campeão")) return "ribbon-outline";
  if (titulo.includes("Primeira Vitória em Torneio") && titulo.includes("Duplas")) return "people";
  if (titulo.includes("Primeira Vitória em Torneio")) return "ribbon";
  if (titulo.includes("Primeira Vitória no Ranking")) return "podium";
  if (titulo.includes("Primeira Vitória") && titulo.includes("Duplas")) return "people";
  if (titulo.includes("Primeira Vitória")) return "trophy-outline";
  if (titulo.includes("Primeira Partida")) return "tennisball";
  if (titulo.includes("Amistoso")) return "hand-left";
  if (titulo.includes("Hat-trick")) return "flame";
  if (titulo.includes("Em Chamas")) return "bonfire";
  if (titulo.includes("Dominante")) return "star";
  if (titulo.includes("Lendário")) return "planet";
  if (titulo.includes("Imbatível")) return "shield-checkmark";
  if (titulo.includes("Profissional")) return "diamond";
  if (titulo.includes("Perfil Completo")) return "person-circle";
  if (titulo.includes("Primeira Aula")) return "school";
  if (titulo.includes("Aulas")) return "school";
  if (titulo.includes("Clínica")) return "fitness";
  if (titulo.includes("Quadra")) return "location";
  return iconeOriginal || "ribbon";
}

// Agrupar conquistas com mesmo título e contar repetições
function agruparConquistas(conquistas: Conquista[]): Conquista[] {
  const mapa = new Map<string, Conquista>();
  for (const c of conquistas) {
    if (mapa.has(c.titulo)) {
      const existente = mapa.get(c.titulo)!;
      existente.count = (existente.count || 1) + 1;
      // Manter a data mais recente
    } else {
      mapa.set(c.titulo, { ...c, count: 1 });
    }
  }
  return Array.from(mapa.values());
}

export default function ConquistasModal({
  visible,
  onClose,
  conquistas,
  nomeJogador,
}: ConquistasModalProps) {
  const [selectedBadge, setSelectedBadge] = useState<Conquista | null>(null);

  const conquistasAgrupadas = agruparConquistas(conquistas);

  return (
    <>
      {/* Modal principal — lista de todas as conquistas */}
      <Modal
        visible={visible && !selectedBadge}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={onClose}
      >
        <View style={styles.container}>
          {/* Header */}
          <LinearGradient
            colors={["#6D4AFF", "#5A3DD9"]}
            style={styles.header}
          >
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Ionicons name="trophy" size={32} color="#FFD700" />
              <Text style={styles.headerTitle}>Conquistas</Text>
              {nomeJogador && (
                <Text style={styles.headerSubtitle}>{nomeJogador}</Text>
              )}
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{conquistas.length} desbloqueadas</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Grid de conquistas */}
          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
          >
            {conquistasAgrupadas.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="trophy-outline" size={64} color="#D1D5DB" />
                <Text style={styles.emptyTitle}>Nenhuma conquista ainda</Text>
                <Text style={styles.emptySubtitle}>
                  Jogue sua primeira partida para começar a desbloquear conquistas!
                </Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {conquistasAgrupadas.map((conquista, index) => {
                  const colors = getBadgeColor(conquista.titulo);
                  const icone = getIcone(conquista.titulo, conquista.icone);
                  return (
                    <TouchableOpacity
                      key={index}
                      style={styles.badgeItem}
                      onPress={() => setSelectedBadge({ ...conquista, icone })}
                      activeOpacity={0.8}
                    >
                      <View style={styles.badgeIconWrapper}>
                        <View style={[styles.badgeIconContainer, { backgroundColor: colors.bg, shadowColor: colors.glow }]}>
                          <Ionicons name={icone as any} size={36} color={colors.icon} />
                        </View>
                        {/* Contador discreto Nx */}
                        {conquista.count && conquista.count > 1 && (
                          <View style={styles.counterBadge}>
                            <Text style={styles.counterText}>{conquista.count}x</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.badgeName} numberOfLines={2}>{conquista.titulo}</Text>
                      {conquista.data && (
                        <Text style={styles.badgeDate}>{conquista.data}</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
                {/* Placeholders para alinhar a última linha à esquerda */}
                {conquistasAgrupadas.length % 3 === 1 && (
                  <>
                    <View style={[styles.badgeItem, { opacity: 0 }]} />
                    <View style={[styles.badgeItem, { opacity: 0 }]} />
                  </>
                )}
                {conquistasAgrupadas.length % 3 === 2 && (
                  <View style={[styles.badgeItem, { opacity: 0 }]} />
                )}
              </View>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </Modal>

      {/* Modal de detalhe de uma badge */}
      <Modal
        visible={!!selectedBadge}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedBadge(null)}
      >
        <TouchableOpacity
          style={styles.detailOverlay}
          activeOpacity={1}
          onPress={() => setSelectedBadge(null)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            {selectedBadge && (() => {
              const colors = getBadgeColor(selectedBadge.titulo);
              return (
                <View style={styles.detailCard}>
                  {/* Ícone grande */}
                  <View style={[styles.detailIconContainer, { backgroundColor: colors.bg, shadowColor: colors.glow }]}>
                    <Ionicons name={selectedBadge.icone as any} size={72} color={colors.icon} />
                    {selectedBadge.count && selectedBadge.count > 1 && (
                      <View style={styles.detailCounterBadge}>
                        <Text style={styles.detailCounterText}>{selectedBadge.count}x</Text>
                      </View>
                    )}
                  </View>

                  {/* Título */}
                  <Text style={styles.detailTitle}>{selectedBadge.titulo}</Text>

                  {/* Descrição */}
                  <Text style={styles.detailDescription}>{selectedBadge.descricao}</Text>

                  {/* Data */}
                  {selectedBadge.data && (
                    <View style={styles.detailMeta}>
                      <View style={styles.detailMetaItem}>
                        <Ionicons name="calendar" size={16} color="#6B7280" />
                        <Text style={styles.detailMetaText}>{selectedBadge.data}</Text>
                      </View>
                    </View>
                  )}

                  {/* Botão fechar */}
                  <TouchableOpacity
                    style={styles.detailCloseButton}
                    onPress={() => setSelectedBadge(null)}
                  >
                    <Text style={styles.detailCloseText}>Fechar</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
    paddingTop: Platform.OS === "ios" ? 20 : 16,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    top: Platform.OS === "ios" ? 20 : 16,
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerContent: {
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFF",
    marginTop: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
  },
  countBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 4,
  },
  countText: {
    fontSize: 13,
    color: "#FFF",
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 16,
    gap: 12,
    justifyContent: "space-between",
  },
  badgeItem: {
    width: (width - 56) / 3,
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  badgeIconWrapper: {
    position: "relative",
    marginBottom: 8,
  },
  badgeIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  counterBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#6D4AFF",
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    minWidth: 22,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FFF",
  },
  counterText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#FFF",
    letterSpacing: 0.3,
  },
  badgeName: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
    lineHeight: 15,
  },
  badgeDate: {
    fontSize: 10,
    color: "#9CA3AF",
    marginTop: 3,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
    width: "100%",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#374151",
    marginTop: 16,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  // Detail modal
  detailOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  detailCard: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    width: width - 48,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  detailIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  detailCounterBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: "#FFF",
  },
  detailCounterText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#FFF",
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 10,
  },
  detailDescription: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },
  detailMeta: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 24,
  },
  detailMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  detailMetaText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  detailCloseButton: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 14,
    width: "100%",
    alignItems: "center",
  },
  detailCloseText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
