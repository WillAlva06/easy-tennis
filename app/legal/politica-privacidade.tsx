import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function PoliticaPrivacidadeScreen() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Política de Privacidade</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.lastUpdate}>Última atualização: Janeiro de 2025</Text>

        <Text style={styles.paragraph}>
          A sua privacidade é importante para nós. Esta Política de Privacidade descreve como o
          +Tennis coleta, usa, armazena e protege suas informações pessoais de acordo com a
          Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018).
        </Text>

        <Text style={styles.sectionTitle}>1. Informações que Coletamos</Text>
        <Text style={styles.paragraph}>
          Coletamos as seguintes informações quando você utiliza o +Tennis:
        </Text>
        <Text style={styles.listItem}>• Nome completo</Text>
        <Text style={styles.listItem}>• Endereço de e-mail</Text>
        <Text style={styles.listItem}>• Cidade e estado</Text>
        <Text style={styles.listItem}>• Telefone (opcional)</Text>
        <Text style={styles.listItem}>• Foto de perfil (opcional)</Text>
        <Text style={styles.listItem}>• Dados de desempenho em partidas (ELO, vitórias, derrotas)</Text>
        <Text style={styles.listItem}>• Histórico de partidas e torneios</Text>

        <Text style={styles.sectionTitle}>2. Como Usamos Suas Informações</Text>
        <Text style={styles.paragraph}>
          Utilizamos suas informações para:
        </Text>
        <Text style={styles.listItem}>• Criar e gerenciar sua conta no aplicativo</Text>
        <Text style={styles.listItem}>• Calcular e exibir seu ranking ELO</Text>
        <Text style={styles.listItem}>• Organizar partidas e torneios</Text>
        <Text style={styles.listItem}>• Enviar notificações sobre partidas, torneios e atualizações</Text>
        <Text style={styles.listItem}>• Melhorar a experiência do usuário</Text>
        <Text style={styles.listItem}>• Cumprir obrigações legais</Text>

        <Text style={styles.sectionTitle}>3. Compartilhamento de Dados</Text>
        <Text style={styles.paragraph}>
          Não vendemos, alugamos ou compartilhamos suas informações pessoais com terceiros para
          fins de marketing. Seus dados podem ser compartilhados apenas nas seguintes situações:
        </Text>
        <Text style={styles.listItem}>
          • Com outros jogadores: Nome, cidade e estatísticas de jogo são visíveis para outros
          usuários do aplicativo
        </Text>
        <Text style={styles.listItem}>
          • Com organizadores de torneios: Quando você se inscreve em um torneio
        </Text>
        <Text style={styles.listItem}>
          • Por exigência legal: Quando necessário para cumprir leis ou regulamentações
        </Text>

        <Text style={styles.sectionTitle}>4. Armazenamento e Segurança</Text>
        <Text style={styles.paragraph}>
          Seus dados são armazenados em servidores seguros (Supabase) com criptografia e medidas
          de segurança adequadas. Mantemos suas informações apenas pelo tempo necessário para os
          fins descritos nesta política.
        </Text>

        <Text style={styles.sectionTitle}>5. Seus Direitos (LGPD)</Text>
        <Text style={styles.paragraph}>
          De acordo com a LGPD, você tem os seguintes direitos:
        </Text>
        <Text style={styles.listItem}>• Acessar seus dados pessoais</Text>
        <Text style={styles.listItem}>• Corrigir dados incompletos ou desatualizados</Text>
        <Text style={styles.listItem}>• Solicitar a exclusão de seus dados</Text>
        <Text style={styles.listItem}>• Revogar o consentimento para uso de dados</Text>
        <Text style={styles.listItem}>• Solicitar a portabilidade de seus dados</Text>

        <Text style={styles.paragraph}>
          Para exercer qualquer um desses direitos, entre em contato conosco através do e-mail:
          <Text style={styles.email}> contato@easytennis.com.br</Text>
        </Text>

        <Text style={styles.sectionTitle}>6. Cookies e Tecnologias Similares</Text>
        <Text style={styles.paragraph}>
          O +Tennis pode utilizar cookies e tecnologias similares para melhorar a experiência
          do usuário, analisar o uso do aplicativo e personalizar conteúdo.
        </Text>

        <Text style={styles.sectionTitle}>7. Alterações nesta Política</Text>
        <Text style={styles.paragraph}>
          Podemos atualizar esta Política de Privacidade periodicamente. Notificaremos você sobre
          mudanças significativas através do aplicativo ou por e-mail.
        </Text>

        <Text style={styles.sectionTitle}>8. Contato</Text>
        <Text style={styles.paragraph}>
          Se você tiver dúvidas sobre esta Política de Privacidade, entre em contato:
        </Text>
        <Text style={styles.listItem}>
          • E-mail: <Text style={styles.email}>contato@easytennis.com.br</Text>
        </Text>
        <Text style={styles.listItem}>• Responsável: +Tennis Tecnologia Ltda.</Text>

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
  },
  lastUpdate: {
    fontSize: 12,
    color: "#999",
    marginBottom: 16,
    fontStyle: "italic",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginTop: 24,
    marginBottom: 12,
  },
  paragraph: {
    fontSize: 15,
    color: "#666",
    lineHeight: 24,
    marginBottom: 12,
  },
  listItem: {
    fontSize: 15,
    color: "#666",
    lineHeight: 24,
    marginBottom: 8,
    paddingLeft: 8,
  },
  email: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
