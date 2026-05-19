import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getCategoriaByElo } from "@/utils/eloCategory";

const { width } = Dimensions.get("window");

interface EloInfoModalProps {
  visible: boolean;
  onClose: () => void;
  currentElo?: number;
  currentEloDuplas?: number;
}

export default function EloInfoModal({
  visible,
  onClose,
  currentElo,
  currentEloDuplas,
}: EloInfoModalProps) {
  const categoriaAtual = currentElo ? getCategoriaByElo(currentElo) : null;
  const categoriaAtualDuplas = currentEloDuplas ? getCategoriaByElo(currentEloDuplas) : null;

  const categorias = [
    { nome: "Iniciante", min: 0, max: 999, cor: "#9CA3AF", icon: "leaf" },
    { nome: "Básico", min: 1000, max: 1199, cor: "#10B981", icon: "checkmark-circle" },
    { nome: "Intermediário C", min: 1200, max: 1399, cor: "#3B82F6", icon: "star" },
    { nome: "Intermediário B", min: 1400, max: 1599, cor: "#8B5CF6", icon: "star-half" },
    { nome: "Intermediário A", min: 1600, max: 1799, cor: "#F59E0B", icon: "trophy" },
    { nome: "Avançado", min: 1800, max: "∞", cor: "#EF4444", icon: "flame" },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Ionicons name="information-circle" size={32} color="#6D4AFF" />
            </View>
            <Text style={styles.title}>O que é ELO?</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {/* Explicação */}
            <View style={styles.section}>
              <Text style={styles.description}>
                ELO é um sistema de pontuação que mede sua{" "}
                <Text style={styles.highlight}>habilidade real</Text> no tênis.
              </Text>
              <Text style={styles.description}>
                Diferente de rankings fixos, o ELO{" "}
                <Text style={styles.highlight}>sobe quando você vence</Text> e{" "}
                <Text style={styles.highlight}>desce quando perde</Text>,
                considerando a força do seu oponente.
              </Text>
            </View>

            {/* Seu ELO Atual - Simples e Duplas lado a lado */}
            {(currentElo || currentEloDuplas) && (
              <View style={styles.currentEloSection}>
                <Text style={styles.sectionTitle}>📊 Seu ELO Atual</Text>
                <View style={styles.currentEloCard}>
                  {/* ELO Simples */}
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <Ionicons name="person" size={20} color="#6D4AFF" style={{ marginBottom: 6 }} />
                    <View style={styles.currentEloRow}>
                      <Text style={styles.currentEloValue}>{currentElo || 1000}</Text>
                      <Text style={styles.currentEloLabel}>ELO</Text>
                    </View>
                    <Text style={styles.currentEloCategory}>{categoriaAtual || "Básico"}</Text>
                    <Text style={{ fontSize: 11, color: '#999', marginTop: 2 }}>Simples</Text>
                  </View>

                  {/* Divisor vertical */}
                  <View style={{ width: 1, height: 80, backgroundColor: '#E5E7EB', marginHorizontal: 8 }} />

                  {/* ELO Duplas */}
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', marginBottom: 6 }}>
                      <Ionicons name="person" size={16} color="#6D4AFF" style={{ marginRight: -4 }} />
                      <Ionicons name="person" size={16} color="#6D4AFF" />
                    </View>
                    <View style={styles.currentEloRow}>
                      <Text style={styles.currentEloValue}>{currentEloDuplas || 1000}</Text>
                      <Text style={styles.currentEloLabel}>ELO</Text>
                    </View>
                    <Text style={styles.currentEloCategory}>{categoriaAtualDuplas || "Básico"}</Text>
                    <Text style={{ fontSize: 11, color: '#999', marginTop: 2 }}>Duplas</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Tabela de Categorias */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🏆 Tabela de Categorias</Text>
              {categorias.map((cat, index) => {
                const isCurrentCategory = currentElo && getCategoriaByElo(currentElo) === cat.nome;
                
                return (
                  <View
                    key={index}
                    style={[
                      styles.categoryRow,
                      isCurrentCategory ? styles.categoryRowActive : undefined,
                    ]}
                  >
                    <View
                      style={[styles.categoryIcon, { backgroundColor: cat.cor }]}
                    >
                      <Ionicons
                        name={cat.icon as any}
                        size={20}
                        color="#FFF"
                      />
                    </View>
                    <View style={styles.categoryInfo}>
                      <Text
                        style={[
                          styles.categoryName,
                          isCurrentCategory ? styles.categoryNameActive : undefined,
                        ]}
                      >
                        {cat.nome}
                      </Text>
                      <Text style={styles.categoryRange}>
                        {cat.min} - {cat.max} pontos
                      </Text>
                    </View>
                    {isCurrentCategory && (
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>Você está aqui</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Como funciona */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>⚡ Como Funciona?</Text>
              
              <View style={styles.howItWorksItem}>
                <View style={styles.howItWorksIcon}>
                  <Ionicons name="arrow-up" size={20} color="#10B981" />
                </View>
                <View style={styles.howItWorksText}>
                  <Text style={styles.howItWorksTitle}>Vitória</Text>
                  <Text style={styles.howItWorksDescription}>
                    Seu ELO sobe. Ganhou de alguém mais forte? Sobe mais!
                  </Text>
                </View>
              </View>

              <View style={styles.howItWorksItem}>
                <View style={styles.howItWorksIcon}>
                  <Ionicons name="arrow-down" size={20} color="#EF4444" />
                </View>
                <View style={styles.howItWorksText}>
                  <Text style={styles.howItWorksTitle}>Derrota</Text>
                  <Text style={styles.howItWorksDescription}>
                    Seu ELO desce. Perdeu para alguém mais fraco? Desce mais!
                  </Text>
                </View>
              </View>

              <View style={styles.howItWorksItem}>
                <View style={styles.howItWorksIcon}>
                  <Ionicons name="sync" size={20} color="#6D4AFF" />
                </View>
                <View style={styles.howItWorksText}>
                  <Text style={styles.howItWorksTitle}>Categoria Sugerida</Text>
                  <Text style={styles.howItWorksDescription}>
                    Baseada no seu ELO atual, atualiza automaticamente
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Botão Entendi */}
          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Entendi!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    width: width - 40,
    maxHeight: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerIcon: {
    width: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
    textAlign: "center",
  },
  closeButton: {
    width: 32,
    alignItems: "flex-end",
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#4B5563",
    marginBottom: 12,
  },
  highlight: {
    fontWeight: "700",
    color: "#6D4AFF",
  },
  currentEloSection: {
    marginBottom: 24,
  },
  currentEloCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  currentEloRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  currentEloValue: {
    fontSize: 28,
    fontWeight: "800",
    color: "#6D4AFF",
  },
  currentEloLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  currentEloCategory: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4B5563",
    marginTop: 4,
    textAlign: 'center',
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  categoryRowActive: {
    backgroundColor: "#EEF2FF",
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
  },
  categoryNameActive: {
    color: "#6D4AFF",
  },
  categoryRange: {
    fontSize: 13,
    color: "#6B7280",
  },
  currentBadge: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  currentBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  howItWorksItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  howItWorksIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  howItWorksText: {
    flex: 1,
  },
  howItWorksTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  howItWorksDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: "#6B7280",
  },
  button: {
    backgroundColor: "#6D4AFF",
    marginHorizontal: 20,
    marginVertical: 20,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
