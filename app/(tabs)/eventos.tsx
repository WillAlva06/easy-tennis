// app/(tabs)/eventos.tsx - Hub Central de Eventos
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

type EventoTipo = "reserva" | "amistoso" | "aula" | "clinica" | "torneio";
type AbaAtiva = "meus" | "todos";
type FiltroTipo = "todos" | "amistosos" | "aulas" | "clinicas" | "torneios";
type FiltroData = "todos" | "hoje" | "semana" | "mes";

interface Evento {
  id: string;
  tipo: EventoTipo;
  titulo: string;
  subtitulo: string;
  data: Date;
  horario: string;
  local?: string;
  status: string;
  statusCor: string;
  icone: any;
  iconeCor: string;
  badge?: string;
  badgeCor?: string;
  detalhes: any;
  distancia?: number;
}

export default function EventosScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>("meus");
  const [meusEventos, setMeusEventos] = useState<Evento[]>([]);
  const [todosEventos, setTodosEventos] = useState<Evento[]>([]);
  
  // Filtros
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("todos");
  const [filtroData, setFiltroData] = useState<FiltroData>("todos");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  useEffect(() => {
    carregarEventos();
  }, []);

  async function carregarEventos() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      // ============ MEUS EVENTOS (Confirmados) ============

      // Reservas confirmadas
      const { data: reservas } = await supabase
        .from("reservas")
        .select(`
          *,
          quadras(nome),
          profiles!reservas_empresa_id_fkey(name)
        `)
        .eq("user_id", user.id)
        .in("status", ["pendente", "confirmada"])
        .gte("data", hoje.toISOString().split("T")[0])
        .order("data", { ascending: true });

      // Amistosos aceitos
      const { data: amistososAceitos } = await supabase
        .from("amistosos")
        .select(`
          *,
          criador:profiles!amistosos_creator_id_fkey(name),
          aceitou:profiles!amistosos_aceito_por_fkey(name)
        `)
        .or(`creator_id.eq.${user.id},aceito_por.eq.${user.id}`)
        .eq("status", "aceito")
        .gte("data", hoje.toISOString())
        .order("data", { ascending: true });

      // Aulas confirmadas (aceites aprovados)
      const { data: aulasConfirmadas, error: aulasError } = await supabase
        .from("convite_aula_aceites")
        .select(`
          *,
          convite:convites_aula(
            *,
            professor:profiles!convites_aula_professor_id_fkey(name)
          )
        `)
        .eq("aluno_id", user.id)
        .eq("status", "aprovado")
        .order("created_at", { ascending: false });

      // DEBUG: Verificar aulas aprovadas

      // Clínicas inscritas
      const { data: clinicasInscritas } = await supabase
        .from("clinica_inscricoes")
        .select(`
          *,
          clinica:clinicas(
            *,
            professor:profiles(name)
          )
        `)
        .eq("aluno_id", user.id)
        .eq("status", "aprovado")
        .order("created_at", { ascending: false });

      // Torneios agendados
      const { data: torneiosAgendados } = await supabase
        .from("torneio_partidas")
        .select(`
          *,
          torneio:torneios(nome),
          jogador1:profiles!torneio_partidas_jogador1_id_fkey(name),
          jogador2:profiles!torneio_partidas_jogador2_id_fkey(name)
        `)
        .or(`jogador1_id.eq.${user.id},jogador2_id.eq.${user.id}`)
        .eq("status", "agendada")
        .gte("data", hoje.toISOString().split("T")[0])
        .order("data", { ascending: true });

      // ============ TODOS OS EVENTOS (Disponíveis) ============

      // Buscar categoria do usuário
      const { data: profile } = await supabase
        .from("profiles")
        .select("category, categoria")
        .eq("id", user.id)
        .single();

      const minhaCategoria = profile?.category || profile?.categoria;

      // Convites de amistoso pendentes
      const { data: convitesAmistoso } = await supabase
        .from("amistosos")
        .select(`
          *,
          criador:profiles!amistosos_creator_id_fkey(name, category, categoria)
        `)
        .neq("creator_id", user.id)
        .is("aceito_por", null)
        .eq("status", "pendente")
        .gte("data", hoje.toISOString())
        .order("data", { ascending: true })
        .limit(20);

      // Convites de aula abertos (para minha categoria)
      const { data: convitesAula } = await supabase
        .from("convites_aula")
        .select(`
          *,
          professor:profiles!convites_aula_professor_id_fkey(name)
        `)
        .is("jogador_id", null)
        .eq("status", "aberto")
        .gte("data_aula", hoje.toISOString())
        .order("data_aula", { ascending: true })
        .limit(20);

      // Clínicas abertas (para minha categoria)
      const { data: clinicasAbertas } = await supabase
        .from("clinicas")
        .select(`
          *,
          professor:profiles(name)
        `)
        .eq("status", "aberta")
        .gt("vagas_disponiveis", 0)
        .gte("data_hora", hoje.toISOString())
        .order("data_hora", { ascending: true })
        .limit(20);

      // Torneios com inscrições abertas (para minha categoria)
      const { data: torneiosAbertos } = await supabase
        .from("torneios")
        .select("*")
        .eq("status", "inscricoes_abertas")
        .gte("data_inicio", hoje.toISOString().split("T")[0])
        .order("data_inicio", { ascending: true })
        .limit(20);

      // ============ TRANSFORMAR EM EVENTOS ============

      const meus: Evento[] = [];
      const todos: Evento[] = [];

      // MEUS EVENTOS

      reservas?.forEach((r) => {
        meus.push({
          id: r.id,
          tipo: "reserva",
          titulo: `Reserva - ${r.quadras?.nome || "Quadra"}`,
          subtitulo: r.profiles?.name || "Academia",
          data: new Date(r.data + "T" + r.horario),
          horario: r.horario.substring(0, 5),
          status: r.status === "pendente" ? "Pendente" : "Confirmada",
          statusCor: r.status === "pendente" ? "#F59E0B" : "#10B981",
          icone: "tennisball",
          iconeCor: "#6D4AFF",
          detalhes: r,
        });
      });

      amistososAceitos?.forEach((a) => {
        const adversario = a.creator_id === user.id ? a.aceitou?.name : a.criador?.name;
        const dataHora = new Date(a.data);
        meus.push({
          id: a.id,
          tipo: "amistoso",
          titulo: "Amistoso",
          subtitulo: `vs. ${adversario || "Adversário"}`,
          data: dataHora,
          horario: dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          local: a.local,
          status: "Confirmado",
          statusCor: "#10B981",
          icone: "people",
          iconeCor: "#3B82F6",
          detalhes: a,
        });
      });

      aulasConfirmadas?.forEach((aceite: any) => {
        const convite = aceite.convite;
        if (!convite) return;
        // Corrigir timezone: criar data no formato local sem conversão UTC
        const [ano, mes, dia] = convite.data_aula.split("-");
        const [hora, minuto] = (convite.horario || "12:00").split(":");
        const dataAula = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia), parseInt(hora), parseInt(minuto));
        // Filtrar eventos passados
        if (dataAula < hoje) return;
        const dataHora = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia), parseInt(hora), parseInt(minuto));
        meus.push({
          id: aceite.id,
          tipo: "aula",
          titulo: convite.tipo_aula || "Aula de Tênis",
          subtitulo: `Prof. ${convite.professor?.name || "Professor"}`,
          data: dataHora,
          horario: convite.horario?.substring(0, 5) || "--:--",
          local: convite.local,
          status: "Confirmada",
          statusCor: "#10B981",
          icone: "school",
          iconeCor: "#8B5CF6",
          detalhes: convite,
        });
      });

      clinicasInscritas?.forEach((ci) => {
        const clinica = ci.clinica;
        if (!clinica) return;
        const dataHora = new Date(clinica.data_hora);
        // Filtrar eventos passados
        if (dataHora < hoje) return;
        meus.push({
          id: ci.id,
          tipo: "clinica",
          titulo: clinica.titulo,
          subtitulo: `Prof. ${clinica.professor?.name || "Professor"}`,
          data: dataHora,
          horario: dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          local: clinica.localizacao,
          status: "Inscrito",
          statusCor: "#10B981",
          icone: "people-circle",
          iconeCor: "#F59E0B",
          detalhes: clinica,
        });
      });

      torneiosAgendados?.forEach((t) => {
        const adversario = t.jogador1_id === user.id ? t.jogador2?.name : t.jogador1?.name;
        const dataHora = new Date(t.data + "T" + (t.horario || "12:00"));
        meus.push({
          id: t.id,
          tipo: "torneio",
          titulo: t.torneio?.nome || "Torneio",
          subtitulo: `${t.fase || "Fase"} - vs. ${adversario || "Adversário"}`,
          data: dataHora,
          horario: t.horario?.substring(0, 5) || "--:--",
          status: "Agendada",
          statusCor: "#10B981",
          icone: "medal",
          iconeCor: "#F59E0B",
          detalhes: t,
        });
      });

      // TODOS OS EVENTOS (Disponíveis)

      convitesAmistoso?.forEach((a) => {
        const dataHora = new Date(a.data);
        // Filtrar por categoria compatível
        const categoriaConvite = a.criador?.category || a.criador?.categoria;
        
        todos.push({
          id: a.id,
          tipo: "amistoso",
          titulo: "Convite de Amistoso",
          subtitulo: `${a.criador?.name || "Jogador"} • ${a.tipo_jogo || "Simples"}`,
          data: dataHora,
          horario: dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          local: a.local,
          status: "Disponível",
          statusCor: "#3B82F6",
          icone: "people",
          iconeCor: "#3B82F6",
          badge: categoriaConvite || "",
          badgeCor: "#3B82F6",
          detalhes: a,
        });
      });

      convitesAula?.forEach((a) => {
        // Filtrar por categoria
        if (a.categorias && a.categorias.length > 0) {
          if (!minhaCategoria || !a.categorias.includes(minhaCategoria)) {
            return; // Não mostrar se não for da minha categoria
          }
        }

        // Corrigir timezone: criar data no formato local sem conversão UTC
        const [ano, mes, dia] = a.data_aula.split("-");
        const [hora, minuto] = (a.horario || "12:00").split(":");
        const dataHora = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia), parseInt(hora), parseInt(minuto));
        todos.push({
          id: a.id,
          tipo: "aula",
          titulo: `Aula ${a.tipo_aula || ""}`,
          subtitulo: `Prof. ${a.professor?.name || "Professor"}`,
          data: dataHora,
          horario: a.horario?.substring(0, 5) || "--:--",
          local: a.local,
          status: "Disponível",
          statusCor: "#10B981",
          icone: "school",
          iconeCor: "#8B5CF6",
          badge: `${a.vagas_disponiveis || 0} vagas`,
          badgeCor: "#F59E0B",
          detalhes: a,
        });
      });

      clinicasAbertas?.forEach((c) => {
        // Filtrar por categoria
        const categoriasArray = [
          "Iniciante",
          "Básico",
          "Intermediário C",
          "Intermediário B",
          "Intermediário A",
          "Avançado",
        ];
        const minIndex = categoriasArray.indexOf(c.nivel_minimo);
        const maxIndex = categoriasArray.indexOf(c.nivel_maximo);
        const meuIndex = categoriasArray.indexOf(minhaCategoria || "");
        
        if (meuIndex !== -1 && (meuIndex < minIndex || meuIndex > maxIndex)) {
          return; // Não mostrar se não estiver no range
        }

        const dataHora = new Date(c.data_hora);
        todos.push({
          id: c.id,
          tipo: "clinica",
          titulo: c.titulo,
          subtitulo: `Prof. ${c.professor?.name || "Professor"} • ${c.duracao_minutos}min`,
          data: dataHora,
          horario: dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          local: c.localizacao,
          status: "Disponível",
          statusCor: "#10B981",
          icone: "people-circle",
          iconeCor: "#F59E0B",
          badge: `${c.vagas_disponiveis} vagas`,
          badgeCor: "#F59E0B",
          detalhes: c,
        });
      });

      torneiosAbertos?.forEach((t) => {
        const dataInicio = new Date(t.data_inicio);
        todos.push({
          id: t.id,
          tipo: "torneio",
          titulo: t.nome,
          subtitulo: `${t.categoria || "Categoria"} • ${t.tipo || "Simples"}`,
          data: dataInicio,
          horario: "Inscrições abertas",
          local: t.local,
          status: `${t.vagas_disponiveis || 0} vagas`,
          statusCor: "#F59E0B",
          icone: "medal",
          iconeCor: "#F59E0B",
          badge: t.taxa_inscricao ? `R$ ${t.taxa_inscricao}` : "Gratuito",
          badgeCor: t.taxa_inscricao ? "#10B981" : "#6B7280",
          detalhes: t,
        });
      });

      // Ordenar por data
      meus.sort((a, b) => a.data.getTime() - b.data.getTime());
      todos.sort((a, b) => a.data.getTime() - b.data.getTime());

      setMeusEventos(meus);
      setTodosEventos(todos);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os eventos");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function formatarData(data: Date): string {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const amanha = new Date(hoje);
    amanha.setDate(amanha.getDate() + 1);

    const dataEvento = new Date(data);
    dataEvento.setHours(0, 0, 0, 0);

    if (dataEvento.getTime() === hoje.getTime()) return "Hoje";
    if (dataEvento.getTime() === amanha.getTime()) return "Amanhã";

    return dataEvento.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
  }

  function filtrarEventos(eventos: Evento[]) {
    let filtrados = [...eventos];

    // Filtro por tipo
    if (filtroTipo !== "todos") {
      filtrados = filtrados.filter((e) => {
        if (filtroTipo === "amistosos") return e.tipo === "amistoso";
        if (filtroTipo === "aulas") return e.tipo === "aula";
        if (filtroTipo === "clinicas") return e.tipo === "clinica";
        if (filtroTipo === "torneios") return e.tipo === "torneio";
        return true;
      });
    }

    // Filtro por data
    if (filtroData !== "todos") {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      filtrados = filtrados.filter((e) => {
        const dataE = new Date(e.data);
        dataE.setHours(0, 0, 0, 0);

        if (filtroData === "hoje") {
          return dataE.getTime() === hoje.getTime();
        }
        if (filtroData === "semana") {
          const proxSemana = new Date(hoje);
          proxSemana.setDate(proxSemana.getDate() + 7);
          return dataE <= proxSemana;
        }
        if (filtroData === "mes") {
          const proxMes = new Date(hoje);
          proxMes.setMonth(proxMes.getMonth() + 1);
          return dataE <= proxMes;
        }
        return true;
      });
    }

    return filtrados;
  }

  function getTipoLabel(tipo: EventoTipo): string {
    switch (tipo) {
      case "reserva": return "Reserva";
      case "amistoso": return "Amistoso";
      case "aula": return "Aula";
      case "clinica": return "Clínica";
      case "torneio": return "Torneio";
      default: return tipo;
    }
  }

  function renderEvento(evento: Evento) {
    return (
      <TouchableOpacity
        key={evento.id}
        style={styles.card}
        onPress={() => {
          // Navegar para detalhes
          if (evento.tipo === "amistoso" && abaAtiva === "todos") {
            router.push(`/amistosos/${evento.id}` as any);
          } else if (evento.tipo === "aula" && abaAtiva === "todos") {
            router.push(`/convites-aula/${evento.id}` as any);
          } else if (evento.tipo === "clinica") {
            router.push(`/clinicas/${evento.id}` as any);
          } else if (evento.tipo === "torneio") {
            router.push(`/torneios/${evento.id}` as any);
          }
        }}
        activeOpacity={0.7}
      >
        {/* Header: Título e Ícone */}
        <View style={styles.cardHeaderNovo}>
          <View
            style={[
              styles.iconContainerNovo,
              { backgroundColor: evento.iconeCor + "15" },
            ]}
          >
            <Ionicons
              name={evento.icone}
              size={28}
              color={evento.iconeCor}
            />
          </View>
          <View style={styles.headerTextContainer}>
            <Text style={styles.cardTituloNovo}>{evento.titulo}</Text>
            <Text style={styles.cardSubtituloNovo}>{evento.subtitulo}</Text>
          </View>
        </View>

        {/* Seção: Sobre (Descrição) */}
        {evento.detalhes?.descricao && (
          <View style={styles.secaoSobre}>
            <View style={styles.secaoHeader}>
              <Ionicons name="document-text" size={16} color="#6D4AFF" />
              <Text style={styles.secaoTitulo}>Sobre</Text>
            </View>
            <Text style={styles.descricaoTexto} numberOfLines={3}>
              {evento.detalhes.descricao}
            </Text>
          </View>
        )}

        {/* Divisor */}
        <View style={styles.divisor} />

        {/* Seção: Informações (Grid 2x2) */}
        <View style={styles.secaoInfo}>
          <View style={styles.infoRow}>
            <View style={styles.infoBox}>
              <View style={styles.infoBoxHeader}>
                <Ionicons name="calendar" size={16} color="#6B7280" />
                <Text style={styles.infoBoxLabel}>Quando</Text>
              </View>
              <Text style={styles.infoBoxValue}>{formatarData(evento.data)}</Text>
            </View>
            <View style={styles.infoBox}>
              <View style={styles.infoBoxHeader}>
                <Ionicons name="time" size={16} color="#6B7280" />
                <Text style={styles.infoBoxLabel}>Horário</Text>
              </View>
              <Text style={styles.infoBoxValue}>{evento.horario}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            {evento.local && (
              <View style={styles.infoBox}>
                <View style={styles.infoBoxHeader}>
                  <Ionicons name="location" size={16} color="#6B7280" />
                  <Text style={styles.infoBoxLabel}>Local</Text>
                </View>
                <Text style={styles.infoBoxValue} numberOfLines={1}>{evento.local}</Text>
              </View>
            )}
            {evento.detalhes?.duracao && (
              <View style={styles.infoBox}>
                <View style={styles.infoBoxHeader}>
                  <Ionicons name="hourglass" size={16} color="#6B7280" />
                  <Text style={styles.infoBoxLabel}>Duração</Text>
                </View>
                <Text style={styles.infoBoxValue}>{evento.detalhes.duracao} min</Text>
              </View>
            )}
          </View>
        </View>

        {/* Divisor */}
        <View style={styles.divisor} />

        {/* Footer: Preço e Vagas */}
        <View style={styles.cardFooter}>
          {evento.detalhes?.preco && (
            <View style={styles.precoContainer}>
              <Ionicons name="cash" size={20} color="#6D4AFF" />
              <Text style={styles.precoValor}>R$ {evento.detalhes.preco.toFixed(2)}</Text>
            </View>
          )}
          {evento.badge && (
            <View style={styles.vagasContainer}>
              <Ionicons name="people" size={18} color="#F59E0B" />
              <Text style={styles.vagasValor}>{evento.badge}</Text>
            </View>
          )}
        </View>

        {/* Botões de ação (apenas em Todos os Eventos) */}
        {abaAtiva === "todos" && (
          <View style={styles.cardActions}>
            {/* Botão WhatsApp */}
            {evento.detalhes.professor_whatsapp && (
              <TouchableOpacity
                style={styles.whatsappButton}
                onPress={(e) => {
                  e.stopPropagation();
                  const phone = evento.detalhes.professor_whatsapp.replace(/\D/g, "");
                  const message = encodeURIComponent(
                    `Olá! Vi seu evento "${evento.titulo}" no Easy Tennis e gostaria de mais informações.`
                  );
                  const url = `https://wa.me/55${phone}?text=${message}`;
                  // Linking.openURL(url); // Descomente e importe Linking
                  Alert.alert("WhatsApp", `Abrindo conversa...`);
                }}
              >
                <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
              </TouchableOpacity>
            )}

            {/* Botão principal de ação */}
            <TouchableOpacity
              style={styles.actionButtonPrimary}
              onPress={(e) => {
                e.stopPropagation();
                if (evento.tipo === "amistoso") {
                  Alert.alert(
                    "Aceitar Convite",
                    `Deseja aceitar o convite de ${evento.detalhes.criador?.name}?`,
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Aceitar",
                        onPress: async () => {
                          // Aceitar amistoso
                          const { data: { user } } = await supabase.auth.getUser();
                          const { error } = await supabase
                            .from("amistosos")
                            .update({ aceito_por: user?.id, status: "aceito" })
                            .eq("id", evento.id);
                          if (error) {
                            Alert.alert("Erro", "Não foi possível aceitar o convite");
                          } else {
                            Alert.alert("Sucesso", "Convite aceito!");
                            carregarEventos();
                          }
                        },
                      },
                    ]
                  );
                } else if (evento.tipo === "aula") {
                  Alert.alert(
                    "Aceitar Aula",
                    `Deseja se inscrever nesta aula?`,
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Aceitar",
                        onPress: async () => {
                          // Criar aceite pendente
                          const { data: { user } } = await supabase.auth.getUser();
                          
                          // Buscar nome do aluno
                          const { data: alunoProfile } = await supabase
                            .from("profiles")
                            .select("name")
                            .eq("id", user?.id)
                            .single();
                          
                          const { error } = await supabase
                            .from("convite_aula_aceites")
                            .insert({
                              convite_id: evento.id,
                              aluno_id: user?.id,
                              status: "pendente",
                              pagamento_status: "pendente",
                            });
                          
                          if (error) {
                            Alert.alert("Erro", "Não foi possível se inscrever");
                          } else {
                            // Criar notificação para o professor
                            await supabase.from("notificacoes").insert({
                              user_id: evento.detalhes.professor_id,
                              titulo: "Nova inscrição em aula",
                              mensagem: `${alunoProfile?.name || "Um aluno"} se inscreveu na sua aula "${evento.titulo}"`,
                              tipo: "inscricao_aula",
                              lida: false,
                              link: `/empresa/professor/convites/${evento.id}`,
                            });
                            
                            Alert.alert("Sucesso", "Inscrição enviada! Aguarde aprovação do professor.");
                            carregarEventos();
                          }
                        },
                      },
                    ]
                  );
                } else if (evento.tipo === "clinica") {
                  Alert.alert(
                    "Inscrever-se",
                    `Deseja se inscrever na clínica "${evento.titulo}"?`,
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Inscrever",
                        onPress: async () => {
                          // Inscrever em clínica
                          const { data: { user } } = await supabase.auth.getUser();
                          
                          // Buscar nome do aluno
                          const { data: alunoProfile } = await supabase
                            .from("profiles")
                            .select("name")
                            .eq("id", user?.id)
                            .single();
                          
                          const { error } = await supabase
                            .from("clinica_inscricoes")
                            .insert({
                              clinica_id: evento.id,
                              aluno_id: user?.id,
                              status: "pendente",
                              pagamento_status: "pendente",
                            });
                          
                          if (error) {
                            Alert.alert("Erro", "Não foi possível se inscrever");
                          } else {
                            // Criar notificação para o professor
                            await supabase.from("notificacoes").insert({
                              user_id: evento.detalhes.professor_id,
                              titulo: "Nova inscrição em clínica",
                              mensagem: `${alunoProfile?.name || "Um aluno"} se inscreveu na sua clínica "${evento.titulo}"`,
                              tipo: "inscricao_clinica",
                              lida: false,
                              link: `/empresa/professor/clinicas/${evento.id}`,
                            });
                            
                            Alert.alert("Sucesso", "Inscrição confirmada!");
                            carregarEventos();
                          }
                        },
                      },
                    ]
                  );
                } else if (evento.tipo === "torneio") {
                  Alert.alert(
                    "Inscrever-se",
                    `Deseja se inscrever no torneio "${evento.titulo}"?`,
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Inscrever",
                        onPress: async () => {
                          // Inscrever em torneio
                          const { data: { user } } = await supabase.auth.getUser();
                          const { error } = await supabase
                            .from("torneio_inscricoes")
                            .insert({
                              torneio_id: evento.id,
                              jogador_id: user?.id,
                              status: "confirmada",
                            });
                          if (error) {
                            Alert.alert("Erro", "Não foi possível se inscrever");
                          } else {
                            Alert.alert("Sucesso", "Inscrição confirmada!");
                            carregarEventos();
                          }
                        },
                      },
                    ]
                  );
                }
              }}
            >
              <Text style={styles.actionButtonPrimaryText}>
                {evento.tipo === "amistoso" && "Aceitar"}
                {evento.tipo === "aula" && "Aceitar"}
                {evento.tipo === "clinica" && "Inscrever-se"}
                {evento.tipo === "torneio" && "Inscrever-se"}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Badge de tipo */}
        <View style={styles.tipoBadge}>
          <Text style={styles.tipoBadgeText}>{getTipoLabel(evento.tipo)}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  const eventosFiltrados = filtrarEventos(
    abaAtiva === "meus" ? meusEventos : todosEventos
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Abas principais */}
      <View style={styles.abas}>
        <TouchableOpacity
          style={[styles.aba, abaAtiva === "meus" && styles.abaAtiva]}
          onPress={() => setAbaAtiva("meus")}
        >
          <Text
            style={[
              styles.abaText,
              abaAtiva === "meus" && styles.abaTextAtiva,
            ]}
          >
            Meus Eventos
          </Text>
          {meusEventos.length > 0 && (
            <View style={styles.abaCount}>
              <Text style={styles.abaCountText}>{meusEventos.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.aba, abaAtiva === "todos" && styles.abaAtiva]}
          onPress={() => setAbaAtiva("todos")}
        >
          <Text
            style={[
              styles.abaText,
              abaAtiva === "todos" && styles.abaTextAtiva,
            ]}
          >
            Todos os Eventos
          </Text>
          {todosEventos.length > 0 && (
            <View style={styles.abaCount}>
              <Text style={styles.abaCountText}>{todosEventos.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Botão de filtros */}
      <View style={styles.filtrosHeader}>
        <TouchableOpacity
          style={styles.filtrosButton}
          onPress={() => setMostrarFiltros(!mostrarFiltros)}
        >
          <Ionicons name="options-outline" size={20} color="#6D4AFF" />
          <Text style={styles.filtrosButtonText}>Filtros</Text>
          <Ionicons
            name={mostrarFiltros ? "chevron-up" : "chevron-down"}
            size={20}
            color="#6D4AFF"
          />
        </TouchableOpacity>
      </View>

      {/* Filtros expansíveis */}
      {mostrarFiltros && (
        <View style={styles.filtrosContainer}>
          {/* Filtro por tipo */}
          <View style={styles.filtroGroup}>
            <Text style={styles.filtroLabel}>Tipo de Evento</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filtroScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroTipo === "todos" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroTipo("todos")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroTipo === "todos" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Todos
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroTipo === "amistosos" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroTipo("amistosos")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroTipo === "amistosos" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Amistosos
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroTipo === "aulas" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroTipo("aulas")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroTipo === "aulas" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Aulas
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroTipo === "clinicas" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroTipo("clinicas")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroTipo === "clinicas" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Clínicas
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroTipo === "torneios" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroTipo("torneios")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroTipo === "torneios" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Torneios
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Filtro por data */}
          <View style={styles.filtroGroup}>
            <Text style={styles.filtroLabel}>Período</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filtroScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroData === "todos" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroData("todos")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroData === "todos" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Todos
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroData === "hoje" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroData("hoje")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroData === "hoje" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Hoje
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroData === "semana" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroData("semana")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroData === "semana" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Esta semana
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filtroChip,
                  filtroData === "mes" && styles.filtroChipAtivo,
                ]}
                onPress={() => setFiltroData("mes")}
              >
                <Text
                  style={[
                    styles.filtroChipText,
                    filtroData === "mes" && styles.filtroChipTextAtivo,
                  ]}
                >
                  Este mês
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      )}

      {/* Lista de eventos */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarEventos();
            }}
            colors={["#6D4AFF"]}
          />
        }
      >
        {eventosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={80} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Nenhum evento encontrado</Text>
            <Text style={styles.emptyText}>
              {abaAtiva === "meus"
                ? "Você não tem eventos confirmados"
                : "Não há eventos disponíveis no momento"}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {eventosFiltrados.map(renderEvento)}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  abas: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  aba: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  abaAtiva: {
    borderBottomColor: "#6D4AFF",
  },
  abaText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  abaTextAtiva: {
    color: "#6D4AFF",
  },
  abaCount: {
    backgroundColor: "#6D4AFF",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: "center",
  },
  abaCountText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
  filtrosHeader: {
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filtrosButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filtrosButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6D4AFF",
    flex: 1,
  },
  filtrosContainer: {
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filtroGroup: {
    marginBottom: 16,
  },
  filtroLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  filtroScroll: {
    flexDirection: "row",
  },
  filtroChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtroChipAtivo: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filtroChipText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6B7280",
  },
  filtroChipTextAtivo: {
    color: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  listContainer: {
    padding: 16,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardHeaderNovo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  iconContainerNovo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  headerTextContainer: {
    flex: 1,
  },
  cardTituloNovo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 2,
  },
  cardSubtituloNovo: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  secaoSobre: {
    marginBottom: 10,
  },
  secaoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  secaoTitulo: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6D4AFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  descricaoTexto: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
  },
  divisor: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 10,
  },
  secaoInfo: {
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  infoBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    padding: 10,
    borderRadius: 8,
  },
  infoBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  infoBoxLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoBoxValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  precoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  precoValor: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  vagasContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  vagasValor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#F59E0B",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  cardHeaderText: {
    flex: 1,
  },
  tituloRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  cardTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  cardSubtitulo: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
  },
  cardDescricao: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 4,
    lineHeight: 18,
  },
  badgesContainer: {
    flexDirection: "column",
    gap: 6,
    alignItems: "flex-end",
  },
  precoBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  precoText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  vagasBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  vagasText: {
    fontSize: 11,
    fontWeight: "700",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cardInfo: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 8,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
    textTransform: "capitalize",
  },
  tipoBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  tipoBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  whatsappButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#25D36620",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#25D36640",
  },
  actionButtonPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  actionButtonPrimaryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
});
