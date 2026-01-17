# Configuração do Supabase - Easy Tennis

## 📦 Buckets de Storage

Você precisa criar e configurar os seguintes buckets no Supabase Storage:

### 1. Bucket "fotos" (já existe)
- ✅ Configurado como público
- ✅ Usado para fotos de perfil de atletas

### 2. Bucket "promocoes" (CRIAR)
Para armazenar imagens de promoções das lojas.

**Como criar:**
1. Acesse o Supabase Dashboard
2. Vá em **Storage** no menu lateral
3. Clique em **New Bucket**
4. Nome: `promocoes`
5. **Marque como PUBLIC** ✅
6. Clique em **Create Bucket**

**Configurar permissões:**
1. Clique no bucket "promocoes"
2. Vá em **Policies**
3. Adicione as seguintes políticas:

**Política de INSERT (Upload):**
```sql
CREATE POLICY "Empresas podem fazer upload de promoções"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'promocoes');
```

**Política de SELECT (Leitura):**
```sql
CREATE POLICY "Todos podem ver promoções"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'promocoes');
```

**Política de DELETE (Remover):**
```sql
CREATE POLICY "Empresas podem deletar suas promoções"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'promocoes');
```

---

## 🗄️ Tabelas do Banco de Dados

### Adicionar colunas nas tabelas existentes:

#### 1. Tabela `profiles`

Adicionar coluna para plano da loja/empresa:

```sql
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS plan_type TEXT DEFAULT 'free' CHECK (plan_type IN ('free', 'basico', 'premium'));

-- Adicionar coluna para horário de funcionamento (lojas)
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS horario_funcionamento TEXT;

-- Adicionar coluna para descrição breve (lojas)
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS descricao TEXT;
```

#### 2. Criar tabela de avaliações de lojas

```sql
CREATE TABLE IF NOT EXISTS avaliacoes_lojas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loja_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  usuario_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  nota INTEGER CHECK (nota >= 1 AND nota <= 5) NOT NULL,
  comentario TEXT,
  qr_validado BOOLEAN DEFAULT false, -- Só pode avaliar se escaneou QR
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(loja_id, usuario_id) -- Cada usuário só pode avaliar uma vez
);

-- Índices para performance
CREATE INDEX idx_avaliacoes_loja ON avaliacoes_lojas(loja_id);
CREATE INDEX idx_avaliacoes_usuario ON avaliacoes_lojas(usuario_id);
```

#### 3. Criar tabela de produtos em destaque (Premium)

```sql
CREATE TABLE IF NOT EXISTS produtos_destaque (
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

-- Índice
CREATE INDEX idx_produtos_loja ON produtos_destaque(loja_id);
```

#### 4. Criar tabela de validações de QR Code

```sql
CREATE TABLE IF NOT EXISTS qr_validacoes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loja_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  usuario_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  xp_ganho INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_qr_loja ON qr_validacoes(loja_id);
CREATE INDEX idx_qr_usuario ON qr_validacoes(usuario_id);
CREATE INDEX idx_qr_data ON qr_validacoes(created_at);
```

#### 5. Atualizar tabela de promoções

```sql
-- Adicionar contador de envios por mês
ALTER TABLE promocoes
ADD COLUMN IF NOT EXISTS mes_envio TEXT; -- formato: "2024-12"

-- Índice para contar promoções por mês
CREATE INDEX IF NOT EXISTS idx_promocoes_mes ON promocoes(empresa_id, mes_envio);
```

---

## 🔐 Políticas RLS (Row Level Security)

### Avaliacoes de Lojas

```sql
-- Habilitar RLS
ALTER TABLE avaliacoes_lojas ENABLE ROW LEVEL SECURITY;

-- Todos podem ler avaliações
CREATE POLICY "Todos podem ler avaliações"
ON avaliacoes_lojas FOR SELECT
TO public
USING (true);

-- Usuários autenticados podem criar avaliações
CREATE POLICY "Usuários podem criar avaliações"
ON avaliacoes_lojas FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = usuario_id AND qr_validado = true);

-- Usuários podem atualizar suas próprias avaliações
CREATE POLICY "Usuários podem atualizar suas avaliações"
ON avaliacoes_lojas FOR UPDATE
TO authenticated
USING (auth.uid() = usuario_id);

-- Usuários podem deletar suas próprias avaliações
CREATE POLICY "Usuários podem deletar suas avaliações"
ON avaliacoes_lojas FOR DELETE
TO authenticated
USING (auth.uid() = usuario_id);
```

### Produtos em Destaque

```sql
-- Habilitar RLS
ALTER TABLE produtos_destaque ENABLE ROW LEVEL SECURITY;

-- Todos podem ler produtos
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

### QR Validações

```sql
-- Habilitar RLS
ALTER TABLE qr_validacoes ENABLE ROW LEVEL SECURITY;

-- Usuários podem ver suas validações
CREATE POLICY "Usuários podem ver suas validações"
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

## ✅ Checklist de Configuração

- [ ] Bucket "promocoes" criado e configurado como público
- [ ] Políticas de storage configuradas para "promocoes"
- [ ] Coluna `plan_type` adicionada em `profiles`
- [ ] Coluna `horario_funcionamento` adicionada em `profiles`
- [ ] Coluna `descricao` adicionada em `profiles`
- [ ] Tabela `avaliacoes_lojas` criada
- [ ] Tabela `produtos_destaque` criada
- [ ] Tabela `qr_validacoes` criada
- [ ] Coluna `mes_envio` adicionada em `promocoes`
- [ ] Políticas RLS configuradas para todas as tabelas

---

## 📝 Notas Importantes

1. **Backup:** Sempre faça backup do banco antes de executar comandos SQL
2. **Testes:** Teste cada funcionalidade após configurar
3. **Permissões:** Verifique se as políticas RLS estão corretas
4. **Storage:** Confirme que os buckets estão públicos para URLs funcionarem

---

**Data:** 19/12/2025  
**Versão:** 24
