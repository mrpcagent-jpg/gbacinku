import NetInfo from '@react-native-community/netinfo';
import { FarmerService } from '../services/FarmerService';
import { showToast } from './toast';
import { offlineStorage } from './offlineStorage';

export const syncManager = {
  async processSyncQueue() {
    try {
      const isConnected = (await NetInfo.fetch()).isConnected;
      if (!isConnected) {
        showToast.warning('No internet connection');
        return { syncedCount: 0, pendingCount: 0 };
      }

      const records = await offlineStorage.getOfflineFarmerRecords();
      if (records.length === 0) {
        return { syncedCount: 0, pendingCount: 0 };
      }

      let syncedCount = 0;
      for (const record of records) {
        try {
          await FarmerService.syncLocalToCloud(record.data);
          await offlineStorage.removeOfflineFarmer(record.tempId);
          syncedCount++;
        } catch (error) {
          console.error('Sync error for offline farmer', record.tempId, error);
        }
      }

      const pendingCount = records.length - syncedCount;
      if (syncedCount > 0) {
        showToast.success(`Successfully synced ${syncedCount} item${syncedCount > 1 ? 's' : ''}`);
      }

      if (pendingCount > 0 && syncedCount > 0) {
        showToast.warning(`Synced ${syncedCount}/${records.length} items`);
      }

      return { syncedCount, pendingCount };
    } catch (error) {
      showToast.error('Sync process failed');
      console.error('Sync error:', error);
      return { syncedCount: 0, pendingCount: 0 };
    }
  },

  startAutoSync(interval = 300000) {
    setInterval(() => {
      this.processSyncQueue();
    }, interval);
  },
};
