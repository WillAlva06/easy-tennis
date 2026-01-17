# ✅ Checklist de Deploy - Sistema de Notificações Push

## 🎯 ANTES DE PUBLICAR NO APP STORE/GOOGLE PLAY

### 1. Deploy da Edge Function ⚠️ OBRIGATÓRIO

```bash
# 1. Instalar Supabase CLI (se ainda não tiver)
npm install -g supabase

# 2. Login no Supabase
supabase login

# 3. Linkar seu projeto
supabase link --project-ref 53e58bb9-2593-46db-89e7-286a1b5e16f3

# 4. Deploy da função
cd supabase/functions
supabase functions deploy send-push-notification

# 5. Verificar se funcionou
supabase functions list
```

**Status:** ⬜ Não feito | ✅ Feito

---

### 2. Adicionar Link no Menu

Adicionar botão para acessar as preferências de notificações no menu de configurações do app.

**Onde:** Em alguma tela de configurações/perfil do app

**Código:**
```typescript
<TouchableOpacity 
  onPress={() => router.push('/configuracoes/notificacoes')}
  style={styles.menuItem}
>
  <Ionicons name="notifications" size={24} color="#6D4AFF" />
  <Text style={styles.menuText}>Notificações</Text>
  <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
</TouchableOpacity>
```

**Status:** ⬜ Não feito | ✅ Feito

---

### 3. Testar em Dispositivo Físico

**Importante:** Notificações push NÃO funcionam em simuladores!

**Testes a fazer:**

- [ ] Abrir app e verificar se solicita permissões de notificação
- [ ] Aceitar permissões
- [ ] Verificar se token foi salvo no banco (consultar tabela `push_tokens`)
- [ ] Criar um torneio público
- [ ] Verificar se notificação chegou em outro dispositivo
- [ ] Tocar na notificação e ver se abre o app
- [ ] Abrir tela de preferências
- [ ] Desativar uma categoria
- [ ] Tentar enviar notificação daquela categoria
- [ ] Verificar se NÃO recebeu (respeitou preferência)

**Status:** ⬜ Não testado | ✅ Testado

---

### 4. Verificar Banco de Dados

Conectar no Supabase e verificar:

```sql
-- Ver se tokens estão sendo salvos
SELECT * FROM push_tokens ORDER BY created_at DESC LIMIT 10;

-- Ver se preferências estão sendo criadas
SELECT * FROM notification_preferences ORDER BY created_at DESC LIMIT 10;

-- Ver histórico de notificações
SELECT * FROM notifications_history ORDER BY sent_at DESC LIMIT 10;
```

**Status:** ⬜ Não verificado | ✅ Verificado

---

### 5. Atualizar package.json (se necessário)

Verificar se a dependência foi adicionada:

```json
{
  "dependencies": {
    "expo-notifications": "~0.28.1",
    "expo-device": "~6.0.2"
  }
}
```

Se não estiver, rodar:
```bash
npx expo install expo-notifications expo-device
```

**Status:** ⬜ Não verificado | ✅ Verificado

---

### 6. Rebuild do App

Após adicionar o plugin de notificações, é necessário fazer rebuild:

```bash
# Para iOS
eas build --platform ios --profile production

# Para Android
eas build --platform android --profile production
```

**Status:** ⬜ Não feito | ✅ Feito

---

### 7. Configurar Certificados (iOS)

Para iOS, é necessário configurar certificado de push notifications:

1. Acessar [Apple Developer](https://developer.apple.com)
2. Ir em Certificates, Identifiers & Profiles
3. Criar/atualizar App ID com Push Notifications habilitado
4. Criar certificado de push notifications
5. Fazer upload no Expo: `eas credentials`

**Status:** ⬜ Não feito | ✅ Feito | ⬜ Não aplicável (só Android)

---

### 8. Testar Notificações Locais

Antes de testar com servidor, testar notificações locais:

```typescript
import { sendLocalNotification } from '../hooks/useNotifications';

// Em qualquer tela, adicionar botão de teste:
<Button 
  title="Testar Notificação"
  onPress={() => sendLocalNotification(
    'Teste',
    'Esta é uma notificação de teste',
    { type: 'teste' }
  )}
/>
```

**Status:** ⬜ Não testado | ✅ Testado

---

### 9. Documentar para Equipe

Compartilhar com a equipe:
- `RESUMO-NOTIFICACOES-PUSH.md` - Resumo executivo
- `INTEGRACAO-NOTIFICACOES.md` - Guia completo
- `supabase/functions/README.md` - Deploy da função

**Status:** ⬜ Não compartilhado | ✅ Compartilhado

---

### 10. Monitoramento Pós-Deploy

Após publicar, monitorar:

```bash
# Ver logs da Edge Function
supabase functions logs send-push-notification

# Ver erros
supabase functions logs send-push-notification --level error
```

**Métricas a acompanhar:**
- Quantas notificações foram enviadas
- Quantas falharam
- Taxa de abertura (opcional - requer analytics)

**Status:** ⬜ Não configurado | ✅ Configurado

---

## 🚨 PROBLEMAS COMUNS

### Notificações não chegam
1. ✅ Verificar se Edge Function foi deployada: `supabase functions list`
2. ✅ Verificar logs: `supabase functions logs send-push-notification`
3. ✅ Verificar se token foi salvo: `SELECT * FROM push_tokens WHERE user_id = 'seu-user-id'`
4. ✅ Verificar preferências: `SELECT * FROM notification_preferences WHERE user_id = 'seu-user-id'`

### Token não é registrado
1. ✅ Testar em dispositivo físico (não funciona em simulador)
2. ✅ Verificar se permissões foram concedidas
3. ✅ Verificar console do app para erros
4. ✅ Verificar se `projectId` está correto em `hooks/useNotifications.ts`

### Edge Function falha
1. ✅ Verificar se foi deployada: `supabase functions list`
2. ✅ Ver logs de erro: `supabase functions logs send-push-notification --level error`
3. ✅ Testar localmente: `supabase functions serve send-push-notification`
4. ✅ Verificar variáveis de ambiente no Supabase

---

## 📊 RESUMO DO STATUS

| Item | Status | Prioridade |
|------|--------|-----------|
| Deploy Edge Function | ⬜ | 🔴 CRÍTICO |
| Link no Menu | ⬜ | 🟡 IMPORTANTE |
| Teste em Dispositivo | ⬜ | 🔴 CRÍTICO |
| Verificar Banco | ⬜ | 🟢 BAIXA |
| Atualizar package.json | ⬜ | 🟡 IMPORTANTE |
| Rebuild do App | ⬜ | 🔴 CRÍTICO |
| Certificados iOS | ⬜ | 🟡 IMPORTANTE |
| Teste Local | ⬜ | 🟢 BAIXA |
| Documentar Equipe | ⬜ | 🟢 BAIXA |
| Monitoramento | ⬜ | 🟢 BAIXA |

---

## ✅ QUANDO ESTIVER TUDO PRONTO

Marcar todos os itens críticos e importantes como ✅

Então:
1. Fazer build de produção
2. Submeter para App Store/Google Play
3. Aguardar aprovação
4. Publicar! 🚀

---

**Boa sorte com o lançamento do +Tennis!** 🎾

**Dúvidas?** Consultar:
- `RESUMO-NOTIFICACOES-PUSH.md`
- `INTEGRACAO-NOTIFICACOES.md`
- `supabase/functions/README.md`
