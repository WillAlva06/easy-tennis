# 🚀 Guia Rápido de Instalação - Easy Tennis V27

## ⚡ Instalação em 5 Minutos

### 1. Extrair o Projeto
```bash
unzip easy-tennis-v27-COMPLETO-FINAL.zip
cd easy-tennis-v27
```

### 2. Instalar Dependências
```bash
npm install
```

### 3. Configurar Supabase

#### 3.1. Criar arquivo `.env`
```bash
# Copiar o exemplo
cp .env.example .env

# Editar com suas credenciais
nano .env
```

Adicionar:
```
EXPO_PUBLIC_SUPABASE_URL=sua_url_aqui
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua_chave_aqui
```

#### 3.2. Executar SQL no Supabase

**Abrir:** Supabase Dashboard → SQL Editor

**Executar na ordem:**

**1. Adicionar colunas em profiles:**
```sql
-- Professores
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS professor_especialidades TEXT[];
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS professor_cbt TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS professor_preco_hora DECIMAL(10,2);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS professor_localizacao TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS professor_whatsapp TEXT;

-- Serviços
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_categoria TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_especialidade TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_registro TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_preco DECIMAL(10,2);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_endereco TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_horarios TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS servico_whatsapp TEXT;
```

**2. Criar tabela de convites:**
```sql
CREATE TABLE IF NOT EXISTS convites_aula (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  jogador_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  professor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  data_aula DATE NOT NULL,
  horario TIME NOT NULL,
  local TEXT,
  mensagem TEXT,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  respondido_em TIMESTAMP WITH TIME ZONE
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_convites_jogador ON convites_aula(jogador_id);
CREATE INDEX IF NOT EXISTS idx_convites_professor ON convites_aula(professor_id);
CREATE INDEX IF NOT EXISTS idx_convites_status ON convites_aula(status);

-- RLS
ALTER TABLE convites_aula ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Jogadores veem seus convites"
  ON convites_aula FOR SELECT
  USING (auth.uid() = jogador_id);

CREATE POLICY "Professores veem seus convites"
  ON convites_aula FOR SELECT
  USING (auth.uid() = professor_id);

CREATE POLICY "Jogadores criam convites"
  ON convites_aula FOR INSERT
  WITH CHECK (auth.uid() = jogador_id);

CREATE POLICY "Professores atualizam convites"
  ON convites_aula FOR UPDATE
  USING (auth.uid() = professor_id);
```

**3. Criar tabela de bloqueios:**
```sql
CREATE TABLE IF NOT EXISTS bloqueios_horarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  quadra_id UUID REFERENCES quadras(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  motivo TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_bloqueios_empresa ON bloqueios_horarios(empresa_id);
CREATE INDEX IF NOT EXISTS idx_bloqueios_quadra ON bloqueios_horarios(quadra_id);
CREATE INDEX IF NOT EXISTS idx_bloqueios_data ON bloqueios_horarios(data);

-- RLS
ALTER TABLE bloqueios_horarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresas gerenciam seus bloqueios"
  ON bloqueios_horarios FOR ALL
  USING (auth.uid() = empresa_id);
```

**4. Função de trial:**
```sql
CREATE OR REPLACE FUNCTION give_trial_to_new_businesses()
RETURNS void AS $$
BEGIN
  UPDATE profiles
  SET 
    plano_atual = 'free',
    trial_ends_at = NOW() + INTERVAL '7 days'
  WHERE 
    empresa_tipo IN ('loja', 'academia', 'professor', 'servico')
    AND plano_atual = 'free'
    AND trial_ends_at IS NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**5. Executar função:**
```sql
SELECT give_trial_to_new_businesses();
```

### 4. Iniciar o Projeto
```bash
npx expo start
```

### 5. Testar no Dispositivo

**Android:**
- Instalar Expo Go
- Escanear QR Code
- Testar!

**iOS:**
- Instalar Expo Go
- Escanear QR Code
- Testar!

---

## ✅ Verificação Rápida

### Testar Cada Módulo:

**1. Lojas:**
- Criar conta como Loja
- Ver trial de 7 dias
- Adicionar produtos
- ✅ Funcionando

**2. Academias:**
- Criar conta como Academia
- Ver trial de 7 dias
- Adicionar quadras
- Receber reservas
- Acessar "Gestão de Horários"
- ✅ Funcionando

**3. Professores:**
- Criar conta como Professor
- Ver trial de 7 dias
- Editar perfil completo
- Ver perfil público
- ✅ Funcionando

**4. Serviços:**
- Criar conta como Serviço
- Ver trial de 7 dias
- Editar perfil completo
- Ver perfil público
- ✅ Funcionando

**5. Convites:**
- Criar conta Jogador Premium
- Buscar professores
- Enviar convite
- Professor aceita
- ✅ Funcionando

---

## 🐛 Problemas Comuns

### Erro: "Supabase URL not found"
**Solução:** Verificar arquivo `.env` e reiniciar Expo

### Erro: "Table does not exist"
**Solução:** Executar todos os SQLs na ordem correta

### Erro: "Permission denied"
**Solução:** Verificar políticas RLS no Supabase

### App não conecta
**Solução:** 
1. Verificar internet
2. Verificar credenciais Supabase
3. Reiniciar Expo

---

## 📞 Suporte

**Documentação completa:**
- `IMPLEMENTACAO-COMPLETA-V27.md`
- `SQL-COMPLETO-V27.md`

**Tudo pronto! Bom teste! 🎾✨**
