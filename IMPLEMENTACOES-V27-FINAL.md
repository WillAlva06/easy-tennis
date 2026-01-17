# 🚀 IMPLEMENTAÇÕES V27 - MVP FINAL

## ✅ O QUE FOI IMPLEMENTADO

### 1. **SQL Completo**
- ✅ Tabelas de convites de aula
- ✅ Tabelas de bloqueios de horários
- ✅ Colunas para professores e serviços
- ✅ Políticas RLS
- ✅ Função de trial automático

### 2. **Componentes Criados**
- ✅ `UpgradeModalProfessor.tsx` - Modal de upgrade para professores
- ✅ `UpgradeModalServico.tsx` - Modal de upgrade para serviços

### 3. **Estrutura de Diretórios**
```
app/
├── empresa/
│   ├── professor/     ← NOVO (para implementar dashboards)
│   └── servico/       ← NOVO (para implementar dashboards)
├── professores/       ← NOVO (páginas públicas)
├── servicos/          ← NOVO (páginas públicas)
└── convites/          ← NOVO (sistema de convites)
```

---

## 📋 O QUE FALTA IMPLEMENTAR

### **Professores**

#### Dashboard (`app/empresa/professor/dashboard.tsx`)
**Estrutura similar ao dashboard de academia:**
- Banner de trial
- Bloqueios por plano
- Botões:
  - Editar Perfil
  - Meus Convites (recebidos)
  - Criar Convite de Aula (Premium)
  - Estatísticas (Premium)

#### Editar Perfil (`app/empresa/professor/editar-perfil.tsx`)
**Campos:**
- Nome
- Foto
- Especialidades (texto)
- Certificação CBT (boolean)
- Preço por hora
- Telefone/WhatsApp
- Locais de atendimento
- Bio

#### Página Pública (`app/professores/[id].tsx`)
**Exibir:**
- Foto e nome
- Especialidades
- Badge CBT (se tiver)
- Preço por hora
- Avaliações
- Botão "Entrar em Contato" (WhatsApp)

#### Lista (`app/professores/index.tsx`)
**Funcionalidades:**
- Buscar professores no mapa
- Filtros (preço, especialidade, CBT)
- Cards com info básica
- Botão flutuante "Criar Convite" (Premium only)

---

### **Serviços de Saúde**

#### Dashboard (`app/empresa/servico/dashboard.tsx`)
**Similar ao de professor:**
- Banner de trial
- Bloqueios por plano
- Botões:
  - Editar Perfil
  - Estatísticas (Premium)

#### Editar Perfil (`app/empresa/servico/editar-perfil.tsx`)
**Campos:**
- Nome
- Foto
- Categoria (Fisioterapeuta, Nutricionista, Personal, Médico, Massagista)
- Especialidade
- Número do conselho (CRM/CREFITO/CRN)
- Preço da consulta
- Telefone/WhatsApp
- Endereço do consultório
- Horário de atendimento

#### Página Pública (`app/servicos/[id].tsx`)
**Exibir:**
- Foto e nome
- Categoria e especialidade
- Número do conselho
- Preço
- Endereço
- Horário
- Avaliações
- Botão "Agendar Consulta" (WhatsApp)

#### Lista (`app/servicos/index.tsx`)
**Funcionalidades:**
- Buscar profissionais no mapa
- Filtros (categoria, preço)
- Cards com info básica

---

### **Sistema de Convites de Aula**

#### Criar Convite - Jogador (`app/convites/criar-jogador.tsx`)
**Campos:**
- Data e horário
- Local (texto livre)
- Orçamento máximo
- Nível (iniciante/intermediário/avançado)
- Objetivo (texto)

**Lógica:**
- Verificar se é Premium
- Inserir em `convites_aula` com `tipo_criador = 'jogador'`
- Notificar professores Premium

#### Criar Convite - Professor (`app/convites/criar-professor.tsx`)
**Campos:**
- Data e horário
- Local
- Preço
- Nível desejado do aluno
- Observações

**Lógica:**
- Verificar se é Premium
- Inserir em `convites_aula` com `tipo_criador = 'professor'`
- Notificar jogadores Premium

#### Ver Convites Recebidos (`app/convites/recebidos.tsx`)
**Funcionalidades:**
- Listar convites relevantes:
  - Se jogador: convites de professores
  - Se professor: convites de jogadores
- Detalhes do convite
- Botão "Aceitar" → Inserir em `convites_respostas`
- Botão "Recusar"

#### Minhas Respostas (`app/convites/minhas-respostas.tsx`)
**Funcionalidades:**
- Ver convites que criei
- Ver quem aceitou
- Escolher professor/aluno
- Fechar convite (status = 'fechado')

---

### **Gestão de Horários - Academias**

#### Página (`app/empresa/academia/gestao-horarios.tsx`)
**Funcionalidades:**
- Calendário simples (lista de datas)
- Selecionar quadra
- Selecionar data
- Listar horários do dia:
  - Verde: Livre
  - Vermelho: Reservado
  - Amarelo: Bloqueado manualmente
- Clicar em horário livre → Bloquear
- Clicar em horário bloqueado → Desbloquear
- Criar reserva manual (nome do cliente)

---

## 🔧 COMO IMPLEMENTAR

### **Passo 1: Executar SQL**
1. Abra `SQL-COMPLETO-V27.md`
2. Execute todos os SQLs no Supabase
3. Verifique se tabelas foram criadas

### **Passo 2: Copiar Estruturas Existentes**

**Para Dashboards:**
- Copie `app/empresa/academia/dashboard.tsx`
- Adapte para professor/serviço
- Mude cores e textos
- Importe o modal correto

**Para Páginas Públicas:**
- Copie `app/lojas/[id].tsx`
- Adapte para professor/serviço
- Remova produtos em destaque
- Mantenha avaliações

**Para Listas:**
- Copie `app/lojas/index.tsx`
- Adapte para professor/serviço
- Mude query do Supabase

### **Passo 3: Sistema de Convites**

**Criar Convite (exemplo):**
```typescript
const criarConvite = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  
  // Verificar se é Premium
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan_type')
    .eq('id', user.id)
    .single();
    
  if (profile.plan_type !== 'premium') {
    setShowUpgradeModal(true);
    return;
  }
  
  // Criar convite
  const { error } = await supabase
    .from('convites_aula')
    .insert({
      criador_id: user.id,
      tipo_criador: 'jogador', // ou 'professor'
      data_aula: data,
      horario: horario,
      local: local,
      preco: preco,
      nivel: nivel,
      objetivo: objetivo,
    });
    
  if (!error) {
    Alert.alert('Sucesso', 'Convite enviado!');
  }
};
```

**Ver Convites Recebidos:**
```typescript
const carregarConvites = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  
  // Buscar convites relevantes
  const { data } = await supabase
    .from('convites_aula')
    .select(`
      *,
      criador:profiles!convites_aula_criador_id_fkey(name, avatar_url)
    `)
    .eq('status', 'aberto')
    .eq('tipo_criador', userType === 'jogador' ? 'professor' : 'jogador')
    .gte('data_aula', new Date().toISOString().split('T')[0])
    .order('created_at', { ascending: false });
    
  setConvites(data);
};
```

---

## 🎨 DICAS DE DESIGN

### **Cores por Tipo:**
- **Professores:** Verde (#4CAF50)
- **Serviços:** Azul (#2196F3)
- **Academias:** Roxo (#9C27B0)
- **Lojas:** Laranja (#FF9800)

### **Ícones:**
- Professor: `school` ou `person`
- Fisioterapeuta: `fitness`
- Nutricionista: `nutrition`
- Personal: `barbell`
- Médico: `medical`
- Massagista: `hand-left`

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

### Professores:
- [ ] Dashboard
- [ ] Editar perfil
- [ ] Página pública
- [ ] Lista de professores
- [ ] Integrar modal de upgrade

### Serviços:
- [ ] Dashboard
- [ ] Editar perfil
- [ ] Página pública
- [ ] Lista de serviços
- [ ] Integrar modal de upgrade

### Convites:
- [ ] Criar convite (jogador)
- [ ] Criar convite (professor)
- [ ] Ver convites recebidos
- [ ] Minhas respostas
- [ ] Escolher e fechar convite

### Academias:
- [ ] Gestão de horários
- [ ] Bloquear/desbloquear
- [ ] Reserva manual

### Integrações:
- [ ] Links no menu principal
- [ ] Navegação entre páginas
- [ ] Verificações de plano Premium

---

## 🚀 PRÓXIMOS PASSOS

1. **Implementar páginas faltantes** seguindo os exemplos
2. **Testar fluxos completos**
3. **Ajustar layouts** conforme necessário
4. **Adicionar notificações** (opcional)
5. **Integrar pagamento** (Stripe/Mercado Pago)

---

**Base sólida criada! Agora é só seguir os padrões e completar!** 🎯
