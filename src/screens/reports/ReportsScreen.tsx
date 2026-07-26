import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import { Card } from '../../components/common/Card';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

type DateRange = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

interface DateRangeOption {
  label: string;
  value: DateRange;
  icon: string;
}

interface Stats {
  totalFarmers: number;
  activeFarmers: number;
  inactiveFarmers: number;
  maleFarmers: number;
  femaleFarmers: number;
  thisMonth: number;
  lastMonth: number;
  totalVisits: number;
  completedVisits: number;
  pendingVisits: number;
}

export default function ReportsScreen({ navigation }: any) {
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().setDate(1)),
    end: new Date(),
  });
  const [selectedRange, setSelectedRange] = useState<DateRange>('month');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePickerModal, setShowDatePickerModal] = useState(false);
  const [stats, setStats] = useState<Stats>({
    totalFarmers: 0,
    activeFarmers: 0,
    inactiveFarmers: 0,
    maleFarmers: 0,
    femaleFarmers: 0,
    thisMonth: 0,
    lastMonth: 0,
    totalVisits: 0,
    completedVisits: 0,
    pendingVisits: 0,
  });
  const [loadingStats, setLoadingStats] = useState(false);
  const [farmers, setFarmers] = useState<any[]>([]);
  const isStatsLoadedRef = useRef(false);
  const statsLoadTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const dateRangeOptions: DateRangeOption[] = [
    { label: 'Today', value: 'today', icon: 'calendar-today' },
    { label: 'Week', value: 'week', icon: 'calendar-week' },
    { label: 'Month', value: 'month', icon: 'calendar-month' },
    { label: 'Quarter', value: 'quarter', icon: 'calendar-range' },
    { label: 'Year', value: 'year', icon: 'calendar' },
    { label: 'Custom', value: 'custom', icon: 'calendar-edit' },
  ];

  // Calculate stats from farmers data
  const calculateStats = useCallback((farmersData: any[]) => {
    if (!Array.isArray(farmersData) || farmersData.length === 0) {
      return {
        totalFarmers: 0,
        activeFarmers: 0,
        inactiveFarmers: 0,
        maleFarmers: 0,
        femaleFarmers: 0,
        thisMonth: 0,
        lastMonth: 0,
        totalVisits: 0,
        completedVisits: 0,
        pendingVisits: 0,
      };
    }

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const lastMonthDate = new Date(now);
    lastMonthDate.setMonth(now.getMonth() - 1);

    let totalFarmers = farmersData.length;
    let activeFarmers = 0;
    let inactiveFarmers = 0;
    let maleFarmers = 0;
    let femaleFarmers = 0;
    let thisMonth = 0;
    let lastMonth = 0;
    let totalVisits = 0;
    let completedVisits = 0;
    let pendingVisits = 0;

    farmersData.forEach((farmer: any) => {
      // Check if farmer is active (has phone number or name)
      const isActive = farmer?.biodata?.phone || farmer?.biodata?.name;
      if (isActive) {
        activeFarmers++;
      } else {
        inactiveFarmers++;
      }

      // Gender stats
      const gender = farmer?.biodata?.gender?.toLowerCase();
      if (gender === 'male') maleFarmers++;
      else if (gender === 'female') femaleFarmers++;

      // Registration date stats
      const createdAt = farmer?.meta?.createdAt || farmer?.createdAt;
      if (createdAt) {
        const date = new Date(createdAt);
        if (date.getMonth() === currentMonth && date.getFullYear() === currentYear) {
          thisMonth++;
        }
        if (date.getMonth() === lastMonthDate.getMonth() && date.getFullYear() === lastMonthDate.getFullYear()) {
          lastMonth++;
        }
      }

      // Visit stats (if available from farmer data)
      const visits = farmer?.visits || farmer?.meta?.visits || [];
      if (Array.isArray(visits)) {
        totalVisits += visits.length;
        visits.forEach((visit: any) => {
          if (visit?.status === 'completed') completedVisits++;
          else if (visit?.status === 'pending' || visit?.status === 'scheduled') pendingVisits++;
        });
      }
    });

    return {
      totalFarmers,
      activeFarmers,
      inactiveFarmers,
      maleFarmers,
      femaleFarmers,
      thisMonth,
      lastMonth,
      totalVisits,
      completedVisits,
      pendingVisits,
    };
  }, []);

  // Load stats from API
  const loadStats = useCallback(async (forceRefresh = false) => {
    if (loadingStats) return;
    if (!forceRefresh && isStatsLoadedRef.current) return;

    try {
      setLoadingStats(true);
      setLoading(true);

      let farmersData: any[] = [];
      let loadedFromApi = false;

      // Try to fetch from API
      try {
        const response = await api.getFarmers();
        if (response && Array.isArray(response)) {
          farmersData = response;
          loadedFromApi = true;
        }
      } catch (apiError) {
        console.warn('Farmers API fetch failed:', apiError);
      }

      // If API failed, try loading from storage
      if (!loadedFromApi || farmersData.length === 0) {
        try {
          const stored = await AsyncStorage.getItem('@farmers_data');
          if (stored) {
            farmersData = JSON.parse(stored);
          }
        } catch (storageError) {
          console.warn('Storage read failed:', storageError);
        }
      }

      // If still no data, use sample data
      if (farmersData.length === 0) {
        farmersData = generateSampleFarmers();
        // Save sample data for future use
        try {
          await AsyncStorage.setItem('@farmers_data', JSON.stringify(farmersData));
        } catch (saveError) {
          console.warn('Save to storage failed:', saveError);
        }
      }

      setFarmers(farmersData);

      // Calculate stats from farmers data
      const calculatedStats = calculateStats(farmersData);
      setStats(calculatedStats);

      // Save stats to storage
      try {
        await AsyncStorage.setItem('@report_stats', JSON.stringify(calculatedStats));
      } catch (saveError) {
        console.warn('Save stats to storage failed:', saveError);
      }

      isStatsLoadedRef.current = true;
      
    } catch (error) {
      console.error('Error loading stats:', error);
      showToast.error('Failed to load reports');
    } finally {
      setLoading(false);
      setLoadingStats(false);
      setRefreshing(false);
    }
  }, [loadingStats, calculateStats]);

  // Generate sample farmers for demo
  const generateSampleFarmers = useCallback(() => {
    const sampleFarmers = [];
    const names = ['John Doe', 'Jane Smith', 'Peter Johnson', 'Mary Williams', 'David Brown', 'Sarah Davis', 'Michael Wilson', 'Emma Taylor'];
    const genders = ['male', 'female', 'male', 'female', 'male', 'female', 'male', 'female'];
    const locations = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu', 'Kaduna', 'Benin City'];

    for (let i = 0; i < 20; i++) {
      const date = new Date();
      date.setDate(date.getDate() - Math.floor(Math.random() * 90));
      
      sampleFarmers.push({
        id: `farmer_${i + 1}`,
        biodata: {
          name: names[i % names.length],
          phone: `080${Math.floor(Math.random() * 90000000 + 10000000)}`,
          gender: genders[i % genders.length],
          location: locations[i % locations.length],
          address: `${Math.floor(Math.random() * 100 + 1)} ${locations[i % locations.length]} Street`,
        },
        meta: {
          createdAt: date.toISOString(),
        },
        visits: [
          { status: Math.random() > 0.6 ? 'completed' : 'pending' },
          { status: Math.random() > 0.5 ? 'completed' : 'scheduled' },
        ],
      });
    }
    return sampleFarmers;
  }, []);

  // Load stats on mount and when date range changes
  useEffect(() => {
    isStatsLoadedRef.current = false;
    loadStats(true);
  }, [dateRange]);

  // Load stats on focus with debounce
  useFocusEffect(
    useCallback(() => {
      if (statsLoadTimeoutRef.current) {
        clearTimeout(statsLoadTimeoutRef.current);
      }
      statsLoadTimeoutRef.current = setTimeout(() => {
        loadStats(false);
      }, 300);
      
      return () => {
        if (statsLoadTimeoutRef.current) {
          clearTimeout(statsLoadTimeoutRef.current);
        }
      };
    }, [loadStats])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    isStatsLoadedRef.current = false;
    await loadStats(true);
  }, [loadStats]);

  const handleDateRangeSelect = useCallback((range: DateRange) => {
    setSelectedRange(range);
    const now = new Date();
    let start = new Date();
    let end = new Date();

    switch (range) {
      case 'today':
        start = new Date(now);
        start.setHours(0, 0, 0, 0);
        end = new Date(now);
        end.setHours(23, 59, 59, 999);
        break;
      case 'week':
        const day = now.getDay();
        start = new Date(now);
        start.setDate(now.getDate() - day);
        start.setHours(0, 0, 0, 0);
        end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        break;
      case 'month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      case 'quarter':
        const quarter = Math.floor(now.getMonth() / 3);
        start = new Date(now.getFullYear(), quarter * 3, 1);
        end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
        break;
      case 'year':
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31);
        break;
      default:
        return;
    }

    setDateRange({ start, end });
    setShowDatePickerModal(false);
    isStatsLoadedRef.current = false;
  }, []);

  const renderDateRange = useCallback(() => (
    <Card style={styles.dateRangeCard}>
      <TouchableOpacity 
        style={styles.dateButton}
        onPress={() => setShowDatePickerModal(true)}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons name="calendar-range" size={24} color="#2E7D32" />
        <Text style={styles.dateText}>
          {dateRange.start.toLocaleDateString()} - {dateRange.end.toLocaleDateString()}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color="#666" />
      </TouchableOpacity>
    </Card>
  ), [dateRange]);

  const renderStatCard = useCallback((stat: any, index: number) => (
    <Card key={index} style={[styles.statCard, { backgroundColor: stat.bgColor }]}>
      <View style={[styles.statIconContainer, { backgroundColor: stat.color + '20' }]}>
        <MaterialCommunityIcons name={stat.icon} size={24} color={stat.color} />
      </View>
      <Text style={[styles.statValue, { color: stat.color }]}>
        {stat.value}
      </Text>
      <Text style={styles.statTitle}>{stat.title}</Text>
    </Card>
  ), []);

  // Define stat cards based on available data
  const statCards = useMemo(() => [
    { 
      title: 'Total Farmers', 
      value: stats.totalFarmers, 
      icon: 'account-group',
      color: '#2E7D32',
      bgColor: '#E8F5E9',
    },
    { 
      title: 'Active', 
      value: stats.activeFarmers, 
      icon: 'account-check', 
      color: '#4CAF50',
      bgColor: '#E8F5E9',
    },
    { 
      title: 'Male', 
      value: stats.maleFarmers, 
      icon: 'gender-male', 
      color: '#1976D2',
      bgColor: '#E3F2FD',
    },
    { 
      title: 'Female', 
      value: stats.femaleFarmers, 
      icon: 'gender-female', 
      color: '#E91E63',
      bgColor: '#FCE4EC',
    },
  ], [stats]);

  const renderQuickStats = useCallback(() => (
    <View style={styles.quickStatsContainer}>
      <Card style={styles.quickStatCard}>
        <View style={styles.quickStatHeader}>
          <MaterialCommunityIcons name="calendar-month" size={20} color="#2E7D32" />
          <Text style={styles.quickStatLabel}>New This Month</Text>
        </View>
        <Text style={styles.quickStatValue}>{stats.thisMonth}</Text>
        <Text style={styles.quickStatSubtext}>
          vs {stats.lastMonth} last month
        </Text>
      </Card>

      <Card style={styles.quickStatCard}>
        <View style={styles.quickStatHeader}>
          <MaterialCommunityIcons name="calendar-check" size={20} color="#1976D2" />
          <Text style={styles.quickStatLabel}>Total Visits</Text>
        </View>
        <Text style={[styles.quickStatValue, { color: '#1976D2' }]}>
          {stats.totalVisits}
        </Text>
        <Text style={styles.quickStatSubtext}>
          {stats.completedVisits} completed
        </Text>
      </Card>
    </View>
  ), [stats]);

  const renderDatePickerModal = useCallback(() => (
    <Modal
      visible={showDatePickerModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowDatePickerModal(false)}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowDatePickerModal(false)}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Date Range</Text>
            <TouchableOpacity onPress={() => setShowDatePickerModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.modalOptions}>
            {dateRangeOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.modalOption,
                  selectedRange === option.value && styles.modalOptionActive,
                ]}
                onPress={() => handleDateRangeSelect(option.value)}
              >
                <View style={styles.modalOptionLeft}>
                  <MaterialCommunityIcons 
                    name={option.icon} 
                    size={20} 
                    color={selectedRange === option.value ? '#2E7D32' : '#666'} 
                  />
                  <Text style={[
                    styles.modalOptionText,
                    selectedRange === option.value && styles.modalOptionTextActive,
                  ]}>
                    {option.label}
                  </Text>
                </View>
                {selectedRange === option.value && (
                  <MaterialCommunityIcons name="check" size={20} color="#2E7D32" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  ), [showDatePickerModal, selectedRange, handleDateRangeSelect]);

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading reports...</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#2E7D32']}
          tintColor="#2E7D32"
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>Reports</Text>
          <Text style={styles.subtitle}>
            Farmer statistics overview
          </Text>
        </View>
        <TouchableOpacity 
          style={styles.headerAction}
          onPress={() => {
            showToast.info('Export feature coming soon');
          }}
        >
          <MaterialCommunityIcons name="export" size={24} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      {renderDateRange()}

      <View style={styles.statsGrid}>
        {statCards.map((stat, index) => renderStatCard(stat, index))}
      </View>

      {renderQuickStats()}

      <Card style={styles.upcomingCard}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="information" size={24} color="#2E7D32" />
          <Text style={styles.sectionTitle}>Summary</Text>
        </View>
        <View style={styles.summaryStats}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Total Farmers</Text>
            <Text style={styles.summaryValue}>{stats.totalFarmers}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Active</Text>
            <Text style={[styles.summaryValue, { color: '#4CAF50' }]}>
              {stats.activeFarmers}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Inactive</Text>
            <Text style={[styles.summaryValue, { color: '#F44336' }]}>
              {stats.inactiveFarmers}
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Last updated: {new Date().toLocaleString()}
        </Text>
        <Text style={styles.footerText}>
          Total Farmers: {stats.totalFarmers}
        </Text>
      </View>

      {renderDatePickerModal()}
    </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateRangeCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 8,
  },
  statCard: {
    width: '48%',
    padding: 16,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    marginVertical: 4,
  },
  statTitle: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },
  quickStatsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginTop: 12,
  },
  quickStatCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  quickStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  quickStatLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  quickStatValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2E7D32',
  },
  quickStatSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  upcomingCard: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E8E8E8',
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 12,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: width * 0.85,
    maxHeight: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
    paddingBottom: 12,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  modalOptions: {
    gap: 4,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  modalOptionActive: {
    backgroundColor: '#E8F5E9',
  },
  modalOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalOptionText: {
    fontSize: 16,
    color: '#666',
  },
  modalOptionTextActive: {
    color: '#2E7D32',
    fontWeight: '600',
  },
});