import { View, Text, TouchableOpacity, Image } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

export default function Welcome() {
  return (
    <LinearGradient
      colors={["#7C3AED", "#A855F7", "#C084FC"]}
      className="flex-1"
    >
      <View className="flex-1 justify-center items-center px-8">
        {/* Ícone de Tênis */}
        <View className="bg-white/20 rounded-full p-8 mb-8">
          <Ionicons name="tennisball" size={80} color="#FFF" />
        </View>

        {/* Título */}
        <Text className="text-4xl font-bold text-white text-center mb-4">
          Bem-vindo ao +Tennis! 🎾
        </Text>

        {/* Subtítulo */}
        <Text className="text-lg text-white/90 text-center mb-12 leading-6">
          A plataforma completa para tenistas.{"\n"}
          Encontre adversários, organize partidas{"\n"}
          e acompanhe sua evolução!
        </Text>

        {/* Benefícios */}
        <View className="w-full mb-12">
          <BenefitItem
            icon="people"
            text="Conecte-se com outros jogadores"
          />
          <BenefitItem
            icon="trophy"
            text="Sistema de ranking ELO"
          />
          <BenefitItem
            icon="calendar"
            text="Organize amistosos facilmente"
          />
          <BenefitItem
            icon="stats-chart"
            text="Acompanhe seu progresso"
          />
        </View>

        {/* Botão Continuar */}
        <TouchableOpacity
          onPress={() => router.replace("/auth/complete-profile")}
          className="bg-white w-full py-4 rounded-full shadow-lg"
        >
          <Text className="text-purple-600 text-center font-bold text-lg">
            Vamos Começar! 🚀
          </Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

function BenefitItem({ icon, text }: { icon: any; text: string }) {
  return (
    <View className="flex-row items-center mb-4">
      <View className="bg-white/20 rounded-full p-2 mr-3">
        <Ionicons name={icon} size={24} color="#FFF" />
      </View>
      <Text className="text-white text-base font-medium flex-1">
        {text}
      </Text>
    </View>
  );
}
