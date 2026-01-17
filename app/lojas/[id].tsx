// app/lojas/[id].tsx
// Página de Detalhes da Loja

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

interface Loja {
  id: string;
  nome: string;
  descricao: string | null;
  endereco: string | null;
  cidade: string;
  estado: string;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  horario_funcionamento: string | null;
  imagem_url: string | null;
  instagram: string | null;
  site_url: string | null;
}

interface Promocao {
  id: string;
  titulo: string;
  descricao: string | null;
  desconto_percentual: number;
  foto_url: string | null;
  validade: string | null;
}

interface Produto {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number | null;
  imagem_url: string | null;
}

interface Avaliacao {
  id: string;
  usuario_nome: string;
  nota: number;
  comentario: string | null;
  resposta: string | null;
  created_at: string;
}

export default function LojaDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loja, setLoja] = useState<Loja | null>(null);
  const [planType, setPlanType] = useState<string | null>(null);
  const [promocoes, setPromocoes] = useState<Promocao[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [avaliacaoMedia, setAvaliacaoMedia] = useState<number>(0);
  const [podeAvaliar, setPodeAvaliar] = useState(false);
  const [qrValidationId, setQrValidationId] = useState<string | null>(null);

  useEffect(() => {
    loadLojaDetalhes();
  }, [id]);

  async function loadLojaDetalhes() {
    try {
      setLoading(true);

      // Buscar dados da loja
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (profileError) throw profileError;

      setLoja({
        id: profileData.id,
        nome: profileData.name,
        descricao: profileData.descricao,
        endereco: profileData.endereco,
        cidade: profileData.city,
        estado: profileData.state,
        latitude: profileData.latitude,
        longitude: profileData.longitude,
        telefone: profileData.telefone,
        whatsapp: profileData.whatsapp,
        horario_funcionamento: profileData.horario_funcionamento,
        imagem_url: profileData.foto_url,
        instagram: profileData.instagram,
        site_url: profileData.site_url,
      });
      setPlanType(profileData.plan_type);

      // Buscar promoções ativas
      const { data: promocoesData, error: promocoesError } = await supabase
        .from("promocoes")
        .select("*")
        .eq("loja_id", id)
        .eq("ativa", true)
        .order("created_at", { ascending: false });

      if (!promocoesError && promocoesData) {
        setPromocoes(promocoesData);
      }

      // Buscar produtos em destaque
      const { data: produtosData, error: produtosError } = await supabase
        .from("produtos_destaque")
        .select("*")
        .eq("loja_id", id)
        .eq("ativo", true)
        .order("ordem", { ascending: true });

      if (!produtosError && produtosData) {
        setProdutos(produtosData);
      }

      // Buscar avaliações
      const { data: avaliacoesData, error: avaliacoesError } = await supabase
        .from("avaliacoes_lojas")
        .select(`
          *,
          usuario:profiles!avaliacoes_lojas_usuario_id_fkey(name)
        `)
        .eq("loja_id", id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (!avaliacoesError && avaliacoesData) {
        const avaliacoesFormatadas = avaliacoesData.map((av: any) => ({
          id: av.id,
          usuario_nome: av.usuario?.name || "Usuário",
          nota: av.nota,
          comentario: av.comentario,
          resposta: av.resposta,
          created_at: av.created_at,
        }));
        setAvaliacoes(avaliacoesFormatadas);

        // Calcular média
        if (avaliacoesFormatadas.length > 0) {
          const soma = avaliacoesFormatadas.reduce((acc: number, av: Avaliacao) => acc + av.nota, 0);
          setAvaliacaoMedia(soma / avaliacoesFormatadas.length);
        }
      }

      // Verificar se jogador pode avaliar esta loja
      await verificarSePodemAvaliar();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os detalhes da loja.");
    } finally {
      setLoading(false);
    }
  }

  async function verificarSePodemAvaliar() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Buscar QRs validados desta loja que ainda podem ser avaliados
      const { data: qrData, error: qrError } = await supabase
        .from('qr_validations')
        .select('id, validated_at')
        .eq('user_id', user.id)
        .eq('empresa_id', id)
        .gte('validated_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()) // Últimos 7 dias
        .order('validated_at', { ascending: false })
        .limit(1);

      if (qrError || !qrData || qrData.length === 0) {
        setPodeAvaliar(false);
        return;
      }

      const qrId = qrData[0].id;

      // Verificar se já avaliou este QR
      const { data: avaliacaoExistente } = await supabase
        .from('avaliacoes_lojas')
        .select('id')
        .eq('qr_validation_id', qrId)
        .single();

      if (avaliacaoExistente) {
        setPodeAvaliar(false);
        return;
      }

      // Verificar se é Premium usando função do banco
      const { data: podeAvaliarData } = await supabase.rpc('pode_avaliar_loja', {
        p_usuario_id: user.id,
        p_loja_id: id,
        p_qr_validation_id: qrId,
      });

      if (podeAvaliarData) {
        setPodeAvaliar(true);
        setQrValidationId(qrId);
      }
    } catch (error) {
    }
  }

  function openWhatsApp() {
    if (!loja?.whatsapp) return;
    const cleaned = loja.whatsapp.replace(/\D/g, "");
    const message = `Olá! Vi o perfil da ${loja.nome} no Easy Tennis e gostaria de mais informações sobre os produtos.`;
    const url = `https://wa.me/55${cleaned}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url);
  }

  function openMaps() {
    if (!loja?.latitude || !loja?.longitude) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${loja.latitude},${loja.longitude}`;
    Linking.openURL(url);
  }

  function openInstagram() {
    if (!loja?.instagram) return;
    const url = `https://instagram.com/${loja.instagram.replace("@", "")}`;
    Linking.openURL(url);
  }

  function openSite() {
    if (!loja?.site_url) return;
    Linking.openURL(loja.site_url);
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Hoje";
    if (diffDays === 1) return "Ontem";
    if (diffDays < 7) return `${diffDays} dias atrás`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} semanas atrás`;
    return `${Math.floor(diffDays / 30)} meses atrás`;
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBack={true} showNotifications={false} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!loja) {
    return (
      <View style={styles.container}>
        <AppHeader title="Erro" showBack={true} showNotifications={false} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#EF4444" />
          <Text style={styles.errorText}>Loja não encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title={loja.nome} showBack={true} showNotifications={false} />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Imagem Principal */}
        <View style={styles.imageContainer}>
          {loja.imagem_url ? (
            <Image
              source={{ uri: normalizeImageUrl(loja.imagem_url) || "" }}
              style={styles.mainImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="storefront" size={80} color="#9CA3AF" />
            </View>
          )}
        </View>

        {/* Informações Principais */}
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.lojaName}>{loja.nome}</Text>
            {planType === 'premium' && (
              <View style={styles.premiumBadgeHeader}>
                <Ionicons name="star" size={14} color="#FFD700" />
                <Text style={styles.premiumBadgeHeaderText}>Premium</Text>
              </View>
            )}
          </View>

          {loja.descricao && (
            <Text style={styles.descricao}>{loja.descricao}</Text>
          )}

          {/* Badges */}
          <View style={styles.badgesRow}>
            <View style={styles.badge}>
              <Ionicons name="star" size={16} color="#FFA500" />
              <Text style={styles.badgeText}>4.7 (89 avaliações)</Text>
            </View>
            <View style={[styles.badge, styles.badgeSuccess]}>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
              <Text style={styles.badgeText}>Verificada</Text>
            </View>
          </View>
        </View>

        {/* Informações de Contato */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📍 Localização e Contato</Text>

          {loja.endereco && (
            <TouchableOpacity style={styles.infoRow} onPress={openMaps}>
              <Ionicons name="location" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>
                {loja.endereco}, {loja.cidade} - {loja.estado}
              </Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}

          {/* Telefone e Horário - Apenas Premium */}
          {planType === 'premium' && loja.telefone && (
            <View style={styles.infoRow}>
              <Ionicons name="call" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>{loja.telefone}</Text>
            </View>
          )}

          {planType === 'premium' && loja.horario_funcionamento && (
            <View style={styles.infoRow}>
              <Ionicons name="time" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>{loja.horario_funcionamento}</Text>
            </View>
          )}

          {planType !== 'premium' && (
            <View style={styles.premiumBanner}>
              <Ionicons name="lock-closed" size={16} color="#FFD700" />
              <Text style={styles.premiumText}>
                Telefone e horário disponíveis no plano Premium
              </Text>
            </View>
          )}

          {/* Redes Sociais */}
          <View style={styles.socialRow}>
            {loja.instagram && (
              <TouchableOpacity style={styles.socialButton} onPress={openInstagram}>
                <Ionicons name="logo-instagram" size={24} color="#E1306C" />
              </TouchableOpacity>
            )}
            {loja.site_url && (
              <TouchableOpacity style={styles.socialButton} onPress={openSite}>
                <Ionicons name="globe" size={24} color="#6D4AFF" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Promoções Ativas */}
        {promocoes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🔥 Promoções Ativas</Text>

            {promocoes.map((promocao) => (
              <View key={promocao.id} style={styles.promocaoCard}>
                <View style={styles.promocaoHeader}>
                  <View style={styles.descontoTag}>
                    <Text style={styles.descontoText}>
                      {promocao.desconto_percentual}% OFF
                    </Text>
                  </View>
                  {promocao.validade && (
                    <Text style={styles.validadeText}>
                      Válido até {new Date(promocao.validade).toLocaleDateString("pt-BR")}
                    </Text>
                  )}
                </View>
                <Text style={styles.promocaoTitulo}>{promocao.titulo}</Text>
                {promocao.descricao && (
                  <Text style={styles.promocaoDescricao}>{promocao.descricao}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Produtos em Destaque */}
        {produtos.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>⭐ Produtos em Destaque</Text>
              {planType === 'premium' && (
                <View style={styles.premiumBadge}>
                  <Ionicons name="diamond" size={14} color="#FFD700" />
                  <Text style={styles.premiumBadgeText}>Premium</Text>
                </View>
              )}
            </View>

            {produtos.map((produto) => (
              <View key={produto.id} style={styles.produtoCard}>
                {produto.imagem_url ? (
                  <Image
                    source={{ uri: normalizeImageUrl(produto.imagem_url) || "" }}
                    style={styles.produtoImagem}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.produtoImagem, styles.produtoImagemPlaceholder]}>
                    <Ionicons name="image-outline" size={40} color="#9CA3AF" />
                  </View>
                )}
                <View style={styles.produtoInfo}>
                  <Text style={styles.produtoNome} numberOfLines={2}>
                    {produto.nome}
                  </Text>
                  {produto.descricao && (
                    <Text style={styles.produtoDescricao} numberOfLines={2}>
                      {produto.descricao}
                    </Text>
                  )}
                  {produto.preco && (
                    <Text style={styles.produtoPreco}>
                      R$ {produto.preco.toFixed(2).replace(".", ",")}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Avaliações - Apenas Premium */}
        {planType === 'premium' && avaliacoes.length > 0 && (
          <View style={styles.section}>
            <View style={styles.avaliacaoSummary}>
              <View style={styles.avaliacaoSummaryLeft}>
                <Text style={styles.avaliacaoMediaNumero}>{avaliacaoMedia.toFixed(1)}</Text>
                <View style={styles.avaliacaoStars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= Math.round(avaliacaoMedia) ? "star" : "star-outline"}
                      size={16}
                      color="#FFB800"
                    />
                  ))}
                </View>
                <Text style={styles.avaliacaoTotal}>{avaliacoes.length} avaliações</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>⭐ Avaliações dos Clientes</Text>

            {avaliacoes.map((avaliacao) => (
              <View key={avaliacao.id} style={styles.avaliacaoCard}>
                <View style={styles.avaliacaoHeader}>
                  <View style={styles.avaliacaoAvatar}>
                    <Ionicons name="person" size={24} color="#9CA3AF" />
                  </View>
                  <View style={styles.avaliacaoInfo}>
                    <Text style={styles.avaliacaoNome}>{avaliacao.usuario_nome}</Text>
                    <View style={styles.avaliacaoStars}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                          key={star}
                          name={star <= avaliacao.nota ? "star" : "star-outline"}
                          size={14}
                          color="#FFB800"
                        />
                      ))}
                    </View>
                  </View>
                  <Text style={styles.avaliacaoData}>
                    {formatDate(avaliacao.created_at)}
                  </Text>
                </View>
                {avaliacao.comentario && (
                  <Text style={styles.avaliacaoTexto}>{avaliacao.comentario}</Text>
                )}
                {avaliacao.resposta && (
                  <View style={styles.avaliacaoResposta}>
                    <View style={styles.avaliacaoRespostaHeader}>
                      <Ionicons name="arrow-undo" size={14} color="#6D4AFF" />
                      <Text style={styles.avaliacaoRespostaLabel}>Resposta da loja:</Text>
                    </View>
                    <Text style={styles.avaliacaoRespostaTexto}>{avaliacao.resposta}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Banner para Free sem avaliações */}
        {planType !== 'premium' && (
          <View style={styles.section}>
            <View style={styles.premiumBanner}>
              <Ionicons name="star-outline" size={24} color="#FFD700" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.premiumText, { fontWeight: 'bold', marginBottom: 4 }]}>
                  Avaliações disponíveis no Premium
                </Text>
                <Text style={styles.premiumText}>
                  Assine o plano Premium para receber e responder avaliações dos clientes!
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Espaçamento inferior */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Botões Fixos no Rodapé */}
      <View style={styles.footer}>
        {podeAvaliar && (
          <TouchableOpacity 
            style={styles.avaliarButton} 
            onPress={() => router.push(`/lojas/avaliar/${id}?qr=${qrValidationId}`)}
          >
            <Ionicons name="star" size={20} color="#FFF" />
            <Text style={styles.avaliarButtonText}>Avaliar</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity style={styles.verMapaButton} onPress={openMaps}>
          <Ionicons name="map" size={20} color="#6D4AFF" />
          <Text style={styles.verMapaButtonText}>Ver no Mapa</Text>
        </TouchableOpacity>

        {loja.whatsapp && planType === 'premium' && (
          <TouchableOpacity style={styles.whatsappButton} onPress={openWhatsApp}>
            <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
            <Text style={styles.whatsappButtonText}>WhatsApp</Text>
          </TouchableOpacity>
        )}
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
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 12,
  },
  imageContainer: {
    width: "100%",
    height: 250,
    backgroundColor: "#E5E7EB",
  },
  mainImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E5E7EB",
  },
  section: {
    backgroundColor: "#FFF",
    padding: 16,
    marginTop: 12,
  },
  lojaName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  descricao: {
    fontSize: 15,
    color: "#6B7280",
    lineHeight: 22,
    marginBottom: 16,
  },
  badgesRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  badgeSuccess: {
    backgroundColor: "#D1FAE5",
  },
  badgeText: {
    fontSize: 13,
    color: "#1F2937",
    fontWeight: "500",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  infoText: {
    fontSize: 15,
    color: "#4B5563",
    marginLeft: 12,
    flex: 1,
  },
  socialRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  socialButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  promocaoCard: {
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#FCD34D",
  },
  promocaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  descontoTag: {
    backgroundColor: "#EF4444",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  descontoText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
  validadeText: {
    fontSize: 12,
    color: "#92400E",
  },
  promocaoTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  promocaoDescricao: {
    fontSize: 14,
    color: "#4B5563",
  },
  produtoCard: {
    flexDirection: "row",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  produtoImagem: {
    width: 100,
    height: 100,
    backgroundColor: "#E5E7EB",
  },
  produtoInfo: {
    flex: 1,
    padding: 12,
    justifyContent: "space-between",
  },
  produtoNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  produtoPrecos: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  precoAntigo: {
    fontSize: 13,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  precoAtual: {
    fontSize: 18,
    fontWeight: "700",
    color: "#10B981",
  },
  descontoTagSmall: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  descontoTextSmall: {
    fontSize: 11,
    fontWeight: "700",
    color: "#DC2626",
  },
  avaliacaoCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  avaliacaoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  avaliacaoAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E5E7EB",
  },
  avaliacaoInfo: {
    marginLeft: 12,
    flex: 1,
  },
  avaliacaoNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  avaliacaoStars: {
    flexDirection: "row",
    gap: 2,
  },
  avaliacaoTexto: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    gap: 12,
  },
  verMapaButton: {
    flex: 1,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  verMapaButtonText: {
    color: "#6D4AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  whatsappButton: {
    flex: 1,
    backgroundColor: "#25D366",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  whatsappButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  avaliarButton: {
    flex: 1,
    backgroundColor: "#FFB800",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  avaliarButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#FFF9E6",
    borderRadius: 12,
  },
  premiumBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#B8860B",
  },
  produtoImagemPlaceholder: {
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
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
  },
  avaliacaoSummary: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: "center",
  },
  avaliacaoSummaryLeft: {
    alignItems: "center",
  },
  avaliacaoMediaNumero: {
    fontSize: 48,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  avaliacaoTotal: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
  },
  avaliacaoData: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  avaliacaoResposta: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  avaliacaoRespostaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  avaliacaoRespostaLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  avaliacaoRespostaTexto: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
  },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF9E6",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  premiumText: {
    fontSize: 13,
    color: "#B8860B",
    flex: 1,
  },
  premiumBadgeHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#5736dcff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  premiumBadgeHeaderText: {
    color: "#FFD700",
    fontSize: 11,
    fontWeight: "bold",
  },
});
