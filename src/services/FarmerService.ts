import { showToast } from '../utils/toast';
import { FarmerProfile } from '../types/FarmerTypes';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { api } from './api1';
import { offlineStorage } from '../utils/offlineStorage';

type Stats = {
  activeFarmers: number;
  pendingVisits: number;
  completedVisits: number;
  totalFarmers: number;
  thisMonthVisits: number;
};

function getCurrentUserId(): string {
  try {
    const storedUser = globalThis?.localStorage?.getItem?.('gbacinku_user');
    if (!storedUser) return 'local-user';
    const parsed = JSON.parse(storedUser);
    return parsed?.id || 'local-user';
  } catch {
    return 'local-user';
  }
}

async function postToBackendIfConfigured(farmer: any): Promise<boolean> {
  try {
    await api.createFarmer(farmer);
    return true;
  } catch (err) {
    console.warn('Backend post failed', err);
    return false;
  }
}

async function attemptSync(farmerData: Partial<FarmerProfile>, tempId: string) {
  try {
    const isConnected = (await NetInfo.fetch()).isConnected;
    if (!isConnected) return;

    const sentToBackend = await postToBackendIfConfigured({
      ...farmerData,
      agentId: getCurrentUserId(),
    });

    if (sentToBackend) {
      await offlineStorage.removeOfflineFarmer(tempId);
      showToast.success('Synced with backend');
    }
  } catch (error) {
    console.log('Background sync failed, will try later:', error);
  }
}

async function saveOffline(farmerData: Partial<FarmerProfile>): Promise<string> {
  const tempId = await offlineStorage.saveFarmerOffline({
    ...farmerData,
    agentId: getCurrentUserId(),
    status: 'active',
  });
  return tempId;
}

async function getOfflineFarmersRaw(): Promise<{ key: string; data: FarmerProfile }[]> {
  try {
    const records = await offlineStorage.getOfflineFarmerRecords();
    return records.map(record => ({ key: record.key, data: record.data as FarmerProfile }));
  } catch (err) {
    console.warn('Failed to read offline keys', err);
    return [];
  }
}

export const FarmerService = {
  async syncLocalToCloud(farmer: FarmerProfile): Promise<void> {
    try {
      const currentUser = globalThis?.localStorage?.getItem?.('gbacinku_user');
      if (!currentUser) {
        const msg = 'Not authenticated - cannot write to backend';
        await AsyncStorage.setItem('@last_sync_error', msg);
        throw new Error(msg);
      }

      await api.createFarmer({
        ...farmer,
        agentId: 'local-user',
        syncedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      const msg = error?.message ?? String(error);
      await AsyncStorage.setItem('@last_sync_error', msg);
      throw error;
    }
  },

  async getStats(): Promise<Stats> {
    try {
      const [farmers, visits] = await Promise.all([
        api.getFarmers(),
        Promise.resolve([]),
      ]);

      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const stats: Stats = {
        activeFarmers: Array.isArray(farmers) ? farmers.filter((d: any) => d.status === 'active').length : 0,
        totalFarmers: Array.isArray(farmers) ? farmers.length : 0,
        pendingVisits: 0,
        completedVisits: 0,
        thisMonthVisits: 0,
      };

      return stats;
    } catch (error) {
      showToast.error('Failed to fetch statistics');
      console.error('Stats fetch error:', error);
      throw error;
    }
  },

  async getAllFarmers(): Promise<FarmerProfile[]> {
    try {
      const farmers = await api.getFarmers();
      return (Array.isArray(farmers) ? farmers : []).map((d: any) => ({
        id: d.id,
        ...(d as any),
      } as FarmerProfile));
    } catch (error) {
      showToast.error('Failed to fetch farmers');
      throw error;
    }
  },

  async registerFarmer(farmerData: Partial<FarmerProfile>): Promise<string> {
    if (!farmerData.biodata?.name || !farmerData.biodata?.phone) {
      showToast.error('Name and phone are required');
      throw new Error('Missing required fields');
    }

    const tempId = await saveOffline(farmerData);
    showToast.success('Farmer saved successfully');
    attemptSync(farmerData, tempId).catch(console.error);
    return tempId;
  },

  async saveFarmerToFirebase(farmerData: any) {
    if (!farmerData || typeof farmerData !== 'object') throw new Error('Invalid farmer data');

    const currentUser = globalThis?.localStorage?.getItem?.('gbacinku_user');
    if (!currentUser) {
      const msg = 'Not authenticated - cannot save to backend';
      await AsyncStorage.setItem('@last_sync_error', msg);
      throw new Error(msg);
    }

    const payload = {
      ...farmerData,
      agentId: getCurrentUserId(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const result = await api.createFarmer(payload);
      return { id: result?.id || farmerData.id || null };
    } catch (err: any) {
      const msg = err?.message ?? String(err);
      await AsyncStorage.setItem('@last_sync_error', msg);
      throw err;
    }
  },

  async getOfflineFarmers(): Promise<FarmerProfile[]> {
    const raws = await getOfflineFarmersRaw();
    return raws.map(r => r.data);
  },

  async syncOfflineFarmers(): Promise<void> {
    const raws = await getOfflineFarmersRaw();
    if (raws.length === 0) return;

    for (const { key, data } of raws) {
      try {
        await this.syncLocalToCloud(data);
        await AsyncStorage.removeItem(key);
      } catch (err: any) {
        const errMsg = err?.message ?? String(err);
        console.warn('syncLocalToCloud error for', key, errMsg);

        const isPermissionError =
          (err && err.code === 'permission-denied') ||
          /permission/i.test(errMsg) ||
          /Not authenticated/i.test(errMsg);

        if (isPermissionError) {
          try {
            const sent = await postToBackendIfConfigured(data);
            if (sent) showToast.success('Synced with backend');
            else showToast.error('Failed to sync with backend');
          } catch (backendErr) {
            console.error('Backend sync error:', backendErr);
            showToast.error('Failed to sync with backend');
          }
        } else {
          console.log('Will retry sync later for', key);
        }
      }
    }
  },
};