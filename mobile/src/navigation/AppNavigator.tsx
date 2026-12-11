import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { COLORS } from "../theme";
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from "./types";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { SetupWizardScreen } from "../screens/SetupWizardScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { OperationsScreen } from "../screens/OperationsScreen";
import { StockScreen } from "../screens/StockScreen";
import { DirectoryScreen } from "../screens/DirectoryScreen";
import { ProfileScreen } from "../screens/ProfileScreen";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function BrandTitle({ subtitle }: { subtitle?: string }) {
  return (
    <View>
      <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>
        Chain<Text style={{ color: COLORS.gold }}>Track</Text>
      </Text>
      {subtitle ? (
        <Text style={{ color: "#9AA8BA", fontSize: 10 }} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function MainTabs() {
  const { businessName } = useAuth();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: "#FFFFFF",
        headerTitle: () => <BrandTitle subtitle={businessName} />,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: COLORS.gold,
        tabBarInactiveTintColor: "#9AA8BA",
        tabBarStyle: {
          backgroundColor: COLORS.navyDark,
          borderTopColor: COLORS.navyMid,
          height: 58 + Math.max(insets.bottom, 4),
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "700",
        },
        tabBarIcon: ({ color, size }) => {
          const map: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
            Dashboard: "grid-outline",
            Operations: "swap-horizontal-outline",
            Stock: "cube-outline",
            Directory: "people-outline",
            Profile: "person-circle-outline",
          };
          return <Ionicons name={map[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: t("navHome") }} />
      <Tab.Screen name="Operations" component={OperationsScreen} options={{ title: t("navOperations") }} />
      <Tab.Screen name="Stock" component={StockScreen} options={{ title: t("navStock") }} />
      <Tab.Screen name="Directory" component={DirectoryScreen} options={{ title: t("navDirectory") }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t("navProfile") }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { isLoading, isSignedIn, needsSetup } = useAuth();
  const { t } = useLanguage();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: COLORS.background,
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 24, fontWeight: "800", color: COLORS.navy }}>
          Chain<Text style={{ color: COLORS.gold }}>Track</Text>
        </Text>
        <ActivityIndicator size="large" color={COLORS.gold} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {!isSignedIn ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </AuthStack.Navigator>
      ) : needsSetup ? (
        <SetupWizardScreen />
      ) : (
        <RootStack.Navigator screenOptions={{ headerShown: false }}>
          <RootStack.Screen name="MainTabs" component={MainTabs} />
          <RootStack.Screen
            name="SetupWizard"
            options={{
              headerShown: true,
              title: t("navBusinessSetup"),
              headerStyle: { backgroundColor: COLORS.navy },
              headerTintColor: "#FFFFFF",
            }}
          >
            {({ navigation }) => <SetupWizardScreen onDone={() => navigation.goBack()} />}
          </RootStack.Screen>
        </RootStack.Navigator>
      )}
    </NavigationContainer>
  );
}
