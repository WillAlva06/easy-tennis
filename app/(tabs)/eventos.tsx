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
  nomesAlunos?: string; // ✅ Novo campo para mostrar alunos
  inscricao_status?: 'nao_inscrito' | 'inscrito'; // ✅ Status de inscrição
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
    console.log('🚀 carregarEventos iniciado');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      console.log('👤 User:', user?.id);
      if (!user) {
        console.log('❌ Sem usuário');
        return;
      }

      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      // ============ MEUS EVENTOS (Confirmados) ============

      // Reservas confirmadas
      const { data: reservas } = await supabase
        .from("reservas")
        .select(`
          *,
          quadras(nome, tipo, coberta, academia_id),
          profiles!reservas_user_id_fkey(name)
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
      console.log('🔍 Buscando aulasConfirmadas...');
      const { data: aulasConfirmadas, error: aulasError } = await supabase
        .from("convite_aula_aceites")
        .select("*")
        .eq("aluno_id", user.id)
        .eq("status", "aprovado")
        .order("created_at", { ascending: false });
      console.log('✅ aulasConfirmadas query concluída');
      
      // Buscar convites separadamente para evitar problema de RLS
      let aulasConfirmadasComConvite: any[] = [];
      if (aulasConfirmadas && aulasConfirmadas.length > 0) {
        const conviteIds = aulasConfirmadas.map((a: any) => a.convite_id);
        const { data: convites } = await supabase
          .from("convites_aula")
          .select(`
            *,
            professor:profiles!convites_aula_professor_id_fkey(name)
          `)
          .in("id", conviteIds);
        
        const convitesMap = new Map(convites?.map((c: any) => [c.id, c]) || []);
        aulasConfirmadasComConvite = aulasConfirmadas.map((a: any) => ({
          ...a,
          convite: convitesMap.get(a.convite_id)
        }));
      }
      console.log('✅ Convites carregados:', aulasConfirmadasComConvite.length);
      console.log('🔍 aulasConfirmadas query result:', {
        length: aulasConfirmadas?.length || 0,
        error: aulasError,
        data: aulasConfirmadas
      });
      if (aulasConfirmadasComConvite && aulasConfirmadasComConvite.length > 0) {
        aulasConfirmadasComConvite.forEach((a: any, idx: number) => {
          console.log(`  [${idx}] ID: ${a.id}, Status: ${a.status}, Convite ID: ${a.convite_id}, Convite Data: ${a.convite?.data_aula}`);
        });
      } else {
        console.log('⚠️ aulasConfirmadas está vazio ou nulo');
      }

      // Aulas agendadas (NOVA TABELA)
      // ✅ Buscar aulas onde: você é professor OU é aluno_id OU está em alunos_ids
      // Nota: alunos_ids é um JSON array, então usamos contains()
      const { data: aulasAgendadas } = await supabase
        .from('aulas')
        .select('*, aluno:profiles!aluno_id(name), professor:profiles!professor_id(name), alunos_ids')
        .or(`professor_id.eq.${user.id},aluno_id.eq.${user.id},alunos_ids.cs.["${user.id}"]`)
        .neq('status', 'cancelada')
        .order('data_hora', { ascending: true });

      console.log('🔍 Aulas agendadas encontradas:', aulasAgendadas?.length || 0);
      console.log('🔍 User ID:', user.id);
      console.log('🔍 Aulas agendadas raw:', aulasAgendadas);
      if (aulasAgendadas && aulasAgendadas.length > 0) {
        console.log('🔍 Primeira aula:', aulasAgendadas[0]);
        console.log('🔍 Data hora:', aulasAgendadas[0].data_hora);
      }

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

      // Torneios inscritos (via torneio_inscricoes)
      const { data: torneiosAgendados } = await supabase
        .from("torneio_inscricoes")
        .select(`
          *,
          torneio:torneios(id, nome, data_inicio, data_fim, local, status, categorias_aceitas, visibilidade, tipo_inscricao)
        `)
        .eq("jogador_id", user.id)
        .in("status", ["confirmada", "aprovada", "pendente"])
        .order("created_at", { ascending: false });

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
        .gte("data_fim", hoje.toISOString().split("T")[0])
        .order("data_inicio", { ascending: true })
        .limit(20);

      // ============ TRANSFORMAR EM EVENTOS ============

      const meus: Evento[] = [];
      const todos: Evento[] = [];

      // MEUS EVENTOS

      // Buscar nomes das academias
      const academiasIds = new Set(reservas?.map((r) => r.quadras?.academia_id).filter(Boolean));
      const { data: academias } = academiasIds.size > 0 ? await supabase
        .from("profiles")
        .select("id, name")
        .in("id", Array.from(academiasIds)) : { data: [] };
      
      const academiasMap = new Map(academias?.map((a) => [a.id, a.name]) || []);

      reservas?.forEach((r) => {
        const nomesCapitalizados: { [key: string]: string } = {
          "rapida": "Rápida",
          "saibro": "Saibro",
          "grama": "Grama",
          "cimento": "Cimento",
          "madeira": "Madeira",
        };
        
        const tipoFormatado = nomesCapitalizados[r.quadras?.tipo?.toLowerCase()] || 
                             (r.quadras?.tipo ? r.quadras.tipo.charAt(0).toUpperCase() + r.quadras.tipo.slice(1) : "N/A");
        
        const nomAcademia = academiasMap.get(r.quadras?.academia_id) || "Academia";
        console.log("Debug - academia_id:", r.quadras?.academia_id, "nome:", nomAcademia); // Debug
        
        // ✅ CORRIGIDO: Validar data antes de criar Date object
        let dataEvento: Date;
        try {
          // Se r.horario é timestamp completo (2026-04-06T08:00:00+00:00)
          if (r.horario && r.horario.includes('T')) {
            dataEvento = new Date(r.horario);
          } else {
            // Se r.horario é apenas HH:MM:SS
            dataEvento = new Date(r.data + "T" + (r.horario || "00:00:00"));
          }
          
          // Validar se a data é válida
          if (isNaN(dataEvento.getTime())) {
            dataEvento = new Date(r.data + "T00:00:00");
          }
        } catch (e) {
          console.warn('⚠️ Erro ao parsear data:', r.data, r.horario);
          dataEvento = new Date(r.data + "T00:00:00");
        }
        
        // ✅ CORRIGIDO: Extrair horário corretamente (timestamp ou string)
        let horariosFormatado = "--:--";
        try {
          if (r.horario) {
            if (r.horario.includes('T')) {
              // Timestamp: "2026-04-06T08:00:00+00:00" -> "08:00"
              const timestamp = new Date(r.horario);
              const horas = String(timestamp.getHours()).padStart(2, '0');
              const minutos = String(timestamp.getMinutes()).padStart(2, '0');
              horariosFormatado = `${horas}:${minutos}`;
            } else if (r.horario.includes(':')) {
              // String: "08:00:00" -> "08:00"
              horariosFormatado = r.horario.substring(0, 5);
            }
          }
        } catch (e) {
          console.warn('⚠️ Erro ao formatar horário:', e);
        }
        
        meus.push({
          id: r.id,
          tipo: "reserva",
          titulo: `Reserva - ${r.quadras?.nome || "Quadra"}`,
          subtitulo: nomAcademia,
          data: dataEvento,
          horario: horariosFormatado,
          status: r.status === "pendente" ? "Pendente" : "Confirmada",
          statusCor: r.status === "pendente" ? "#F59E0B" : "#10B981",
          icone: "tennisball",
          iconeCor: "#6D4AFF",
          detalhes: {
            ...r,
            tipo: tipoFormatado,
            coberta: r.quadras?.coberta,
          },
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

      console.log('🔍 Processando aulasConfirmadasComConvite:', aulasConfirmadasComConvite?.length || 0);
      aulasConfirmadasComConvite?.forEach((aceite: any) => {
        console.log('🎓 Aceite:', aceite.id, 'Convite:', aceite.convite_id, 'Tem convite?', !!aceite.convite);
        const convite = aceite.convite;
        if (!convite) return;
        // Corrigir timezone: criar data no formato local sem conversão UTC
        const [ano, mes, dia] = convite.data_aula.split("-");
        const [hora, minuto] = (convite.horario || "12:00").split(":");
        const dataAula = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia), parseInt(hora), parseInt(minuto));
        console.log('DEBUG Aula:', convite.tipo_aula, 'Data:', convite.data_aula, 'Hoje:', hoje.toISOString());
        // Filtrar eventos passados - comparar apenas datas
        const dataAulaOnly = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
        dataAulaOnly.setHours(0, 0, 0, 0);
        if (dataAulaOnly < hoje) {
          console.log('Aula filtrada (passada)');
          return;
        }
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

      // Aulas agendadas (NOVA TABELA)
      // ✅ Buscar nomes de todos os alunos para duplas/trios
      const nomesAlunos: { [key: string]: string } = {};
      if (aulasAgendadas && aulasAgendadas.length > 0) {
        const todosAlunosIds = new Set<string>();
        aulasAgendadas.forEach((aula: any) => {
          if (aula.alunos_ids) {
            const ids = typeof aula.alunos_ids === 'string' ? JSON.parse(aula.alunos_ids) : aula.alunos_ids;
            ids.forEach((id: string) => todosAlunosIds.add(id));
          }
          if (aula.aluno_id) todosAlunosIds.add(aula.aluno_id);
        });
        
        if (todosAlunosIds.size > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, name')
            .in('id', Array.from(todosAlunosIds));
          
          profiles?.forEach((p: any) => {
            nomesAlunos[p.id] = p.name;
          });
        }
      }
      
      aulasAgendadas?.forEach((aula: any) => {
        const dataHora = new Date(aula.data_hora);
        
        // ✅ Verificar se o usuário está em alunos_ids (para duplas/trios)
        let alunosIds: string[] = [];
        if (aula.alunos_ids) {
          if (typeof aula.alunos_ids === 'string') {
            try {
              const parsed = JSON.parse(aula.alunos_ids);
              alunosIds = Array.isArray(parsed) ? parsed : [aula.aluno_id];
            } catch (e) {
              console.error('❌ Erro ao fazer parse de alunos_ids:', e);
              alunosIds = [aula.aluno_id];
            }
          } else if (Array.isArray(aula.alunos_ids)) {
            alunosIds = aula.alunos_ids;
          }
        } else if (aula.aluno_id) {
          alunosIds = [aula.aluno_id];
        }
        
        // ✅ Filtrar: mostrar se você é professor OU está em alunos_ids
        const ehProfessor = aula.professor_id === user.id;
        const ehAluno = alunosIds.includes(user.id);
        if (!ehProfessor && !ehAluno) return;
        
        const nomeProfessor = aula.professor?.name || 'Professor';
        
        // ✅ Helper: Extrair 3 primeiros nomes
        const extrair3Nomes = (nome: string) => {
          if (!nome) return '';
          const partes = nome.trim().split(' ');
          if (partes.length <= 3) return nome;
          return partes.slice(0, 3).join(' ');
        };
        
        // Construir lista de alunos com 3 nomes
        let subtitulo = '';
        if (ehProfessor) {
          // Se você é professor, mostrar alunos
          if (alunosIds.length === 1) {
            subtitulo = extrair3Nomes(aula.aluno?.name || 'Aluno');
          } else {
            // ✅ Mostrar nomes de TODOS os alunos
            const nomesAulasIds = alunosIds.map(id => nomesAlunos[id] || 'Aluno');
            subtitulo = nomesAulasIds.map(n => extrair3Nomes(n)).join(' / ');
          }
        } else {
          // Se você é aluno, mostrar professor + outros alunos
          subtitulo = `Prof. ${extrair3Nomes(nomeProfessor)}`;
          const outrosAlunos = alunosIds.filter((id: string) => id !== user.id).map((id: string) => nomesAlunos[id] || 'Aluno');
          if (outrosAlunos.length > 0) {
            subtitulo += ` / ${outrosAlunos.map((n: string) => extrair3Nomes(n)).join(' / ')}`;
          }
        }
        
        // ✅ Converter UTC para local e extrair hora
        const dataHoraObj = new Date(aula.data_hora); // JavaScript converte UTC para local
        const horas = String(dataHoraObj.getHours()).padStart(2, '0');
        const minutos = String(dataHoraObj.getMinutes()).padStart(2, '0');
        const horarioFormatado = `${horas}:${minutos}`;
        
        // ✅ Badge para aula concluída (verde quando concluída)
        const badge = aula.concluida ? '✓ Concluída' : undefined;
        const badgeCor = aula.concluida ? '#10B981' : undefined; // Verde
        
        // Construir lista de alunos para exibir
        let nomesAlunosDisplay = '';
        if (!ehProfessor) {
          const outrosAlunos = alunosIds.filter((id: string) => id !== user.id).map((id: string) => nomesAlunos[id] || 'Aluno');
          const todosAlunosDisplay = [nomesAlunos[user.id] || 'Voce', ...outrosAlunos];
          nomesAlunosDisplay = `Aluno: ${todosAlunosDisplay.map((n: string) => n.split(' ').slice(0, 3).join(' ')).join(' / ')}`;
        }
        
        meus.push({
          id: aula.id,
          tipo: 'aula',
          titulo: 'Aula de Tênis',
          subtitulo: ehProfessor 
            ? `com ${subtitulo}` 
            : `Prof. ${nomeProfessor}`,
          data: dataHora,
          horario: horarioFormatado,
          local: aula.local,
          status: aula.concluida ? 'Concluída' : (aula.status === 'reposicao' ? 'Reposição' : 'Normal'),
          statusCor: aula.concluida ? '#10B981' : (aula.status === 'reposicao' ? '#F59E0B' : '#10B981'),
          icone: 'school',
          iconeCor: '#8B5CF6',
          badge: badge,
          badgeCor: badgeCor,
          detalhes: aula,
          nomesAlunos: nomesAlunosDisplay,
        });
      });

      clinicasInscritas?.forEach((ci) => {
        const clinica = ci.clinica;
        if (!clinica) return;
        const dataHora = new Date(clinica.data_hora);
        // Filtrar eventos passados
        if (dataHora < hoje) return;
        meus.push({
          id: clinica.id,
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
          inscricao_status: "inscrito",
        });
      });

      torneiosAgendados?.forEach((t) => {
        const torneio = t.torneio;
        if (!torneio) return;
        // Parse UTC correto: adicionar T00:00:00Z para evitar offset de fuso
        const dataInicio = new Date(torneio.data_inicio + "T00:00:00Z");
        const dataFim = torneio.data_fim ? new Date(torneio.data_fim + "T00:00:00Z") : null;
        const diaInicio = dataInicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
        const diaFim = dataFim ? dataFim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }) : null;
        const periodoStr = diaFim && diaFim !== diaInicio ? `${diaInicio} a ${diaFim}` : diaInicio;
        const statusInscricao = t.status === "confirmada" || t.status === "aprovada" ? "Inscrito" : "Pendente";
        const statusCor = t.status === "confirmada" || t.status === "aprovada" ? "#10B981" : "#F59E0B";
        meus.push({
          id: torneio.id,
          tipo: "torneio",
          titulo: torneio.nome || "Torneio",
          subtitulo: t.categoria ? `Categoria: ${t.categoria}` : (torneio.categorias_aceitas?.[0] || "Torneio"),
          data: dataInicio,
          horario: periodoStr,
          local: torneio.local,
          status: statusInscricao,
          statusCor: statusCor,
          icone: "trophy",
          iconeCor: "#e69710",
          detalhes: { ...torneio, inscricao: t },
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
         const inscritos = (a.vagas_total || 0) - (a.vagas_disponiveis || 0);
        todos.push({
          id: a.id,
          tipo: "aula",
          titulo: `Aula ${a.tipo_aula || ""}`
,
          subtitulo: `Prof. ${a.professor?.name || "Professor"}`,
          data: dataHora,
          horario: a.horario?.substring(0, 5) || "--:--",
          local: a.local,
          status: "Disponível",
          statusCor: "#10B981",
          icone: "school",
          iconeCor: "#8B5CF6",
          badge: `${inscritos}/${a.vagas_total || 0}`,
          badgeCor: "#F59E0B",
          detalhes: a,
          inscricao_status: "nao_inscrito",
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
        const inscritos = c.vagas_total - c.vagas_disponiveis;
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
          badge: `${inscritos}/${c.vagas_total}`,
          badgeCor: "#F59E0B",
          detalhes: c,
          inscricao_status: "nao_inscrito",
        });
      });

      torneiosAbertos?.forEach((t) => {
        // Parse UTC correto para evitar offset de fuso
        const dataInicio = new Date(t.data_inicio + "T00:00:00Z");
        const dataFim = t.data_fim ? new Date(t.data_fim + "T00:00:00Z") : null;
        const diaInicio = dataInicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
        const diaFim = dataFim ? dataFim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }) : null;
        const periodoStr = diaFim && diaFim !== diaInicio ? `${diaInicio} a ${diaFim}` : diaInicio;
        todos.push({
          id: t.id,
          tipo: "torneio",
          titulo: t.nome,
          subtitulo: t.local || "Torneio",
          data: dataInicio,
          horario: periodoStr,
          local: t.local,
          status: `${t.vagas_disponiveis || 0} vagas`,
          statusCor: "#F59E0B",
          icone: "trophy",
          iconeCor: "#e69710",
          badge: t.taxa_inscricao ? `R$ ${t.taxa_inscricao}` : "Gratuito",
          badgeCor: t.taxa_inscricao ? "#10B981" : "#6B7280",
          detalhes: t,
        });
      });

      // Marcar eventos de 'meus' como inscritos em 'todos'
      const idsInscritos = new Set(meus.map(e => e.id));
      todos.forEach(evento => {
        if (idsInscritos.has(evento.id)) {
          evento.inscricao_status = "inscrito";
        }
      });
      
      // Filtrar Meus Eventos: apenas futuros
      const meusEventosFuturos = meus.filter(evento => evento.data >= hoje);
      
      // Ordenar por data - Meus eventos por data crescente (mais próximos no topo)
      meusEventosFuturos.sort((a, b) => a.data.getTime() - b.data.getTime());
      todos.sort((a, b) => a.data.getTime() - b.data.getTime());
      
      setMeusEventos(meusEventosFuturos);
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
          // ✅ CORRIGIDO: Mostrar eventos da semana ATUAL (domingo a sábado)
          const inicioSemana = new Date(hoje);
          inicioSemana.setDate(hoje.getDate() - hoje.getDay());
          const fimSemana = new Date(inicioSemana);
          fimSemana.setDate(fimSemana.getDate() + 6);
          return dataE >= inicioSemana && dataE <= fimSemana;
        }
        if (filtroData === "mes") {
          // ✅ CORRIGIDO: Mostrar eventos do mês ATUAL
          const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
          const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
          return dataE >= inicioMes && dataE <= fimMes;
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

  function formatarNomeCategoria(categoria: string): string {
    if (!categoria) return "";
    return categoria
      .replace(/_/g, " ")
      .split(" ")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function renderEvento(evento: Evento) {
    return (
      <View
        key={evento.id}
        style={styles.card}
      >
        {/* ✅ Header: Título + Ícone + Status */}
        <View style={styles.cardHeaderNovo}>
          <View
            style={[
              styles.iconContainerNovo,
              { backgroundColor: evento.iconeCor + "15" },
            ]}
          >
            <Ionicons
              name={evento.icone}
              size={25}
              color={evento.iconeCor}
            />
          </View>
          <View style={styles.headerTextContainer}>
            <Text style={styles.cardTituloNovo}>{evento.titulo}</Text>
            <Text style={styles.cardSubtituloNovo}>{evento.subtitulo}</Text>
          </View>
          {evento.tipo !== "torneio" && (
            <View style={[styles.statusBadgeCompacto, { borderColor: evento.statusCor }]}>
              <Text style={[styles.statusBadgeTextCompacto, { color: evento.statusCor }]}>
                {evento.status}
              </Text>
            </View>
          )}
        </View>

        {/* ✅ Info: 2 Colunas para TODOS os eventos */}
        <View style={styles.infoDuasColunas}>
          {/* Coluna Esquerda */}
          <View style={styles.colunaEsquerda}>
            {/* Data */}
            <View style={styles.infoItemDuasCol}>
              <Ionicons name="calendar" size={16} color="#6B7280" />
              <Text style={styles.infoTextDuasCol}>
                {evento.tipo === "torneio" ? evento.horario : formatarData(evento.data)}
              </Text>
            </View>
            {/* Horário (não mostrar para torneio) */}
            {evento.tipo !== "torneio" && (
              <View style={styles.infoItemDuasCol}>
                <Ionicons name="time" size={16} color="#6B7280" />
                <Text style={styles.infoTextDuasCol}>{evento.horario}</Text>
              </View>
            )}
          </View>

          {/* Coluna Direita */}
          <View style={styles.colunaDireita}>
            {/* Reserva: Tipo e Cobertura */}
            {evento.tipo === "reserva" && (
              <>
                {evento.detalhes?.tipo && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="grid" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol}>{evento.detalhes.tipo}</Text>
                  </View>
                )}
                {evento.detalhes?.coberta !== undefined && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name={evento.detalhes.coberta ? "umbrella" : "sunny"} size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol}>{evento.detalhes.coberta ? "Coberta" : "Aberta"}</Text>
                  </View>
                )}
              </>
            )}

            {/* Aula: Alunos e Local */}
            {evento.tipo === "aula" && (
              <>
                {evento.nomesAlunos && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="people" size={16} color="#6B7280" />
                    <View style={styles.alunosContainer}>
                      {evento.nomesAlunos.replace(/^Aluno:\s*/, '').split(/\s*\/\s*/).map((nome, idx) => (
                        <Text key={idx} style={styles.infoTextDuasCol}>{nome}</Text>
                      ))}
                    </View>
                  </View>
                )}
                {evento.local && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="location" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol} numberOfLines={1}>{evento.local}</Text>
                  </View>
                )}
              </>
            )}

            {/* Amistoso: Local e Tipo de Quadra */}
            {evento.tipo === "amistoso" && (
              <>
                {evento.detalhes?.local && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="location" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol} numberOfLines={1}>{evento.detalhes.local}</Text>
                  </View>
                )}
                {evento.detalhes?.tipo_quadra && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="grid" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol}>{evento.detalhes.tipo_quadra}</Text>
                  </View>
                )}
              </>
            )}

            {/* Clínica: Local e Categoria */}
            {evento.tipo === "clinica" && (
              <>
                {evento.detalhes?.localizacao && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="location" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol} numberOfLines={1}>{evento.detalhes.localizacao}</Text>
                  </View>
                )}
                {(evento.detalhes?.nivel_minimo || evento.detalhes?.nivel_maximo) && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="medal" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol} numberOfLines={2}>{evento.detalhes.nivel_minimo} ao {evento.detalhes.nivel_maximo}</Text>
                  </View>
                )}
              </>
            )}

            {/* Torneio: Local, Visibilidade, Inscrição */}
            {evento.tipo === "torneio" && (
              <>
                {evento.detalhes?.local && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="location" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol} numberOfLines={1}>{evento.detalhes.local}</Text>
                  </View>
                )}
                {evento.detalhes?.visibilidade && (
                  <View style={styles.infoItemDuasCol}>
                    <Ionicons name="eye" size={16} color="#6B7280" />
                    <Text style={styles.infoTextDuasCol}>
                      {evento.detalhes.visibilidade === "privado" ? "Privado" : "Público"}
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* Divisor */}
        <View style={styles.divisor} />

        {/* Footer: Preço, Vagas e Info Extra */}
        <View style={styles.cardFooter}>
          {/* Preço */}
          {evento.tipo === "reserva" && evento.detalhes?.valor ? (
            <Text style={styles.precoValor}>R$ {evento.detalhes.valor.toFixed(2)}</Text>
          ) : evento.detalhes?.preco ? (
            <Text style={styles.precoValor}>R$ {evento.detalhes.preco.toFixed(2)}</Text>
          ) : null}
                   {/* Clínica: Inscritos */}
          {evento.tipo === "clinica" && evento.badge && (
            <View style={styles.inscritorContainer}>
              <Ionicons name="people" size={16} color="#9CA3AF" />
              <Text style={styles.inscritorText}>Inscritos: {evento.badge}</Text>
            </View>
          )}

          {/* Aula: Inscritos */}
          {evento.tipo === "aula" && evento.badge && (
            <View style={styles.inscritorContainer}>
              <Ionicons name="people" size={16} color="#9CA3AF" />
              <Text style={styles.inscritorText}>Inscritos: {evento.badge}</Text>
            </View>
          )}

          {/* Torneio: Inscrição */}
          {evento.tipo === "torneio" && evento.detalhes?.tipo_inscricao && (
            <View style={[styles.vagasContainer, { backgroundColor: '#EEF2FF' }]}>
              <Ionicons name="person-add" size={18} color="#6D4AFF" />
              <Text style={[styles.vagasValor, { color: '#6D4AFF' }]}>
                {evento.detalhes.tipo_inscricao === "por_elo" ? "Por ELO" : "Livre"}
              </Text>
            </View>
          )}
        </View>

        {/* Botões de ação */}
        <View style={styles.cardActions}>
          {/* Botão Ver Mais (apenas para aula/clínica) */}
          {(evento.tipo === "aula" || evento.tipo === "clinica") && (
            <TouchableOpacity
              style={styles.verMaisButton}
              onPress={() => {
                router.push({
                  pathname: "/convite/[id]",
                  params: { id: evento.id }
                });
              }}
            >
              <Text style={styles.verMaisText}>Ver Mais</Text>
              <Ionicons name="arrow-forward" size={16} color="#6D4AFF" />
            </TouchableOpacity>
          )}

          {/* Botões de ação (apenas em Todos os Eventos) */}
          {abaAtiva === "todos" && (
            <>
              {/* Botão WhatsApp */}
              {evento.detalhes.professor_whatsapp && (
                <TouchableOpacity
                  style={styles.whatsappButton}
                  onPress={(e: any) => {
                    e.stopPropagation();
                    const phone = evento.detalhes.professor_whatsapp.replace(/\D/g, "");
                    const message = encodeURIComponent(
                      `Olá! Vi seu evento "${evento.titulo}" no +Tennis e gostaria de mais informações.`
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
              style={[styles.actionButtonPrimary, evento.inscricao_status === "inscrito" && styles.actionButtonDisabled]}
              onPress={(e: any) => {
                if (evento.inscricao_status === "inscrito") return;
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
                  router.push(`/torneios/${evento.id}` as any);
                }
              }}
            >
              <Text style={[styles.actionButtonPrimaryText, evento.inscricao_status === "inscrito" && styles.actionButtonDisabledText]}>
                {evento.inscricao_status === "inscrito" ? (
                  "Inscrito"
                ) : (
                  <>
                    {evento.tipo === "amistoso" && "Aceitar"}
                    {evento.tipo === "aula" && "Aceitar"}
                    {evento.tipo === "clinica" && "Inscrever-se"}
                    {evento.tipo === "torneio" && "Ver mais"}
                  </>
                )}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#6D4AFF" />
            </TouchableOpacity>
            </>
          )}
        </View>

        {/* Badge de tipo - REMOVIDO para evitar duplicação com título */}
      </View>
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
  cardAlunosNovo: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "400",
    marginTop: 4,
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
    fontSize: 14,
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
  inscritorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inscritorText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#9CA3AF",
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
    width: 50,
    height: 50,
    borderRadius: 25,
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
    borderWidth: 1.5,
    borderColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  actionButtonPrimaryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  actionButtonDisabled: {
    backgroundColor: "#fff",
    opacity: 0.7,
    borderWidth: 1.5,
    borderColor: "#6D4AFF"
  },
  actionButtonDisabledText: {
    color: "#6D4AFF",
  },
  verMaisButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#EEF2FF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  verMaisText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  // ✅ ESTILOS PARA LAYOUT 2 COLUNAS
  statusBadgeCompacto: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: "#FFF",
  },
  statusBadgeTextCompacto: {
    fontSize: 11,
    fontWeight: "600",
  },
  infoDuasColunas: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 8,
  },
  colunaEsquerda: {
    flex: 1,
    gap: 6,
  },
  colunaDireita: {
    flex: 0.8,
    gap: 6,
  },
  infoItemDuasCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoTextDuasCol: {
    fontSize: 13,
    color: "#4B5563",
    fontWeight: "500",
    flexShrink: 1,
  },
  divisorCompacto: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 8,
  },
  alunosLabel: {
    fontSize: 13,
    color: "#4B5563",
    fontWeight: "500",
    marginBottom: 8,
  },
  alunosContainer: {
    gap: 2,
  },
});
