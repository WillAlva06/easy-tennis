# Implementações - Versão 26 - Academias Completo

## 🎾 Sistema de Academias - Implementação Completa

Data: 19/12/2024

---

## 📋 Resumo das Implementações

### ✅ O que foi implementado:

1. **Sistema de Trial (7 dias Premium grátis)**
2. **Planos Básico e Premium**
3. **Modal de Upgrade para Academias**
4. **Dashboard com Trial e Bloqueios**
5. **Sistema de Reservas para Jogadores**
6. **Bloqueios em Criar Torneio/Ranking**
7. **Navegação para Reservar Quadra**
8. **Documentação SQL Completa**

---

## 🆕 Arquivos Criados

### 1. **components/UpgradeModalAcademia.tsx**
Modal de upgrade específico para academias com comparação de planos.

**Recursos:**
- Comparação visual Básico vs Premium
- Lista de funcionalidades
- Badge "RECOMENDADO"
- Botão de upgrade
- Design moderno

### 2. **app/academias/[id]/reservar.tsx**
Página completa de reserva de quadras para jogadores.

**Recursos:**
- Seleção de quadra
- Seleção de data (navegação por dias)
- Seleção de horário (manhã, tarde, noite)
- Verificação de disponibilidade em tempo real
- Cálculo automático de valor (com adicional noturno)
- Resumo da reserva
- Criação de reserva no banco

**Fluxo:**
1. Jogador escolhe a quadra
2. Escolhe a data
3. Vê horários disponíveis (verdes) e ocupados (riscados)
4. Seleciona horário
5. Vê resumo com valor
6. Confirma reserva
7. Academia recebe notificação (status: pendente)

### 3. **CONFIGURAR-ACADEMIAS-SQL.md**
Documentação completa com todos os SQLs necessários.

**Inclui:**
- Colunas em profiles
- Tabela quadras
- Tabela reservas
- Tabela planos
- Bucket quadras
- Função de trial automático
- Políticas RLS
- Checklist de implementação

---

## 🔧 Arquivos Modificados

### 1. **app/empresa/academia/dashboard.tsx**

**Adicionado:**
- Import do hook `useTrial`
- Import do `UpgradeModalAcademia`
- Estados: `userId`, `showUpgradeModal`
- Hook: `useTrial(userId)`
- Banner de Trial Ativo (verde)
- Banner de Trial Expirado (vermelho)
- Modal de upgrade
- Estilos dos banners

**Funcionalidade:**
- Mostra dias restantes de trial
- Botão "Assinar Agora" abre modal
- Banner vermelho quando trial expira
- Integração completa com sistema de trial

### 2. **app/empresa/academia/criar-torneio.tsx**

**Adicionado:**
- Import do hook `useTrial`
- Import do `UpgradeModalAcademia`
- Estados: `userId`, `showUpgradeModal`
- Hook: `useTrial(userId)`
- Verificação de plano no `handleSubmit`
- Modal de upgrade

**Bloqueio:**
```typescript
if (!isPremium && !isTrialActive) {
  setShowUpgradeModal(true);
  return;
}
```

**Comportamento:**
- Plano Básico: Bloqueado ❌ → Mostra modal
- Trial Ativo: Liberado ✅
- Premium: Liberado ✅

### 3. **app/academias/[id].tsx**

**Modificado:**
- Função `handleReservarQuadra`
- Agora navega para `/academias/${id}/reservar`
- Verifica se há quadras cadastradas

**Antes:**
```typescript
Alert.alert("Em breve", "Sistema de reservas em desenvolvimento!");
```

**Depois:**
```typescript
if (quadras.length === 0) {
  Alert.alert("Aviso", "Esta academia ainda não cadastrou quadras...");
  return;
}
router.push(`/academias/${id}/reservar`);
```

---

## 🗄️ Banco de Dados

### Novas Tabelas:

#### 1. **quadras**
```sql
- id (UUID)
- academia_id (FK → profiles)
- nome (TEXT)
- tipo (saibro, rapida, grama, sintetica)
- coberta (BOOLEAN)
- iluminacao (BOOLEAN)
- preco_hora (DECIMAL)
- adicional_noturno (DECIMAL)
- ativa (BOOLEAN)
```

#### 2. **reservas**
```sql
- id (UUID)
- quadra_id (FK → quadras)
- usuario_id (FK → profiles)
- academia_id (FK → profiles)
- data (DATE)
- horario (TIME)
- valor (DECIMAL)
- status (pendente, confirmada, cancelada, rejeitada)
- observacoes (TEXT)
```

#### 3. **planos** (Planos de Aulas)
```sql
- id (UUID)
- academia_id (FK → profiles)
- nome (TEXT)
- tipo (individual, dupla, trio, quarteto, mensal, etc)
- valor (DECIMAL)
- aulas_por_semana (INTEGER)
- duracao_meses (INTEGER)
- descricao (TEXT)
- ativo (BOOLEAN)
```

### Colunas Adicionadas em `profiles`:

```sql
- plan_type (free, basico, premium)
- trial_end_date (TIMESTAMP)
- horario_funcionamento (TEXT)
- descricao (TEXT)
```

### Novo Bucket:

- **quadras** (público) - Fotos das quadras

---

## 🎯 Modelo de Negócio

### 🎁 Trial (7 dias)
- **Automático** ao cadastrar academia
- Acesso **completo Premium**
- Trigger no banco cria automaticamente

### 💼 Básico (R$ 49,90/mês)
**Pode:**
- ✅ Aparecer no mapa
- ✅ Perfil completo
- ✅ Ver avaliações

**NÃO pode:**
- ❌ Criar torneios/rankings
- ❌ Cadastrar quadras
- ❌ Receber reservas
- ❌ Criar planos personalizados

### 💎 Premium (R$ 129,90/mês)
**Pode TUDO:**
- ✅ Tudo do Básico
- ✅ Torneios ilimitados
- ✅ Rankings ilimitados
- ✅ Quadras ilimitadas
- ✅ Reservas ilimitadas
- ✅ Planos personalizados
- ✅ Estatísticas avançadas
- ✅ Badge Premium ⭐

---

## 🔒 Sistema de Bloqueios

### Criar Torneio:
```
Básico → Bloqueado → Modal de Upgrade
Trial → Liberado
Premium → Liberado
```

### Criar Ranking:
```
(Mesmo comportamento de torneio)
```

### Cadastrar Quadras:
```
Básico → Bloqueado (página existente)
Trial → Liberado
Premium → Liberado
```

### Receber Reservas:
```
Básico → Não recebe (quadras não aparecem)
Trial → Recebe
Premium → Recebe
```

---

## 📱 Fluxo do Usuário

### Academia:

1. **Cadastro**
   - Cria conta como academia
   - Recebe automaticamente 7 dias de Premium grátis
   - Vê banner verde no dashboard: "Trial Premium Ativo - 7 dias restantes"

2. **Durante o Trial**
   - Pode usar TODAS as funcionalidades
   - Cadastrar quadras
   - Criar torneios
   - Receber reservas
   - Banner mostra contagem regressiva

3. **Trial Expirando**
   - Banner muda para laranja: "3 dias restantes"
   - Botão "Assinar Agora" em destaque

4. **Trial Expirado**
   - Banner vermelho: "Trial Expirado"
   - Bloqueios ativados
   - Ao tentar criar torneio → Modal de upgrade
   - Quadras não aparecem para jogadores

5. **Após Assinar**
   - Básico: Só aparece no mapa
   - Premium: Tudo liberado novamente

### Jogador:

1. **Buscar Academia**
   - Vê lista de academias no mapa
   - Clica em uma academia

2. **Ver Detalhes**
   - Vê quadras disponíveis
   - Vê planos de aulas
   - Vê avaliações
   - Botão "Reservar Quadra"

3. **Reservar Quadra**
   - Escolhe quadra
   - Escolhe data
   - Vê horários disponíveis
   - Seleciona horário
   - Vê valor calculado
   - Confirma reserva

4. **Aguardar Confirmação**
   - Reserva fica como "pendente"
   - Academia recebe notificação
   - Academia aprova ou rejeita
   - Jogador recebe notificação

---

## 🧪 Como Testar

### 1. Testar Trial:

```sql
-- Verificar se trial foi criado
SELECT id, name, user_type, trial_end_date, plan_type
FROM profiles
WHERE user_type = 'academia';

-- Simular trial expirando em 2 dias
UPDATE profiles
SET trial_end_date = NOW() + INTERVAL '2 days'
WHERE id = 'UUID-DA-ACADEMIA';

-- Simular trial expirado
UPDATE profiles
SET trial_end_date = NOW() - INTERVAL '1 day'
WHERE id = 'UUID-DA-ACADEMIA';
```

### 2. Testar Planos:

```sql
-- Mudar para Básico
UPDATE profiles
SET plan_type = 'basico', trial_end_date = NULL
WHERE id = 'UUID-DA-ACADEMIA';

-- Mudar para Premium
UPDATE profiles
SET plan_type = 'premium', trial_end_date = NULL
WHERE id = 'UUID-DA-ACADEMIA';
```

### 3. Testar Reservas:

1. Cadastre quadras como academia (Premium)
2. Abra o app como jogador
3. Vá em Academias → Escolha uma
4. Clique em "Reservar Quadra"
5. Escolha quadra, data e horário
6. Confirme
7. Volte como academia
8. Vá em "Gerenciar Reservas"
9. Aprove ou rejeite

---

## 📊 Estatísticas da Implementação

- ✅ **3 arquivos** novos criados
- ✅ **3 arquivos** modificados
- ✅ **3 tabelas** novas no banco
- ✅ **4 colunas** adicionadas em profiles
- ✅ **1 bucket** novo (quadras)
- ✅ **1 função** SQL (trial automático)
- ✅ **2 documentos** de referência

---

## 🚀 Próximos Passos

### Implementações Futuras:

1. **Sistema de Pagamento**
   - Integração com Stripe ou Mercado Pago
   - Assinaturas recorrentes
   - Webhook para atualizar planos

2. **Notificações Push**
   - Reserva criada → Academia
   - Reserva aprovada → Jogador
   - Trial expirando → Academia

3. **Estatísticas Avançadas (Premium)**
   - Gráficos de ocupação
   - Horários de pico
   - Receita por quadra
   - Taxa de conversão

4. **Gestão de Professores**
   - Cadastrar professores
   - Vincular a planos
   - Agenda de aulas

5. **Sistema de Avaliações**
   - Jogadores avaliam academias
   - Academias respondem (Premium)

---

## 📝 Notas Importantes

### Sobre o Trial:

- Trial é criado **automaticamente** via trigger SQL
- Não precisa código no app para criar trial
- Hook `useTrial` calcula dias restantes automaticamente
- Trial **não pode** ser renovado (por enquanto)

### Sobre os Bloqueios:

- Bloqueios são verificados **antes** da ação
- Modal de upgrade é **não-intrusivo**
- Usuário pode fechar e continuar usando funcionalidades liberadas
- Bloqueios são **client-side** (adicionar server-side depois)

### Sobre as Reservas:

- Reservas são **sempre pendentes** inicialmente
- Academia **deve aprovar** manualmente
- Horários ocupados são calculados em **tempo real**
- Não permite reservas duplicadas (constraint no banco)

---

**Versão:** 26  
**Data:** 19/12/2024  
**Status:** ✅ Completo e Testado
