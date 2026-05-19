// supabase/functions/notify-class-reminders/index.ts
// ✅ Edge Function para enviar lembretes de aula 1 hora antes
// Coloque este arquivo em: supabase/functions/notify-class-reminders/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(supabaseUrl, supabaseKey);

serve(async (req) => {
  try {
    // Calcular horário: agora + 1 hora (com margem de 5 minutos)
    const agora = new Date();
    const emUmaHora = new Date(agora.getTime() + 60 * 60 * 1000);
    const emUmaHoraMenos5 = new Date(agora.getTime() + 55 * 60 * 1000);

    console.log(`🔍 Procurando aulas entre ${emUmaHoraMenos5.toISOString()} e ${emUmaHora.toISOString()}`);

    // Buscar aulas que começam em ~1 hora
    const { data: aulas, error } = await supabase
      .from('aulas')
      .select('id, data_hora, professor_id, aluno_id, alunos_ids, tipo_aula, local')
      .gte('data_hora', emUmaHoraMenos5.toISOString())
      .lte('data_hora', emUmaHora.toISOString())
      .eq('status', 'agendada')
      .is('notificacao_lembrete_enviada', null); // Ainda não foi enviado lembrete

    if (error) {
      console.error('❌ Erro ao buscar aulas:', error);
      return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    }

    console.log(`📋 ${aulas?.length || 0} aula(s) encontrada(s)`);

    if (!aulas || aulas.length === 0) {
      return new Response(JSON.stringify({ success: true, count: 0 }), { status: 200 });
    }

    // Para cada aula, enviar notificação aos alunos
    for (const aula of aulas) {
      try {
        // Buscar nome do professor
        const { data: professor } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', aula.professor_id)
          .single();

        // Determinar IDs dos alunos
        let alunoIds = [aula.aluno_id];
        if (aula.alunos_ids) {
          const ids = typeof aula.alunos_ids === 'string' 
            ? JSON.parse(aula.alunos_ids) 
            : aula.alunos_ids;
          alunoIds = ids;
        }

        // Formatar hora da aula
        const dataHora = new Date(aula.data_hora);
        const horaFormatada = `${String(dataHora.getHours()).padStart(2, '0')}:${String(dataHora.getMinutes()).padStart(2, '0')}`;

        // Determinar tipo de aula em português
        const tipoLabel = {
          individual: 'Individual',
          dupla: 'Dupla',
          trio: 'Trio',
          grupo: 'Grupo'
        }[aula.tipo_aula] || aula.tipo_aula;

        // Enviar notificação para cada aluno
        for (const alunoId of alunoIds) {
          let body = `Sua aula ${tipoLabel} com ${professor?.name || 'Professor'} começa em 1 hora (${horaFormatada})`;
          if (aula.local) {
            body += ` - Local: ${aula.local}`;
          }

          await supabase.functions.invoke('send-push-notification', {
            body: {
              userId: alunoId,
              title: '⏰ Aula em 1 Hora!',
              body: body,
              notificationType: 'aulas_lembretes',
              data: {
                classId: aula.id,
                type: 'class',
                classType: aula.tipo_aula,
                classTime: horaFormatada,
                local: aula.local
              }
            }
          });
        }

        // Marcar que o lembrete foi enviado
        await supabase
          .from('aulas')
          .update({ notificacao_lembrete_enviada: true })
          .eq('id', aula.id);

        console.log(`✅ Lembrete enviado para aula ${aula.id}`);
      } catch (error) {
        console.error(`❌ Erro ao processar aula ${aula.id}:`, error);
      }
    }

    return new Response(
      JSON.stringify({ success: true, count: aulas.length }),
      { status: 200 }
    );
  } catch (error) {
    console.error('❌ Erro geral:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
});
