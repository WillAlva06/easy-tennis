// app/empresa/dashboard.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

type EmpresaProfile = {
  id: string;
  nome: string;
  email: string;
  tipo_empresa: string;
  plano: string;
};

const MENU_ITEMS = [
  {
    id: "lojas",
    titulo: "Lojas",
    subtitulo: "Artigos e equipamentos",
    icone: "storefront",
    cor: "#3B82F6",
    route: "/lojas",
  },
  {
    id: "professores",
    titulo: "Professores",
    subtitulo: "Aulas e treinamentos",
    icone: "school",
    cor: "#10B981",
  },
  {
    id: "academias",
    titulo: "Academias",
    subtitulo: "Locais para treinar",
    icone: "business",
    cor: "#F59E0B",
  },
  {
    id: "amistoso",
    titulo: "Amistoso",
    subtitulo: "Desafie jogadores",
    icone: "tennisball",
    cor: "#8B5CF6",
    route: "/amistoso",
  },
  {
    id: "rankings",
    titulo: "Rankings",
    subtitulo: "Posições e pontuação",
    icone: "trophy",
    cor: "#EF4444",
    route: "/empresa/criar-ranking",
  },
  {
    id: "torneios",
    titulo: "Torneios",
    subtitulo: "Competições disponíveis",
    icone: "medal",
    cor: "#EC4899",
    route: "/empresa/academia/criar-torneio",
  },
  {
    id: "noticias",
    titulo: "Notícias",
    subtitulo: "Atualizações do esporte",
    icone: "newspaper",
    cor: "#06B6D4",
    route: "/noticias",
  },
  {
    id: "servicos",
    titulo: "Serviços",
    subtitulo: "Cordas, grips e mais",
    icone: "construct",
    cor: "#84CC16",
    route: "/servicos",
  },
];

export default function EmpresaDashboardScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<EmpresaProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Carregar perfil
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
      }
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    Alert.alert("Sair", "Tem certeza que deseja sair?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace("/empresa/login");
        },
      },
    ]);
  }

  function getTipoEmpresaLabel(tipo: string): string {
    const labels: Record<string, string> = {
      loja: "Loja",
      professor: "Professor",
      academia: "Academia",
      servico: "Serviço",
    };
    return labels[tipo] || tipo;
  }

  function handleMenuPress(item: any) {
    if (item.route) {
      router.push(item.route as any);
    } else {
      Alert.alert("Em breve", `A seção ${item.titulo} estará disponível em breve!`);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.welcomeText}>Bem-vindo(a)</Text>
          <Text style={styles.companyName}>{profile?.nome || "Empresa"}</Text>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>
              {getTipoEmpresaLabel(profile?.tipo_empresa || "")}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color="#1E3A8A" />
        </TouchableOpacity>
      </View>

      {/* Menu Grid */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Menu Easy Tennis</Text>
        <Text style={styles.sectionSubtitle}>Escolha uma categoria</Text>

        <View style={styles.grid}>
          {MENU_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => handleMenuPress(item)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: item.cor + "20" }]}>
                <Ionicons name={item.icone as any} size={40} color={item.cor} />
              </View>
              <Text style={styles.cardTitle}>{item.titulo}</Text>
              <Text style={styles.cardSubtitle}>{item.subtitulo}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Botão de Perfil */}
        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => router.push("/empresa/perfil")}
        >
          <Ionicons name="person-circle-outline" size={24} color="#1E3A8A" />
          <Text style={styles.profileButtonText}>Meu Perfil</Text>
          <Ionicons name="chevron-forward" size={20} color="#6B7280" />
        </TouchableOpacity>
      </ScrollView>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0F4F8",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F0F4F8",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingTop: 50,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerLeft: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
  },
  companyName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E3A8A",
    marginBottom: 6,
  },
  typeBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E3A8A",
  },
  scrollContent: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E3A8A",
    marginBottom: 4,
    textAlign: "center",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 24,
    textAlign: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
    textAlign: "center",
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  profileButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1E3A8A",
    marginLeft: 12,
  },
});
