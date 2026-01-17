import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function SobreScreen() {
  const appVersion = "1.0.0";
  const buildNumber = "40";

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sobre o App</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Logo */}
        <Image source={require("../assets/logo.png")} style={styles.logo} resizeMode="contain" />

        <Text style={styles.appName}>Easy Tennis</Text>
        <Text style={styles.tagline}>Conectando tenistas, elevando o jogo! 🎾</Text>

        {/* Versão */}
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Versão {appVersion}</Text>
          <Text style={styles.buildText}>Build {buildNumber}</Text>
        </View>

        {/* Descrição */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>O que é o Easy Tennis?</Text>
          <Text style={styles.sectionText}>
            O Easy Tennis é a plataforma completa para tenistas de todos os níveis. Conecte-se com
            outros jogadores, marque amistosos, participe de torneios, acompanhe seu ranking ELO e
            muito mais!
          </Text>
        </View>

        {/* Recursos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Principais Recursos</Text>
          <View style={styles.featureItem}>
            <Ionicons name="trophy" size={20} color="#6D4AFF" />
            <Text style={styles.featureText}>Sistema de ranking ELO</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="tennisball" size={20} color="#6D4AFF" />
            <Text style={styles.featureText}>Marque amistosos com outros jogadores</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="calendar" size={20} color="#6D4AFF" />
            <Text style={styles.featureText}>Participe de torneios</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="people" size={20} color="#6D4AFF" />
            <Text style={styles.featureText}>Encontre academias e professores</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="stats-chart" size={20} color="#6D4AFF" />
            <Text style={styles.featureText}>Acompanhe suas estatísticas</Text>
          </View>
        </View>

        {/* Contato */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Suporte e Contato</Text>
          <TouchableOpacity
            style={styles.contactItem}
            onPress={() => Linking.openURL("mailto:contato@easytennis.com.br")}
          >
            <Ionicons name="mail" size={20} color="#6D4AFF" />
            <Text style={styles.contactText}>contato@easytennis.com.br</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.contactItem}
            onPress={() => Linking.openURL("https://instagram.com/easytennisapp")}
          >
            <Ionicons name="logo-instagram" size={20} color="#6D4AFF" />
            <Text style={styles.contactText}>@easytennisapp</Text>
          </TouchableOpacity>
        </View>

        {/* Links Legais */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <TouchableOpacity
            style={styles.legalItem}
            onPress={() => router.push("/legal/termos-de-uso")}
          >
            <Text style={styles.legalText}>Termos de Uso</Text>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.legalItem}
            onPress={() => router.push("/legal/politica-privacidade")}
          >
            <Text style={styles.legalText}>Política de Privacidade</Text>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Créditos */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Desenvolvido com ❤️ para a comunidade de tênis</Text>
          <Text style={styles.footerText}>© 2025 Easy Tennis Tecnologia Ltda.</Text>
        </View>

        <View style={{ height: 40 }} />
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
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 50,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    alignItems: "center",
  },
  logo: {
    width: 200,
    height: 80,
    marginBottom: 16,
  },
  appName: {
    fontSize: 28,
    fontWeight: "800",
    color: "#333",
    marginBottom: 8,
  },
  tagline: {
    fontSize: 16,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
  },
  versionContainer: {
    backgroundColor: "#F5F5F5",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    marginBottom: 32,
  },
  versionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
  },
  buildText: {
    fontSize: 12,
    color: "#999",
    textAlign: "center",
    marginTop: 4,
  },
  section: {
    width: "100%",
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  sectionText: {
    fontSize: 15,
    color: "#666",
    lineHeight: 24,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  featureText: {
    fontSize: 15,
    color: "#666",
    marginLeft: 12,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "#F8F8F8",
    padding: 16,
    borderRadius: 12,
  },
  contactText: {
    fontSize: 15,
    color: "#333",
    marginLeft: 12,
    fontWeight: "500",
  },
  legalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  legalText: {
    fontSize: 15,
    color: "#333",
  },
  footer: {
    marginTop: 32,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: "#999",
    textAlign: "center",
    marginBottom: 8,
  },
});
