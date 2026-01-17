import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../lib/supabase";

interface Opponent {
  id: string;
  name: string;
  username: string;
}

interface OpponentSearchProps {
  onSelect: (opponent: Opponent) => void;
  selectedOpponent: Opponent | null;
}

export default function OpponentSearch({
  onSelect,
  selectedOpponent,
}: OpponentSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<Opponent[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchOpponents();
    } else {
      setResults([]);
      setShowResults(false);
    }
  }, [searchQuery]);

  async function searchOpponents() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, username")
        .or(`name.ilike.%${searchQuery}%,username.ilike.%${searchQuery}%`)
        .limit(10);

      if (error) {
        console.log("Erro ao buscar adversários:", error);
        return;
      }

      setResults(data || []);
      setShowResults(true);
    } catch (err) {
      console.log("Erro:", err);
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(opponent: Opponent) {
    onSelect(opponent);
    setSearchQuery("");
    setShowResults(false);
    setResults([]);
  }

  function handleClear() {
    onSelect(null as any);
    setSearchQuery("");
    setShowResults(false);
    setResults([]);
  }

  if (selectedOpponent) {
    return (
      <View style={styles.selectedContainer}>
      <View style={styles.selectedCard}>
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Ionicons name="person" size={24} color="#999" />
        </View>
          <View style={styles.selectedInfo}>
            <Text style={styles.selectedName}>{selectedOpponent.name}</Text>
            <Text style={styles.selectedUsername}>
              @{selectedOpponent.username}
            </Text>
          </View>
          <TouchableOpacity onPress={handleClear} style={styles.clearButton}>
            <Ionicons name="close-circle" size={24} color="#FF3B30" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color="#999"
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.input}
          placeholder="Buscar por nome ou @username"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {loading && (
          <ActivityIndicator
            size="small"
            color="#7D3CFF"
            style={styles.loader}
          />
        )}
      </View>

      {showResults && results.length > 0 && (
        <ScrollView
          style={styles.resultsContainer}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {results.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.resultItem}
              onPress={() => handleSelect(item)}
            >
              <View style={[styles.resultAvatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={20} color="#999" />
              </View>
              <View style={styles.resultInfo}>
                <Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.resultUsername}>@{item.username}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#CCC" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {showResults && results.length === 0 && !loading && (
        <View style={styles.emptyResults}>
          <Ionicons name="search-outline" size={40} color="#CCC" />
          <Text style={styles.emptyText}>Nenhum jogador encontrado</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F3F6",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#333",
  },
  loader: {
    marginLeft: 8,
  },
  resultsContainer: {
    marginTop: 8,
    backgroundColor: "#FFF",
    borderRadius: 10,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    maxHeight: 250,
  },

  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F3F6",
  },
  resultAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: "#F1F3F6",
    justifyContent: "center",
    alignItems: "center",
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  resultUsername: {
    fontSize: 13,
    color: "#999",
  },
  emptyResults: {
    alignItems: "center",
    paddingVertical: 30,
    backgroundColor: "#FFF",
    borderRadius: 10,
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
  },
  selectedContainer: {
    marginBottom: 20,
  },
  selectedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    padding: 12,
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  selectedInfo: {
    flex: 1,
  },
  selectedName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 2,
  },
  selectedUsername: {
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  clearButton: {
    padding: 4,
  },
});
