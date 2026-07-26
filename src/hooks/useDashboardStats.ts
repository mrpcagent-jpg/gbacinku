import { useState, useEffect } from 'react';
import { api } from '../services/api1.ts';
import { showToast } from '../utils/toast';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useDashboardStats = () => {
  const [stats, setStats] = useState({
    totalFarmers: 0,
    activeFarmers: 0,
    pendingVisits: 0,
    completedVisits: 0,
    thisMonthVisits: 0,
    unsynced: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      setLoading(true);

      // Get farmers from backend
      const farmers = await api.getFarmers();
      const activeFarmers = farmers.filter((f: any) => f.status === 'Active').length;

      // Get unsynced count from AsyncStorage
      const syncQueue = await AsyncStorage.getItem('@sync_queue');
      const unsyncedCount = syncQueue ? JSON.parse(syncQueue).length : 0;

      setStats({
        totalFarmers: farmers.length || 0,
        activeFarmers,
        pendingVisits: 0, // Can be added to backend later
        completedVisits: 0, // Can be added to backend later
        thisMonthVisits: 0, // Can be added to backend later
        unsynced: unsyncedCount,
      });
    } catch (error: any) {
      console.error('Stats fetch error:', error);
      showToast.error('Failed to load dashboard stats');
      setStats({
        totalFarmers: 0,
        activeFarmers: 0,
        pendingVisits: 0,
        completedVisits: 0,
        thisMonthVisits: 0,
        unsynced: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return { stats, loading, refreshStats: fetchStats };
};
