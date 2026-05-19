import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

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

export default function NoticiaDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const [noticia, setNoticia] = useState<Noticia | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNoticia();
  }, [id]);

  async function loadNoticia() {
    try {
      const { data, error } = await supabase
        .from("noticias")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        console.error("Erro ao carregar notícia:", error);
        return;
      }

      setNoticia(data);
    } catch (error) {
      console.error("Erro ao carregar notícia:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatarData(dataString: string): string {
    const data = new Date(dataString);
    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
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

  async function abrirNoticiaCompleta() {
    if (noticia?.url_original) {
      const supported = await Linking.canOpenURL(noticia.url_original);
      if (supported) {
        await Linking.openURL(noticia.url_original);
      } else {
        console.error("Não foi possível abrir a URL:", noticia.url_original);
      }
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!noticia) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#CCC" />
          <Text style={styles.emptyText}>Notícia não encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header com botão voltar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Imagem */}
        {noticia.imagem_url && (
          <Image source={{ uri: noticia.imagem_url }} style={styles.image} />
        )}

        <View style={styles.content}>
          {/* Badge de Categoria */}
          {noticia.categoria && noticia.categoria !== "Geral" && (
            <View
              style={[
                styles.categoriaBadge,
                { backgroundColor: getCategoriaColor(noticia.categoria) },
              ]}
            >
              <Text style={styles.categoriaText}>{noticia.categoria}</Text>
            </View>
          )}

          {/* Título */}
          <Text style={styles.titulo}>{noticia.titulo}</Text>

          {/* Meta informações */}
          <View style={styles.metaContainer}>
            {noticia.autor && (
              <View style={styles.metaItem}>
                <Ionicons name="person-outline" size={16} color="#999" />
                <Text style={styles.metaText}>{noticia.autor}</Text>
              </View>
            )}

            {noticia.fonte && (
              <View style={styles.metaItem}>
                <Ionicons name="newspaper-outline" size={16} color="#999" />
                <Text style={styles.metaText}>{noticia.fonte}</Text>
              </View>
            )}

            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color="#999" />
              <Text style={styles.metaText}>
                {formatarData(noticia.data_publicacao)}
              </Text>
            </View>
          </View>

          {/* Conteúdo */}
          <Text style={styles.conteudo}>{noticia.conteudo}</Text>

          {/* Botão para ler notícia completa */}
          {noticia.url_original && (
            <TouchableOpacity
              style={styles.lerCompletaButton}
              onPress={abrirNoticiaCompleta}
            >
              <Ionicons name="open-outline" size={20} color="#FFF" />
              <Text style={styles.lerCompletaText}>Ler notícia completa</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 50,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    marginTop: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  scrollView: {
    flex: 1,
  },
  image: {
    width: "100%",
    height: 250,
    backgroundColor: "#F0F0F0",
  },
  content: {
    padding: 20,
  },
  categoriaBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 12,
  },
  categoriaText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
  },
  titulo: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 16,
    lineHeight: 32,
  },
  metaContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: "#999",
  },
  conteudo: {
    fontSize: 16,
    color: "#333",
    lineHeight: 26,
    marginBottom: 24,
  },
  lerCompletaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 32,
  },
  lerCompletaText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
