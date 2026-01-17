// app/upgrade-premium.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import BottomTabBar from '@/components/BottomTabBar';

interface Plano {
  id: string;
  nome: string;
  preco: number;
  periodo: string;
  economia?: string;
  popular?: boolean;
}

const PLANOS: Plano[] = [
  {
    id: "mensal",
    nome: "Mensal",
    preco: 49.9,
    periodo: "mês",
  },
  {
    id: "trimestral",
    nome: "Trimestral",
    preco: 39.9,
    periodo: "mês",
    economia: "Economize 20%",
    popular: true,
  },
  {
    id: "anual",
    nome: "Anual",
    preco: 29.9,
    periodo: "mês",
    economia: "Economize 40%",
  },
];

const BENEFICIOS = [
  {
    icon: "stats-chart",
    titulo: "Rankings Ilimitados",
    descricao: "Crie quantos rankings quiser para sua academia",
  },
  {
    icon: "trophy",
    titulo: "Torneios Ilimitados",
    descricao: "Organize torneios sem limite de quantidade",
  },
  {
    icon: "pricetag",
    titulo: "Promoções Ilimitadas",
    descricao: "Divulgue suas ofertas sem restrições",
  },
  {
    icon: "images",
    titulo: "Galeria Expandida",
    descricao: "Até 50 fotos na galeria da sua academia",
  },
  {
    icon: "bar-chart",
    titulo: "Estatísticas Avançadas",
    descricao: "Análises detalhadas de desempenho e engajamento",
  },
  {
    icon: "megaphone",
    titulo: "Anúncios Destacados",
    descricao: "Apareça no topo das buscas e listagens",
  },
  {
    icon: "ribbon",
    titulo: "Badge Premium",
    descricao: "Selo de verificação no seu perfil",
  },
  {
    icon: "headset",
    titulo: "Suporte Prioritário",
    descricao: "Atendimento rápido e personalizado",
  },
];

export default function UpgradePremiumScreen() {
  const router = useRouter();
  const [planoSelecionado, setPlanoSelecionado] = useState("trimestral");

  function selecionarPlano(planoId: string) {
    setPlanoSelecionado(planoId);
  }

  function calcularTotal(plano: Plano): number {
    switch (plano.id) {
      case "mensal":
        return plano.preco;
      case "trimestral":
        return plano.preco * 3;
      case "anual":
        return plano.preco * 12;
      default:
        return plano.preco;
    }
  }

  function irParaPagamento() {
    const plano = PLANOS.find((p) => p.id === planoSelecionado);
    if (!plano) return;

    // TODO: Integrar com gateway de pagamento (Stripe, PagSeguro, etc)
    Alert.alert(
      "Em breve!",
      "A integração com pagamento está em desenvolvimento. Em breve você poderá assinar o plano Premium!",
      [{ text: "OK" }]
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Upgrade Premium" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name="rocket" size={48} color="#7D3CFF" />
          </View>
          <Text style={styles.heroTitle}>Desbloqueie Todo o Potencial</Text>
          <Text style={styles.heroSubtitle}>
            Leve sua academia para o próximo nível com recursos exclusivos
          </Text>
        </View>

        {/* Planos */}
        <View style={styles.planosSection}>
          <Text style={styles.sectionTitle}>Escolha seu plano</Text>

          {PLANOS.map((plano) => (
            <TouchableOpacity
              key={plano.id}
              style={[
                styles.planoCard,
                planoSelecionado === plano.id && styles.planoCardSelecionado,
                plano.popular && styles.planoCardPopular,
              ]}
              onPress={() => selecionarPlano(plano.id)}
            >
              {plano.popular && (
                <View style={styles.popularBadge}>
                  <Text style={styles.popularText}>MAIS POPULAR</Text>
                </View>
              )}

              <View style={styles.planoHeader}>
                <View style={styles.radioButton}>
                  {planoSelecionado === plano.id && (
                    <View style={styles.radioButtonInner} />
                  )}
                </View>

                <View style={styles.planoInfo}>
                  <Text style={styles.planoNome}>{plano.nome}</Text>
                  {plano.economia && (
                    <Text style={styles.planoEconomia}>{plano.economia}</Text>
                  )}
                </View>

                <View style={styles.planoPreco}>
                  <Text style={styles.precoValor}>
                    R$ {plano.preco.toFixed(2)}
                  </Text>
                  <Text style={styles.precoPeriodo}>/{plano.periodo}</Text>
                </View>
              </View>

              <View style={styles.planoTotal}>
                <Text style={styles.totalLabel}>Total:</Text>
                <Text style={styles.totalValor}>
                  R$ {calcularTotal(plano).toFixed(2)}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Benefícios */}
        <View style={styles.beneficiosSection}>
          <Text style={styles.sectionTitle}>O que está incluído</Text>

          <View style={styles.beneficiosList}>
            {BENEFICIOS.map((beneficio, index) => (
              <View key={index} style={styles.beneficioItem}>
                <View style={styles.beneficioIcon}>
                  <Ionicons
                    name={beneficio.icon as any}
                    size={24}
                    color="#7D3CFF"
                  />
                </View>
                <View style={styles.beneficioTexto}>
                  <Text style={styles.beneficioTitulo}>
                    {beneficio.titulo}
                  </Text>
                  <Text style={styles.beneficioDescricao}>
                    {beneficio.descricao}
                  </Text>
                </View>
                <Ionicons name="checkmark-circle" size={24} color="#27C46E" />
              </View>
            ))}
          </View>
        </View>

        {/* Garantia */}
        <View style={styles.garantiaSection}>
          <Ionicons name="shield-checkmark" size={32} color="#27C46E" />
          <Text style={styles.garantiaTitulo}>Garantia de 7 dias</Text>
          <Text style={styles.garantiaTexto}>
            Não gostou? Devolvemos 100% do seu dinheiro, sem perguntas.
          </Text>
        </View>

        {/* FAQ */}
        <View style={styles.faqSection}>
          <Text style={styles.sectionTitle}>Perguntas Frequentes</Text>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>
              Posso cancelar a qualquer momento?
            </Text>
            <Text style={styles.faqResposta}>
              Sim! Você pode cancelar sua assinatura a qualquer momento, sem
              multas ou taxas.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>
              O que acontece quando eu cancelo?
            </Text>
            <Text style={styles.faqResposta}>
              Você continua tendo acesso aos recursos Premium até o final do
              período pago.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>Posso mudar de plano depois?</Text>
            <Text style={styles.faqResposta}>
              Sim! Você pode fazer upgrade ou downgrade do seu plano a qualquer
              momento.
            </Text>
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Footer fixo */}
      <View style={styles.footer}>
        <View style={styles.footerInfo}>
          <Text style={styles.footerPreco}>
            R${" "}
            {PLANOS.find((p) => p.id === planoSelecionado)?.preco.toFixed(2)}
            /mês
          </Text>
          <Text style={styles.footerDescricao}>
            {planoSelecionado === "mensal" && "Cobrança mensal"}
            {planoSelecionado === "trimestral" && "Cobrança trimestral"}
            {planoSelecionado === "anual" && "Cobrança anual"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.assinarButton}
          onPress={irParaPagamento}
        >
          <Text style={styles.assinarButtonText}>Assinar Agora</Text>
          <Ionicons name="arrow-forward" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    flex: 1,
  },
  heroSection: {
    backgroundColor: "#FFF",
    padding: 32,
    alignItems: "center",
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#F5F3FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
  planosSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  planoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    position: "relative",
  },
  planoCardSelecionado: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  planoCardPopular: {
    borderColor: "#FFB800",
  },
  popularBadge: {
    position: "absolute",
    top: -10,
    right: 16,
    backgroundColor: "#FFB800",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  popularText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  planoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  radioButtonInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#7D3CFF",
  },
  planoInfo: {
    flex: 1,
  },
  planoNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  planoEconomia: {
    fontSize: 12,
    color: "#27C46E",
    fontWeight: "600",
    marginTop: 2,
  },
  planoPreco: {
    alignItems: "flex-end",
  },
  precoValor: {
    fontSize: 24,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  precoPeriodo: {
    fontSize: 14,
    color: "#6B7280",
  },
  planoTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  totalLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  totalValor: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  beneficiosSection: {
    padding: 16,
  },
  beneficiosList: {
    gap: 16,
  },
  beneficioItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
  },
  beneficioIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F5F3FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  beneficioTexto: {
    flex: 1,
  },
  beneficioTitulo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  beneficioDescricao: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
  garantiaSection: {
    backgroundColor: "#F0FDF4",
    margin: 16,
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#27C46E",
  },
  garantiaTitulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 12,
    marginBottom: 8,
  },
  garantiaTexto: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  faqSection: {
    padding: 16,
  },
  faqItem: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  faqPergunta: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  faqResposta: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  footerInfo: {
    flex: 1,
  },
  footerPreco: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  footerDescricao: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  assinarButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#7D3CFF",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  assinarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
});
