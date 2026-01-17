// Componente para exibir categoria atual e sugerida no perfil
// Adicionar este código no arquivo app/(tabs)/profile.tsx

import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface CategoriaSugestaoProps {
  categoriaAtual: string;
  categoriaSugerida: string | null;
  onAtualizarCategoria: () => void;
}

export function CategoriaSugestao({
  categoriaAtual,
  categoriaSugerida,
  onAtualizarCategoria,
}: CategoriaSugestaoProps) {
  const temSugestao = categoriaSugerida && categoriaSugerida !== categoriaAtual;

  return (
    <View style={styles.container}>
      {/* Categoria Atual */}
      <View style={styles.categoriaCard}>
        <View style={styles.categoriaHeader}>
          <Ionicons name="trophy" size={20} color="#7D3CFF" />
          <Text style={styles.categoriaLabel}>Categoria Atual</Text>
        </View>
        <Text style={styles.categoriaValor}>{categoriaAtual}</Text>
      </View>

      {/* Categoria Sugerida (se houver) */}
      {temSugestao && (
        <>
          <Ionicons name="arrow-forward" size={24} color="#10B981" style={styles.arrow} />
          
          <View style={[styles.categoriaCard, styles.categoriaSugeridaCard]}>
            <View style={styles.categoriaHeader}>
              <Ionicons name="trending-up" size={20} color="#10B981" />
              <Text style={[styles.categoriaLabel, styles.categoriaSugeridaLabel]}>
                Categoria Sugerida
              </Text>
            </View>
            <Text style={[styles.categoriaValor, styles.categoriaSugeridaValor]}>
              {categoriaSugerida}
            </Text>
            
            {/* Badge de destaque */}
            <View style={styles.badge}>
              <Ionicons name="star" size={14} color="#FFF" />
              <Text style={styles.badgeText}>Pronto para subir!</Text>
            </View>
          </View>

          {/* Botão para atualizar */}
          <TouchableOpacity
            style={styles.atualizarButton}
            onPress={onAtualizarCategoria}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.atualizarButtonText}>Atualizar Categoria</Text>
          </TouchableOpacity>

          {/* Explicação */}
          <View style={styles.explicacao}>
            <Ionicons name="information-circle" size={18} color="#6B7280" />
            <Text style={styles.explicacaoText}>
              Você venceu 10+ partidas de jogadores da categoria {categoriaSugerida}.
              Considere atualizar sua categoria!
            </Text>
          </View>
        </>
      )}

      {/* Se não tem sugestão, mostrar motivação */}
      {!temSugestao && (
        <View style={styles.motivacao}>
          <Ionicons name="fitness" size={20} color="#7D3CFF" />
          <Text style={styles.motivacaoText}>
            Continue jogando para desbloquear novas categorias!
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  categoriaCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  categoriaSugeridaCard: {
    backgroundColor: "#ECFDF5",
    borderColor: "#10B981",
    marginTop: 12,
  },
  categoriaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  categoriaLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
  },
  categoriaSugeridaLabel: {
    color: "#10B981",
  },
  categoriaValor: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  categoriaSugeridaValor: {
    color: "#10B981",
  },
  arrow: {
    alignSelf: "center",
    marginVertical: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#10B981",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
    marginTop: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
  atualizarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10B981",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 16,
  },
  atualizarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  explicacao: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 16,
    padding: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
  },
  explicacaoText: {
    flex: 1,
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
  motivacao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    padding: 12,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
  },
  motivacaoText: {
    flex: 1,
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
});

// ============================================
// COMO USAR NO PERFIL
// ============================================
/*

1. Importar o componente:
import { CategoriaSugestao } from "../components/CategoriaSugestao";

2. Buscar dados do perfil (adicionar categoria_sugerida):
const { data: profile } = await supabase
  .from("profiles")
  .select("*, categoria_sugerida")
  .eq("id", user.id)
  .single();

3. Criar função para atualizar categoria:
async function handleAtualizarCategoria() {
  Alert.alert(
    "Atualizar Categoria",
    `Deseja atualizar sua categoria de ${profile.categoria} para ${profile.categoria_sugerida}?`,
    [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Atualizar",
        onPress: async () => {
          const { error } = await supabase
            .from("profiles")
            .update({ 
              categoria: profile.categoria_sugerida,
              categoria_sugerida: null 
            })
            .eq("id", user.id);

          if (!error) {
            Alert.alert("Sucesso!", "Categoria atualizada!");
            // Recarregar perfil
          }
        },
      },
    ]
  );
}

4. Adicionar no JSX (dentro do ScrollView):
<CategoriaSugestao
  categoriaAtual={profile.categoria}
  categoriaSugerida={profile.categoria_sugerida}
  onAtualizarCategoria={handleAtualizarCategoria}
/>

*/
