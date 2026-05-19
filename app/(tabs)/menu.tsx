// app/(tabs)/menu.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
} from "react-native";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import DrawerMenu from "../../components/DrawerMenu";
import { usePlano } from "../../hooks/usePlano";
import { useDrawer } from "../../context/DrawerContext";

const MENU_ITEMS = [
  {
    id: "partidas",
    titulo: "Partidas",
    subtitulo: "Feed de resultados",
    icone: "stats-chart-outline",
    route: "/feed-partidas",
    premiumOnly: false,
  },
  {
    id: "lojas",
    titulo: "Lojas",
    subtitulo: "Artigos e equipamentos",
    icone: "storefront-outline",
    route: "/lojas",
    premiumOnly: true,
    beneficio: "Acesse lojas parceiras e ganhe descontos exclusivos",
  },
  {
    id: "professores",
    titulo: "Professores",
    subtitulo: "Aulas e treinamentos",
    icone: "tennisball-outline",
    route: "/professores",
    premiumOnly: true,
    beneficio: "Encontre professores qualificados e agende aulas",
  },
  {
    id: "academias",
    titulo: "Academias",
    subtitulo: "Locais para treinar",
    icone: "business-outline",
    route: "/academias",
    premiumOnly: true,
    beneficio: "Descubra academias próximas e reserve quadras",
  },
  {
    id: "rankings",
    titulo: "Rankings",
    subtitulo: "Posições e pontuação",
    icone: "podium-outline",
    route: "/rankings",
    premiumOnly: false,
  },
  {
    id: "torneios",
    titulo: "Torneios",
    subtitulo: "Competições disponíveis",
    icone: "trophy-outline",
    route: "/torneios",
    premiumOnly: false,
  },
  {
    id: "noticias",
    titulo: "Notícias",
    subtitulo: "Atualizações do esporte",
    icone: "newspaper-outline",
    route: "/noticias",
    premiumOnly: false,
  },
  {
    id: "servicos",
    titulo: "Serviços",
    subtitulo: "Encontre profissionais da saúde",
    icone: "fitness-outline",
    route: "/servicos",
    premiumOnly: true,
    beneficio: "Acesse serviços especializados para seu equipamento",
  },
];

export default function MenuScreen() {
  const router = useRouter();
  const { isPremium, loading } = usePlano();  // ✅ NOVO: Pegar o loading
  const { drawerVisible, closeDrawer } = useDrawer();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<any>(null);

  function handleMenuPress(item: any) {
    if (item.premiumOnly && !isPremium) {
      setSelectedFeature(item);
      setShowUpgradeModal(true);
      return;
    }

    if (item.route) {
      router.push(item.route as any);
    }
  }

  return (
    <View style={styles.container}>
      {/* Grid de cards */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.grid}>
          {MENU_ITEMS.map((item) => {
            // ✅ CORRIGIDO: Só mostrar cadeado se NÃO estiver carregando
            const isLocked = item.premiumOnly && !isPremium && !loading;
            const isPartidas = item.id === "partidas";

            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.card,
                  isLocked && styles.cardLocked,
                  isPartidas && styles.cardDestaque,
                ]}
                onPress={() => handleMenuPress(item)}
                activeOpacity={0.7}
              >
                <View style={styles.iconContainer}>
                  <Ionicons
                    name={item.icone as any}
                    size={48}
                    color={
                      isLocked ? "#CCC" : isPartidas ? "#FFF" : "#6D4AFF"
                    }
                  />
                  {isLocked && (
                    <View style={styles.lockBadge}>
                      <Ionicons name="lock-closed" size={14} color="#FFF" />
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.cardTitle,
                    isLocked && styles.cardTitleLocked,
                    isPartidas && styles.cardTitleDestaque,
                  ]}
                >
                  {item.titulo}
                </Text>
                <Text
                  style={[
                    styles.cardSubtitle,
                    isLocked && styles.cardSubtitleLocked,
                    isPartidas && styles.cardSubtitleDestaque,
                  ]}
                >
                  {item.subtitulo}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Modal do Drawer */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="slide"
        onRequestClose={closeDrawer}
      >
        <View style={styles.drawerOverlay}>
          <DrawerMenu onClose={closeDrawer} />
          <TouchableOpacity
            style={styles.drawerBackdrop}
            onPress={closeDrawer}
          />
        </View>
      </Modal>

      {/* Modal de Upgrade */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature={selectedFeature?.titulo}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  scrollContent: {
    padding: 16,
    paddingTop: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardDestaque: {
    backgroundColor: "#6D4AFF",
    shadowColor: "#6D4AFF",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  iconContainer: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
    textAlign: "center",
  },
  cardTitleDestaque: {
    color: "#FFF",
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
  },
  cardSubtitleDestaque: {
    color: "#E0D7FF",
  },
  cardLocked: {
    opacity: 0.6,
  },
  lockBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#FFD700",
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitleLocked: {
    color: "#9CA3AF",
  },
  cardSubtitleLocked: {
    color: "#D1D5DB",
  },
  // Drawer styles
  drawerOverlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-start",
  },
  drawerBackdrop: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
