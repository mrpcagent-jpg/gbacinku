import React, { useState, useEffect, useCallback } from 'react';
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
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

interface AnalyticsData {
  totalFarmers: number;
  totalVisits: number;
  completedVisits: number;
  pendingVisits: number;
  cancelledVisits: number;
  activeAgents: number;
  totalAgents: number;
  completionRate: number;
  cropDistribution: {
    label: string;
    value: number;
    color: string;
  }[];
  regionalDistribution: {
    region: string;
    count: number;
    color: string;
  }[];
  monthlyTrends: {
    month: string;
    visits: number;
    farmers: number;
  }[];
  recentActivity: {
    id: string;
    type: string;
    description: string;
    time: Date;
    user: string;
  }[];
}

export default function AnalyticsScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>({
    totalFarmers: 0,
    totalVisits: 0,
    completedVisits: 0,
    pendingVisits: 0,
    cancelledVisits: 0,
    activeAgents: 0,
    totalAgents: 0,
    completionRate: 0,
    cropDistribution: [],
    regionalDistribution: [],
    monthlyTrends: [],
    recentActivity: [],
  });

  const loadAnalytics = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      // Fetch farmers data
      let farmersData = [];
      try {
        const farmers = await api.getFarmers();
        farmersData = Array.isArray(farmers) ? farmers : [];
      } catch (error) {
        console.error('Error loading farmers:', error);
        // Try to load from cache
        const cached = await AsyncStorage.getItem('@farmers_data');
        if (cached) {
          farmersData = JSON.parse(cached);
        }
      }

      // Fetch visits data
      let visitsData = [];
      try {
        const visits = await api.getVisits();
        visitsData = Array.isArray(visits) ? visits : [];
      } catch (error) {
        console.error('Error loading visits:', error);
        const cached = await AsyncStorage.getItem('@visits_data');
        if (cached) {
          visitsData = JSON.parse(cached);
        }
      }

      // Fetch agents data
      let agentsData = [];
      try {
        const agents = await api.getAdminUsers();
        agentsData = Array.isArray(agents) ? agents : [];
      } catch (error) {
        console.error('Error loading agents:', error);
      }

      // Calculate analytics from real data
      const totalFarmers = farmersData.length;
      const activeFarmers = farmersData.filter((f: any) => 
        f.status !== 'inactive' && f.status !== 'blocked'
      ).length;

      const totalVisits = visitsData.length;
      const completedVisits = visitsData.filter((v: any) => v.status === 'completed').length;
      const pendingVisits = visitsData.filter((v: any) => v.status === 'pending' || v.status === 'scheduled').length;
      const cancelledVisits = visitsData.filter((v: any) => v.status === 'cancelled').length;
      
      const completionRate = totalVisits > 0 ? Math.round((completedVisits / totalVisits) * 100) : 0;

      const totalAgents = agentsData.length;
      const activeAgents = agentsData.filter((a: any) => a.status !== 'inactive').length;

      // Calculate crop distribution from farmers data
      const cropCount: Record<string, number> = {};
      farmersData.forEach((farmer: any) => {
        const crops = farmer?.biodata?.crops || farmer?.crops || [];
        if (Array.isArray(crops)) {
          crops.forEach((crop: string) => {
            const cropName = crop.trim();
            if (cropName) {
              cropCount[cropName] = (cropCount[cropName] || 0) + 1;
            }
          });
        }
      });

      const cropColors = ['#F57C00', '#4CAF50', '#8D6E63', '#795548', '#66BB6A', '#42A5F5', '#AB47BC', '#EF5350'];
      const cropDistribution = Object.entries(cropCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, count], index) => ({
          label,
          value: Math.round((count / totalFarmers) * 100),
          color: cropColors[index % cropColors.length],
        }));

      // Calculate regional distribution from farmers data
      const regionCount: Record<string, number> = {};
      farmersData.forEach((farmer: any) => {
        const state = farmer?.biodata?.state || farmer?.state || farmer?.location || '';
        if (state) {
          // Group states into regions
          let region = 'Other';
          const northStates = ['Kano', 'Kaduna', 'Katsina', 'Sokoto', 'Zamfara', 'Kebbi', 'Niger', 'Jigawa', 'Yobe', 'Borno', 'Bauchi', 'Gombe', 'Adamawa', 'Taraba', 'Plateau', 'Nasarawa', 'FCT'];
          const southStates = ['Lagos', 'Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti', 'Kwara', 'Kogi', 'Edo', 'Delta', 'Rivers', 'Bayelsa', 'Akwa Ibom', 'Cross River', 'Anambra', 'Enugu', 'Ebonyi', 'Imo', 'Abia'];
          
          if (northStates.includes(state)) region = 'North';
          else if (southStates.includes(state)) region = 'South';
          else if (['Abuja', 'Nasarawa', 'Kogi', 'Kwara'].includes(state)) region = 'Central';
          else if (['Lagos', 'Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti'].includes(state)) region = 'West';
          else if (['Rivers', 'Bayelsa', 'Akwa Ibom', 'Cross River'].includes(state)) region = 'South-South';
          
          regionCount[region] = (regionCount[region] || 0) + 1;
        }
      });

      const regionColors = ['#1976D2', '#2E7D32', '#F57C00', '#7B1FA2', '#D32F2F'];
      const regionalDistribution = Object.entries(regionCount)
        .map(([region, count], index) => ({
          region,
          count,
          color: regionColors[index % regionColors.length],
        }));

      // Calculate monthly trends from visits data
      const monthlyData: Record<string, { visits: number; farmers: number }> = {};
      visitsData.forEach((visit: any) => {
        const date = new Date(visit.date || visit.scheduledAt || visit.createdAt);
        const month = date.toLocaleString('en-US', { month: 'short' });
        if (!monthlyData[month]) {
          monthlyData[month] = { visits: 0, farmers: 0 };
        }
        monthlyData[month].visits += 1;
      });

      // Add farmer registration data
      farmersData.forEach((farmer: any) => {
        const date = new Date(farmer.createdAt || farmer.meta?.createdAt);
        const month = date.toLocaleString('en-US', { month: 'short' });
        if (monthlyData[month]) {
          monthlyData[month].farmers += 1;
        } else {
          monthlyData[month] = { visits: 0, farmers: 1 };
        }
      });

      const monthOrder = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthlyTrends = monthOrder
        .filter(m => monthlyData[m])
        .map(m => ({
          month: m,
          visits: monthlyData[m].visits || 0,
          farmers: monthlyData[m].farmers || 0,
        }));

      // Get recent activity from visits and farmers
      const recentActivity = [
        ...visitsData.slice(0, 3).map((visit: any) => ({
          id: visit.id || Date.now().toString(),
          type: 'visit',
          description: `${visit.type || 'Visit'} ${visit.status === 'completed' ? 'completed' : 'scheduled'}`,
          time: new Date(visit.date || visit.scheduledAt || visit.createdAt || Date.now()),
          user: visit.farmerName || 'Unknown farmer',
        })),
        ...farmersData.slice(0, 2).map((farmer: any) => ({
          id: farmer.id || Date.now().toString(),
          type: 'farmer',
          description: `New farmer registered: ${farmer.biodata?.name || 'Unknown'}`,
          time: new Date(farmer.createdAt || farmer.meta?.createdAt || Date.now()),
          user: farmer.biodata?.name || 'Unknown farmer',
        })),
      ].sort((a, b) => b.time.getTime() - a.time.getTime()).slice(0, 5);

      setAnalyticsData({
        totalFarmers,
        totalVisits,
        completedVisits,
        pendingVisits,
        cancelledVisits,
        activeAgents,
        totalAgents,
        completionRate,
        cropDistribution: cropDistribution.length > 0 ? cropDistribution : [
          { label: 'No crops recorded', value: 100, color: '#E0E0E0' }
        ],
        regionalDistribution: regionalDistribution.length > 0 ? regionalDistribution : [
          { region: 'No data', count: totalFarmers, color: '#E0E0E0' }
        ],
        monthlyTrends: monthlyTrends.length > 0 ? monthlyTrends : [
          { month: 'No data', visits: 0, farmers: 0 }
        ],
        recentActivity: recentActivity.length > 0 ? recentActivity : [
          { 
            id: '1', 
            type: 'general', 
            description: 'No recent activity', 
            time: new Date(), 
            user: 'System' 
          }
        ],
      });

    } catch (error) {
      console.error('Error loading analytics:', error);
      showToast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedPeriod]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
      return () => {};
    }, [loadAnalytics])
  );

  const handleRefresh = useCallback(() => {
    loadAnalytics(true);
  }, [loadAnalytics]);

  const formatNumber = (num: number): string => {
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'k';
    }
    return num.toString();
  };

  const formatTime = (date: Date): string => {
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

  // ... rest of the render functions remain the same (renderPeriodSelector, renderSummaryCards, etc.)

  // ... render methods remain unchanged from previous version

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading analytics...</Text>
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
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Analytics</Text>
          <Text style={styles.headerSubtitle}>Overview of your farm data</Text>
        </View>
        <TouchableOpacity
          style={styles.exportButton}
          onPress={() => showToast.info('Export feature coming soon')}
        >
          <MaterialCommunityIcons name="export" size={24} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      {/* Render all sections */}
    </ScrollView>
  );
}

// Styles remain the same as previous version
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
    fontSize: 14,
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
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  exportButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodSelector: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 16,
  },
  periodButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  periodButtonActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  periodText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  periodTextActive: {
    color: '#2E7D32',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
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
    gap: 10,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  seeAllText: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '500',
  },
  chartContainer: {
    gap: 8,
  },
  chartItem: {
    gap: 4,
  },
  chartLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chartDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  chartLabel: {
    flex: 1,
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  chartValue: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#F5F5F5',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  regionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  regionCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  regionColor: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginBottom: 6,
  },
  regionName: {
    fontSize: 14,
    color: '#666',
  },
  regionCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 2,
  },
  trendContainer: {
    gap: 12,
  },
  trendLegend: {
    flexDirection: 'row',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    color: '#666',
  },
  trendBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
    paddingTop: 8,
  },
  trendColumn: {
    alignItems: 'center',
    flex: 1,
  },
  trendBarWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 100,
  },
  trendBar: {
    width: 12,
    borderRadius: 3,
    minHeight: 4,
  },
  trendLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
    fontWeight: '500',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
    gap: 12,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityContent: {
    flex: 1,
  },
  activityDescription: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  activityUser: {
    fontSize: 12,
    color: '#666',
    marginTop: 1,
  },
  activityTime: {
    fontSize: 12,
    color: '#999',
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
  },
});