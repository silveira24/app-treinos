import { Tabs } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";

import { useAppTheme } from "@/theme";

function TabIcon({ name, color }: { name: SymbolViewProps["name"]; color: ColorValue }) {
  return <SymbolView name={name} tintColor={color} size={24} />;
}

export default function TabsLayout() {
  const { colors } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Treinar",
          tabBarIcon: ({ color }) => (
            <TabIcon
              name={{ ios: "dumbbell", android: "fitness_center", web: "fitness_center" }}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="historico"
        options={{
          title: "Histórico",
          tabBarIcon: ({ color }) => (
            <TabIcon
              name={{ ios: "clock.arrow.circlepath", android: "history", web: "history" }}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="exercicios"
        options={{
          title: "Exercícios",
          tabBarIcon: ({ color }) => (
            <TabIcon
              name={{ ios: "list.bullet", android: "format_list_bulleted", web: "format_list_bulleted" }}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
