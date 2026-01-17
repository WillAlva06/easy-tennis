// app/academias/[id].tsx
// Página de Detalhes da Academia - VERSÃO MELHORADA

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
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

const { width } = Dimensions.get('window');

interface Academia {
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
  fotos_galeria: string[] | null;
  instagram: string | null;
  facebook: string | null;
  site_url: string | null;
  quadras_saibro: number;
  quadras_rapida: number;
  quadras_grama: number;
}

interface Quadra {
  id: string;
  nome: string;
  tipo: string;
  preco_hora: number;
  adicional_noturno: number;
  coberta: boolean;
  iluminacao: boolean;
}

interface Plano {
  id: string;
  nome: string;
  tipo: string;
  valor: number;
  aulas_por_semana: number | null;
  duracao_meses: number | null;
}

interface Torneio {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  data_inicio_inscricoes: string | null;
  data_fim_inscricoes: string | null;
  categoria: string;
  status: string;
  inscricoes_abertas: boolean;
}

interface Ranking {
  id: string;
  nome: string;
  categoria: string;
  ativo: boolean;
  total_jogadores: number;
}

const TIPO_QUADRA_LABELS: Record<string, string> = {
  saibro: "Saibro",
  rapida: "Rápida",
  grama: "Grama",
  sintetica: "Sintética",
};

export default function AcademiaDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [academia, setAcademia] = useState<Academia | null>(null);
  const [planType, setPlanType] = useState<string | null>(null);
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [torneios, setTorneios] = useState<Torneio[]>([]);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [fotoAtual, setFotoAtual] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadAcademiaDetalhes();
  }, [id]);

  async function loadAcademiaDetalhes() {
    try {
      setLoading(true);

      // Buscar dados da academia
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (profileError) throw profileError;

      setAcademia({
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
        fotos_galeria: profileData.fotos_galeria || [],
        instagram: profileData.instagram,
        facebook: profileData.facebook,
        site_url: profileData.site_url,
        quadras_saibro: profileData.quadras_saibro || 0,
        quadras_rapida: profileData.quadras_rapida || 0,
        quadras_grama: profileData.quadras_grama || 0,
      });
      setPlanType(profileData.plan_type);

      // Buscar quadras
      const { data: quadrasData, error: quadrasError } = await supabase
        .from("quadras")
        .select("*")
        .eq("empresa_id", id)
        .eq("ativa", true)
        .order("nome");

      if (!quadrasError && quadrasData) {
        setQuadras(quadrasData);
      }

      // Buscar planos
      const { data: planosData, error: planosError } = await supabase
        .from("planos")
        .select("*")
        .eq("empresa_id", id)
        .eq("ativo", true)
        .order("valor");

      if (!planosError && planosData) {
        setPlanos(planosData);
      }

      // Buscar torneios ativos e próximos
      const hoje = new Date().toISOString().split('T')[0];
      const { data: torneiosData, error: torneiosError } = await supabase
        .from("torneios")
        .select("*")
        .eq("empresa_id", id)
        .gte("data_fim", hoje)
        .order("data_inicio")
        .limit(3);

      if (!torneiosError && torneiosData) {
        setTorneios(torneiosData);
      }

      // Buscar rankings ativos
      const { data: rankingsData, error: rankingsError } = await supabase
        .from("rankings")
        .select(`
          id,
          nome,
          categorias,
          status,
          ranking_participantes(count)
        `)
        .eq("profile_id", id)
        .eq("status", "ativo")
        .limit(3);

      if (!rankingsError && rankingsData) {
        const rankingsFormatados = rankingsData.map((r: any) => ({
          id: r.id,
          nome: r.nome,
          categoria: Array.isArray(r.categorias) ? r.categorias.join(', ') : r.categorias || 'Geral',
          ativo: r.status === 'ativo',
          total_jogadores: r.ranking_participantes?.[0]?.count || 0,
        }));
        setRankings(rankingsFormatados);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os detalhes da academia.");
    } finally {
      setLoading(false);
    }
  }

  function handleReservarQuadra() {
    router.push(`/academias/${id}/reservar` as any);
  }

  function openWhatsApp() {
    if (!academia?.whatsapp) return;
    const numero = academia.whatsapp.replace(/\D/g, "");
    const mensagem = encodeURIComponent(
      `Olá! Encontrei a ${academia.nome} no Easy Tennis e gostaria de mais informações.`
    );
    const url = `https://wa.me/55${numero}?text=${mensagem}`;
    Linking.openURL(url);
  }

  function openMaps() {
    if (!academia?.endereco) return;
    const enderecoFormatado = encodeURIComponent(
      `${academia.endereco}, ${academia.cidade} - ${academia.estado}`
    );
    const url = `https://www.google.com/maps/search/?api=1&query=${enderecoFormatado}`;
    Linking.openURL(url);
  }

  function openInstagram() {
    if (!academia?.instagram) return;
    const url = `https://instagram.com/${academia.instagram.replace('@', '')}`;
    Linking.openURL(url);
  }

  function openFacebook() {
    if (!academia?.facebook) return;
    Linking.openURL(academia.facebook);
  }

  function openSite() {
    if (!academia?.site_url) return;
    Linking.openURL(academia.site_url);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Academia" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!academia) {
    return (
      <View style={styles.container}>
        <AppHeader title="Academia" showBack />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#EF4444" />
          <Text style={styles.errorText}>Academia não encontrada</Text>
        </View>
      </View>
    );
  }

  // Preparar fotos para o carrossel
  const fotos = [];
  if (academia.imagem_url) fotos.push(academia.imagem_url);
  if (academia.fotos_galeria && academia.fotos_galeria.length > 0) {
    fotos.push(...academia.fotos_galeria);
  }

  return (
    <View style={styles.container}>
      <AppHeader title={academia.nome} showBack />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Carrossel de Fotos */}
        {fotos.length > 0 ? (
          <View style={styles.carrosselContainer}>
            <ScrollView
              ref={scrollViewRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={(e) => {
                const offset = e.nativeEvent.contentOffset.x;
                const index = Math.round(offset / width);
                setFotoAtual(index);
              }}
              scrollEventThrottle={16}
            >
              {fotos.map((foto, index) => (
                <Image
                  key={index}
                  source={{ uri: normalizeImageUrl(foto) || "" }}
                  style={styles.carrosselImage}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>

            {/* Indicadores de página */}
            {fotos.length > 1 && (
              <View style={styles.indicadoresContainer}>
                {fotos.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.indicador,
                      index === fotoAtual && styles.indicadorAtivo,
                    ]}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="tennisball" size={80} color="#9CA3AF" />
          </View>
        )}

        {/* Informações Principais */}
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.academiaName}>{academia.nome}</Text>
            {planType === 'premium' && (
              <View style={styles.premiumBadgeHeader}>
                <Ionicons name="star" size={14} color="#FFD700" />
                <Text style={styles.premiumBadgeHeaderText}>Premium</Text>
              </View>
            )}
          </View>

          {academia.descricao && (
            <Text style={styles.descricao}>{academia.descricao}</Text>
          )}

          {/* Estatísticas Rápidas */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="tennisball" size={24} color="#6D4AFF" />
              <Text style={styles.statNumber}>
                {academia.quadras_saibro + academia.quadras_rapida + academia.quadras_grama}
              </Text>
              <Text style={styles.statLabel}>Quadras</Text>
            </View>

            <View style={styles.statItem}>
              <Ionicons name="star" size={24} color="#FFA500" />
              <Text style={styles.statNumber}>4.8</Text>
              <Text style={styles.statLabel}>Avaliação</Text>
            </View>
          </View>
        </View>

        {/* Planos e Mensalidades - DESTAQUE */}
        {planos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💳 Planos e Mensalidades</Text>

            {planos.map((plano) => (
              <View key={plano.id} style={styles.planoCard}>
                <View style={styles.planoHeader}>
                  <Text style={styles.planoNome}>{plano.nome}</Text>
                  <Text style={styles.planoValor}>
                    R$ {plano.valor.toFixed(2).replace(".", ",")}
                  </Text>
                </View>

                <View style={styles.planoDetalhes}>
                  {plano.aulas_por_semana && (
                    <Text style={styles.planoDetalhe}>
                      • {plano.aulas_por_semana}x por semana
                    </Text>
                  )}
                  {plano.duracao_meses && (
                    <Text style={styles.planoDetalhe}>
                      • Duração: {plano.duracao_meses} meses
                    </Text>
                  )}
                  <Text style={styles.planoDetalhe}>• Tipo: {plano.tipo}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Torneios Ativos/Próximos */}
        {torneios.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🏆 Torneios</Text>

            {torneios.map((torneio) => {
              const dataInicio = new Date(torneio.data_inicio);
              const dataFimInscricoes = torneio.data_fim_inscricoes 
                ? new Date(torneio.data_fim_inscricoes) 
                : null;
              const inscricoesAbertas = dataFimInscricoes && dataFimInscricoes > new Date();

              return (
                <TouchableOpacity 
                  key={torneio.id} 
                  style={styles.torneioCard}
                  onPress={() => router.push(`/torneio/${torneio.id}` as any)}
                >
                  <View style={styles.torneioHeader}>
                    <Text style={styles.torneioNome}>{torneio.nome}</Text>
                    {inscricoesAbertas && (
                      <View style={styles.inscricoesAbertasBadge}>
                        <Text style={styles.inscricoesAbertasText}>Inscrições Abertas</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.torneioInfo}>
                    <View style={styles.torneioInfoRow}>
                      <Ionicons name="calendar" size={16} color="#6B7280" />
                      <Text style={styles.torneioInfoText}>
                        Início: {dataInicio.toLocaleDateString('pt-BR')}
                      </Text>
                    </View>

                    {torneio.data_inicio_inscricoes && torneio.data_fim_inscricoes && (
                      <View style={styles.torneioInfoRow}>
                        <Ionicons name="clipboard" size={16} color="#6B7280" />
                        <Text style={styles.torneioInfoText}>
                          Inscrições: {new Date(torneio.data_inicio_inscricoes).toLocaleDateString('pt-BR')} até {new Date(torneio.data_fim_inscricoes).toLocaleDateString('pt-BR')}
                        </Text>
                      </View>
                    )}

                    <View style={styles.torneioInfoRow}>
                      <Ionicons name="trophy" size={16} color="#6B7280" />
                      <Text style={styles.torneioInfoText}>
                        Categoria: {torneio.categoria}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.verDetalhesButton}>
                    <Text style={styles.verDetalhesText}>Ver Detalhes</Text>
                    <Ionicons name="chevron-forward" size={16} color="#6D4AFF" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Rankings Ativos */}
        {rankings.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📊 Rankings</Text>

            {rankings.map((ranking) => (
              <TouchableOpacity 
                key={ranking.id} 
                style={styles.rankingCard}
                onPress={() => router.push(`/rankings/${ranking.id}` as any)}
              >
                <View style={styles.rankingHeader}>
                  <Text style={styles.rankingNome}>{ranking.nome}</Text>
                  <View style={styles.rankingAtivoBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                    <Text style={styles.rankingAtivoText}>Ativo</Text>
                  </View>
                </View>

                <View style={styles.rankingInfo}>
                  <View style={styles.rankingInfoRow}>
                    <Ionicons name="trophy" size={16} color="#6B7280" />
                    <Text style={styles.rankingInfoText}>
                      Categoria: {ranking.categoria}
                    </Text>
                  </View>

                  <View style={styles.rankingInfoRow}>
                    <Ionicons name="people" size={16} color="#6B7280" />
                    <Text style={styles.rankingInfoText}>
                      {ranking.total_jogadores} jogador{ranking.total_jogadores !== 1 ? 'es' : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.verDetalhesButton}>
                  <Text style={styles.verDetalhesText}>Ver Ranking</Text>
                  <Ionicons name="chevron-forward" size={16} color="#6D4AFF" />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Informações de Contato */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📍 Localização e Contato</Text>

          {academia.endereco && (
            <TouchableOpacity style={styles.infoRow} onPress={openMaps}>
              <Ionicons name="location" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>
                {academia.endereco}, {academia.cidade} - {academia.estado}
              </Text>
            </TouchableOpacity>
          )}

          {/* Telefone e Horário - Apenas Premium */}
          {planType === 'premium' && academia.telefone && (
            <View style={styles.infoRow}>
              <Ionicons name="call" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>{academia.telefone}</Text>
            </View>
          )}

          {planType === 'premium' && academia.horario_funcionamento && (
            <View style={styles.infoRow}>
              <Ionicons name="time" size={20} color="#6D4AFF" />
              <Text style={styles.infoText}>{academia.horario_funcionamento}</Text>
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
        </View>

        {/* Redes Sociais e Site */}
        {(academia.instagram || academia.facebook || academia.site_url) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🌐 Redes Sociais e Site</Text>

            <View style={styles.redesSociaisContainer}>
              {academia.instagram && (
                <TouchableOpacity style={styles.redeSocialButton} onPress={openInstagram}>
                  <Ionicons name="logo-instagram" size={24} color="#E1306C" />
                  <Text style={styles.redeSocialText}>Instagram</Text>
                </TouchableOpacity>
              )}

              {academia.facebook && (
                <TouchableOpacity style={styles.redeSocialButton} onPress={openFacebook}>
                  <Ionicons name="logo-facebook" size={24} color="#1877F2" />
                  <Text style={styles.redeSocialText}>Facebook</Text>
                </TouchableOpacity>
              )}

              {academia.site_url && (
                <TouchableOpacity style={styles.redeSocialButton} onPress={openSite}>
                  <Ionicons name="globe-outline" size={24} color="#6D4AFF" />
                  <Text style={styles.redeSocialText}>Site</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Espaçamento inferior */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Botões Fixos no Rodapé */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.reservarButton} onPress={handleReservarQuadra}>
          <Ionicons name="calendar" size={20} color="#FFF" />
          <Text style={styles.reservarButtonText}>Reservar Quadra</Text>
        </TouchableOpacity>

        {academia.whatsapp && (
          <TouchableOpacity style={styles.whatsappButton} onPress={openWhatsApp}>
            <Ionicons name="logo-whatsapp" size={24} color="#FFF" />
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
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#EF4444",
    marginTop: 16,
  },
  carrosselContainer: {
    height: 300,
    position: "relative",
  },
  carrosselImage: {
    width: width,
    height: 300,
  },
  indicadoresContainer: {
    position: "absolute",
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  indicador: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  indicadorAtivo: {
    backgroundColor: "#FFF",
    width: 24,
  },
  imagePlaceholder: {
    height: 300,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  section: {
    backgroundColor: "#FFF",
    padding: 16,
    marginBottom: 8,
  },
  academiaName: {
    fontSize: 28,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  descricao: {
    fontSize: 16,
    color: "#6B7280",
    lineHeight: 24,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  statItem: {
    alignItems: "center",
    gap: 4,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  statLabel: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 15,
    color: "#374151",
  },
  planoCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  planoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  planoNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  planoValor: {
    fontSize: 24,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  planoDetalhes: {
    gap: 4,
  },
  planoDetalhe: {
    fontSize: 14,
    color: "#6B7280",
  },
  redesSociaisContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  redeSocialButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  redeSocialText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },
  footer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  reservarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 14,
    borderRadius: 8,
  },
  reservarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  whatsappButton: {
    width: 56,
    height: 56,
    backgroundColor: "#25D366",
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  torneioCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  torneioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  torneioNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
  },
  inscricoesAbertasBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  inscricoesAbertasText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFF",
  },
  torneioInfo: {
    gap: 8,
    marginBottom: 12,
  },
  torneioInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  torneioInfoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  verDetalhesButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  verDetalhesText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  rankingCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  rankingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  rankingNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
  },
  rankingAtivoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  rankingAtivoText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#10B981",
  },
  rankingInfo: {
    gap: 8,
    marginBottom: 12,
  },
  rankingInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rankingInfoText: {
    fontSize: 14,
    color: "#6B7280",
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
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  premiumBadgeHeaderText: {
    color: "#FFD700",
    fontSize: 11,
    fontWeight: "bold",
  },
});
