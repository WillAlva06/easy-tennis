# Configuração do Banco de Dados - Academias

## 📋 Visão Geral

Este documento contém todos os SQLs necessários para implementar o sistema completo de academias com:
- ✅ Trial (7 dias Premium grátis)
- ✅ Planos Básico e Premium
- ✅ Gestão de Quadras
- ✅ Sistema de Reservas
- ✅ Planos e Valores

---

## 1️⃣ Adicionar Colunas em `profiles`

```sql
-- Adicionar colunas para trial e planos
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS plan_type TEXT DEFAULT 'free' CHECK (plan_type IN ('free', 'basico', 'premium')),
ADD COLUMN IF NOT EXISTS trial_end_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS horario_funcionamento TEXT,
ADD COLUMN IF NOT EXISTS descricao TEXT;
```

---

## 2️⃣ Criar Tabela `quadras`

```sql
-- Tabela de quadras das academias
CREATE TABLE IF NOT EXISTS quadras (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academia_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('saibro', 'rapida', 'grama', 'sintetica')),
  coberta BOOLEAN DEFAULT false,
  iluminacao BOOLEAN DEFAULT false,
  preco_hora DECIMAL(10, 2),
  adicional_noturno DECIMAL(10, 2) DEFAULT 0,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quadras_academia ON quadras(academia_id);
CREATE INDEX IF NOT EXISTS idx_quadras_ativa ON quadras(ativa);

-- Habilitar RLS
ALTER TABLE quadras ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Todos podem ver quadras ativas"
ON quadras FOR SELECT
TO public
USING (ativa = true);

CREATE POLICY "Academias podem gerenciar suas quadras"
ON quadras FOR ALL
TO authenticated
USING (auth.uid() = academia_id);
```

---

## 3️⃣ Criar Tabela `reservas`

```sql
-- Tabela de reservas de quadras
CREATE TABLE IF NOT EXISTS reservas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quadra_id UUID REFERENCES quadras(id) ON DELETE CASCADE NOT NULL,
  usuario_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  academia_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  data DATE NOT NULL,
  horario TIME NOT NULL,
  valor DECIMAL(10, 2) NOT NULL,
  status TEXT DEFAULT 'pendente' CHECK (status IN ('pendente', 'confirmada', 'cancelada', 'rejeitada')),
  observacoes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservas_quadra ON reservas(quadra_id);
CREATE INDEX IF NOT EXISTS idx_reservas_usuario ON reservas(usuario_id);
CREATE INDEX IF NOT EXISTS idx_reservas_academia ON reservas(academia_id);
CREATE INDEX IF NOT EXISTS idx_reservas_data ON reservas(data);
CREATE INDEX IF NOT EXISTS idx_reservas_status ON reservas(status);

-- Constraint: Não permitir reservas duplicadas (mesma quadra, data e horário)
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservas_unique 
ON reservas(quadra_id, data, horario) 
WHERE status IN ('pendente', 'confirmada');

-- Habilitar RLS
ALTER TABLE reservas ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Usuários podem ver suas reservas"
ON reservas FOR SELECT
TO authenticated
USING (auth.uid() = usuario_id OR auth.uid() = academia_id);

CREATE POLICY "Usuários podem criar reservas"
ON reservas FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = usuario_id);

CREATE POLICY "Academias podem atualizar reservas"
ON reservas FOR UPDATE
TO authenticated
USING (auth.uid() = academia_id);

CREATE POLICY "Usuários podem cancelar suas reservas"
ON reservas FOR UPDATE
TO authenticated
USING (auth.uid() = usuario_id AND status = 'pendente');
```

---

## 4️⃣ Criar Tabela `planos` (Planos de Aulas)

```sql
-- Tabela de planos de aulas das academias
CREATE TABLE IF NOT EXISTS planos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academia_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('individual', 'dupla', 'trio', 'quarteto', 'mensal', 'trimestral', 'semestral', 'anual')),
  valor DECIMAL(10, 2) NOT NULL,
  aulas_por_semana INTEGER,
  duracao_meses INTEGER,
  descricao TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_planos_academia ON planos(academia_id);
CREATE INDEX IF NOT EXISTS idx_planos_ativo ON planos(ativo);

-- Habilitar RLS
ALTER TABLE planos ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Todos podem ver planos ativos"
ON planos FOR SELECT
TO public
USING (ativo = true);

CREATE POLICY "Academias podem gerenciar seus planos"
ON planos FOR ALL
TO authenticated
USING (auth.uid() = academia_id);
```

---

## 5️⃣ Criar Bucket `quadras` (Fotos de Quadras)

**No Supabase Dashboard:**

1. Vá em **Storage** → **New Bucket**
2. Nome: `quadras`
3. **Marque como PUBLIC** ✅
4. Clique em **Create**

**Depois, adicione as políticas:**

```sql
-- Políticas do bucket quadras
CREATE POLICY "Academias podem fazer upload de fotos de quadras"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'quadras');

CREATE POLICY "Todos podem ver fotos de quadras"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'quadras');

CREATE POLICY "Academias podem deletar fotos de quadras"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'quadras');
```

---

## 6️⃣ Função para Inicializar Trial

```sql
-- Função para criar trial automático ao cadastrar academia
CREATE OR REPLACE FUNCTION initialize_trial_academia()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.user_type = 'academia' AND NEW.trial_end_date IS NULL THEN
    NEW.trial_end_date = NOW() + INTERVAL '7 days';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para executar a função
DROP TRIGGER IF EXISTS trigger_initialize_trial_academia ON profiles;
CREATE TRIGGER trigger_initialize_trial_academia
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION initialize_trial_academia();
```

---

## 7️⃣ Atualizar Academias Existentes (Dar Trial)

```sql
-- Dar 7 dias de trial para academias que ainda não têm
UPDATE profiles
SET trial_end_date = NOW() + INTERVAL '7 days'
WHERE user_type = 'academia' 
  AND trial_end_date IS NULL;
```

---

## 📊 Resumo das Tabelas

| Tabela | Descrição | Políticas RLS |
|--------|-----------|---------------|
| `profiles` | Dados das academias (com trial_end_date) | Existentes |
| `quadras` | Quadras cadastradas pelas academias | ✅ |
| `reservas` | Reservas de quadras pelos jogadores | ✅ |
| `planos` | Planos de aulas das academias | ✅ |

---

## 🗂️ Buckets de Storage

| Bucket | Público | Uso |
|--------|---------|-----|
| `quadras` | ✅ Sim | Fotos das quadras |

---

## ✅ Checklist de Implementação

- [ ] 1. Executar SQL 1 (colunas em profiles)
- [ ] 2. Executar SQL 2 (tabela quadras)
- [ ] 3. Executar SQL 3 (tabela reservas)
- [ ] 4. Executar SQL 4 (tabela planos)
- [ ] 5. Criar bucket "quadras" manualmente
- [ ] 6. Executar SQL 5 (políticas do bucket)
- [ ] 7. Executar SQL 6 (função de trial)
- [ ] 8. Executar SQL 7 (dar trial para existentes)

---

## 🎯 Modelo de Planos

### 🎁 Trial (7 dias)
- Acesso completo Premium
- Automático ao cadastrar

### 💼 Básico (R$ 49,90/mês)
- Aparecer no mapa
- Perfil completo
- **SEM** quadras, reservas, torneios, rankings

### 💎 Premium (R$ 129,90/mês)
- Tudo do Básico
- Quadras ilimitadas
- Reservas ilimitadas
- Torneios ilimitados
- Rankings ilimitados
- Planos personalizados
- Estatísticas avançadas

---

## 🔧 Próximos Passos

Após executar todos os SQLs:

1. Teste criar uma academia
2. Verifique se o trial foi criado automaticamente
3. Teste cadastrar quadras (deve bloquear se não for Premium)
4. Teste criar reserva como jogador
5. Teste gerenciar reservas como academia

---

**Documentação criada em:** 19/12/2024
**Versão:** 26
