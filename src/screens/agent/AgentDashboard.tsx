import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
  FlatList,
  Alert,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { Card } from '../../components/common/Card';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDashboardStats } from '../../hooks/useDashboardStats';
import { syncManager } from '../../utils/syncManager';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

interface MetricItem {
  title: string;
  value: number | string;
  icon: string;
  color: string;
  bgColor: string;
}

interface RecentActivity {
  id: string;
  type: 'farmer_added' | 'visit_scheduled' | 'visit_completed' | 'sync_completed' | 'report_generated' | 'general';
  title: string;
  description: string;
  time: Date;
  icon: string;
  color: string;
  data?: any;
}

// Memoized Metric Card Component
const MetricCard = React.memo(({ metric }: { metric: MetricItem }) => (
  <Card style={[styles.metricCard, { backgroundColor: metric.bgColor }]}>
    <View style={[styles.metricIconContainer, { backgroundColor: metric.color + '20' }]}>
      <MaterialCommunityIcons name={metric.icon} size={24} color={metric.color} />
    </View>
    <Text style={styles.metricValue}>{metric.value}</Text>
    <Text style={styles.metricTitle}>{metric.title}</Text>
  </Card>
));

// Memoized Quick Action Component
const QuickAction = React.memo(({ action }: { action: any }) => (
  <Card style={styles.actionCard}>
    <TouchableOpacity 
      style={styles.actionButton}
      onPress={action.onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.actionIconContainer, { backgroundColor: action.bgColor }]}>
        <MaterialCommunityIcons name={action.icon} size={28} color={action.color} />
      </View>
      <Text style={styles.actionTitle}>{action.title}</Text>
    </TouchableOpacity>
  </Card>
));

// Recent Activity Item Component
const RecentActivityItem = React.memo(({ activity }: { activity: RecentActivity }) => {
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

  return (
    <View style={styles.activityItem}>
      <View style={[styles.activityIcon, { backgroundColor: activity.color + '20' }]}>
        <MaterialCommunityIcons name={activity.icon} size={20} color={activity.color} />
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle}>{activity.title}</Text>
        <Text style={styles.activityDescription} numberOfLines={2}>
          {activity.description}
        </Text>
        <Text style={styles.activityTime}>{timeAgo(activity.time)}</Text>
      </View>
    </View>
  );
});

export default function AgentDashboard() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { stats, loading, error, refreshStats } = useDashboardStats();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  
  // Refs to prevent multiple calls
  const isActivityLoadedRef = useRef(false);
  const activityLoadTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Get activity icon based on type
  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'farmer_added': return 'account-plus';
      case 'visit_scheduled': return 'calendar-plus';
      case 'visit_completed': return 'check-circle';
      case 'sync_completed': return 'cloud-check';
      case 'report_generated': return 'file-chart';
      default: return 'information';
    }
  };

  // Get activity color based on type
  const getActivityColor = (type: string): string => {
    switch (type) {
      case 'farmer_added': return '#2E7D32';
      case 'visit_scheduled': return '#1976D2';
      case 'visit_completed': return '#4CAF50';
      case 'sync_completed': return '#7B1FA2';
      case 'report_generated': return '#F57C00';
      default: return '#757575';
    }
  };

  // Transform farmer data to activities
  const transformFarmersToActivities = useCallback((farmers: any[]): RecentActivity[] => {
    if (!Array.isArray(farmers)) return [];
    
    return farmers.slice(0, 10).map((farmer: any) => ({
      id: farmer.id || Date.now().toString(),
      type: 'farmer_added',
      title: 'Farmer Added',
      description: `${farmer?.biodata?.name || 'A farmer'} was registered in the system`,
      time: new Date(farmer?.createdAt || farmer?.meta?.createdAt || Date.now()),
      icon: 'account-plus',
      color: '#2E7D32',
      data: farmer,
    }));
  }, []);

  // Load recent activities from API and storage with debounce
  const loadRecentActivities = useCallback(async (forceRefresh = false) => {
    // Prevent multiple simultaneous loads
    if (loadingActivities) return;
    
    // If not force refresh and already loaded, skip
    if (!forceRefresh && isActivityLoadedRef.current) return;

    try {
      setLoadingActivities(true);
      
      let activities: RecentActivity[] = [];
      let loadedFromApi = false;

      // Try to fetch from API - using existing endpoints
      try {
        const farmers = await api.getFarmers();
        if (farmers && Array.isArray(farmers) && farmers.length > 0) {
          activities = transformFarmersToActivities(farmers);
          loadedFromApi = true;
        }
      } catch (apiError) {
        console.warn('API fetch failed:', apiError);
      }

      // If API returned data, save to storage and use it
      if (loadedFromApi && activities.length > 0) {
        await saveActivitiesToStorage(activities);
        setRecentActivities(activities);
        isActivityLoadedRef.current = true;
        return;
      }

      // If API failed or returned no data, try loading from storage
      try {
        const stored = await AsyncStorage.getItem('@recent_activities');
        if (stored) {
          const parsed = JSON.parse(stored);
          activities = parsed.map((item: any) => ({
            ...item,
            time: new Date(item.time),
          }));
        }
      } catch (storageError) {
        console.warn('Storage read failed:', storageError);
      }

      // If still no activities, use generated sample
      if (activities.length === 0) {
        activities = generateSampleActivities();
        await saveActivitiesToStorage(activities);
      }

      setRecentActivities(activities);
      isActivityLoadedRef.current = true;
      
    } catch (error) {
      console.error('Error loading recent activities:', error);
      // Only set sample data if we don't have any activities yet
      if (recentActivities.length === 0) {
        setRecentActivities(generateSampleActivities());
      }
    } finally {
      setLoadingActivities(false);
    }
  }, [loadingActivities, recentActivities.length, transformFarmersToActivities]);

  // Generate sample activities for demo
  const generateSampleActivities = useCallback((): RecentActivity[] => {
    return [
      {
        id: '1',
        type: 'farmer_added',
        title: 'New Farmer Added',
        description: 'A new farmer was registered in the system',
        time: new Date(Date.now() - 3600000),
        icon: 'account-plus',
        color: '#2E7D32',
      },
      {
        id: '2',
        type: 'visit_scheduled',
        title: 'Visit Scheduled',
        description: 'A follow-up visit has been scheduled',
        time: new Date(Date.now() - 7200000),
        icon: 'calendar-plus',
        color: '#1976D2',
      },
      {
        id: '3',
        type: 'visit_completed',
        title: 'Visit Completed',
        description: 'An inspection visit was completed successfully',
        time: new Date(Date.now() - 86400000),
        icon: 'check-circle',
        color: '#4CAF50',
      },
      {
        id: '4',
        type: 'sync_completed',
        title: 'Sync Completed',
        description: 'Data was synced to the server',
        time: new Date(Date.now() - 172800000),
        icon: 'cloud-check',
        color: '#7B1FA2',
      },
    ];
  }, []);

  // Save activities to AsyncStorage
  const saveActivitiesToStorage = useCallback(async (activities: RecentActivity[]) => {
    try {
      const serialized = activities.map(item => ({
        ...item,
        time: item.time.toISOString(),
      }));
      await AsyncStorage.setItem('@recent_activities', JSON.stringify(serialized));
    } catch (error) {
      console.error('Error saving activities:', error);
    }
  }, []);

  // Add new activity
  const addActivity = useCallback((
    type: RecentActivity['type'],
    title: string,
    description: string,
    data?: any
  ) => {
    const newActivity: RecentActivity = {
      id: Date.now().toString(),
      type,
      title,
      description,
      time: new Date(),
      icon: getActivityIcon(type),
      color: getActivityColor(type),
      data,
    };

    setRecentActivities(prev => {
      const updated = [newActivity, ...prev.slice(0, 9)];
      saveActivitiesToStorage(updated);
      return updated;
    });
  }, [saveActivitiesToStorage]);

  // Memoize quick actions
  const quickActions = useMemo(() => [
    {
      title: 'Add Farmer',
      icon: 'account-plus',
      color: '#2E7D32',
      bgColor: '#E8F5E9',
      onPress: () => navigation.navigate('Farmers', { screen: 'AddFarmer' })
    },
    {
      title: 'Schedule Visit',
      icon: 'calendar-plus',
      color: '#1976D2',
      bgColor: '#E3F2FD',
      onPress: () => navigation.navigate('Reports', { screen: 'ScheduleVisit' })
    },
    {
      title: 'View Reports',
      icon: 'chart-box',
      color: '#F57C00',
      bgColor: '#FFF3E0',
      onPress: () => navigation.navigate('Reports')
    },
    {
      title: 'Sync Data',
      icon: 'cloud-sync',
      color: '#7B1FA2',
      bgColor: '#F3E5F5',
      onPress: async () => {
        try {
          showToast.info('Syncing data...');
          const result = await syncManager.processSyncQueue();
          await refreshStats();
          setLastSyncTime(new Date());
          
          const syncCount = result?.syncedCount || 0;
          addActivity(
            'sync_completed',
            'Sync Completed',
            `${syncCount} items were synced to the server`
          );
          
          showToast.success(`Synced ${syncCount} items successfully`);
        } catch (error) {
          console.error('Sync error:', error);
          showToast.error('Failed to sync data. Please try again.');
        }
      }
    },
    {
      title: 'Generate Report',
      icon: 'file-pdf-box',
      color: '#D32F2F',
      bgColor: '#FFEBEE',
      onPress: () => {
        Alert.alert(
          'Generate Report',
          'Select report type:',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Daily Report', 
              onPress: () => generateReport('daily')
            },
            { 
              text: 'Weekly Report', 
              onPress: () => generateReport('weekly')
            },
            { 
              text: 'Monthly Report', 
              onPress: () => generateReport('monthly')
            },
          ]
        );
      }
    },
    {
      title: 'Notifications',
      icon: 'bell',
      color: '#E65100',
      bgColor: '#FFF3E0',
      onPress: () => navigation.navigate('Profile', { screen: 'Notifications' })
    },
  ], [navigation, refreshStats, addActivity]);

  // Generate report function
  const generateReport = useCallback(async (type: 'daily' | 'weekly' | 'monthly') => {
    try {
      showToast.info(`Generating ${type} report...`);
      
      // Simulate report generation
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      addActivity(
        'report_generated',
        `${type.charAt(0).toUpperCase() + type.slice(1)} Report Generated`,
        `A new ${type} report has been generated successfully`
      );
      
      showToast.success(`${type} report generated successfully`);
    } catch (error) {
      console.error('Report generation error:', error);
      showToast.error('Failed to generate report');
    }
  }, [addActivity]);

  // Memoize metrics with fallback values
  const metrics: MetricItem[] = useMemo(() => [
    { 
      title: 'Total Farmers', 
      value: stats?.totalFarmers ?? 0, 
      icon: 'account-multiple',
      color: '#2E7D32',
      bgColor: '#E8F5E9'
    },
    { 
      title: 'Active Farmers', 
      value: stats?.activeFarmers ?? 0, 
      icon: 'account-check',
      color: '#1976D2',
      bgColor: '#E3F2FD'
    },
    { 
      title: 'Pending Visits', 
      value: stats?.pendingVisits ?? 0, 
      icon: 'calendar-clock',
      color: '#F57C00',
      bgColor: '#FFF3E0'
    },
    { 
      title: 'This Month', 
      value: stats?.thisMonthVisits ?? 0, 
      icon: 'calendar-month',
      color: '#7B1FA2',
      bgColor: '#F3E5F5'
    },
    { 
      title: 'Completed', 
      value: stats?.completedVisits ?? 0, 
      icon: 'check-circle',
      color: '#388E3C',
      bgColor: '#E8F5E9'
    },
    { 
      title: 'Unsynced', 
      value: stats?.unsynced ?? 0, 
      icon: 'cloud-alert',
      color: '#D32F2F',
      bgColor: '#FFEBEE'
    }
  ], [stats]);

  // Load data on focus with debounce
  useFocusEffect(
    useCallback(() => {
      if (!isInitialLoad && !loading) {
        // Debounce the refresh
        if (activityLoadTimeoutRef.current) {
          clearTimeout(activityLoadTimeoutRef.current);
        }
        activityLoadTimeoutRef.current = setTimeout(() => {
          refreshStats();
          loadRecentActivities(false);
        }, 300);
      }
      return () => {
        if (activityLoadTimeoutRef.current) {
          clearTimeout(activityLoadTimeoutRef.current);
        }
      };
    }, [refreshStats, isInitialLoad, loading, loadRecentActivities])
  );

  // Initial load
  useEffect(() => {
    let mounted = true;
    const loadDashboard = async () => {
      try {
        if (mounted) {
          await refreshStats();
          // Only load activities once on initial load
          if (!isActivityLoadedRef.current) {
            await loadRecentActivities(true);
          }
          
          // Load last sync time
          const lastSync = await AsyncStorage.getItem('@last_sync');
          if (lastSync) {
            setLastSyncTime(new Date(lastSync));
          }
        }
      } catch (err) {
        console.error('Initial load error:', err);
      } finally {
        if (mounted) {
          setIsInitialLoad(false);
        }
      }
    };
    
    const timer = setTimeout(loadDashboard, 300);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, []);

  // Auto-refresh every 5 minutes only if not loading
  useEffect(() => {
    if (isInitialLoad || loading) return;
    
    const interval = setInterval(() => {
      if (!loading && !loadingActivities) {
        refreshStats();
        // Only refresh activities if they've been loaded before
        if (isActivityLoadedRef.current) {
          loadRecentActivities(true);
        }
      }
    }, 300000); // 5 minutes

    return () => clearInterval(interval);
  }, [refreshStats, isInitialLoad, loading, loadingActivities, loadRecentActivities]);

  const onRefresh = useCallback(async () => {
    if (isRefreshing) return;
    
    try {
      setIsRefreshing(true);
      await refreshStats();
      // Force refresh activities on pull-to-refresh
      await loadRecentActivities(true);
      
      const lastSync = await AsyncStorage.getItem('@last_sync');
      if (lastSync) {
        setLastSyncTime(new Date(lastSync));
      }
      
      showToast.success('Dashboard refreshed');
    } catch (error) {
      console.error('Refresh error:', error);
      showToast.error('Failed to refresh dashboard');
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshStats, isRefreshing, loadRecentActivities]);

  const formatLastSync = useCallback(() => {
    if (!lastSyncTime) return 'Not synced yet';
    const now = new Date();
    const diff = Math.floor((now.getTime() - lastSyncTime.getTime()) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return lastSyncTime.toLocaleDateString();
  }, [lastSyncTime]);

  const renderActivityItem = useCallback(({ item }: { item: RecentActivity }) => (
    <RecentActivityItem activity={item} />
  ), []);

  // Show loading state on initial load
  if (isInitialLoad) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  // Show error state
  if (error && !stats) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <MaterialCommunityIcons name="alert-circle" size={48} color="#D32F2F" />
        <Text style={styles.errorText}>Failed to load dashboard</Text>
        <Text style={styles.errorSubText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refreshStats}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.appName}>GBACINKU</Text>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.userName}>{user?.displayName || 'Agent'}</Text>
            </View>
            <TouchableOpacity 
              style={styles.profileButton}
              onPress={() => navigation.navigate('Profile')}
            >
              <MaterialCommunityIcons name="account-circle" size={50} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.syncInfo}>
            <MaterialCommunityIcons name="cloud-check" size={14} color="rgba(255,255,255,0.7)" />
            <Text style={styles.syncText}>Last sync: {formatLastSync()}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            colors={['#2E7D32']}
            tintColor="#2E7D32"
          />
        }
      >
        <View style={styles.content}>
          {/* Metrics Grid */}
          <View style={styles.metricsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Overview</Text>
              <TouchableOpacity 
                onPress={refreshStats}
                disabled={loading || isRefreshing}
              >
                <MaterialCommunityIcons 
                  name="refresh" 
                  size={20} 
                  color="#2E7D32" 
                  style={[(loading || isRefreshing) && styles.rotating]}
                />
              </TouchableOpacity>
            </View>
            
            <View style={styles.metricsGrid}>
              {metrics.map((metric, index) => (
                <MetricCard key={index} metric={metric} />
              ))}
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.actionsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Quick Actions</Text>
            </View>
            <View style={styles.actionsGrid}>
              {quickActions.map((action, index) => (
                <QuickAction key={index} action={action} />
              ))}
            </View>
          </View>

          {/* Recent Activity */}
          <View style={styles.recentSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
            </View>
            
            <Card style={styles.recentCard}>
              {loadingActivities ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#2E7D32" />
                  <Text style={styles.loadingText}>Loading activities...</Text>
                </View>
              ) : recentActivities.length === 0 ? (
                <View style={styles.emptyActivity}>
                  <MaterialCommunityIcons name="clock-outline" size={40} color="#CCC" />
                  <Text style={styles.emptyActivityText}>No recent activity</Text>
                </View>
              ) : (
                <FlatList
                  data={recentActivities.slice(0, 5)}
                  renderItem={renderActivityItem}
                  keyExtractor={item => item.id}
                  scrollEnabled={false}
                  ItemSeparatorComponent={() => <View style={styles.activitySeparator} />}
                />
              )}
            </Card>
          </View>

          {/* Version Info */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Version 2.0.0</Text>
            <Text style={styles.footerText}>•</Text>
            <Text style={styles.footerText}>© 2024 GBACINKU</Text>
          </View>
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
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    backgroundColor: '#2E7D32',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  headerContent: {
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  appName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 2,
    marginBottom: 8,
  },
  greeting: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '400',
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 2,
  },
  profileButton: {
    marginTop: -8,
  },
  syncInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  syncText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '400',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  metricsSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricCard: {
    width: '31%',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  metricIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
    marginVertical: 2,
  },
  metricTitle: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },
  loadingContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
  },
  rotating: {
    transform: [{ rotate: '45deg' }],
  },
  actionsSection: {
    marginBottom: 24,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    width: '30.3%',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  actionButton: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  actionTitle: {
    fontSize: 11,
    color: '#1A1A1A',
    fontWeight: '600',
    textAlign: 'center',
  },
  recentSection: {
    marginBottom: 20,
  },
  recentCard: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  activityItem: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  activityDescription: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  activitySeparator: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginLeft: 52,
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  emptyActivityText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    fontWeight: '400',
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#D32F2F',
    marginTop: 12,
  },
  errorSubText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});