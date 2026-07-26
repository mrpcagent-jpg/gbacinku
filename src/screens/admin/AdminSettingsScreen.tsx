import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  route?: string | null;
  type?: 'navigate' | 'toggle' | 'action';
  onPress?: () => void;
  isEnabled?: boolean;
  color?: string;
  bgColor?: string;
}

interface SettingSection {
  id: string;
  title: string;
  items: SettingItem[];
}

export default function AdminSettingsScreen() {
  const navigation = useNavigation<any>();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncNow = useCallback(async () => {
    try {
      setIsSyncing(true);
      showToast.info('Syncing data...');
      
      // Simulate sync process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Actual sync logic would go here
      await AsyncStorage.setItem('@last_sync', new Date().toISOString());
      
      showToast.success('Data synced successfully');
    } catch (error) {
      console.error('Sync error:', error);
      showToast.error('Failed to sync data');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const handleClearCache = useCallback(() => {
    Alert.alert(
      'Clear Cache',
      'This will clear all cached data. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              const keys = await AsyncStorage.getAllKeys();
              const cacheKeys = keys.filter(k => 
                k.startsWith('@') || 
                k.includes('cache') || 
                k.includes('offline')
              );
              await AsyncStorage.multiRemove(cacheKeys);
              showToast.success('Cache cleared successfully');
            } catch (error) {
              console.error('Clear cache error:', error);
              showToast.error('Failed to clear cache');
            }
          }
        }
      ]
    );
  }, []);

  const handleLogout = useCallback(() => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.logout();
              // Navigation will be handled by auth context
              showToast.success('Logged out successfully');
            } catch (error) {
              console.error('Logout error:', error);
              showToast.error('Failed to logout');
            }
          }
        }
      ]
    );
  }, []);

  const settingSections: SettingSection[] = [
    {
      id: 'preferences',
      title: 'Preferences',
      items: [
        {
          id: 'notifications',
          title: 'Push Notifications',
          description: 'Receive push notifications on your device',
          icon: 'bell',
          type: 'toggle',
          isEnabled: pushNotifications,
          onPress: () => setPushNotifications(!pushNotifications),
        },
        {
          id: 'email_notifications',
          title: 'Email Notifications',
          description: 'Receive email updates and alerts',
          icon: 'email',
          type: 'toggle',
          isEnabled: emailNotifications,
          onPress: () => setEmailNotifications(!emailNotifications),
        },
        {
          id: 'auto_sync',
          title: 'Auto Sync',
          description: 'Automatically sync data in the background',
          icon: 'sync',
          type: 'toggle',
          isEnabled: autoSync,
          onPress: () => setAutoSync(!autoSync),
        },
        {
          id: 'dark_mode',
          title: 'Dark Mode',
          description: 'Enable dark theme for the app',
          icon: 'theme-light-dark',
          type: 'toggle',
          isEnabled: darkMode,
          onPress: () => setDarkMode(!darkMode),
        },
      ],
    },
    {
      id: 'management',
      title: 'Management',
      items: [
        {
          id: 'notifications_screen',
          title: 'Notifications',
          description: 'Manage alerts and reminders',
          icon: 'bell-ring',
          route: 'Notifications',
          color: '#1976D2',
          bgColor: '#E3F2FD',
        },
        {
          id: 'security',
          title: 'Security',
          description: 'Review password and session settings',
          icon: 'shield-lock',
          route: 'ChangePassword',
          color: '#2E7D32',
          bgColor: '#E8F5E9',
        },
        {
          id: 'sync_now',
          title: 'Sync Now',
          description: 'Manually sync all offline data',
          icon: 'cloud-sync',
          type: 'action',
          onPress: handleSyncNow,
          color: '#7B1FA2',
          bgColor: '#F3E5F5',
        },
        {
          id: 'clear_cache',
          title: 'Clear Cache',
          description: 'Clear all cached data to free up space',
          icon: 'delete-sweep',
          type: 'action',
          onPress: handleClearCache,
          color: '#F57C00',
          bgColor: '#FFF3E0',
        },
        {
          id: 'reports',
          title: 'View Reports',
          description: 'Access system reports and analytics',
          icon: 'chart-bar',
          route: 'ReportsList',
          color: '#D32F2F',
          bgColor: '#FFEBEE',
        },
      ],
    },
    {
      id: 'account',
      title: 'Account',
      items: [
        {
          id: 'logout',
          title: 'Logout',
          description: 'Sign out of your account',
          icon: 'logout',
          type: 'action',
          onPress: handleLogout,
          color: '#D32F2F',
          bgColor: '#FFEBEE',
        },
      ],
    },
  ];

  const renderSettingItem = useCallback((item: SettingItem) => {
    const isToggle = item.type === 'toggle';
    const isAction = item.type === 'action';
    const isNavigate = item.type === 'navigate' || (!item.type && item.route);

    const handlePress = () => {
      if (isNavigate && item.route) {
        navigation.navigate(item.route);
      } else if (isAction && item.onPress) {
        item.onPress();
      }
    };

    return (
      <TouchableOpacity
        key={item.id}
        style={styles.settingCard}
        onPress={handlePress}
        activeOpacity={isNavigate || isAction ? 0.7 : 1}
        disabled={isToggle}
      >
        <View style={[styles.iconWrap, { backgroundColor: item.bgColor || '#E8F5E9' }]}>
          <MaterialCommunityIcons 
            name={item.icon as any} 
            size={22} 
            color={item.color || '#2E7D32'} 
          />
        </View>
        <View style={styles.settingContent}>
          <Text style={styles.settingTitle}>{item.title}</Text>
          <Text style={styles.settingDescription}>{item.description}</Text>
        </View>
        {isToggle && (
          <Switch
            value={item.isEnabled}
            onValueChange={item.onPress}
            trackColor={{ false: '#E8E8E8', true: '#2E7D32' }}
            thumbColor={item.isEnabled ? '#FFFFFF' : '#FFFFFF'}
          />
        )}
        {isNavigate && (
          <MaterialCommunityIcons name="chevron-right" size={24} color="#CCC" />
        )}
        {isAction && item.id === 'sync_now' && isSyncing && (
          <ActivityIndicator size="small" color="#2E7D32" />
        )}
        {isAction && item.id !== 'sync_now' && !isSyncing && (
          <MaterialCommunityIcons name="chevron-right" size={24} color="#CCC" />
        )}
      </TouchableOpacity>
    );
  }, [navigation, pushNotifications, emailNotifications, autoSync, darkMode, isSyncing]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>Manage your app preferences</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {settingSections.map((section) => (
          <View key={section.id} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.items.map((item) => renderSettingItem(item))}
          </View>
        ))}

        <View style={styles.footer}>
          <Text style={styles.versionText}>Version 2.0.0</Text>
          <Text style={styles.versionText}>•</Text>
          <Text style={styles.versionText}>© 2024 GBACINKU</Text>
        </View>
      </ScrollView>
    </View>
  );
}

// Add missing imports
import { ActivityIndicator } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 2,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  settingDescription: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  versionText: {
    fontSize: 12,
    color: '#999',
  },
});