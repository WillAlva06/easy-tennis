// lib/uploadImage.ts
import * as FileSystem from 'expo-file-system/legacy';  // ← MUDOU AQUI
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

/**
 * Faz upload de uma imagem para o Supabase Storage
 * @param uri - URI local da imagem (file://)
 * @param bucket - Nome do bucket no Supabase Storage (ex: "avatars", "fotos")
 * @param folder - Pasta dentro do bucket (ex: "empresas", "torneios")
 * @returns Caminho da imagem no Storage ou null se houver erro
 */
export async function uploadImage(
  uri: string,
  bucket: string = "avatars",
  folder: string = "geral"
): Promise<string | null> {
  try {
    // Ler arquivo como base64
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: 'base64',
    });

    // Gerar nome único
    const fileExt = uri.split('.').pop() || 'jpg';
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    const fileName = `${timestamp}_${random}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    // Converter base64 para ArrayBuffer
    const arrayBuffer = decode(base64);

    // Upload para Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, arrayBuffer, {
        contentType: `image/${fileExt}`,
        upsert: false,
      });

    if (uploadError) {
      console.error('Erro ao fazer upload:', uploadError);
      return null;
    }

    return filePath;
  } catch (error) {
    console.error('Erro ao processar imagem:', error);
    return null;
  }
}
