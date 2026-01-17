import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function TermosDeUsoScreen() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Termos de Uso</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.lastUpdate}>Última atualização: Janeiro de 2025</Text>

        <Text style={styles.paragraph}>
          Bem-vindo ao +Tennis! Ao criar uma conta e utilizar nosso aplicativo, você concorda
          com os seguintes Termos de Uso. Leia atentamente antes de continuar.
        </Text>

        <Text style={styles.sectionTitle}>1. Aceitação dos Termos</Text>
        <Text style={styles.paragraph}>
          Ao acessar e usar o +Tennis, você aceita estar vinculado a estes Termos de Uso e à
          nossa Política de Privacidade. Se você não concordar com qualquer parte destes termos,
          não utilize o aplicativo.
        </Text>

        <Text style={styles.sectionTitle}>2. Descrição do Serviço</Text>
        <Text style={styles.paragraph}>
          O +Tennis é uma plataforma digital que conecta jogadores de tênis, permite o
          registro de partidas, cálculo de ranking ELO, organização de torneios e gestão de
          academias e clubes de tênis.
        </Text>

        <Text style={styles.sectionTitle}>3. Cadastro e Conta</Text>
        <Text style={styles.paragraph}>
          Para utilizar o +Tennis, você deve:
        </Text>
        <Text style={styles.listItem}>• Ter pelo menos 13 anos de idade</Text>
        <Text style={styles.listItem}>• Fornecer informações verdadeiras e atualizadas</Text>
        <Text style={styles.listItem}>• Manter a confidencialidade de sua senha</Text>
        <Text style={styles.listItem}>• Notificar-nos imediatamente sobre uso não autorizado de sua conta</Text>

        <Text style={styles.sectionTitle}>4. Uso Aceitável</Text>
        <Text style={styles.paragraph}>
          Você concorda em NÃO:
        </Text>
        <Text style={styles.listItem}>• Usar o aplicativo para fins ilegais ou não autorizados</Text>
        <Text style={styles.listItem}>• Publicar conteúdo ofensivo, difamatório ou inadequado</Text>
        <Text style={styles.listItem}>• Manipular resultados de partidas ou rankings</Text>
        <Text style={styles.listItem}>• Tentar acessar contas de outros usuários</Text>
        <Text style={styles.listItem}>• Interferir no funcionamento do aplicativo</Text>
        <Text style={styles.listItem}>• Usar bots ou automações não autorizadas</Text>

        <Text style={styles.sectionTitle}>5. Propriedade Intelectual</Text>
        <Text style={styles.paragraph}>
          Todo o conteúdo do +Tennis, incluindo design, logotipos, textos e código, é
          propriedade exclusiva do +Tennis e está protegido por leis de direitos autorais.
        </Text>

        <Text style={styles.sectionTitle}>6. Conteúdo do Usuário</Text>
        <Text style={styles.paragraph}>
          Ao publicar conteúdo no +Tennis (fotos, comentários, etc.), você:
        </Text>
        <Text style={styles.listItem}>• Garante que possui os direitos sobre o conteúdo</Text>
        <Text style={styles.listItem}>• Concede ao +Tennis uma licença para usar, exibir e distribuir esse conteúdo</Text>
        <Text style={styles.listItem}>• É responsável pelo conteúdo que publica</Text>

        <Text style={styles.sectionTitle}>7. Assinatura Premium</Text>
        <Text style={styles.paragraph}>
          O +Tennis oferece uma assinatura Premium com recursos adicionais. Os pagamentos são
          processados através de plataformas de terceiros (Google Play, App Store). Cancelamentos
          devem ser feitos diretamente nessas plataformas.
        </Text>

        <Text style={styles.sectionTitle}>8. Limitação de Responsabilidade</Text>
        <Text style={styles.paragraph}>
          O +Tennis não se responsabiliza por:
        </Text>
        <Text style={styles.listItem}>• Disputas entre jogadores</Text>
        <Text style={styles.listItem}>• Lesões ocorridas durante partidas</Text>
        <Text style={styles.listItem}>• Perda de dados devido a problemas técnicos</Text>
        <Text style={styles.listItem}>• Conteúdo publicado por terceiros</Text>

        <Text style={styles.sectionTitle}>9. Suspensão e Encerramento</Text>
        <Text style={styles.paragraph}>
          Reservamo-nos o direito de suspender ou encerrar sua conta a qualquer momento, sem aviso
          prévio, caso você viole estes Termos de Uso.
        </Text>

        <Text style={styles.sectionTitle}>10. Modificações nos Termos</Text>
        <Text style={styles.paragraph}>
          Podemos atualizar estes Termos de Uso periodicamente. Notificaremos você sobre mudanças
          significativas através do aplicativo ou por e-mail. O uso continuado do aplicativo após
          as alterações constitui aceitação dos novos termos.
        </Text>

        <Text style={styles.sectionTitle}>11. Lei Aplicável</Text>
        <Text style={styles.paragraph}>
          Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil. Qualquer
          disputa será resolvida nos tribunais brasileiros.
        </Text>

        <Text style={styles.sectionTitle}>12. Contato</Text>
        <Text style={styles.paragraph}>
          Se você tiver dúvidas sobre estes Termos de Uso, entre em contato:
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
