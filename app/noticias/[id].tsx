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
import BottomTabBar from '@/components/BottomTabBar';

interface Noticia {
  id: string;
  titulo: string;
  resumo: string | null;
  conteudo: string;
  imagem_url: string | null;
  autor: string | null;
  fonte: string | null;
  fonte_url: string | null;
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
        return;
      }

      setNoticia(data);
    } catch (error) {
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

  async function abrirNoticiaCompleta() {
    if (noticia?.fonte_url) {
      try {
        const supported = await Linking.canOpenURL(noticia.fonte_url);
        if (supported) {
          await Linking.openURL(noticia.fonte_url);
        } else {
        }
      } catch (error) {
      }
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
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
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Notícia não encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {noticia.imagem_url && (
        <Image source={{ uri: noticia.imagem_url }} style={styles.imagemCapa} />
      )}

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <Text style={styles.titulo}>{noticia.titulo}</Text>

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

        <Text style={styles.conteudo}>{noticia.conteudo}</Text>

        {/* Botão para abrir notícia completa */}
        {noticia.fonte_url && (
          <TouchableOpacity
            style={styles.lerMaisButton}
            onPress={abrirNoticiaCompleta}
          >
            <Ionicons name="open-outline" size={20} color="#FFF" />
            <Text style={styles.lerMaisButtonText}>Ler Notícia Completa</Text>
            <Ionicons name="chevron-forward" size={20} color="#FFF" />
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  imagemCapa: {
    width: "100%",
    height: 250,
    backgroundColor: "#F0F0F0",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 50,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    padding: 20,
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
    gap: 12,
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontSize: 14,
    color: "#999",
  },
  conteudo: {
    fontSize: 16,
    color: "#333",
    lineHeight: 26,
    marginBottom: 24,
  },
  lerMaisButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginVertical: 20,
    elevation: 3,
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  lerMaisButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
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
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
  },
});
