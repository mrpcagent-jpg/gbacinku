// src/screens/agent/NotificationsScreen.tsx

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { showToast } from '../../utils/toast';

interface NotificationSetting {
  id: string;
  title: string;
  description: string;
  icon: string;
  enabled: boolean;
  category: 'general' | 'visits' | 'sync' | 'updates';
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: Date;
  read: boolean;
  type: 'visit' | 'sync' | 'update' | 'general';
  icon: string;
  color: string;
}

export default function NotificationsScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] = useState<NotificationSetting[]>([
    {
      id: '1',
      title: 'Push Notifications',
      description: 'Receive push notifications on your device',
      icon: 'bell',
      enabled: true,
      category: 'general',
    },
    {
      id: '2',
      title: 'Visit Reminders',
      description: 'Get reminded about upcoming visits',
      icon: 'calendar-clock',
      enabled: true,
      category: 'visits',
    },
    {
      id: '3',
      title: 'Visit Updates',
      description: 'Updates when visits are scheduled or changed',
      icon: 'calendar-check',
      enabled: true,
      category: 'visits',
    },
    {
      id: '4',
      title: 'Sync Notifications',
      description: 'Know when data sync is complete or fails',
      icon: 'cloud-sync',
      enabled: true,
      category: 'sync',
    },
    {
      id: '5',
      title: 'App Updates',
      description: 'Get notified about new app versions',
      icon: 'update',
      enabled: false,
      category: 'updates',
    },
    {
      id: '6',
      title: 'Farmer Activity',
      description: 'Updates about farmer registrations and activities',
      icon: 'account-group',
      enabled: true,
      category: 'general',
    },
  ]);

  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: '1',
      title: 'Visit Scheduled',
      message: 'A new visit has been scheduled with John Doe for tomorrow at 10:00 AM',
      time: new Date(Date.now() - 3600000),
      read: false,
      type: 'visit',
      icon: 'calendar-plus',
      color: '#2E7D32',
    },
    {
      id: '2',
      title: 'Sync Complete',
      message: 'All offline data has been successfully synced to the server',
      time: new Date(Date.now() - 7200000),
      read: false,
      type: 'sync',
      icon: 'cloud-check',
      color: '#1976D2',
    },
    {
      id: '3',
      title: 'App Update Available',
      message: 'Version 2.0.0 is now available. Update to get new features.',
      time: new Date(Date.now() - 86400000),
      read: true,
      type: 'update',
      icon: 'update',
      color: '#F57C00',
    },
    {
      id: '4',
      title: 'New Farmer Registered',
      message: 'A new farmer, Mary Smith, has been registered in your area',
      time: new Date(Date.now() - 172800000),
      read: true,
      type: 'general',
      icon: 'account-plus',
      color: '#7B1FA2',
    },
  ]);

  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    // Load notifications and settings
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    // Simulate refresh
    await new Promise(resolve => setTimeout(resolve, 1500));
    setRefreshing(false);
    showToast.success('Notifications refreshed');
  }, []);

  const handleToggleSetting = useCallback((id: string) => {
    setSettings(prev =>
      prev.map(setting =>
        setting.id === id
          ? { ...setting, enabled: !setting.enabled }
          : setting
      )
    );
    const setting = settings.find(s => s.id === id);
    showToast.success(
      `${setting?.title} ${setting?.enabled ? 'disabled' : 'enabled'}`
    );
  }, [settings]);

  const handleMarkAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );
  }, []);

  const handleMarkAllAsRead = useCallback(() => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    );
    showToast.success('All notifications marked as read');
  }, []);

  const handleClearAll = useCallback(() => {
    setNotifications([]);
    showToast.success('All notifications cleared');
  }, []);

  const handleNotificationPress = useCallback((notification: NotificationItem) => {
    handleMarkAsRead(notification.id);
    // Navigate to relevant screen based on notification type
    switch (notification.type) {
      case 'visit':
        navigation.navigate('ScheduleVisit');
        break;
      case 'sync':
        // Navigate to sync screen
        break;
      case 'update':
        // Navigate to updates screen
        break;
      default:
        break;
    }
  }, [handleMarkAsRead, navigation]);

  const filteredNotifications = activeTab === 'all'
    ? notifications
    : notifications.filter(n => !n.read);

  const unreadCount = notifications.filter(n => !n.read).length;

  const renderSettingItem = useCallback(({ item }: { item: NotificationSetting }) => (
    <View style={styles.settingItem}>
      <View style={styles.settingLeft}>
        <View style={[styles.settingIcon, { backgroundColor: item.enabled ? '#E8F5E9' : '#F5F5F5' }]}>
          <MaterialCommunityIcons
            name={item.icon}
            size={20}
            color={item.enabled ? '#2E7D32' : '#999'}
          />
        </View>
        <View style={styles.settingContent}>
          <Text style={styles.settingTitle}>{item.title}</Text>
          <Text style={styles.settingDescription}>{item.description}</Text>
        </View>
      </View>
      <Switch
        value={item.enabled}
        onValueChange={() => handleToggleSetting(item.id)}
        trackColor={{ false: '#E8E8E8', true: '#2E7D32' }}
        thumbColor={item.enabled ? '#FFFFFF' : '#FFFFFF'}
        ios_backgroundColor="#E8E8E8"
      />
    </View>
  ), [handleToggleSetting]);

  const renderNotificationItem = useCallback(({ item }: { item: NotificationItem }) => (
    <TouchableOpacity
      style={[
        styles.notificationItem,
        !item.read && styles.notificationItemUnread,
      ]}
      onPress={() => handleNotificationPress(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.notificationIcon, { backgroundColor: item.color + '20' }]}>
        <MaterialCommunityIcons name={item.icon} size={24} color={item.color} />
      </View>
      <View style={styles.notificationContent}>
        <View style={styles.notificationHeader}>
          <Text style={styles.notificationTitle}>{item.title}</Text>
          {!item.read && <View style={styles.unreadDot} />}
        </View>
        <Text style={styles.notificationMessage} numberOfLines={2}>
          {item.message}
        </Text>
        <Text style={styles.notificationTime}>
          {timeAgo(item.time)}
        </Text>
      </View>
    </TouchableOpacity>
  ), [handleNotificationPress]);

  const timeAgo = (date: Date): string => {
    const diff = Date.now() - date.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading notifications...</Text>
      </View>
    );
  }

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
        <Text style={styles.headerTitle}>Notifications</Text>
        <TouchableOpacity
          style={styles.clearButton}
          onPress={handleClearAll}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="delete-sweep" size={24} color="#666" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'all' && styles.tabActive]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
            All
          </Text>
          {notifications.length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{notifications.length}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'unread' && styles.tabActive]}
          onPress={() => setActiveTab('unread')}
        >
          <Text style={[styles.tabText, activeTab === 'unread' && styles.tabTextActive]}>
            Unread
          </Text>
          {unreadCount > 0 && (
            <View style={[styles.tabBadge, styles.tabBadgeUnread]}>
              <Text style={styles.tabBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#2E7D32']}
            tintColor="#2E7D32"
          />
        }
      >
        {/* Settings Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bell-cog" size={24} color="#2E7D32" />
            <Text style={styles.sectionTitle}>Notification Settings</Text>
          </View>
          {settings.map(setting => renderSettingItem({ item: setting }))}
        </View>

        {/* Notifications Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bell" size={24} color="#2E7D32" />
            <Text style={styles.sectionTitle}>
              {activeTab === 'all' ? 'All Notifications' : 'Unread Notifications'}
            </Text>
            {unreadCount > 0 && (
              <TouchableOpacity
                style={styles.markAllButton}
                onPress={handleMarkAllAsRead}
              >
                <Text style={styles.markAllText}>Mark all as read</Text>
              </TouchableOpacity>
            )}
          </View>

          {filteredNotifications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="bell-off" size={64} color="#CCC" />
              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptyDescription}>
                {activeTab === 'unread'
                  ? 'You have no unread notifications'
                  : 'Your notifications will appear here'}
              </Text>
            </View>
          ) : (
            filteredNotifications.map(item => renderNotificationItem({ item }))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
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
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  clearButton: {
    padding: 8,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#F5F5F5',
  },
  tabActive: {
    backgroundColor: '#E8F5E9',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#2E7D32',
  },
  tabBadge: {
    backgroundColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 6,
  },
  tabBadgeUnread: {
    backgroundColor: '#2E7D32',
  },
  tabBadgeText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 10,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  markAllButton: {
    padding: 4,
  },
  markAllText: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '500',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 15,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  settingDescription: {
    fontSize: 13,
    color: '#999',
    marginTop: 1,
  },
  notificationItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  notificationItemUnread: {
    backgroundColor: '#F8FAF9',
    borderRadius: 8,
  },
  notificationIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notificationTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2E7D32',
  },
  notificationMessage: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
    lineHeight: 20,
  },
  notificationTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 12,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
});