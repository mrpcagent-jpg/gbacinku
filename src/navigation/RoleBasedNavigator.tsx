import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../hooks/useAuth';
import { Platform, View, Text, StyleSheet, Dimensions } from 'react-native';

// Import screens - Admin
import AdminDashboard from '../screens/admin/AdminDashboard';
import AdminFarmersScreen from '../screens/admin/AdminFarmersScreen';
import AdminAgentsScreen from '../screens/admin/AdminAgentsScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';

// Import screens - Agent
import AgentDashboard from '../screens/agent/AgentDashboard';
import FarmersList from '../screens/farmers/FarmersList';
import AddFarmerScreen from '../screens/farmers/AddFarmerScreen';
import FarmerDetailsScreen from '../screens/farmers/FarmerDetailsScreen';
import ReportsScreen from '../screens/reports/ReportsScreen';
import ScheduleVisitScreen from '../screens/reports/ScheduleVisitScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import ChangePasswordScreen from '../screens/profile/ChangePasswordScreen';
import NotificationsScreen from '../screens/profile/NotificationsScreen';

// Import screens - Farmer
import FarmerDashboard from '../screens/farmer/FarmerDashboard';
import { FarmerProfile } from '../screens/farmer/FarmerProfile';

// Import screens - Shared
import OfflineDataScreen from '../screens/offline/OfflineDataScreen';
import AnalyticsScreen from '../screens/analytics/AnalyticsScreen';

const { width } = Dimensions.get('window');

const AdminTab = createBottomTabNavigator();
const AgentTab = createBottomTabNavigator();
const FarmerTab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Common stack options
const commonStackOptions: NativeStackNavigationOptions = {
  headerStyle: {
    backgroundColor: '#2E7D32',
  },
  headerTintColor: '#FFFFFF',
  headerTitleStyle: {
    fontWeight: '600' as const,
    fontSize: 18,
  },
  headerBackTitleVisible: false,
  headerShadowVisible: false,
};

// Common screen options for hiding header
const hideHeaderOptions = {
  headerShown: false,
};

// ============ AGENT STACKS ============

// Farmer Stack Navigator
const AgentFarmersStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="FarmersList"
        component={FarmersList}
        options={{ 
          headerTitle: 'Farmers',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="AddFarmer"
        component={AddFarmerScreen}
        options={{ 
          headerTitle: 'Register Farmer',
        }}
      />
      <Stack.Screen
        name="FarmerDetails"
        component={FarmerDetailsScreen}
        options={{ 
          headerTitle: 'Farmer Profile',
        }}
      />
      <Stack.Screen
        name="OfflineData"
        component={OfflineDataScreen}
        options={{ 
          headerTitle: 'Offline Data',
        }}
      />
    </Stack.Navigator>
  );
};

// Reports Stack Navigator
const AgentReportsStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="ReportsList"
        component={ReportsScreen}
        options={{ 
          headerTitle: 'Reports',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="ScheduleVisit"
        component={ScheduleVisitScreen}
        options={{ 
          headerTitle: 'Schedule Visit',
        }}
      />
      <Stack.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ 
          headerTitle: 'Analytics',
        }}
      />
    </Stack.Navigator>
  );
};

// Profile Stack Navigator
const AgentProfileStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="ProfileMain"
        component={ProfileScreen}
        options={{ 
          headerTitle: 'Profile',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ 
          headerTitle: 'Change Password',
        }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ 
          headerTitle: 'Notifications',
        }}
      />
      <Stack.Screen
        name="OfflineData"
        component={OfflineDataScreen}
        options={{ 
          headerTitle: 'Offline Data',
        }}
      />
    </Stack.Navigator>
  );
};

// ============ ADMIN STACKS ============

// Admin Farmers Stack
const AdminFarmersStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="AdminFarmersList"
        component={AdminFarmersScreen}
        options={{ 
          headerTitle: 'Farmer Management',
        }}
      />
      <Stack.Screen
        name="AddFarmer"
        component={AddFarmerScreen}
        options={{ 
          headerTitle: 'Edit Farmer',
        }}
      />
      <Stack.Screen
        name="FarmerDetails"
        component={FarmerDetailsScreen}
        options={{ 
          headerTitle: 'Farmer Details',
        }}
      />
    </Stack.Navigator>
  );
};

// Admin Agents Stack
const AdminAgentsStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="AdminAgentsList"
        component={AdminAgentsScreen}
        options={{ 
          headerTitle: 'Agent Management',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="AdminAddAgent"
        component={AdminAgentsScreen}
        options={{ 
          headerTitle: 'Add Agent',
        }}
      />
      <Stack.Screen
        name="AdminEditAgent"
        component={AdminAgentsScreen}
        options={{ 
          headerTitle: 'Edit Agent',
        }}
      />
    </Stack.Navigator>
  );
};

// Admin Reports Stack
const AdminReportsStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="AdminReports"
        component={ReportsScreen}
        options={{
          headerTitle: 'Reports',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ 
          headerTitle: 'Analytics',
        }}
      />
    </Stack.Navigator>
  );
};

// Admin Settings Stack
const AdminSettingsStack = () => {
  return (
    <Stack.Navigator screenOptions={commonStackOptions}>
      <Stack.Screen
        name="AdminSettingsMain"
        component={AdminSettingsScreen}
        options={{ 
          headerTitle: 'Settings',
          ...hideHeaderOptions,
        }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ 
          headerTitle: 'Change Password',
        }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ 
          headerTitle: 'Notifications',
        }}
      />
      <Stack.Screen
        name="OfflineData"
        component={OfflineDataScreen}
        options={{ 
          headerTitle: 'Offline Data',
        }}
      />
    </Stack.Navigator>
  );
};

// ============ ADMIN TAB NAVIGATOR ============

const AdminTabNavigator = () => {
  return (
    <AdminTab.Navigator
      screenOptions={{
        tabBarActiveTintColor: '#2E7D32',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        headerShown: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      <AdminTab.Screen
        name="AdminDashboard"
        component={AdminDashboard}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'view-dashboard' : 'view-dashboard-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminFarmers"
        component={AdminFarmersStack}
        options={{
          title: 'Farmers',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'account-group' : 'account-group-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminAgents"
        component={AdminAgentsStack}
        options={{
          title: 'Agents',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'account-tie' : 'account-tie-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminReports"
        component={AdminReportsStack}
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'file-chart' : 'file-chart-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminSettings"
        component={AdminSettingsStack}
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'cog' : 'cog-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
    </AdminTab.Navigator>
  );
};

// ============ AGENT TAB NAVIGATOR ============

const AgentTabNavigator = () => {
  const { user } = useAuth();
  const pendingCount = 0; // This would come from a hook or context

  return (
    <AgentTab.Navigator
      screenOptions={{
        tabBarActiveTintColor: '#2E7D32',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        headerShown: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      <AgentTab.Screen
        name="AgentDashboard"
        component={AgentDashboard}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'view-dashboard' : 'view-dashboard-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AgentTab.Screen
        name="Farmers"
        component={AgentFarmersStack}
        options={{
          title: 'Farmers',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'account-group' : 'account-group-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AgentTab.Screen
        name="Reports"
        component={AgentReportsStack}
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'file-chart' : 'file-chart-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <AgentTab.Screen
        name="Profile"
        component={AgentProfileStack}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'account-circle' : 'account-circle-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
    </AgentTab.Navigator>
  );
};

// ============ FARMER TAB NAVIGATOR ============

const FarmerTabNavigator = () => {
  return (
    <FarmerTab.Navigator
      screenOptions={{
        tabBarActiveTintColor: '#2E7D32',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        headerShown: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      <FarmerTab.Screen
        name="FarmerDashboard"
        component={FarmerDashboard}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'view-dashboard' : 'view-dashboard-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <FarmerTab.Screen
        name="FarmerProfile"
        component={FarmerProfile}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons 
              name={focused ? 'account-circle' : 'account-circle-outline'} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
    </FarmerTab.Navigator>
  );
};

// ============ CUSTOM TAB BADGE ============

const TabBadge = ({ count }: { count: number }) => {
  if (count === 0) return null;
  return (
    <View style={styles.badgeContainer}>
      <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
};

// ============ MAIN EXPORT ============

export function RoleBasedNavigator() {
  const { user } = useAuth();
  const role = (user?.role || 'farmer').toString().toLowerCase();

  console.log('🔐 User role:', role);

  // Render based on role
  switch (role) {
    case 'admin':
      return <AdminTabNavigator />;
    case 'agent':
      return <AgentTabNavigator />;
    case 'farmer':
      return <FarmerTabNavigator />;
    default:
      return <FarmerTabNavigator />;
  }
}

// ============ STYLES ============

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    height: Platform.OS === 'ios' ? 85 : 65,
    paddingBottom: Platform.OS === 'ios' ? 25 : 10,
    paddingTop: 5,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    paddingBottom: 2,
  },
  badgeContainer: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#D32F2F',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
});

// ============ EXPORTS ============

// Export individual navigators for testing
export { 
  AdminTabNavigator, 
  AgentTabNavigator, 
  FarmerTabNavigator,
  AgentFarmersStack,
  AgentReportsStack,
  AgentProfileStack,
  AdminFarmersStack,
  AdminAgentsStack,
  AdminReportsStack,
  AdminSettingsStack,
};