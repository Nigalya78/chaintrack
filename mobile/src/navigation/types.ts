export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Operations: { initialSection?: "purchases" | "labour" | "finishing" | "sales" } | undefined;
  Stock: { initialTab?: "inventory" | "adjustments" } | undefined;
  Directory: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  SetupWizard: undefined;
};
