# ========================================
# Easy Tennis - Script de Instalação
# Sistema Premium, XP e Empresas
# ========================================

Write-Host "🎾 EASY TENNIS - INSTALAÇÃO AUTOMÁTICA" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# Verificar se está na pasta correta
if (!(Test-Path "package.json")) {
    Write-Host "❌ ERRO: Execute este script na pasta raiz do projeto!" -ForegroundColor Red
    exit 1
}

Write-Host "📦 Copiando arquivos..." -ForegroundColor Yellow

# Criar diretórios
$dirs = @(
    "hooks",
    "app/onboarding",
    "app/empresa/loja",
    "app/empresa/professor",
    "app/empresa/academia",
    "app/empresa/servico"
)

foreach ($dir in $dirs) {
    if (!(Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "✅ Criado: $dir" -ForegroundColor Green
    }
}

# Copiar arquivos
Write-Host "`n📋 Copiando hooks..." -ForegroundColor Yellow
Copy-Item "../easy-tennis-v2/easy-tennis/hooks/useXP.ts" -Destination "hooks/" -Force
Copy-Item "../easy-tennis-v2/easy-tennis/hooks/usePlan.ts" -Destination "hooks/" -Force
Write-Host "✅ Hooks copiados" -ForegroundColor Green

Write-Host "`n📋 Copiando dashboards de empresas..." -ForegroundColor Yellow
Copy-Item "../easy-tennis-v2/easy-tennis/app/empresa/loja/dashboard.tsx" -Destination "app/empresa/loja/" -Force
Copy-Item "../easy-tennis-v2/easy-tennis/app/empresa/professor/dashboard.tsx" -Destination "app/empresa/professor/" -Force
Copy-Item "../easy-tennis-v2/easy-tennis/app/empresa/academia/dashboard.tsx" -Destination "app/empresa/academia/" -Force
Copy-Item "../easy-tennis-v2/easy-tennis/app/empresa/servico/dashboard.tsx" -Destination "app/empresa/servico/" -Force
Write-Host "✅ Dashboards copiados" -ForegroundColor Green

Write-Host "`n📋 Copiando onboarding..." -ForegroundColor Yellow
Copy-Item "../easy-tennis-v2/easy-tennis/app/onboarding/welcome.tsx" -Destination "app/onboarding/" -Force
Copy-Item "../easy-tennis-v2/easy-tennis/app/onboarding/complete-profile.tsx" -Destination "app/onboarding/" -Force
Write-Host "✅ Onboarding copiado" -ForegroundColor Green

Write-Host "`n📋 Atualizando componentes..." -ForegroundColor Yellow
Copy-Item "../easy-tennis-v2/easy-tennis/components/UpgradeModal.tsx" -Destination "components/" -Force
Write-Host "✅ Componentes atualizados" -ForegroundColor Green

Write-Host "`n🗄️  Atualizando schema do banco..." -ForegroundColor Yellow
Copy-Item "../easy-tennis-v2/easy-tennis/supabase-schema-updated.sql" -Destination "." -Force
Write-Host "✅ Schema atualizado" -ForegroundColor Green

Write-Host "`n✅ INSTALAÇÃO CONCLUÍDA!" -ForegroundColor Green
Write-Host "`n📝 PRÓXIMOS PASSOS:" -ForegroundColor Cyan
Write-Host "1. Execute o SQL no Supabase: supabase-schema-updated.sql" -ForegroundColor White
Write-Host "2. Reinicie o servidor: npx expo start -c" -ForegroundColor White
Write-Host "3. Teste o app no Expo Go" -ForegroundColor White
Write-Host "`n🎉 Pronto para usar!" -ForegroundColor Green
