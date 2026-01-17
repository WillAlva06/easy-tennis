// app/empresa/loja/comprar-anuncios.tsx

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
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

const PACOTES = [
  {
    id: "basico",
    nome: "Básico",
    anuncios: 10,
    valor: 49.90,
    descricao: "10 anúncios por mês",
    cor: "#3B82F6",
  },
  {
    id: "profissional",
    nome: "Profissional",
    anuncios: 30,
    valor: 99.90,
    descricao: "30 anúncios por mês",
    cor: "#6D4AFF",
    destaque: true,
  },
  {
    id: "premium",
    nome: "Premium",
    anuncios: 100,
    valor: 199.90,
    descricao: "100 anúncios por mês",
    cor: "#FFD700",
  },
];

export default function ComprarAnunciosScreen() {
  const [loading, setLoading] = useState(false);

  async function handleComprar(pacote: typeof PACOTES[0]) {
    Alert.alert(
      "Confirmar Compra",
      `Deseja comprar o pacote ${pacote.nome} por R$ ${pacote.valor.toFixed(2)}?`,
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
                .from("pacotes_anuncios")
                .insert({
                  empresa_id: user.id,
                  pacote_id: pacote.id,
                  quantidade_anuncios: pacote.anuncios,
                  valor_pago: pacote.valor,
                  data_compra: new Date().toISOString(),
                  data_validade: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                });

              if (error) throw error;

              Alert.alert(
                "Sucesso! 🎉",
                `Pacote ${pacote.nome} ativado! Você tem ${pacote.anuncios} anúncios disponíveis.`,
                [
                  {
                    text: "OK",
                    onPress: () => router.back(),
                  },
                ]
              );
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível processar a compra");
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
      <AppHeader
        title="Pacotes de Anúncios"
        subtitle="Escolha o melhor para você"
        showBack
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Ionicons name="megaphone" size={64} color="#6D4AFF" />
          <Text style={styles.headerTitle}>Impulsione suas Vendas</Text>
          <Text style={styles.headerSubtitle}>
            Escolha um pacote e alcance mais clientes
          </Text>
        </View>

        {PACOTES.map((pacote) => (
          <View
            key={pacote.id}
            style={[
              styles.pacoteCard,
              pacote.destaque && styles.pacoteDestaque,
            ]}
          >
            {pacote.destaque && (
              <View style={styles.destaqueTag}>
                <Text style={styles.destaqueText}>MAIS POPULAR</Text>
              </View>
            )}

            <View style={[styles.pacoteHeader, { backgroundColor: pacote.cor }]}>
              <Text style={styles.pacoteNome}>{pacote.nome}</Text>
            </View>

            <View style={styles.pacoteBody}>
              <Text style={styles.pacoteValor}>
                R$ {pacote.valor.toFixed(2)}
              </Text>
              <Text style={styles.pacotePeriodo}>por mês</Text>

              <View style={styles.pacoteInfo}>
                <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                <Text style={styles.pacoteDescricao}>{pacote.descricao}</Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.comprarButton,
                  { backgroundColor: pacote.cor },
                  loading && styles.comprarButtonDisabled,
                ]}
                onPress={() => handleComprar(pacote)}
                disabled={loading}
              >
                <Text style={styles.comprarButtonText}>
                  {loading ? "Processando..." : "Comprar Agora"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>    </View>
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
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
  },
  pacoteCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    marginBottom: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  pacoteDestaque: {
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  destaqueTag: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 6,
    alignItems: "center",
  },
  destaqueText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
  },
  pacoteHeader: {
    paddingVertical: 20,
    alignItems: "center",
  },
  pacoteNome: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
  },
  pacoteBody: {
    padding: 24,
    alignItems: "center",
  },
  pacoteValor: {
    fontSize: 48,
    fontWeight: "700",
    color: "#1F2937",
  },
  pacotePeriodo: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 24,
  },
  pacoteInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 24,
  },
  pacoteDescricao: {
    fontSize: 16,
    color: "#1F2937",
  },
  comprarButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  comprarButtonDisabled: {
    opacity: 0.6,
  },
  comprarButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
