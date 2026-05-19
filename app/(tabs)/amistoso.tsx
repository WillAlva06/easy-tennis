// app/(tabs)/amistoso.tsx
// ✅ v3: badge embaixo da foto, status aberto em verde, texto mais escuro, sem tags de categorias no card disponível
// ✅ v4: Prevent toggle disponível if no phone, show modal guiding to edit profile

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useAuth } from "../../context/AuthContext";
import { useAmistosos } from "../../hooks/useAmistosos";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Amistoso {
  id: string;
  creator_id: string;
  data: string;
  local: string;
  categorias: string[];
  tipo_quadra: string;
  status: string;
  creator_name: string;
  creator_category: string;
  creator_telefone: string | null;
  creator_foto: string | null;
  creator_premium: boolean;
  creator_elo: number | null;
  created_at: string;
}

interface JogadorDisponivel {
  id: string;
  user_id: string;
  categorias_aceitas: string[];
  tipo_quadra: string;
  latitude: number | null;
  longitude: number | null;
  distancia_km?: number;
  user_name: string;
  user_category: string;
  user_telefone: string | null;
  user_foto: string | null;
  user_premium: boolean;
  user_elo: number | null;
}

type AbaAtiva = "convites" | "disponiveis";

// ─── Constantes ───────────────────────────────────────────────────────────────

const CATEGORIAS_DISPONIVEIS = [
  "Avançado",
  "Intermediário A",
  "Intermediário B",
  "Intermediário C",
  "Básico",
  "Iniciante",
];

const TIPOS_QUADRA = ["Saibro", "Rápida", "Grama", "Qualquer"];

// ─── Utilitários ──────────────────────────────────────────────────────────────

function calcularDistanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatarData(dataStr: string): string {
  return new Date(dataStr).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

function formatarHora(dataStr: string): string {
  return new Date(dataStr).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isPlanoAtivoPremium(plan_type: string | null | undefined): boolean {
  if (!plan_type) return false;
  const p = plan_type.toLowerCase();
  return p === "premium" || p === "premium_anual" || p === "pro" || p === "elite";
}

// ─── Componente: Avatar com badge de plano embaixo ────────────────────────────

const AVATARES_AMISTOSO = [
  { icon: "tennisball", color: "#6D4AFF", bg: "#F5F0FF" },
  { icon: "trophy", color: "#10B981", bg: "#ECFDF5" },
  { icon: "star", color: "#EF4444", bg: "#FEF2F2" },
  { icon: "heart", color: "#EC4899", bg: "#FDF2F8" },
  { icon: "flash", color: "#3B82F6", bg: "#EFF6FF" },
  { icon: "flame", color: "#F59E0B", bg: "#FFFBEB" },
  { icon: "rocket", color: "#8B5CF6", bg: "#FAF5FF" },
  { icon: "diamond", color: "#14B8A6", bg: "#F0FDFA" },
  { icon: "shield-checkmark", color: "#06B6D4", bg: "#ECFEFF" },
  { icon: "medal", color: "#F97316", bg: "#FFF7ED" },
  { icon: "sparkles", color: "#A855F7", bg: "#FAF5FF" },
  { icon: "planet", color: "#6366F1", bg: "#EEF2FF" },
];

function Avatar({
  fotoUrl,
  size = 52,
  isPremium = false,
}: {
  fotoUrl: string | null;
  nome?: string;
  size?: number;
  isPremium?: boolean;
}) {
  function renderFoto() {
    if (fotoUrl && fotoUrl.startsWith("avatar_")) {
      const index = parseInt(fotoUrl.replace("avatar_", ""));
      const av = AVATARES_AMISTOSO[index];
      if (av) {
        return (
          <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: av.bg, borderWidth: 2.5, borderColor: isPremium ? "#6D4AFF" : "#E5E7EB", justifyContent: "center", alignItems: "center" }}>
            <Ionicons name={av.icon as any} size={size * 0.5} color={av.color} />
          </View>
        );
      }
    }
    if (fotoUrl && (fotoUrl.startsWith("http") || fotoUrl.includes("supabase"))) {
      return (
        <Image source={{ uri: fotoUrl }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: isPremium ? "#6D4AFF" : "#E5E7EB" }} />
      );
    }
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#EEF2FF", borderWidth: 2.5, borderColor: isPremium ? "#6D4AFF" : "#E5E7EB", justifyContent: "center", alignItems: "center" }}>
        <Ionicons name="person" size={size * 0.55} color="#6D4AFF" />
      </View>
    );
  }

  return (
    <View style={{ alignItems: "center" }}>
      {renderFoto()}

      {/* Badge de plano embaixo da foto */}
      {isPremium && (
        <View style={styles.avatarPremiumBadge}>
          <Ionicons name="tennisball" size={9} color="#FFF" />
          <Text style={styles.avatarPremiumBadgeText}>Premium</Text>
        </View>
      )}
    </View>
  );
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function AmistososScreen() {
  const { user } = useAuth();
  const { isPremium, loading: loadingPlano } = usePlano();
  const { amistososMes, podeEnviar, limiteAtingido, incrementarAmistoso } = useAmistosos();

  const [amistosos, setAmistosos] = useState<Amistoso[]>([]);
  const [jogadoresDisponiveis, setJogadoresDisponiveis] = useState<JogadorDisponivel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>("convites");

  const [estouDisponivel, setEstouDisponivel] = useState(false);
  const [togglingDisponivel, setTogglingDisponivel] = useState(false);
  const [minhaLocalizacao, setMinhaLocalizacao] = useState<{ latitude: number; longitude: number } | null>(null);

  const [showDisponibilidadeModal, setShowDisponibilidadeModal] = useState(false);
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([]);
  const [tipoQuadraSelecionado, setTipoQuadraSelecionado] = useState("Qualquer");
  const [salvandoDisponibilidade, setSalvandoDisponibilidade] = useState(false);

  const [showSemTelefoneModal, setShowSemTelefoneModal] = useState(false);
  const [showWhatsappModal, setShowWhatsappModal] = useState(false);
  const [amistosoSelecionado, setAmistosoSelecionado] = useState<Amistoso | null>(null);

  useEffect(() => {
    loadTudo();
  }, []);

  async function loadTudo() {
    const loc = await obterLocalizacao();
    await Promise.all([loadAmistosos(), loadMinhaDisponibilidade(), loadJogadoresDisponiveis(loc)]);
  }

  async function obterLocalizacao(): Promise<{ latitude: number; longitude: number } | null> {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return null;
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { latitude: location.coords.latitude, longitude: location.coords.longitude };
      setMinhaLocalizacao(coords);
      return coords;
    } catch {
      return null;
    }
  }

  async function loadAmistosos() {
    try {
      const agora = new Date().toISOString();
      const { data: profile } = await supabase.from("profiles").select("categoria").eq("id", user?.id).single();
      const minhaCategoria = profile?.categoria;

      const { data, error } = await supabase
        .from("amistosos")
        .select(`*, profiles!amistosos_creator_id_fkey (name, categoria, telefone, foto_url, plan_type, elo_rating)`)
        .in("status", ["aberto", "aceito"])
        .gte("data", agora)
        .order("data", { ascending: true });

      if (error) return;

      const formatted = (data || []).map((a: any) => ({
        id: a.id,
        creator_id: a.creator_id,
        data: a.data,
        local: a.local,
        categorias: a.categorias,
        tipo_quadra: a.tipo_quadra,
        status: a.status,
        creator_name: a.profiles?.name || "Usuário",
        creator_category: a.profiles?.categoria || "Sem categoria",
        creator_telefone: a.profiles?.telefone || null,
        creator_foto: normalizeImageUrl(a.profiles?.foto_url),
        creator_premium: isPlanoAtivoPremium(a.profiles?.plan_type),
        creator_elo: a.profiles?.elo_rating || null,
        created_at: a.created_at,
      }));

      const filtered = formatted.filter((a: Amistoso) => {
        if (a.creator_id === user?.id) return true;
        if (!minhaCategoria) return false;
        return a.categorias.includes(minhaCategoria);
      });

      setAmistosos(filtered);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadJogadoresDisponiveis(localizacao?: { latitude: number; longitude: number } | null) {
    try {
      const { data: profileData } = await supabase.from("profiles").select("categoria").eq("id", user?.id).single();
      const minhaCategoria = profileData?.categoria;

      const { data, error } = await supabase
        .from("disponibilidade_jogadores")
        .select(`*, profiles!disponibilidade_jogadores_user_id_fkey (name, categoria, telefone, foto_url, plan_type, elo_rating)`)
        .eq("ativo", true)
        .neq("user_id", user?.id);

      if (error || !data) return;

      const loc = localizacao ?? minhaLocalizacao;

      const jogadores: JogadorDisponivel[] = (data as any[])
        .map((d: any) => {
          const distancia_km =
            loc && d.latitude && d.longitude
              ? calcularDistanciaKm(loc.latitude, loc.longitude, d.latitude, d.longitude)
              : undefined;
          return {
            id: d.id,
            user_id: d.user_id,
            categorias_aceitas: d.categorias_aceitas,
            tipo_quadra: d.tipo_quadra,
            latitude: d.latitude,
            longitude: d.longitude,
            distancia_km,
            user_name: d.profiles?.name || "Usuário",
            user_category: d.profiles?.categoria || "Sem categoria",
            user_telefone: d.profiles?.telefone || null,
            user_foto: normalizeImageUrl(d.profiles?.foto_url),
            user_premium: isPlanoAtivoPremium(d.profiles?.plan_type),
            user_elo: d.profiles?.elo_rating || null,
          };
        })
        .filter((j: JogadorDisponivel) => j.user_telefone) // Remove jogadores sem telefone
        .filter((j: JogadorDisponivel) => j.distancia_km === undefined || j.distancia_km <= 20)
        .sort((a: JogadorDisponivel, b: JogadorDisponivel) => {
          if (a.distancia_km === undefined) return 1;
          if (b.distancia_km === undefined) return -1;
          return a.distancia_km - b.distancia_km;
        });

      setJogadoresDisponiveis(jogadores);
    } catch {}
  }

  async function loadMinhaDisponibilidade() {
    if (!user?.id) return;
    try {
      const { data } = await supabase.from("disponibilidade_jogadores").select("*").eq("user_id", user.id).single();
      if (data) {
        setEstouDisponivel(data.ativo);
        if (data.ativo) {
          setCategoriasSelecionadas(data.categorias_aceitas || []);
          setTipoQuadraSelecionado(data.tipo_quadra || "Qualquer");
        }
      }
    } catch {}
  }

  async function handleToggleDisponivel() {
    if (!user?.id) return;
    if (estouDisponivel) {
      Alert.alert("Ficar Indisponível", "Deseja sair da lista de jogadores disponíveis?", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          style: "destructive",
          onPress: async () => {
            setTogglingDisponivel(true);
            await supabase.from("disponibilidade_jogadores").update({ ativo: false }).eq("user_id", user.id);
            setEstouDisponivel(false);
            setTogglingDisponivel(false);
            setJogadoresDisponiveis((prev) => prev.filter((j) => j.user_id !== user.id));
          },
        },
      ]);
    } else {
      // Check if user has phone before allowing toggle
      const { data: profile } = await supabase.from("profiles").select("telefone").eq("id", user.id).single();
      if (!profile?.telefone) {
        setShowSemTelefoneModal(true);
        return;
      }
      setShowDisponibilidadeModal(true);
    }
  }

  async function handleSalvarDisponibilidade() {
    if (!user?.id) return;
    if (categoriasSelecionadas.length === 0) {
      Alert.alert("Atenção", "Selecione ao menos uma categoria que aceita jogar.");
      return;
    }
    setSalvandoDisponibilidade(true);
    try {
      const loc = await obterLocalizacao();
      const payload = {
        user_id: user.id,
        categorias_aceitas: categoriasSelecionadas,
        tipo_quadra: tipoQuadraSelecionado,
        latitude: loc?.latitude ?? null,
        longitude: loc?.longitude ?? null,
        ativo: true,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("disponibilidade_jogadores").upsert(payload, { onConflict: "user_id" });
      if (error) { Alert.alert("Erro", "Não foi possível salvar sua disponibilidade."); return; }
      setEstouDisponivel(true);
      setShowDisponibilidadeModal(false);
      await loadJogadoresDisponiveis(loc);
      Alert.alert("Você está disponível! 🎾", "Outros jogadores próximos poderão te ver na lista.");
    } catch {
      Alert.alert("Erro", "Ocorreu um erro inesperado.");
    } finally {
      setSalvandoDisponibilidade(false);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    Promise.all([loadAmistosos(), loadJogadoresDisponiveis()]).finally(() => setRefreshing(false));
  }

  async function handleCancelar(amistoso: Amistoso) {
    if (!user?.id) return;
    Alert.alert("Cancelar Convite", "Tem certeza que deseja cancelar este convite?", [
      { text: "Não", style: "cancel" },
      {
        text: "Sim, Cancelar",
        style: "destructive",
        onPress: async () => {
          await supabase.from("amistosos").update({ status: "cancelado" }).eq("id", amistoso.id);
          await loadAmistosos();
        },
      },
    ]);
  }

  async function handleAceitar(amistoso: Amistoso) {
    if (!user?.id) return;
    setAcceptingId(amistoso.id);
    try {
      const { error, data } = await supabase
        .from("amistosos")
        .update({ status: "aceito", aceito_por: user.id })
        .eq("id", amistoso.id);
      
      if (error) {
        Alert.alert("Erro", "Nao foi possivel aceitar o convite.");
        return;
      }
      
      incrementarAmistoso();
      
      // Recarregar PRIMEIRO com await para garantir atualizacao
      setRefreshing(true);
      await loadAmistosos();
      setRefreshing(false);
      
      // DEPOIS abrir modal com WhatsApp do criador
      setAmistosoSelecionado({ ...amistoso, status: "aceito" });
      setShowWhatsappModal(true);
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro inesperado.");
    } finally {
      setAcceptingId(null);
    }
  }

  function handleAbrirWhatsapp() {
    if (!amistosoSelecionado?.creator_telefone) return;
    
    let phone = amistosoSelecionado.creator_telefone.replace(/\D/g, "");
    if (!phone.startsWith("55") && phone.length === 11) phone = "55" + phone;
    
    const mensagem = `Oi ${amistosoSelecionado.creator_name}! Aceitei seu convite de amistoso em ${amistosoSelecionado.local}. Podemos combinar os detalhes?`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(mensagem)}`;
    
    Linking.openURL(url);
    setShowWhatsappModal(false);
  }

  function handleContatarDisponivel(jogador: JogadorDisponivel) {
    if (!jogador.user_telefone) { Alert.alert("Sem contato", "Este jogador não cadastrou telefone."); return; }
    Alert.alert(`Entrar em contato com ${jogador.user_name}`, "Deseja abrir o WhatsApp para combinar uma partida?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Abrir WhatsApp",
        onPress: () => {
          let phone = jogador.user_telefone!.replace(/\D/g, "");
          if (!phone.startsWith("55") && phone.length === 11) phone = "55" + phone;
          const msg = encodeURIComponent(`Olá ${jogador.user_name}! Vi que você está disponível para jogar tênis. Vamos marcar uma partida?`);
          Linking.openURL(`https://wa.me/${phone}?text=${msg}`);
        },
      },
    ]);
  }

  // ─── Render: Card de Amistoso ────────────────────────────────────────────────

  function renderAmistoso({ item }: { item: Amistoso }) {
    const isMeuConvite = item.creator_id === user?.id;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <TouchableOpacity onPress={() => router.push(`/atleta/${item.creator_id}` as any)} activeOpacity={0.7}>
            <Avatar fotoUrl={item.creator_foto} nome={item.creator_name} size={52} isPremium={item.creator_premium} />
          </TouchableOpacity>

          <View style={styles.cardHeaderInfo}>
            <TouchableOpacity onPress={() => router.push(`/atleta/${item.creator_id}` as any)} activeOpacity={0.7}>
              <Text style={styles.cardNome}>{item.creator_name}</Text>
            </TouchableOpacity>
            <Text style={styles.cardCategoria}>
              {item.creator_category}{item.creator_elo ? ` · ${item.creator_elo} pts` : ""}
            </Text>
            <Text style={styles.cardToquePerfil}>Toque para ver o perfil</Text>
          </View>

          <View style={[styles.statusBadge, item.status === "aberto" ? styles.statusAberto : styles.statusAceito]}>
            <Text style={[styles.statusBadgeText, item.status === "aberto" ? styles.statusAbertoText : styles.statusAceitoText]}>
              {item.status === "aberto" ? "Aberto" : "Aceito"}
            </Text>
          </View>
        </View>

        <View style={styles.separator} />

        <View style={styles.infoDuasColunas}>
          <View style={styles.colunaEsquerda}>
            <View style={styles.infoItem}>
              <Ionicons name="calendar-outline" size={14} color="#4B5563" />
              <Text style={styles.infoItemText}>{formatarData(item.data)}</Text>
            </View>
            <View style={styles.infoItem}>
              <Ionicons name="time-outline" size={14} color="#4B5563" />
              <Text style={styles.infoItemText}>{formatarHora(item.data)}</Text>
            </View>
          </View>
          <View style={styles.colunaDireita}>
            <View style={styles.infoItem}>
              <Ionicons name="tennisball-outline" size={14} color="#4B5563" />
              <Text style={styles.infoItemText}>{item.tipo_quadra}</Text>
            </View>
            {item.local ? (
              <View style={styles.infoItem}>
                <Ionicons name="location-outline" size={14} color="#4B5563" />
                <Text style={styles.infoItemText} numberOfLines={1}>{item.local}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Aceita jogar com */}
        <View style={styles.infoItem}>
          <Ionicons name="people-outline" size={14} color="#4B5563" />
          <Text style={styles.infoItemText}>
            <Text style={{ fontWeight: "700", color: "#1F2937" }}>Aceita jogar com: </Text>
            {item.categorias.join(", ")}
          </Text>
        </View>

        {/* Botão */}
        {isMeuConvite ? (
          <TouchableOpacity style={styles.cancelButton} onPress={() => handleCancelar(item)}>
            <Text style={styles.cancelButtonText}>Cancelar Convite</Text>
          </TouchableOpacity>
        ) : item.status === "aceito" ? (
          <TouchableOpacity style={[styles.aceitarButton, styles.buttonDisabled]} disabled>
            <Ionicons name="checkmark-circle" size={16} color="#FFF" />
            <Text style={styles.aceitarButtonText}>Convite Aceito</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.aceitarButton, acceptingId === item.id && styles.buttonDisabled]}
            onPress={() => handleAceitar(item)}
            disabled={acceptingId === item.id}
          >
            <Ionicons name="checkmark-circle-outline" size={16} color="#FFF" />
            <Text style={styles.aceitarButtonText}>
              {acceptingId === item.id ? "Aceitando..." : "Aceitar Convite"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // ─── Render: Card de Disponível ──────────────────────────────────────────────

  function renderJogadorDisponivel({ item }: { item: JogadorDisponivel }) {
    return (
      <View style={[styles.card, styles.cardDisponivel]}>
        <View style={styles.cardHeader}>
          <TouchableOpacity onPress={() => router.push(`/atleta/${item.user_id}` as any)} activeOpacity={0.7}>
            <Avatar fotoUrl={item.user_foto} nome={item.user_name} size={52} isPremium={item.user_premium} />
          </TouchableOpacity>

          <View style={styles.cardHeaderInfo}>
            <TouchableOpacity onPress={() => router.push(`/atleta/${item.user_id}` as any)} activeOpacity={0.7}>
              <Text style={styles.cardNome}>{item.user_name}</Text>
            </TouchableOpacity>
            <Text style={styles.cardCategoria}>
              {item.user_category}{item.user_elo ? ` · ${item.user_elo} pts` : ""}
            </Text>
            <Text style={styles.cardToquePerfil}>Toque para ver o perfil</Text>
          </View>

          {item.distancia_km !== undefined && (
            <View style={styles.distanciaBadge}>
              <Ionicons name="location" size={12} color="#059669" />
              <Text style={styles.distanciaText}>
                {item.distancia_km < 1 ? "< 1 km" : `${item.distancia_km.toFixed(1)} km`}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.separator} />

        {/* Aceita jogar com + quadra (sem tags de categorias) */}
        <View style={styles.infoItem}>
          <Ionicons name="people-outline" size={14} color="#4B5563" />
          <Text style={styles.infoItemText}>
            <Text style={{ fontWeight: "700", color: "#1F2937" }}>Aceita jogar com: </Text>
            {item.categorias_aceitas.join(", ")}
          </Text>
        </View>
        <View style={[styles.infoItem, { marginTop: 6 }]}>
          <Ionicons name="tennisball-outline" size={14} color="#4B5563" />
          <Text style={styles.infoItemText}>Quadra: {item.tipo_quadra}</Text>
        </View>

        <TouchableOpacity style={styles.contatarButton} onPress={() => handleContatarDisponivel(item)}>
          <Ionicons name="logo-whatsapp" size={16} color="#FFF" />
          <Text style={styles.contatarButtonText}>Entrar em Contato</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Render Principal ─────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* Barra de ações */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.buttonPrimary}
          onPress={() => { if (!podeEnviar) { setShowUpgradeModal(true); return; } router.push("/criar-amistoso"); }}
        >
          <Ionicons name="add-circle-outline" size={16} color="#FFF" />
          <Text style={styles.buttonPrimaryText}>Criar Convite</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.buttonSecondary} onPress={() => router.push("/register-match" as any)}>
          <Ionicons name="tennisball" size={16} color="#6D4AFF" />
          <Text style={styles.buttonSecondaryText}>Registrar Amistoso</Text>
        </TouchableOpacity>
      </View>

      {/* Abas */}
      <View style={styles.abas}>
        <TouchableOpacity style={[styles.aba, abaAtiva === "convites" && styles.abaAtiva]} onPress={() => setAbaAtiva("convites")}>
          <Text style={[styles.abaText, abaAtiva === "convites" && styles.abaTextAtiva]}>Convites</Text>
          {amistosos.length > 0 && (
            <View style={styles.abaCount}><Text style={styles.abaCountText}>{amistosos.length}</Text></View>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={[styles.aba, abaAtiva === "disponiveis" && styles.abaAtiva]} onPress={() => setAbaAtiva("disponiveis")}>
          <Text style={[styles.abaText, abaAtiva === "disponiveis" && styles.abaTextAtiva]}>Disponíveis</Text>
          {jogadoresDisponiveis.length > 0 && (
            <View style={[styles.abaCount, { backgroundColor: "#059669" }]}>
              <Text style={styles.abaCountText}>{jogadoresDisponiveis.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Toggle Disponível */}
      {abaAtiva === "disponiveis" && (
        <TouchableOpacity
          style={[styles.disponibilidadeToggle, estouDisponivel && styles.disponibilidadeToggleAtivo]}
          onPress={handleToggleDisponivel}
          disabled={togglingDisponivel}
          activeOpacity={0.8}
        >
          <View style={styles.disponibilidadeLeft}>
            {togglingDisponivel ? (
              <ActivityIndicator size="small" color={estouDisponivel ? "#059669" : "#6B7280"} />
            ) : (
              <Ionicons name={estouDisponivel ? "radio-button-on" : "radio-button-off"} size={20} color={estouDisponivel ? "#059669" : "#6B7280"} />
            )}
            <View>
              <Text style={[styles.disponibilidadeText, estouDisponivel && styles.disponibilidadeTextAtivo]}>
                {estouDisponivel ? "Você está Disponível" : "Marcar como Disponível"}
              </Text>
              <Text style={styles.disponibilidadeSubtext}>
                {estouDisponivel ? "Jogadores próximos podem te ver" : "Apareça para jogadores próximos"}
              </Text>
            </View>
          </View>
          <View style={[styles.togglePill, estouDisponivel && styles.togglePillAtivo]}>
            <Text style={[styles.togglePillText, estouDisponivel && styles.togglePillTextAtivo]}>
              {estouDisponivel ? "Ativo" : "Inativo"}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Contador Free */}
      {abaAtiva === "convites" && !loadingPlano && !isPremium && (
        <View style={styles.counterContainer}>
          <View style={styles.counterContent}>
            <Ionicons name="information-circle-outline" size={20} color="#6B7280" />
            <Text style={styles.counterText}>Convites aceitos este mês: {amistososMes}/2</Text>
          </View>
          {limiteAtingido && (
            <TouchableOpacity style={styles.upgradeButton} onPress={() => setShowUpgradeModal(true)}>
              <Text style={styles.upgradeButtonText}>Upgrade</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Lista */}
      <FlatList
        data={abaAtiva === "convites" ? amistosos : jogadoresDisponiveis}
        renderItem={
          abaAtiva === "convites"
            ? ({ item }) => renderAmistoso({ item: item as Amistoso })
            : ({ item }) => renderJogadorDisponivel({ item: item as JogadorDisponivel })
        }
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="tennisball-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyText}>
                {abaAtiva === "convites" ? "Nenhum convite disponível" : "Nenhum jogador disponível"}
              </Text>
              <Text style={styles.emptySubtext}>
                {abaAtiva === "convites"
                  ? "Crie um convite ou aguarde convites compatíveis com sua categoria"
                  : "Nenhum jogador próximo está disponível no momento"}
              </Text>
            </View>
          ) : null
        }
      />

      {/* Modal: Sem Telefone */}
      <Modal visible={showSemTelefoneModal} animationType="slide" transparent onRequestClose={() => setShowSemTelefoneModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Telefone Necessário</Text>
              <TouchableOpacity onPress={() => setShowSemTelefoneModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.semTelefoneContent}>
                <View style={styles.semTelefoneIcon}>
                  <Ionicons name="phone-portrait-outline" size={48} color="#6D4AFF" />
                </View>
                <Text style={styles.semTelefoneTitle}>Cadastre seu Telefone</Text>
                <Text style={styles.semTelefoneText}>
                  Para ficar disponível e receber contatos de outros jogadores, você precisa cadastrar seu telefone (WhatsApp) no seu perfil.
                </Text>
                <Text style={styles.semTelefoneSubtext}>
                  Sem um telefone, ninguém conseguirá entrar em contato com você para combinar uma partida.
                </Text>
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.irEditarButton}
              onPress={() => {
                setShowSemTelefoneModal(false);
                router.push("/edit-profile" as any);
              }}
            >
              <Ionicons name="pencil" size={18} color="#FFF" />
              <Text style={styles.irEditarButtonText}>Ir para Editar Perfil</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: Abrir WhatsApp do Criador */}
      <Modal visible={showWhatsappModal} animationType="slide" transparent onRequestClose={() => setShowWhatsappModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Combinar Detalhes</Text>
              <TouchableOpacity onPress={() => setShowWhatsappModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.whatsappContent}>
                <View style={styles.whatsappIcon}>
                  <Ionicons name="checkmark-circle" size={64} color="#10B981" />
                </View>
                <Text style={styles.whatsappTitle}>Convite Aceito! 🎾</Text>
                <Text style={styles.whatsappText}>
                  Parabéns! Você aceitou o convite de {amistosoSelecionado?.creator_name}.
                </Text>
                <Text style={styles.whatsappSubtext}>
                  Agora abra o WhatsApp para combinar os detalhes da partida.
                </Text>
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.abrirWhatsappButton}
              onPress={handleAbrirWhatsapp}
            >
              <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
              <Text style={styles.abrirWhatsappButtonText}>Abrir WhatsApp</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: Configurar Disponibilidade */}
      <Modal visible={showDisponibilidadeModal} animationType="slide" transparent onRequestClose={() => setShowDisponibilidadeModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configurar Disponibilidade</Text>
              <TouchableOpacity onPress={() => setShowDisponibilidadeModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalSectionTitle}>Com quais categorias aceita jogar?</Text>
              <Text style={styles.modalSectionSubtitle}>Selecione uma ou mais categorias</Text>
              <View style={styles.opcoesGrid}>
                {CATEGORIAS_DISPONIVEIS.map((cat) => {
                  const selecionada = categoriasSelecionadas.includes(cat);
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.opcaoChip, selecionada && styles.opcaoChipSelecionado]}
                      onPress={() => setCategoriasSelecionadas((prev) => selecionada ? prev.filter((c) => c !== cat) : [...prev, cat])}
                    >
                      <Text style={[styles.opcaoChipText, selecionada && styles.opcaoChipTextSelecionado]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.modalSectionTitle, { marginTop: 24 }]}>Tipo de quadra preferida</Text>
              <View style={styles.opcoesGrid}>
                {TIPOS_QUADRA.map((tipo) => {
                  const selecionado = tipoQuadraSelecionado === tipo;
                  return (
                    <TouchableOpacity
                      key={tipo}
                      style={[styles.opcaoChip, selecionado && styles.opcaoChipSelecionado]}
                      onPress={() => setTipoQuadraSelecionado(tipo)}
                    >
                      <Text style={[styles.opcaoChipText, selecionado && styles.opcaoChipTextSelecionado]}>{tipo}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.localizacaoInfo}>
                <Ionicons name="location-outline" size={16} color="#6B7280" />
                <Text style={styles.localizacaoInfoText}>
                  Sua localização será usada para aparecer apenas para jogadores em até 20km de distância.
                </Text>
              </View>
            </ScrollView>
            <TouchableOpacity
              style={[styles.salvarButton, salvandoDisponibilidade && styles.buttonDisabled]}
              onPress={handleSalvarDisponibilidade}
              disabled={salvandoDisponibilidade}
            >
              {salvandoDisponibilidade ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                  <Text style={styles.salvarButtonText}>Ficar Disponível</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <UpgradeModal visible={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} feature="amistosos" />
    </View>
  );
}


// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6" },

  // Barra de botões
  buttonContainer: {
    flexDirection: "row", padding: 16, gap: 12,
    backgroundColor: "#FFF", borderBottomWidth: 1, borderBottomColor: "#E5E7EB",
  },
  buttonPrimary: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: "#6D4AFF", paddingVertical: 12, borderRadius: 8,
  },
  buttonPrimaryText: { fontSize: 14, fontWeight: "700", color: "#FFF" },
  buttonSecondary: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: "#EEF2FF", paddingVertical: 12, borderRadius: 8,
  },
  buttonSecondaryText: { fontSize: 14, fontWeight: "700", color: "#6D4AFF" },

  // Abas
  abas: { flexDirection: "row", backgroundColor: "#FFF", borderBottomWidth: 1, borderBottomColor: "#E5E7EB" },
  aba: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 14, gap: 8, borderBottomWidth: 2, borderBottomColor: "transparent",
  },
  abaAtiva: { borderBottomColor: "#6D4AFF" },
  abaText: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
  abaTextAtiva: { color: "#6D4AFF" },
  abaCount: {
    backgroundColor: "#6D4AFF", borderRadius: 10,
    paddingHorizontal: 8, paddingVertical: 2, minWidth: 20, alignItems: "center",
  },
  abaCountText: { fontSize: 12, fontWeight: "700", color: "#FFF" },

  // Toggle Disponível
  disponibilidadeToggle: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#FFF", paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: "#E5E7EB",
  },
  disponibilidadeToggleAtivo: { backgroundColor: "#F0FDF4", borderBottomColor: "#BBF7D0" },
  disponibilidadeLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  disponibilidadeText: { fontSize: 14, fontWeight: "600", color: "#374151" },
  disponibilidadeTextAtivo: { color: "#059669" },
  disponibilidadeSubtext: { fontSize: 12, color: "#9CA3AF", marginTop: 2 },
  togglePill: { backgroundColor: "#E5E7EB", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  togglePillAtivo: { backgroundColor: "#D1FAE5" },
  togglePillText: { fontSize: 12, fontWeight: "600", color: "#6B7280" },
  togglePillTextAtivo: { color: "#059669" },

  // Contador
  counterContainer: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#f9f8f6", paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: "#dedddb",
  },
  counterContent: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  counterText: { fontSize: 14, color: "#6D4AFF", fontWeight: "600" },
  upgradeButton: { backgroundColor: "#F59E0B", paddingHorizontal: 16, paddingVertical: 6, borderRadius: 12 },
  upgradeButtonText: { fontSize: 12, fontWeight: "700", color: "#FFF" },

  // Lista
  listContent: { padding: 16, paddingBottom: 100 },

  // Cards
  card: {
    backgroundColor: "#FFF", borderRadius: 16, padding: 14, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },
  cardDisponivel: { borderLeftWidth: 3, borderLeftColor: "#059669" },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  cardHeaderInfo: { flex: 1, justifyContent: "center" },
  cardNome: { fontSize: 15, fontWeight: "700", color: "#111827" },
  cardCategoria: { fontSize: 12, color: "#4B5563", marginTop: 3, fontWeight: "500" },
  cardToquePerfil: { fontSize: 10, color: "#9CA3AF", marginTop: 3, fontStyle: "italic" },

  // Badge de plano embaixo do avatar
  avatarPremiumBadge: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "#6D4AFF", paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 8, marginTop: 5, alignSelf: "center",
  },
  avatarPremiumBadgeText: { fontSize: 9, fontWeight: "700", color: "#FFF" },

  // Status badges
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1 },
  statusAberto: { backgroundColor: "#FEF3C7", borderColor: "#FCD34D" },
  statusAceito: { backgroundColor: "#D1FAE5", borderColor: "#6EE7B7" },
  statusBadgeText: { fontSize: 11, fontWeight: "600" },
  statusAbertoText: { color: "#B45309" },
  statusAceitoText: { color: "#059669" },

  separator: { height: 1, backgroundColor: "#F3F4F6", marginBottom: 10 },

  // Info
  infoDuasColunas: { flexDirection: "row", marginBottom: 8 },
  colunaEsquerda: { flex: 1, gap: 5 },
  colunaDireita: { flex: 1, gap: 5 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  infoItemText: { fontSize: 13, color: "#374151", fontWeight: "500", flex: 1 },
  categoriasText: { fontSize: 12, color: "#6B7280", flex: 1 },

  distanciaBadge: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "#ECFDF5", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  distanciaText: { fontSize: 12, color: "#059669", fontWeight: "600" },

  // Botões dos cards
  aceitarButton: {
    backgroundColor: "#6D4AFF", flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 10, marginTop: 10,
  },
  aceitarButtonText: { fontSize: 14, fontWeight: "700", color: "#FFF" },
  cancelButton: { backgroundColor: "#FEE2E2", paddingVertical: 11, borderRadius: 10, alignItems: "center", marginTop: 10 },
  cancelButtonText: { fontSize: 14, fontWeight: "700", color: "#DC2626" },
  contatarButton: {
    backgroundColor: "#25D366", flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 8, paddingVertical: 11, borderRadius: 10, marginTop: 10,
  },
  contatarButtonText: { fontSize: 14, fontWeight: "700", color: "#FFF" },
  buttonDisabled: { opacity: 0.5 },

  // Empty state
  emptyContainer: { alignItems: "center", paddingVertical: 64 },
  emptyText: { fontSize: 16, color: "#6B7280", fontWeight: "600", marginTop: 16 },
  emptySubtext: { fontSize: 14, color: "#9CA3AF", marginTop: 8, textAlign: "center", paddingHorizontal: 32 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContainer: { backgroundColor: "#FFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: "85%" },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#1F2937" },
  modalSectionTitle: { fontSize: 15, fontWeight: "700", color: "#1F2937", marginBottom: 4 },
  modalSectionSubtitle: { fontSize: 13, color: "#9CA3AF", marginBottom: 12 },
  opcoesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  opcaoChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1.5, borderColor: "#E5E7EB", backgroundColor: "#F9FAFB",
  },
  opcaoChipSelecionado: { backgroundColor: "#6D4AFF", borderColor: "#6D4AFF" },
  opcaoChipText: { fontSize: 13, fontWeight: "600", color: "#6B7280" },
  opcaoChipTextSelecionado: { color: "#FFF" },
  localizacaoInfo: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: "#F3F4F6", padding: 12, borderRadius: 8, marginTop: 20, marginBottom: 8,
  },
  localizacaoInfoText: { fontSize: 13, color: "#6B7280", flex: 1, lineHeight: 18 },
  salvarButton: {
    backgroundColor: "#059669", flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12, marginTop: 16,
  },
  salvarButtonText: { fontSize: 16, fontWeight: "700", color: "#FFF" },

  // Sem Telefone Modal
  semTelefoneContent: { alignItems: "center", paddingVertical: 32 },
  semTelefoneIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#F5F0FF", justifyContent: "center", alignItems: "center", marginBottom: 20,
  },
  semTelefoneTitle: { fontSize: 18, fontWeight: "700", color: "#1F2937", marginBottom: 12, textAlign: "center" },
  semTelefoneText: { fontSize: 14, color: "#4B5563", textAlign: "center", marginBottom: 12, lineHeight: 20 },
  semTelefoneSubtext: { fontSize: 13, color: "#9CA3AF", textAlign: "center", lineHeight: 18 },
  irEditarButton: {
    backgroundColor: "#6D4AFF", flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12, marginTop: 24,
  },
  irEditarButtonText: { fontSize: 16, fontWeight: "700", color: "#FFF" },

  // WhatsApp Modal
  whatsappContent: { alignItems: "center", paddingVertical: 32 },
  whatsappIcon: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#ECFDF5", justifyContent: "center", alignItems: "center", marginBottom: 20 },
  whatsappTitle: { fontSize: 20, fontWeight: "700", color: "#1F2937", marginBottom: 12, textAlign: "center" },
  whatsappText: { fontSize: 15, color: "#4B5563", textAlign: "center", marginBottom: 12, lineHeight: 22 },
  whatsappSubtext: { fontSize: 13, color: "#9CA3AF", textAlign: "center", marginBottom: 24, lineHeight: 18 },
  abrirWhatsappButton: {
    backgroundColor: "#25D366", flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12, marginTop: 24,
  },
  abrirWhatsappButtonText: { fontSize: 16, fontWeight: "700", color: "#FFF" },
});
