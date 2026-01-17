import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";
import { gerarChaves, formatarFase, type Partida, type Inscricao } from "../../../../../utils/gerador-chaves-utils";

type Categoria = {
  nome: string;
  total_inscritos: number;
  chaves_geradas: boolean;
  config?: {
    data_inicio: string;
    hora_inicio: string;
    hora_termino: string;
    intervalo_minutos: number;
  };
};

export default function GerenciarChavesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [torneio, setTorneio] = useState<any>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  
  // Modal de configuração
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [horaInicio, setHoraInicio] = useState("09:00");
  const [horaTermino, setHoraTermino] = useState("18:00");
  const [intervaloMinutos, setIntervaloMinutos] = useState("90");

  useEffect(() => {
    loadData();
  }, [id]);

  async function loadData() {
    try {
      setLoading(true);

      // Busca torneio
      const { data: torneioData, error: torneioError } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", id)
        .single();

      if (torneioError) throw torneioError;
      setTorneio(torneioData);

      // Busca categorias e conta inscritos
      const categoriasUnicas = [...new Set(torneioData.categorias_aceitas)];
      const categoriasComDados: Categoria[] = [];

      for (const cat of categoriasUnicas as string[]) {
        // Conta inscritos aprovados
        const { count } = await supabase
          .from("torneio_inscricoes")
          .select("*", { count: "exact", head: true })
          .eq("torneio_id", id)
          .eq("categoria", cat)
          .eq("status", "aprovada");

        // Verifica se já tem config/chaves geradas
        const { data: configData } = await supabase
          .from("torneio_chaves_config")
          .select("*")
          .eq("torneio_id", id)
          .eq("categoria", cat)
          .single();

        categoriasComDados.push({
          nome: cat,
          total_inscritos: count || 0,
          chaves_geradas: configData?.chaves_geradas || false,
          config: configData ? {
            data_inicio: configData.data_inicio,
            hora_inicio: configData.hora_inicio,
            hora_termino: configData.hora_termino,
            intervalo_minutos: configData.intervalo_minutos,
          } : undefined,
        });
      }

      setCategorias(categoriasComDados);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  function abrirConfiguracao(categoria: string) {
    setCategoriaSelecionada(categoria);
    
    // Se já tem config, preenche
    const cat = categorias.find(c => c.nome === categoria);
    if (cat?.config) {
      setDataInicio(cat.config.data_inicio);
      setHoraInicio(cat.config.hora_inicio);
      setHoraTermino(cat.config.hora_termino);
      setIntervaloMinutos(cat.config.intervalo_minutos.toString());
    } else {
      // Valores padrão
      const amanha = new Date();
      amanha.setDate(amanha.getDate() + 1);
      setDataInicio(amanha.toISOString().split('T')[0]);
    }
    
    setShowConfigModal(true);
  }

  async function gerarChavesCategoria() {
    try {
      if (!dataInicio || !horaInicio || !horaTermino || !intervaloMinutos) {
        Alert.alert("Atenção", "Preencha todos os campos");
        return;
      }

      const intervalo = parseInt(intervaloMinutos);
      if (intervalo < 30 || intervalo > 300) {
        Alert.alert("Atenção", "Intervalo deve ser entre 30 e 300 minutos");
        return;
      }

      setLoading(true);
      setShowConfigModal(false);

      // 1. Busca inscrições aprovadas
      const { data: inscricoesData, error: inscricoesError } = await supabase
        .from("torneio_inscricoes")
        .select(`
          id,
          jogador_id,
          elo_no_momento,
          jogador:profiles!jogador_id(name)
        `)
        .eq("torneio_id", id)
        .eq("categoria", categoriaSelecionada)
        .eq("status", "aprovada");

      if (inscricoesError) throw inscricoesError;

      if (!inscricoesData || inscricoesData.length < 2) {
        Alert.alert("Atenção", "É necessário pelo menos 2 jogadores aprovados para gerar chaves");
        return;
      }

      // 2. Formata inscrições
      const inscricoes: Inscricao[] = inscricoesData.map((i: any) => ({
        id: i.id,
        jogador_id: i.jogador_id,
        jogador_nome: Array.isArray(i.jogador) ? i.jogador[0]?.name : i.jogador?.name,
        elo_no_momento: i.elo_no_momento,
      }));

      // 3. Gera chaves
      const partidas = gerarChaves(
        inscricoes,
        dataInicio,
        horaInicio,
        horaTermino,
        intervalo
      );

      // 4. Salva config
      const { error: configError } = await supabase
        .from("torneio_chaves_config")
        .upsert({
          torneio_id: id,
          categoria: categoriaSelecionada,
          data_inicio: dataInicio,
          hora_inicio: horaInicio,
          hora_termino: horaTermino,
          intervalo_minutos: intervalo,
          chaves_geradas: true,
          gerado_em: new Date().toISOString(),
        });

      if (configError) throw configError;

      // 5. Deleta partidas antigas de chave (se houver)
      await supabase
        .from("partidas_torneio")
        .delete()
        .eq("torneio_id", id)
        .eq("categoria", categoriaSelecionada)
        .eq("tipo_partida", "chave");

      // 6. Salva partidas
      const partidasParaSalvar = partidas.map((p, index) => ({
        torneio_id: id,
        tipo_partida: "chave",
        categoria: categoriaSelecionada,
        fase: p.fase,
        rodada: p.rodada,
        posicao_chave: p.posicao_chave,
        player1_id: p.jogador1_id,
        player1_name: p.jogador1_nome || "A definir",
        player1_nivel: null,
        player2_id: p.jogador2_id,
        player2_name: p.jogador2_nome || "A definir",
        player2_nivel: null,
        data_hora: p.data_hora,
        status: "pendente",
        proxima_partida_id: p.proxima_partida_posicao !== undefined 
          ? null // Será preenchido depois
          : null,
        vencedor_vai_para: p.vencedor_vai_para || null,
      }));

      const { data: partidasInseridas, error: partidasError } = await supabase
        .from("partidas_torneio")
        .insert(partidasParaSalvar)
        .select();

      if (partidasError) throw partidasError;

      // 7. Atualizar proxima_partida_id baseado nas posições
      if (partidasInseridas) {
        
        const updates = [];
        
        for (let i = 0; i < partidas.length; i++) {
          const partida = partidas[i];
          
          if (partida.proxima_partida_posicao !== undefined && partida.proxima_partida_posicao !== null) {
            const proximaPartida = partidasInseridas[partida.proxima_partida_posicao];
            if (proximaPartida) {
              updates.push(
                supabase
                  .from("partidas_torneio")
                  .update({ proxima_partida_id: proximaPartida.id })
                  .eq("id", partidasInseridas[i].id)
              );
            } else {
              console.warn(`⚠️ Próxima partida não encontrada no índice ${partida.proxima_partida_posicao}`);
            }
          }
        }
        
        await Promise.all(updates);
      }

      Alert.alert("Sucesso", `Chaves geradas com sucesso!\n\nTotal de partidas: ${partidas.length}`);
      loadData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível gerar as chaves");
    } finally {
      setLoading(false);
    }
  }

  function formatarCategoria(cat: string): string {
    return cat
      .split("_")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(" ");
  }

  function verChaves(categoria: string) {
    router.push(`/empresa/academia/torneio/${id}/chaves/${categoria}` as any);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Chaves" subtitle={torneio?.nome} showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Gerenciar Chaves" subtitle={torneio?.nome} showBack />

      <ScrollView style={styles.content}>
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={24} color="#7D3CFF" />
          <Text style={styles.infoText}>
            Configure os horários e gere as chaves automaticamente por ELO para cada categoria.
          </Text>
        </View>

        {categorias.map((cat) => (
          <View key={cat.nome} style={styles.categoriaCard}>
            <View style={styles.categoriaHeader}>
              <Text style={styles.categoriaNome}>{formatarCategoria(cat.nome)}</Text>
              {cat.chaves_geradas && (
                <View style={styles.geradoBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#27C46E" />
                  <Text style={styles.geradoBadgeText}>Gerado</Text>
                </View>
              )}
            </View>

            <View style={styles.categoriaInfo}>
              <Ionicons name="people" size={18} color="#666" />
              <Text style={styles.categoriaInfoText}>
                {cat.total_inscritos} jogadores aprovados
              </Text>
            </View>

            {cat.config && (
              <View style={styles.configInfo}>
                <Text style={styles.configInfoText}>
                  📅 {new Date(cat.config.data_inicio).toLocaleDateString('pt-BR')}
                </Text>
                <Text style={styles.configInfoText}>
                  ⏰ {cat.config.hora_inicio} - {cat.config.hora_termino}
                </Text>
                <Text style={styles.configInfoText}>
                  ⏱️ Intervalo: {cat.config.intervalo_minutos} min
                </Text>
              </View>
            )}

            <View style={styles.categoriaActions}>
              {cat.total_inscritos >= 2 ? (
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.primaryButton]}
                    onPress={() => abrirConfiguracao(cat.nome)}
                  >
                    <Ionicons 
                      name={cat.chaves_geradas ? "refresh" : "git-network"} 
                      size={20} 
                      color="#FFF" 
                    />
                    <Text style={styles.actionButtonText}>
                      {cat.chaves_geradas ? "Regerar" : "Gerar Chaves"}
                    </Text>
                  </TouchableOpacity>

                  {cat.chaves_geradas && (
                    <TouchableOpacity
                      style={[styles.actionButton, styles.secondaryButton]}
                      onPress={() => verChaves(cat.nome)}
                    >
                      <Ionicons name="eye" size={20} color="#7D3CFF" />
                      <Text style={styles.secondaryButtonText}>Ver Chaves</Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : (
                <View style={styles.avisoContainer}>
                  <Ionicons name="warning" size={16} color="#FF9500" />
                  <Text style={styles.avisoText}>
                    Mínimo 2 jogadores para gerar chaves
                  </Text>
                </View>
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Modal de Configuração */}
      <Modal
        visible={showConfigModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowConfigModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalOverlay}
            onPress={() => {
              Keyboard.dismiss();
              setShowConfigModal(false);
            }}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <ScrollView
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.modalContent}>
                  <Text style={styles.modalTitle}>Configurar Chaves</Text>
                  <Text style={styles.modalSubtitle}>
                    {formatarCategoria(categoriaSelecionada)}
                  </Text>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Data de Início:</Text>
                    <TextInput
                      style={styles.input}
                      value={dataInicio}
                      onChangeText={setDataInicio}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#999"
                    />
                  </View>

                  <View style={styles.formRow}>
                    <View style={[styles.formGroup, { flex: 1 }]}>
                      <Text style={styles.label}>Hora Início:</Text>
                      <TextInput
                        style={styles.input}
                        value={horaInicio}
                        onChangeText={setHoraInicio}
                        placeholder="09:00"
                        placeholderTextColor="#999"
                      />
                    </View>

                    <View style={[styles.formGroup, { flex: 1 }]}>
                      <Text style={styles.label}>Hora Término:</Text>
                      <TextInput
                        style={styles.input}
                        value={horaTermino}
                        onChangeText={setHoraTermino}
                        placeholder="18:00"
                        placeholderTextColor="#999"
                      />
                    </View>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Intervalo entre jogos (minutos):</Text>
                    <TextInput
                      style={styles.input}
                      value={intervaloMinutos}
                      onChangeText={setIntervaloMinutos}
                      placeholder="90"
                      keyboardType="numeric"
                      placeholderTextColor="#999"
                    />
                  </View>

                  <View style={styles.modalButtons}>
                    <TouchableOpacity
                      style={[styles.modalButton, styles.cancelButton]}
                      onPress={() => setShowConfigModal(false)}
                    >
                      <Text style={styles.cancelButtonText}>Cancelar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.modalButton, styles.confirmarButton]}
                      onPress={gerarChavesCategoria}
                    >
                      <Text style={styles.confirmarButtonText}>Gerar Chaves</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    padding: 16,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0EBFF",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#7D3CFF",
    lineHeight: 20,
  },
  categoriaCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  categoriaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  categoriaNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    flex: 1,
  },
  geradoBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  geradoBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#27C46E",
  },
  categoriaInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  categoriaInfoText: {
    fontSize: 14,
    color: "#666",
  },
  configInfo: {
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  configInfoText: {
    fontSize: 13,
    color: "#666",
  },
  categoriaActions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  primaryButton: {
    backgroundColor: "#7D3CFF",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  secondaryButton: {
    backgroundColor: "#F0EBFF",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  avisoContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF3E0",
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  avisoText: {
    fontSize: 13,
    color: "#FF9500",
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
  },
  formGroup: {
    marginBottom: 16,
  },
  formRow: {
    flexDirection: "row",
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#F0F0F0",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  confirmarButton: {
    backgroundColor: "#7D3CFF",
  },
  confirmarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
