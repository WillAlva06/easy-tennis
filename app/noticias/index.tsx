import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import BottomTabBar from "@/components/BottomTabBar";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface Noticia {
  id: string;
  titulo: string;
  resumo: string | null;
  conteudo: string;
  imagem_url: string | null;
  autor: string | null;
  fonte: string | null;
  fonte_url: string | null;
  url_original: string | null;
  categoria: string | null;
  data_publicacao: string;
}

export default function NoticiasScreen() {
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeChannel, setRealtimeChannel] = useState<RealtimeChannel | null>(null);

  useEffect(() => {
    loadNoticias();
    setupRealtime();

    return () => {
      // Cleanup: remover subscription quando componente desmontar
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, []);

  // ✅ REALTIME: Atualiza automaticamente quando há mudanças
  function setupRealtime() {
    const channel = supabase
      .channel("noticias-changes")
      .on(
        "postgres_changes",
        {
          event: "*", // INSERT, UPDATE, DELETE
          schema: "public",
          table: "noticias",
        },
        (payload) => {
          console.log("📰 Notícia atualizada em tempo real!", payload);
          // Recarregar notícias quando houver mudança
          loadNoticias();
        }
      )
      .subscribe();

    setRealtimeChannel(channel);
  }

  async function loadNoticias() {
    try {
      const { data, error } = await supabase
        .from("noticias")
        .select("*")
        .order("data_publicacao", { ascending: false })
        .limit(50);

      if (error) {
        console.error("Erro ao carregar notícias:", error);
        return;
      }

      setNoticias(data || []);
    } catch (error) {
      console.error("Erro ao carregar notícias:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function formatarData(dataString: string): string {
    const data = new Date(dataString);
    const agora = new Date();
    const diffMs = agora.getTime() - data.getTime();
    const diffHoras = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDias = Math.floor(diffHoras / 24);

    if (diffHoras < 1) return "Agora há pouco";
    if (diffHoras < 24) return `Há ${diffHoras}h`;
    if (diffDias === 1) return "Ontem";
    if (diffDias < 7) return `Há ${diffDias} dias`;

    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function getCategoriaColor(categoria: string | null): string {
    switch (categoria) {
      case "ATP":
        return "#0B7C98";
      case "WTA":
        return "#880E70";
      case "ITF":
        return "#FF6B35";
      default:
        return "#6D4AFF";
    }
  }

  function renderNoticia({ item }: { item: Noticia }) {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => {
          router.push(`/noticias/${item.id}` as any);
        }}
      >
        {item.imagem_url && (
          <Image source={{ uri: item.imagem_url }} style={styles.image} />
        )}

        <View style={styles.content}>
          {/* Badge de Categoria */}
          {item.categoria && item.categoria !== "Geral" && (
            <View
              style={[
                styles.categoriaBadge,
                { backgroundColor: getCategoriaColor(item.categoria) },
              ]}
            >
              <Text style={styles.categoriaText}>{item.categoria}</Text>
            </View>
          )}

          <Text style={styles.titulo} numberOfLines={2}>
            {item.titulo}
          </Text>

          {item.resumo && (
            <Text style={styles.resumo} numberOfLines={3}>
              {item.resumo}
            </Text>
          )}

          <View style={styles.footer}>
            <View style={styles.metaRow}>
              {item.fonte && (
                <View style={styles.metaItem}>
                  <Ionicons name="newspaper-outline" size={14} color="#999" />
                  <Text style={styles.metaText}>{item.fonte}</Text>
                </View>
              )}

              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={14} color="#999" />
                <Text style={styles.metaText}>
                  {formatarData(item.data_publicacao)}
                </Text>
              </View>
            </View>

            <Ionicons name="chevron-forward" size={20} color="#CCC" />
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Notícias"
          subtitle="Fique por dentro do mundo do tênis"
          showBack
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Notícias"
        subtitle="Fique por dentro de tudo do tennis"
        showBack
      />

      <FlatList
        data={noticias}
        renderItem={renderNoticia}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadNoticias();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="newspaper-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>
              Nenhuma notícia disponível
            </Text>
            <Text style={styles.emptySubtext}>
              Puxe para baixo para atualizar
            </Text>
          </View>
        }
      />
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    marginBottom: 16,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  image: {
    width: "100%",
    height: 200,
    backgroundColor: "#F0F0F0",
  },
  content: {
    padding: 16,
  },
  categoriaBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  categoriaText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
  },
  titulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 8,
    lineHeight: 24,
  },
  resumo: {
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metaRow: {
    flexDirection: "row",
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: "#999",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    marginTop: 16,
    fontWeight: "600",
  },
  emptySubtext: {
    fontSize: 14,
    color: "#CCC",
    marginTop: 8,
  },
});
