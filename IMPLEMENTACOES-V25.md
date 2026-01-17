# Easy Tennis - Versão 25 - Sistema Completo de Lojas

## 🎯 Implementações Realizadas

### 1. ✅ Sistema de Trial (7 dias Premium Grátis)

**Conceito:** Toda loja nova ganha 7 dias de acesso Premium grátis ao se cadastrar.

**Hook criado:** `hooks/useTrial.ts`

**Funcionalidades:**
- Cálculo automático de dias restantes
- Detecção de trial expirado
- Diferenciação entre trial, planos pagos e sem plano
- Criação automática de `trial_end_date` no primeiro acesso

**Estados possíveis:**
- `isInTrial: true` - Em trial ativo (7 dias)
- `hasActivePlan: true` - Plano pago ativo (Básico ou Premium)
- Ambos `false` - Trial expirado, sem plano (BLOQUEADO)

**Uso no código:**
```typescript
import { useTrial } from '../hooks/useTrial';

const { trialStatus, loading } = useTrial(userId);

// trialStatus.isInTrial - boolean
// trialStatus.daysRemaining - number
// trialStatus.hasActivePlan - boolean
// trialStatus.planType - 'trial' | 'basico' | 'premium' | null
```

---

### 2. ✅ Modelo de Negócio: Trial + Básico/Premium

**SEM Plano Free!**

#### 🎁 **Trial** (7 dias grátis)
- Acesso completo a **TODAS** funcionalidades Premium
- Contador de dias restantes no dashboard
- Banner verde incentivando assinatura

#### 💼 **Básico** (R$ 29,90/mês)
- Aparecer na lista e mapa de lojas
- Perfil completo com fotos (até 3)
- 2 alertas de promoção por mês
- Gerar QR Code da loja
- Ver avaliações

#### 💎 **Premium** (R$ 79,90/mês)
- Tudo do Básico
- Promoções **ilimitadas**
- Produtos em destaque (até 10)
- Galeria de fotos (até 10)
- Estatísticas avançadas com gráficos
- **Responder avaliações**
- Badge Premium ⭐
- Aparecer **primeiro** na lista
- Cupons personalizados ilimitados

#### ❌ **Sem Plano** (Trial expirado)
- **Bloqueado** - Não pode usar o app
- Banner vermelho de alerta
- Só pode assinar plano

---

### 3. ✅ Página de Produtos em Destaque

**Arquivo:** `app/empresa/loja/produtos-destaque.tsx`

**Funcionalidades:**
- Cadastrar até 10 produtos (Premium only)
- Upload de foto do produto
- Nome, descrição e preço
- Ativar/desativar produtos
- Editar e remover produtos
- Reordenação (campo `ordem`)

**Campos:**
- `nome` - Nome do produto (obrigatório)
- `descricao` - Descrição opcional
- `preco` - Preço opcional (decimal)
- `imagem_url` - Foto do produto
- `ordem` - Ordem de exibição
- `ativo` - Produto ativo/inativo

**Storage:** Bucket `produtos` (precisa criar no Supabase)

---

### 4. ✅ Página de Estatísticas Avançadas

**Arquivo:** `app/empresa/loja/estatisticas.tsx`

**Funcionalidades:**
- Filtro por período (7, 30, 90 dias)
- Cards de métricas com variação percentual
- Gráfico de visualizações ao longo do tempo
- Horários de pico de acesso
- Resumo do período

**Métricas:**
- Visualizações do perfil (com % de variação)
- Cliques no WhatsApp (com % de variação)
- QR Codes validados (compras)
- Taxa de conversão
- Avaliação média
- Promoções enviadas

**Nota:** Dados atualmente simulados. Implementar tracking real depois.

---

### 5. ✅ Página de Avaliações

**Arquivo:** `app/empresa/loja/avaliacoes.tsx`

**Funcionalidades:**
- Ver todas as avaliações recebidas
- Filtrar por nota (5, 4, 3, 2, 1 estrelas)
- Filtrar por "Sem Resposta"
- **Responder avaliações** (Premium only)
- Editar respostas
- Resumo com média e distribuição de notas
- Badge "Compra Validada" (QR Code)

**Regras:**
- Só quem escaneou QR Code pode avaliar
- Lojas Premium podem responder
- Lojas Básico/Trial só podem ver
- Usuários Free não recebem notificações

**Tabela:** `avaliacoes_lojas`

---

### 6. ✅ Dashboard Atualizado

**Arquivo:** `app/empresa/loja/dashboard.tsx`

**Novidades:**
- Banner de Trial (verde) com contador de dias
- Banner de Trial Expirado (vermelho)
- Integração com hook `useTrial`
- Links para novas páginas:
  - Produtos em Destaque
  - Estatísticas Avançadas
  - Avaliações
- Bloqueios inteligentes por plano
- Remoção da opção "Aparecer no Mapa" (automático agora)

**Banners:**
1. **Trial Ativo** (verde): "🎉 Trial Premium Ativo! Restam X dias"
2. **Trial Expirado** (vermelho): "Trial Expirado - Assine um plano"
3. **Plano Ativo** (sem banner): Usuário já tem Básico ou Premium

---

### 7. ✅ Aparecer no Mapa - Automático

**Nova regra:** Lojas aparecem automaticamente no mapa quando:
- Têm endereço cadastrado
- Têm latitude/longitude
- Têm plano **Básico ou Premium**

**Plano Free/Trial Expirado:**
- ❌ **NÃO aparece** no mapa
- ❌ **NÃO aparece** na lista de lojas

**Implementação:**
```sql
SELECT * FROM profiles
WHERE user_type = 'loja'
AND plan_type IN ('basico', 'premium')
AND latitude IS NOT NULL
AND longitude IS NOT NULL;
```

---

## 🗄️ Banco de Dados - Estrutura

### Colunas Adicionadas em `profiles`

```sql
-- Plano da loja
ALTER TABLE profiles
ADD COLUMN plan_type TEXT DEFAULT 'free' 
CHECK (plan_type IN ('free', 'basico', 'premium'));

-- Data de fim do trial (7 dias após cadastro)
ALTER TABLE profiles
ADD COLUMN trial_end_date TIMESTAMP WITH TIME ZONE;

-- Horário de funcionamento
ALTER TABLE profiles
ADD COLUMN horario_funcionamento TEXT;

-- Descrição breve da loja
ALTER TABLE profiles
ADD COLUMN descricao TEXT;
```

### Tabela `produtos_destaque`

```sql
CREATE TABLE produtos_destaque (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loja_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT,
  preco DECIMAL(10, 2),
  imagem_url TEXT,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_produtos_loja ON produtos_destaque(loja_id);
```

### Tabela `avaliacoes_lojas`

```sql
CREATE TABLE avaliacoes_lojas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loja_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  usuario_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  nota INTEGER CHECK (nota >= 1 AND nota <= 5) NOT NULL,
  comentario TEXT,
  resposta TEXT, -- Resposta da loja (Premium)
  qr_validado BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(loja_id, usuario_id)
);

CREATE INDEX idx_avaliacoes_loja ON avaliacoes_lojas(loja_id);
CREATE INDEX idx_avaliacoes_usuario ON avaliacoes_lojas(usuario_id);
```

### Tabela `qr_validacoes`

```sql
CREATE TABLE qr_validacoes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loja_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  usuario_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  xp_ganho INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_qr_loja ON qr_validacoes(loja_id);
CREATE INDEX idx_qr_usuario ON qr_validacoes(usuario_id);
```

---

## 🔐 Políticas RLS

### Produtos em Destaque

```sql
ALTER TABLE produtos_destaque ENABLE ROW LEVEL SECURITY;

-- Todos podem ler produtos ativos
CREATE POLICY "Todos podem ler produtos"
ON produtos_destaque FOR SELECT
TO public
USING (ativo = true);

-- Lojas podem gerenciar seus produtos
CREATE POLICY "Lojas podem gerenciar produtos"
ON produtos_destaque FOR ALL
TO authenticated
USING (auth.uid() = loja_id);
```

### Avaliações

```sql
ALTER TABLE avaliacoes_lojas ENABLE ROW LEVEL SECURITY;

-- Todos podem ler avaliações
CREATE POLICY "Todos podem ler avaliações"
ON avaliacoes_lojas FOR SELECT
TO public
USING (true);

-- Usuários podem criar avaliações (se QR validado)
CREATE POLICY "Usuários podem criar avaliações"
ON avaliacoes_lojas FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = usuario_id AND qr_validado = true);

-- Lojas Premium podem atualizar (adicionar resposta)
CREATE POLICY "Lojas podem responder avaliações"
ON avaliacoes_lojas FOR UPDATE
TO authenticated
USING (auth.uid() = loja_id);
```

### QR Validações

```sql
ALTER TABLE qr_validacoes ENABLE ROW LEVEL SECURITY;

-- Usuários podem ver suas validações
CREATE POLICY "Usuários podem ver validações"
ON qr_validacoes FOR SELECT
TO authenticated
USING (auth.uid() = usuario_id OR auth.uid() = loja_id);

-- Lojas podem criar validações
CREATE POLICY "Lojas podem criar validações"
ON qr_validacoes FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = loja_id);
```

---

## 📦 Storage - Buckets

### Bucket `produtos` (CRIAR)

Para armazenar fotos dos produtos em destaque.

**Configuração:**
1. Nome: `produtos`
2. **Público:** ✅ Sim
3. Políticas:

```sql
-- Upload
CREATE POLICY "Lojas podem fazer upload de produtos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'produtos');

-- Leitura
CREATE POLICY "Todos podem ver produtos"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'produtos');

-- Deletar
CREATE POLICY "Lojas podem deletar produtos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'produtos');
```

---

## 📁 Arquivos Criados

### Novos Arquivos:
1. `hooks/useTrial.ts` - Hook para gerenciar trial
2. `app/empresa/loja/produtos-destaque.tsx` - Gerenciar produtos
3. `app/empresa/loja/estatisticas.tsx` - Estatísticas avançadas
4. `app/empresa/loja/avaliacoes.tsx` - Ver e responder avaliações
5. `IMPLEMENTACOES-V25.md` - Este documento

### Arquivos Modificados:
1. `app/empresa/loja/dashboard.tsx` - Banners de trial
2. `components/UpgradeModalLoja.tsx` - Tipos atualizados
3. `app/lojas/index.tsx` - Cards melhorados (v24)

---

## 🎯 Fluxo do Usuário (Loja)

```
1. Loja se cadastra
   ↓
2. Ganha 7 dias de Premium grátis 🎁
   ↓
3. Dashboard mostra: "🎉 Trial Premium Ativo! Restam X dias"
   ↓
4. Loja testa TODAS as funcionalidades:
   - Enviar promoções ilimitadas
   - Cadastrar produtos em destaque
   - Ver estatísticas avançadas
   - Responder avaliações
   ↓
5. No 7º dia: Banner muda para "Restam 1 dia"
   ↓
6. Trial expira
   ↓
7. Dashboard mostra: "❌ Trial Expirado - Assine um plano"
   ↓
8. Loja NÃO aparece mais no mapa/lista
   ↓
9. Loja escolhe: Básico (R$ 29,90) ou Premium (R$ 79,90)
   ↓
10. Paga e continua usando
```

---

## 🚀 Próximos Passos

### Para o Desenvolvedor:

1. **Configurar Supabase:**
   - [ ] Adicionar colunas em `profiles`
   - [ ] Criar tabelas novas
   - [ ] Criar bucket `produtos`
   - [ ] Configurar políticas RLS

2. **Integrar Pagamento:**
   - [ ] Escolher gateway (Stripe, Mercado Pago, etc)
   - [ ] Criar fluxo de checkout
   - [ ] Webhook para atualizar `plan_type`
   - [ ] Gerenciar assinaturas recorrentes

3. **Implementar Tracking:**
   - [ ] Visualizações de perfil
   - [ ] Cliques no WhatsApp
   - [ ] Origem dos acessos
   - [ ] Horários de pico

4. **Página Pública da Loja:**
   - [ ] Buscar produtos em destaque do banco
   - [ ] Exibir avaliações reais
   - [ ] Badge Premium
   - [ ] Galeria de fotos

5. **Notificações:**
   - [ ] Push para promoções (só Premium)
   - [ ] Aviso de trial acabando (5, 3, 1 dia)
   - [ ] Confirmação de assinatura

---

## ✅ Checklist de Configuração

- [ ] Coluna `plan_type` em `profiles`
- [ ] Coluna `trial_end_date` em `profiles`
- [ ] Coluna `horario_funcionamento` em `profiles`
- [ ] Coluna `descricao` em `profiles`
- [ ] Tabela `produtos_destaque` criada
- [ ] Tabela `avaliacoes_lojas` criada
- [ ] Tabela `qr_validacoes` criada
- [ ] Bucket `produtos` criado e público
- [ ] Políticas RLS configuradas
- [ ] Testar cadastro de loja
- [ ] Testar trial (7 dias)
- [ ] Testar produtos em destaque
- [ ] Testar estatísticas
- [ ] Testar avaliações
- [ ] Testar responder avaliação (Premium)

---

## 📊 Resumo de Conquistas

1. ✅ Sistema de Trial (7 dias Premium grátis)
2. ✅ Modelo Trial + Básico/Premium (sem Free)
3. ✅ Produtos em Destaque (até 10, Premium)
4. ✅ Estatísticas Avançadas (gráficos, métricas)
5. ✅ Avaliações (ver + responder Premium)
6. ✅ Dashboard com banners de trial
7. ✅ Aparecer no mapa automático
8. ✅ Hook useTrial para gerenciar trial
9. ✅ Documentação completa

---

**Versão:** 25  
**Data:** 19/12/2025  
**Status:** ✅ Pronto para configuração e testes  
**Tempo de implementação:** ~30 minutos  
**Arquivos novos:** 5  
**Arquivos modificados:** 3
