/**
 * Utilitário para normalizar URLs de imagens do Supabase Storage
 * 
 * Resolve o problema de URLs incompletas no banco de dados (dados antigos)
 * convertendo nomes de arquivo para URLs completas do Supabase Storage
 * 
 * 🆕 VERSÃO CORRIGIDA - Detecta e corrige URLs locais corrompidas
 */

const SUPABASE_URL = "https://qnnhdtrmzxwpbokintbv.supabase.co";

/**
 * Normaliza uma URL de imagem, convertendo nomes de arquivo para URLs completas
 * 
 * @param url - URL da imagem (pode ser completa ou apenas o nome do arquivo)
 * @param bucket - Nome do bucket (padrão: "avatars", ou "fotos" para torneios)
 * @returns URL completa do Supabase Storage ou null se a URL for inválida
 * 
 * @example
 * // URL completa - retorna como está
 * normalizeImageUrl("https://qnnhdtrmzxwpbokintbv.supabase.co/storage/v1/object/public/avatars/foto.jpg")
 * // => "https://qnnhdtrmzxwpbokintbv.supabase.co/storage/v1/object/public/avatars/foto.jpg"
 * 
 * @example
 * // Nome de arquivo - converte para URL completa
 * normalizeImageUrl("ebd61040-60df-4d0c-8c49-12c8c9af172c.jpeg")
 * // => "https://qnnhdtrmzxwpbokintbv.supabase.co/storage/v1/object/public/avatars/ebd61040-60df-4d0c-8c49-12c8c9af172c.jpeg"
 * 
 * @example
 * // Foto de torneio - especifica bucket "fotos"
 * normalizeImageUrl("torneio-123.jpg", "fotos")
 * // => "https://qnnhdtrmzxwpbokintbv.supabase.co/storage/v1/object/public/fotos/torneio-123.jpg"
 * 
 * @example
 * // URL inválida - retorna null
 * normalizeImageUrl(null)
 * // => null
 * 
 * @example
 * // 🆕 URL local corrompida - retorna null (mostra placeholder)
 * normalizeImageUrl("file:///data/user/0/cache/image.jpg")
 * // => null
 */
export function normalizeImageUrl(
  url: string | null | undefined, 
  bucket: string = "avatars"
): string | null {
  // Se não tem URL, retorna null
  if (!url || url.trim() === "") {
    return null;
  }

  // 🆕 DETECTAR E CORRIGIR URLs LOCAIS CORROMPIDAS
  // Isso acontece quando o app salva caminhos locais ao invés de URLs Supabase
  if (
    url.includes("file://") || 
    url.includes("/cache/") || 
    url.includes("/data/") ||
    url.includes("content://") ||
    url.startsWith("/") // Caminhos absolutos locais
  ) {
    console.warn("⚠️ URL local detectada e ignorada:", url);
    return null; // Retorna null para mostrar placeholder
  }

  // Se já é uma URL Supabase válida, retorna como está
  if (url.startsWith(`${SUPABASE_URL}/storage`)) {
    return url;
  }

  // Se é uma URL externa válida (http/https), retorna como está
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  // Se é uma URI local válida (asset://, etc), retorna como está
  if (url.includes("://")) {
    return url;
  }

  // Se é apenas o nome do arquivo, converte para URL completa do Supabase Storage
  const cleanUrl = url.trim();
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${cleanUrl}`;
}

/**
 * Retorna uma URL de imagem normalizada ou uma imagem placeholder se não houver URL
 * 
 * @param url - URL da imagem (pode ser completa ou apenas o nome do arquivo)
 * @param bucket - Nome do bucket (padrão: "avatars")
 * @param placeholder - URL da imagem placeholder (opcional)
 * @returns URL completa do Supabase Storage ou URL do placeholder
 */
export function getImageUrlOrPlaceholder(
  url: string | null | undefined,
  bucket: string = "avatars",
  placeholder?: string
): string | null {
  const normalizedUrl = normalizeImageUrl(url, bucket);
  
  if (normalizedUrl) {
    return normalizedUrl;
  }
  
  return placeholder || null;
}
