// app/empresa/[id].tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

interface Empresa {
  id: string;
  name: string;
  username: string;
  tipo_conta: string;
  telefone: string;
  email: string;
  endereco: string;
  cidade: string;
  estado: string;
  cep: string;
  descricao: string;
  horario_funcionamento: string;
  site: string;
  instagram: string;
  facebook: string;
  foto_url: string;
  fotos_galeria: string[];
  categoria_empresa: string; // "loja" ou "academia"
}

export default function EmpresaDetalheScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEmpresa();
  }, [id]);

  async function loadEmpresa() {
    if (!id) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .eq("tipo_conta", "empresa")
        .single();

      if (error || !data) {
        Alert.alert("Erro", "Empresa não encontrada");
        router.back();
        return;
      }

      setEmpresa(data as Empresa);
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  function abrirWhatsApp() {
    if (!empresa?.telefone) return;
    
    const telefone = empresa.telefone.replace(/\D/g, "");
    const mensagem = `Olá ${empresa.name}! Vi seu perfil no Easy Tennis e gostaria de saber mais.`;
    const url = `https://wa.me/55${telefone}?text=${encodeURIComponent(mensagem)}`;
    
    Linking.openURL(url);
  }

  function abrirTelefone() {
    if (!empresa?.telefone) return;
    Linking.openURL(`tel:${empresa.telefone}`);
  }

  function abrirSite() {
    if (!empresa?.site) return;
    let url = empresa.site;
    if (!url.startsWith("http")) {
      url = `https://${url}`;
    }
    Linking.openURL(url);
  }

  function abrirMaps() {
    if (!empresa?.endereco) return;
    const endereco = `${empresa.endereco}, ${empresa.cidade} - ${empresa.estado}`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`;
    Linking.openURL(url);
  }

  function abrirInstagram() {
    if (!empresa?.instagram) return;
    const username = empresa.instagram.replace("@", "");
    Linking.openURL(`https://instagram.com/${username}`);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBack />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando informações...</Text>
        </View>
      </View>
    );
  }

  if (!empresa) {
    return (
      <View style={styles.container}>
        <AppHeader title="Empresa não encontrada" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="business-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Empresa não encontrada</Text>
        </View>
      </View>
    );
  }

  const fotoUrl = empresa.foto_url || `https://api.dicebear.com/7.x/initials/svg?seed=${empresa.name}`;

  return (
    <View style={styles.container}>
      <AppHeader title={empresa.name} showBack />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Foto de Capa */}
        <Image source={{ uri: fotoUrl }} style={styles.coverImage} />

        {/* Informações Básicas */}
        <View style={styles.infoSection}>
          <Text style={styles.empresaNome}>{empresa.name}</Text>
          {empresa.username && (
            <Text style={styles.empresaUsername}>@{empresa.username}</Text>
          )}
          
          <View style={styles.tipoContainer}>
            <Ionicons 
              name={empresa.categoria_empresa === "academia" ? "tennisball" : "cart"} 
              size={16} 
              color="#7D3CFF" 
            />
            <Text style={styles.tipoText}>
              {empresa.categoria_empresa === "academia" ? "Academia / Clube" : "Loja de Artigos"}
            </Text>
          </View>
        </View>

        {/* Descrição */}
        {empresa.descricao && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sobre</Text>
            <Text style={styles.descricaoText}>{empresa.descricao}</Text>
          </View>
        )}

        {/* Endereço */}
        {empresa.endereco && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Localização</Text>
            <TouchableOpacity style={styles.infoCard} onPress={abrirMaps}>
              <Ionicons name="location" size={24} color="#7D3CFF" />
              <View style={styles.infoCardContent}>
                <Text style={styles.infoCardTitle}>{empresa.endereco}</Text>
                <Text style={styles.infoCardSubtitle}>
                  {empresa.cidade} - {empresa.estado}
                  {empresa.cep && ` • CEP: ${empresa.cep}`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#999" />
            </TouchableOpacity>
          </View>
        )}

        {/* Horário de Funcionamento */}
        {empresa.horario_funcionamento && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Horário de Funcionamento</Text>
            <View style={styles.infoCard}>
              <Ionicons name="time" size={24} color="#7D3CFF" />
              <View style={styles.infoCardContent}>
                <Text style={styles.infoCardTitle}>{empresa.horario_funcionamento}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Contato */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contato</Text>
          
          {empresa.telefone && (
            <View style={styles.contactButtons}>
              <TouchableOpacity style={styles.whatsappButton} onPress={abrirWhatsApp}>
                <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                <Text style={styles.whatsappText}>WhatsApp</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.phoneButton} onPress={abrirTelefone}>
                <Ionicons name="call" size={20} color="#7D3CFF" />
                <Text style={styles.phoneText}>Ligar</Text>
              </TouchableOpacity>
            </View>
          )}

          {empresa.site && (
            <TouchableOpacity style={styles.infoCard} onPress={abrirSite}>
              <Ionicons name="globe" size={24} color="#7D3CFF" />
              <View style={styles.infoCardContent}>
                <Text style={styles.infoCardTitle}>Site</Text>
                <Text style={styles.infoCardSubtitle}>{empresa.site}</Text>
              </View>
              <Ionicons name="open-outline" size={20} color="#999" />
            </TouchableOpacity>
          )}

          {empresa.email && (
            <View style={styles.infoCard}>
              <Ionicons name="mail" size={24} color="#7D3CFF" />
              <View style={styles.infoCardContent}>
                <Text style={styles.infoCardTitle}>E-mail</Text>
                <Text style={styles.infoCardSubtitle}>{empresa.email}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Redes Sociais */}
        {(empresa.instagram || empresa.facebook) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Redes Sociais</Text>
            
            {empresa.instagram && (
              <TouchableOpacity style={styles.infoCard} onPress={abrirInstagram}>
                <Ionicons name="logo-instagram" size={24} color="#E4405F" />
                <View style={styles.infoCardContent}>
                  <Text style={styles.infoCardTitle}>Instagram</Text>
                  <Text style={styles.infoCardSubtitle}>{empresa.instagram}</Text>
                </View>
                <Ionicons name="open-outline" size={20} color="#999" />
              </TouchableOpacity>
            )}

            {empresa.facebook && (
              <TouchableOpacity style={styles.infoCard} onPress={() => Linking.openURL(empresa.facebook)}>
                <Ionicons name="logo-facebook" size={24} color="#1877F2" />
                <View style={styles.infoCardContent}>
                  <Text style={styles.infoCardTitle}>Facebook</Text>
                  <Text style={styles.infoCardSubtitle}>{empresa.facebook}</Text>
                </View>
                <Ionicons name="open-outline" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#999",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#999",
    marginTop: 20,
  },
  coverImage: {
    width: "100%",
    height: 250,
    backgroundColor: "#F0F0F0",
  },
  infoSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  empresaNome: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  empresaUsername: {
    fontSize: 16,
    color: "#999",
    marginBottom: 12,
  },
  tipoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tipoText: {
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  descricaoText: {
    fontSize: 15,
    color: "#666",
    lineHeight: 22,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    gap: 12,
  },
  infoCardContent: {
    flex: 1,
  },
  infoCardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  infoCardSubtitle: {
    fontSize: 14,
    color: "#666",
  },
  contactButtons: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  whatsappButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#25D366",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  whatsappText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  phoneButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    gap: 8,
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  phoneText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
  },
});
