# Funções Edge do Supabase - +Tennis

## 📋 Pré-requisitos

1. **Instalar Supabase CLI:**
```bash
npm install -g supabase
```

2. **Login no Supabase:**
```bash
supabase login
```

3. **Linkar projeto:**
```bash
supabase link --project-ref YOUR_PROJECT_REF
```

## 🚀 Deploy da Função de Notificações

### 1. Deploy da função
```bash
supabase functions deploy send-push-notification
```

### 2. Configurar variáveis de ambiente (se necessário)
As variáveis `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são automaticamente injetadas pelo Supabase.

### 3. Testar a função

**Via curl:**
```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-push-notification \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-uuid-here",
    "title": "Teste",
    "body": "Mensagem de teste",
    "notificationType": "mensagens_avisos"
  }'
```

**Via app (já implementado):**
```typescript
import { sendPushNotification } from '../lib/notifications';

await sendPushNotification({
  userId: 'user-uuid',
  title: 'Teste',
  body: 'Mensagem de teste',
  notificationType: 'mensagens_avisos'
});
```

## 📦 Estrutura

```
supabase/functions/
├── send-push-notification.ts  # Função principal de envio
└── README.md                   # Este arquivo
```

## 🔧 Como Funciona

1. **App chama a função** via `supabase.functions.invoke()`
2. **Função valida preferências** do usuário no banco
3. **Busca tokens** do dispositivo do usuário
4. **Envia para Expo Push API** se tudo estiver OK
5. **Salva no histórico** para auditoria

## 🎯 Tipos de Notificação Disponíveis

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

## 🛡️ Segurança

- ✅ Valida preferências do usuário antes de enviar
- ✅ Respeita configuração de "notificações desativadas"
- ✅ Registra histórico de todas as notificações
- ✅ Usa Service Role Key apenas no servidor

## 📝 Logs

Para ver logs da função:
```bash
supabase functions logs send-push-notification
```

## 🔄 Atualizar Função

Sempre que modificar o código:
```bash
supabase functions deploy send-push-notification
```

## 🧪 Teste Local

Para testar localmente:
```bash
supabase functions serve send-push-notification
```

Depois chame em `http://localhost:54321/functions/v1/send-push-notification`
