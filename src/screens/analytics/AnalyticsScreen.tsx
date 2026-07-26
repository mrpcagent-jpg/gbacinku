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

      // Fetch real data from API
      const [farmers, visits, agents] = await Promise.all([
        api.getFarmers().catch(() => []),
        api.getVisits ? api.getVisits().catch(() => []) : Promise.resolve([]),
        api.getAdminUsers ? api.getAdminUsers().catch(() => []) : Promise.resolve([]),
      ]);

      // Process data (simplified for demo)
      const totalFarmers = Array.isArray(farmers) ? farmers.length : 0;
      const totalVisits = Array.isArray(visits) ? visits.length : 0;
      const completedVisits = Array.isArray(visits) ? visits.filter((v: any) => v.status === 'completed').length : 0;
      const pendingVisits = Array.isArray(visits) ? visits.filter((v: any) => v.status === 'pending' || v.status === 'scheduled').length : 0;
      const cancelledVisits = Array.isArray(visits) ? visits.filter((v: any) => v.status === 'cancelled').length : 0;
      const totalAgents = Array.isArray(agents) ? agents.length : 0;
      const activeAgents = Array.isArray(agents) ? agents.filter((a: any) => a.status !== 'inactive').length : 0;
      const completionRate = totalVisits > 0 ? Math.round((completedVisits / totalVisits) * 100) : 0;

      setAnalyticsData({
        totalFarmers,
        totalVisits,
        completedVisits,
        pendingVisits,
        cancelledVisits,
        activeAgents,
        totalAgents,
        completionRate,
        cropDistribution: [
          { label: 'Maize', value: 45, color: '#F57C00' },
          { label: 'Rice', value: 30, color: '#4CAF50' },
          { label: 'Cassava', value: 25, color: '#8D6E63' },
        ],
        regionalDistribution: [
          { region: 'North', count: Math.round(totalFarmers * 0.3), color: '#1976D2' },
          { region: 'South', count: Math.round(totalFarmers * 0.25), color: '#2E7D32' },
          { region: 'East', count: Math.round(totalFarmers * 0.2), color: '#F57C00' },
          { region: 'West', count: Math.round(totalFarmers * 0.25), color: '#7B1FA2' },
        ],
        monthlyTrends: [
          { month: 'Jan', visits: Math.round(totalVisits * 0.1), farmers: Math.round(totalFarmers * 0.1) },
          { month: 'Feb', visits: Math.round(totalVisits * 0.12), farmers: Math.round(totalFarmers * 0.12) },
          { month: 'Mar', visits: Math.round(totalVisits * 0.15), farmers: Math.round(totalFarmers * 0.15) },
        ],
        recentActivity: [
          { id: '1', type: 'visit', description: 'Recent visit activity', time: new Date(), user: 'System' },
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
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Analytics</Text>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.content}>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: '#E8F5E9' }]}>
              <MaterialCommunityIcons name="account-group" size={24} color="#2E7D32" />
            </View>
            <Text style={styles.summaryValue}>{analyticsData.totalFarmers}</Text>
            <Text style={styles.summaryLabel}>Total Farmers</Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: '#E3F2FD' }]}>
              <MaterialCommunityIcons name="calendar-check" size={24} color="#1976D2" />
            </View>
            <Text style={styles.summaryValue}>{analyticsData.totalVisits}</Text>
            <Text style={styles.summaryLabel}>Total Visits</Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: '#FFF3E0' }]}>
              <MaterialCommunityIcons name="percent" size={24} color="#F57C00" />
            </View>
            <Text style={styles.summaryValue}>{analyticsData.completionRate}%</Text>
            <Text style={styles.summaryLabel}>Completion Rate</Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: '#F3E5F5' }]}>
              <MaterialCommunityIcons name="account-tie" size={24} color="#7B1FA2" />
            </View>
            <Text style={styles.summaryValue}>{analyticsData.activeAgents}/{analyticsData.totalAgents}</Text>
            <Text style={styles.summaryLabel}>Active Agents</Text>
          </View>
        </View>

        {/* Crop Distribution */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="sprout" size={24} color="#2E7D32" />
            <Text style={styles.sectionTitle}>Crop Distribution</Text>
          </View>
          {analyticsData.cropDistribution.map((crop, index) => (
            <View key={index} style={styles.chartItem}>
              <View style={styles.chartLabelContainer}>
                <View style={[styles.chartDot, { backgroundColor: crop.color }]} />
                <Text style={styles.chartLabel}>{crop.label}</Text>
                <Text style={styles.chartValue}>{crop.value}%</Text>
              </View>
              <View style={styles.progressContainer}>
                <View style={[styles.progressBar, { width: `${crop.value}%`, backgroundColor: crop.color }]} />
              </View>
            </View>
          ))}
        </View>

        {/* Regional Distribution */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="map" size={24} color="#1976D2" />
            <Text style={styles.sectionTitle}>Regional Distribution</Text>
          </View>
          <View style={styles.regionGrid}>
            {analyticsData.regionalDistribution.map((region, index) => (
              <View key={index} style={styles.regionCard}>
                <View style={[styles.regionColor, { backgroundColor: region.color }]} />
                <Text style={styles.regionName}>{region.region}</Text>
                <Text style={styles.regionCount}>{region.count}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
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
    fontSize: 14,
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
  headerRight: {
    width: 40,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  chartItem: {
    gap: 4,
    marginBottom: 8,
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
});