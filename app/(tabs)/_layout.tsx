import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { colors, typography } from '@/shared/ui/theme';

export default function TabsLayout() {
  return (
    // Back from Lịch sử or Hồ sơ returns to Lịch first; Back on Lịch leaves the app.
    <Tabs backBehavior="firstRoute" screenOptions={{
      headerShown: false,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      tabBarActiveTintColor: colors.primaryPressed,
      tabBarInactiveTintColor: colors.neutral,
      tabBarLabelStyle: typography.tab,
    }}>
      <Tabs.Screen name="index" options={{ title: 'Lịch', tabBarIcon: ({ focused }) => <Ionicons name="calendar" size={24} color={focused ? colors.primaryPressed : colors.neutral} /> }} />
      <Tabs.Screen name="lich-su" options={{ title: 'Lịch sử', tabBarIcon: ({ focused }) => <Ionicons name="time" size={24} color={focused ? colors.primaryPressed : colors.neutral} /> }} />
      <Tabs.Screen name="ho-so" options={{ title: 'Hồ sơ', tabBarIcon: ({ focused }) => <Ionicons name="person-circle" size={24} color={focused ? colors.primaryPressed : colors.neutral} /> }} />
    </Tabs>
  );
}

