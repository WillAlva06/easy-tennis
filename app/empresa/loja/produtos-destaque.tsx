// app/empresa/loja/produtos-destaque.tsx
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Produto {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number | null;
  imagem_url: string | null;
  ordem: number;
  ativo: boolean;
}

export default function ProdutosDestaqueScreen() {
  const router = useRouter();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Produto | null>(null);
  
  // Form fields
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [imagem, setImagem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadProdutos();
  }, []);

  async function loadProdutos() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      const { data, error } = await supabase
        .from("produtos_destaque")
        .select("*")
        .eq("loja_id", user.id)
        .order("ordem", { ascending: true });

      if (error) throw error;

      setProdutos(data || []);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os produtos");
    } finally {
      setLoading(false);
    }
  }

  async function escolherImagem() {
    // Verificar se é Premium
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_type')
      .eq('id', user.id)
      .single();

    const isPremium = profile?.plan_type === 'premium';

    if (!isPremium) {
      Alert.alert(
        "Recurso Premium",
        "Upload de fotos de produtos está disponível apenas no plano Premium."
      );
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== "granted") {
      Alert.alert("Permissão Negada", "Precisamos de acesso à galeria");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImagem(result.assets[0].uri);
    }
  }

  async function uploadImagem(uri: string): Promise<string | null> {
    try {
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();

      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const fileName = `produto_${timestamp}_${randomStr}.jpg`;

      const { data, error } = await supabase.storage
        .from("produtos")
        .upload(fileName, arrayBuffer, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("produtos")
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      throw error;
    }
  }

  async function handleSave() {
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome do produto");
      return;
    }

    // Verificar plano e limite
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_type')
      .eq('id', user.id)
      .single();

    const isPremium = profile?.plan_type === 'premium';
    const maxProdutos = isPremium ? 10 : 2;

    if (produtos.length >= maxProdutos && !editingProduct) {
      Alert.alert(
        "Limite Atingido",
        isPremium 
          ? "Você pode ter no máximo 10 produtos em destaque"
          : "Plano Free permite apenas 2 produtos. Assine Premium para até 10 produtos!"
      );
      return;
    }

    setUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let imagemUrl = editingProduct?.imagem_url || null;

      // Upload de nova imagem se houver
      if (imagem && imagem !== editingProduct?.imagem_url) {
        imagemUrl = await uploadImagem(imagem);
      }

      const produtoData = {
        loja_id: user.id,
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        preco: preco ? parseFloat(preco) : null,
        imagem_url: imagemUrl,
        ordem: editingProduct?.ordem || produtos.length,
        ativo: true,
      };

      if (editingProduct) {
        // Atualizar
        const { error } = await supabase
          .from("produtos_destaque")
          .update(produtoData)
          .eq("id", editingProduct.id);

        if (error) throw error;
      } else {
        // Criar
        const { error } = await supabase
          .from("produtos_destaque")
          .insert(produtoData);

        if (error) throw error;
      }

      Alert.alert("Sucesso", editingProduct ? "Produto atualizado!" : "Produto adicionado!");
      setShowModal(false);
      resetForm();
      loadProdutos();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível salvar o produto");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    Alert.alert(
      "Confirmar",
      "Tem certeza que deseja remover este produto?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("produtos_destaque")
                .delete()
                .eq("id", id);

              if (error) throw error;

              Alert.alert("Sucesso", "Produto removido!");
              loadProdutos();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível remover o produto");
            }
          },
        },
      ]
    );
  }

  async function toggleAtivo(id: string, ativo: boolean) {
    try {
      const { error } = await supabase
        .from("produtos_destaque")
        .update({ ativo: !ativo })
        .eq("id", id);

      if (error) throw error;

      loadProdutos();
    } catch (error) {
    }
  }

  function openEditModal(produto: Produto) {
    setEditingProduct(produto);
    setNome(produto.nome);
    setDescricao(produto.descricao || "");
    setPreco(produto.preco ? produto.preco.toString() : "");
    setImagem(produto.imagem_url);
    setShowModal(true);
  }

  function resetForm() {
    setEditingProduct(null);
    setNome("");
    setDescricao("");
    setPreco("");
    setImagem(null);
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Produtos em Destaque" showBack />

      <View style={styles.header}>
        <Text style={styles.headerText}>
          {produtos.length}/10 produtos cadastrados
        </Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setShowModal(true);
          }}
          disabled={produtos.length >= 10}
        >
          <Ionicons name="add" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>Adicionar</Text>
        </TouchableOpacity>
      </View>

      {produtos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cube-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhum produto cadastrado</Text>
          <Text style={styles.emptySubtext}>
            Adicione produtos para destacar na sua loja
          </Text>
        </View>
      ) : (
        <FlatList
          data={produtos}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.produtoCard}>
              <View style={styles.produtoContent}>
                {item.imagem_url ? (
                  <Image source={{ uri: item.imagem_url }} style={styles.produtoImagem} />
                ) : (
                  <View style={styles.produtoImagemPlaceholder}>
                    <Ionicons name="image-outline" size={40} color="#9CA3AF" />
                  </View>
                )}

                <View style={styles.produtoInfo}>
                  <Text style={styles.produtoNome}>{item.nome}</Text>
                  {item.descricao && (
                    <Text style={styles.produtoDescricao} numberOfLines={2}>
                      {item.descricao}
                    </Text>
                  )}
                  {item.preco && (
                    <Text style={styles.produtoPreco}>
                      R$ {item.preco.toFixed(2).replace(".", ",")}
                    </Text>
                  )}
                  <View style={styles.produtoStatus}>
                    <View style={[styles.statusBadge, item.ativo && styles.statusBadgeAtivo]}>
                      <Text style={[styles.statusText, item.ativo && styles.statusTextAtivo]}>
                        {item.ativo ? "Ativo" : "Inativo"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.produtoActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => toggleAtivo(item.id, item.ativo)}
                >
                  <Ionicons
                    name={item.ativo ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#6B7280"
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => openEditModal(item)}
                >
                  <Ionicons name="create-outline" size={20} color="#6D4AFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => handleDelete(item.id)}
                >
                  <Ionicons name="trash-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* Modal de Adicionar/Editar */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingProduct ? "Editar Produto" : "Novo Produto"}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Imagem */}
              <TouchableOpacity style={styles.imagePicker} onPress={escolherImagem}>
                {imagem ? (
                  <Image source={{ uri: imagem }} style={styles.imagePreview} />
                ) : (
                  <View style={styles.imagePickerPlaceholder}>
                    <Ionicons name="camera" size={40} color="#9CA3AF" />
                    <Text style={styles.imagePickerText}>Adicionar Foto</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Nome */}
              <Text style={styles.label}>Nome do Produto *</Text>
              <TextInput
                style={styles.input}
                value={nome}
                onChangeText={setNome}
                placeholder="Ex: Raquete Wilson Pro Staff"
                maxLength={100}
              />

              {/* Descrição */}
              <Text style={styles.label}>Descrição</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={descricao}
                onChangeText={setDescricao}
                placeholder="Descrição do produto..."
                multiline
                numberOfLines={4}
                maxLength={500}
              />

              {/* Preço */}
              <Text style={styles.label}>Preço (opcional)</Text>
              <TextInput
                style={styles.input}
                value={preco}
                onChangeText={setPreco}
                placeholder="0,00"
                keyboardType="decimal-pad"
              />

              <TouchableOpacity
                style={[styles.saveButton, uploading && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editingProduct ? "Salvar Alterações" : "Adicionar Produto"}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "600",
  },
  list: {
    padding: 16,
    gap: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#9CA3AF",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
  },
  produtoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  produtoContent: {
    flexDirection: "row",
    marginBottom: 12,
  },
  produtoImagem: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 12,
  },
  produtoImagemPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  produtoInfo: {
    flex: 1,
  },
  produtoNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  produtoDescricao: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 6,
  },
  produtoPreco: {
    fontSize: 18,
    fontWeight: "700",
    color: "#10B981",
    marginBottom: 8,
  },
  produtoStatus: {
    flexDirection: "row",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
  },
  statusBadgeAtivo: {
    backgroundColor: "#D1FAE5",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  statusTextAtivo: {
    color: "#10B981",
  },
  produtoActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 12,
  },
  actionButton: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
  },
  imagePicker: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 20,
  },
  imagePreview: {
    width: "100%",
    height: "100%",
  },
  imagePickerPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  imagePickerText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: "#1F2937",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
