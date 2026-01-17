# 🔔 Sistema de Notificações Push - +Tennis

## ✅ Status da Implementação

### Fase 1: Infraestrutura ✅
- [x] Dependência `expo-notifications` adicionada
- [x] Plugin configurado no `app.json`
- [x] Hook `useNotifications` criado
- [x] Registro automático de tokens

### Fase 2: Banco de Dados ✅
- [x] Tabela `push_tokens` (armazena tokens dos dispositivos)
- [x] Tabela `notification_preferences` (preferências do usuário)
- [x] Tabela `notifications_history` (histórico de envios)
- [x] 6 índices para performance
- [x] 3 triggers automáticos
- [x] RLS policies configuradas

### Fase 3: Interface do Usuário ✅
- [x] Tela de preferências (`app/configuracoes/notificacoes.tsx`)
- [x] 20 opções de notificações personalizáveis
- [x] 5 categorias (Torneios, Amistosos, Aulas, Promoções, Social)
- [x] Switch principal para ativar/desativar tudo

### Fase 4: Sistema de Envio ✅
- [x] Edge Function `send-push-notification` (Supabase)
- [x] Helper `lib/notifications.ts` com 20+ funções
- [x] Validação automática de preferências
- [x] Registro no histórico

### Fase 5: Integrações ✅
- [x] Notificação ao criar torneio público
- [x] Notificação ao confirmar inscrição

---

## 📋 Integrações Pendentes (Opcional)

### Torneios
- [ ] Notificar resultados de partidas
- [ ] Notificar lembretes de partidas (1h antes)
- [ ] Notificar mudanças de chaves/horários

### Amistosos
- [ ] Notificar convites para amistosos
- [ ] Notificar confirmações de presença
- [ ] Notificar cancelamentos
- [ ] Notificar lembretes (1h antes)

### Aulas
- [ ] Notificar convites para aulas
- [ ] Notificar confirmações
- [ ] Notificar cancelamentos
- [ ] Notificar lembretes (1h antes)

### Promoções
- [ ] Notificar promoções de lojas
- [ ] Notificar eventos especiais
- [ ] Notificar descontos

### Mensagens
- [ ] Notificar novas mensagens no chat
- [ ] Notificar avisos do sistema
- [ ] Notificar atividades de quem você segue
- [ ] Notificar curtidas

---

## 🚀 Como Usar

### 1. Enviar Notificação Simples

```typescript
import { sendPushNotification } from '../lib/notifications';

await sendPushNotification({
  userId: 'user-uuid',
  title: 'Novo Torneio!',
  body: 'Torneio de Verão está aberto para inscrições',
  notificationType: 'torneios_novos',
  data: { type: 'torneio', torneioId: 'torneio-123' }
});
```

### 2. Enviar para Múltiplos Usuários

```typescript
import { notifyNewTournament } from '../lib/notifications';

const userIds = ['user-1', 'user-2', 'user-3'];
await notifyNewTournament(userIds, 'Torneio de Verão', 'torneio-123');
```

### 3. Notificações Específicas

```typescript
// Inscrição confirmada
await notifyTournamentRegistration(userId, 'Torneio de Verão', torneioId);

// Convite para amistoso
await notifyFriendlyMatchInvite(userId, 'João Silva', '15/01 às 18h', matchId);

// Lembrete de aula
await notifyLessonReminder(userId, '16/01 às 10h', 'Quadra Central', aulaId);
```

---

## 🔧 Deploy da Edge Function

### 1. Instalar Supabase CLI
```bash
npm install -g supabase
```

### 2. Login
```bash
supabase login
```

### 3. Linkar Projeto
```bash
supabase link --project-ref 53e58bb9-2593-46db-89e7-286a1b5e16f3
```

### 4. Deploy
```bash
cd supabase/functions
supabase functions deploy send-push-notification
```

---

## 📱 Testar Notificações

### 1. Notificação Local (Teste)
```typescript
import { sendLocalNotification } from '../hooks/useNotifications';

await sendLocalNotification(
  'Teste',
  'Esta é uma notificação de teste',
  { type: 'teste' }
);
```

### 2. Notificação Agendada
```typescript
import { scheduleNotification } from '../hooks/useNotifications';

// Agendar para daqui a 10 segundos
await scheduleNotification(
  'Lembrete',
  'Sua partida começa em breve!',
  10,
  { type: 'lembrete' }
);
```

---

## 🎯 Tipos de Notificação

### Torneios
- `torneios_novos` - Novos torneios criados
- `torneios_inscricoes` - Confirmações de inscrição
- `torneios_resultados` - Resultados de partidas
- `torneios_lembretes` - Lembretes de partidas

### Amistosos
- `amistosos_convites` - Convites para amistosos
- `amistosos_confirmacoes` - Confirmações de presença
- `amistosos_cancelamentos` - Cancelamentos
- `amistosos_lembretes` - Lembretes

### Aulas
- `aulas_convites` - Convites para aulas
- `aulas_confirmacoes` - Confirmações
- `aulas_cancelamentos` - Cancelamentos
- `aulas_lembretes` - Lembretes

### Promoções
- `promocoes_lojas` - Promoções de lojas
- `promocoes_eventos` - Eventos especiais
- `promocoes_descontos` - Descontos

### Mensagens
- `mensagens_chat` - Mensagens no chat
- `mensagens_avisos` - Avisos do sistema
- `social_seguindo` - Atividades de quem você segue
- `social_curtidas` - Curtidas em suas publicações

---

## 🛡️ Segurança

✅ **Validação de Preferências**: Antes de enviar, verifica se o usuário quer receber aquele tipo de notificação

✅ **RLS Policies**: Apenas o próprio usuário pode ver/editar suas preferências

✅ **Histórico**: Todas as notificações são registradas para auditoria

✅ **Tokens Seguros**: Tokens são armazenados de forma segura no Supabase

---

## 📊 Monitoramento

### Ver Histórico de Notificações
```sql
SELECT * FROM notifications_history
WHERE user_id = 'user-uuid'
ORDER BY sent_at DESC
LIMIT 50;
```

### Ver Preferências de um Usuário
```sql
SELECT * FROM notification_preferences
WHERE user_id = 'user-uuid';
```

### Ver Tokens Ativos
```sql
SELECT * FROM push_tokens
WHERE user_id = 'user-uuid'
AND last_used_at > NOW() - INTERVAL '30 days';
```

---

## 🎨 Personalização

### Mudar Cor da Notificação
Editar `app.json`:
```json
{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "color": "#6D4AFF"  // Cor roxa do +Tennis
        }
      ]
    ]
  }
}
```

### Adicionar Som Customizado
1. Adicionar arquivo `.wav` em `assets/sounds/`
2. Atualizar `app.json`:
```json
{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "sounds": ["./assets/sounds/notification.wav"]
        }
      ]
    ]
  }
}
```

---

## 🐛 Troubleshooting

### Notificações não aparecem
1. Verificar se o usuário deu permissão
2. Verificar se as preferências estão ativadas
3. Verificar se o token foi salvo no banco
4. Verificar logs da Edge Function: `supabase functions logs send-push-notification`

### Token não é registrado
1. Verificar se está rodando em dispositivo físico (não funciona em simulador)
2. Verificar se o `projectId` está correto no `useNotifications.ts`
3. Verificar conexão com internet

### Edge Function falha
1. Verificar se foi feito deploy: `supabase functions list`
2. Verificar logs: `supabase functions logs send-push-notification`
3. Testar localmente: `supabase functions serve send-push-notification`

---

## 📚 Documentação Adicional

- [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)
- [Expo Push API](https://docs.expo.dev/push-notifications/overview/)

---

## ✨ Próximos Passos

1. **Deploy da Edge Function** (obrigatório para funcionar)
2. **Testar em dispositivo físico** (iOS ou Android)
3. **Integrar com mais eventos** (conforme necessário)
4. **Adicionar analytics** (opcional - ver quantas notificações foram abertas)
5. **Adicionar deep linking** (já preparado - navega para tela correta ao tocar)

---

**Desenvolvido para +Tennis** 🎾
Versão 1.0.0 - Janeiro 2026
