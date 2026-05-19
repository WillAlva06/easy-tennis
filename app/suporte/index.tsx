// app/suporte/index.tsx
import { Ionicons } from "@expo/vector-icons";
import { Linking } from "react-native";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "@/components/AppHeader";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export default function SupportPage() {
  const insets = useSafeAreaInsets();
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);

  const faqItems: FAQItem[] = [
    {
      id: "1",
      question: "Como faço para resetar minha senha?",
      answer:
        "Você pode resetar sua senha clicando em 'Esqueci minha senha' na tela de login. Um email será enviado com instruções.",
    },
    {
      id: "2",
      question: "Como funciona o sistema de ELO?",
      answer:
        "O ELO é um sistema de classificação que muda com base nos resultados de suas partidas. Vitórias contra jogadores mais fortes aumentam mais seu ELO.",
    },
    {
      id: "3",
      question: "Posso cancelar minha assinatura a qualquer momento?",
      answer:
        "Sim, você pode cancelar sua assinatura Premium a qualquer momento. O acesso será mantido até a data de expiração.",
    },
    {
      id: "4",
      question: "Como reportar um problema técnico?",
      answer:
        "Use o formulário de contato nesta página ou envie um email para support@maistennis.com com detalhes do problema.",
    },
    {
      id: "5",
      question: "Meus dados estão seguros?",
      answer:
        "Sim, usamos criptografia de ponta a ponta e seguimos as melhores práticas de segurança de dados.",
    },
  ];

  const contactMethods = [
    {
      id: "email",
      title: "Email",
      description: "support@maistennis.com",
      icon: "mail",
      action: () => {
        Linking.openURL("mailto:support@maistennis.com");
      },
    },
    {
      id: "whatsapp",
      title: "WhatsApp",
      description: "+55 (11) 98765-4321",
      icon: "logo-whatsapp",
      action: () => {
        Linking.openURL("https://wa.me/5511987654321");
      },
    },
    {
      id: "instagram",
      title: "Instagram",
      description: "@maistennis",
      icon: "logo-instagram",
      action: () => {
        Linking.openURL("https://instagram.com/maistennis");
      },
    },
  ];

  const toggleFAQ = (id: string) => {
    setExpandedFAQ(expandedFAQ === id ? null : id);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AppHeader title="Suporte" subtitle="Estamos aqui para ajudar" showBack={true} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* CANAIS DE CONTATO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Entre em Contato</Text>

          <View style={styles.contactGrid}>
            {contactMethods.map((method) => (
              <TouchableOpacity
                key={method.id}
                style={styles.contactCard}
                onPress={method.action}
                activeOpacity={0.7}
              >
                <View style={styles.contactIconWrapper}>
                  <Ionicons
                    name={method.icon as any}
                    size={24}
                    color="#6D4AFF"
                  />
                </View>
                <Text style={styles.contactTitle}>{method.title}</Text>
                <Text style={styles.contactDescription} numberOfLines={1}>
                  {method.description}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* FORMULÁRIO DE CONTATO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Enviar Mensagem</Text>

          <TouchableOpacity
            style={styles.contactFormButton}
            onPress={() => {
              Alert.alert(
                "Formulário de Contato",
                "Você será redirecionado para o formulário de contato",
                [
                  { text: "Cancelar", style: "cancel" },
                  {
                    text: "Continuar",
                    onPress: () => {
                      Alert.alert(
                        "Sucesso",
                        "Sua mensagem foi enviada. Responderemos em breve!"
                      );
                    },
                  },
                ]
              );
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="send" size={18} color="#FFF" />
            <Text style={styles.contactFormButtonText}>
              Abrir Formulário de Contato
            </Text>
          </TouchableOpacity>
        </View>

        {/* FAQ */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Perguntas Frequentes</Text>

          <View style={styles.faqList}>
            {faqItems.map((item) => (
              <View key={item.id} style={styles.faqItem}>
                <TouchableOpacity
                  style={styles.faqQuestion}
                  onPress={() => toggleFAQ(item.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.faqQuestionText}>{item.question}</Text>
                  <Ionicons
                    name={
                      expandedFAQ === item.id
                        ? "chevron-up"
                        : "chevron-down"
                    }
                    size={20}
                    color="#6D4AFF"
                  />
                </TouchableOpacity>

                {expandedFAQ === item.id && (
                  <View style={styles.faqAnswer}>
                    <Text style={styles.faqAnswerText}>{item.answer}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>

        {/* INFORMAÇÕES ÚTEIS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informações Úteis</Text>

          <View style={styles.infoList}>
            <View style={styles.infoItem}>
              <Ionicons name="time" size={18} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Horário de Atendimento</Text>
                <Text style={styles.infoDescription}>
                  Segunda a Sexta: 9h às 18h
                </Text>
              </View>
            </View>

            <View style={styles.infoItem}>
              <Ionicons name="globe" size={18} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Idioma</Text>
                <Text style={styles.infoDescription}>
                  Português (Brasil)
                </Text>
              </View>
            </View>

            <View style={styles.infoItem}>
              <Ionicons name="shield-checkmark" size={18} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Segurança</Text>
                <Text style={styles.infoDescription}>
                  Dados criptografados e protegidos
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.spacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  // ============ CONTACT GRID ============
  contactGrid: {
    gap: 12,
  },
  contactCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  contactIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  contactDescription: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  // ============ CONTACT FORM ============
  contactFormButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
    backgroundColor: "#6D4AFF",
    borderRadius: 10,
  },
  contactFormButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
  // ============ FAQ ============
  faqList: {
    gap: 10,
  },
  faqItem: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  faqQuestion: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  faqQuestionText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
  },
  faqAnswer: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },
  faqAnswerText: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
  },
  // ============ INFO LIST ============
  infoList: {
    gap: 12,
  },
  infoItem: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
  },
  infoDescription: {
    fontSize: 12,
    color: "#6B7280",
  },
  spacer: {
    height: 40,
  },
});
