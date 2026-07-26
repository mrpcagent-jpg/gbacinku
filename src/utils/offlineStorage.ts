import AsyncStorage from '@react-native-async-storage/async-storage';

const OFFLINE_USER_KEY = 'offline_user';
const OFFLINE_CREDENTIALS_KEY = 'offline_credentials';
const OFFLINE_FARMER_PREFIX = '@offline_farmers_';

export interface OfflineUser {
  uid: string;
  email: string;
  displayName?: string;
  role?: string;
}

export interface OfflineFarmerRecord {
  tempId: string;
  key: string;
  data: Record<string, any>;
}

export const OFFLINE_SYNC_KEYS = {
  PENDING_FARMERS: '@pending_farmers',
  LAST_SYNC: '@last_sync',
  LAST_SYNC_ERROR: '@last_sync_error',
  LAST_SYNC_ATTEMPT: '@last_sync_attempt',
};

async function getOfflineFarmerKeysInternal(): Promise<string[]> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    return keys.filter(key => key?.startsWith(OFFLINE_FARMER_PREFIX));
  } catch (error) {
    console.error('Error reading offline farmer keys:', error);
    return [];
  }
}

async function getOfflineFarmerRecordsInternal(): Promise<OfflineFarmerRecord[]> {
  try {
    const offlineKeys = await getOfflineFarmerKeysInternal();
    const keyValues = await AsyncStorage.multiGet(offlineKeys);
    const records: OfflineFarmerRecord[] = [];

    for (const [key, value] of keyValues) {
      if (!value) continue;
      try {
        const parsed = JSON.parse(value);
        records.push({
          tempId: key.replace(OFFLINE_FARMER_PREFIX, ''),
          key,
          data: parsed,
        });
      } catch (error) {
        console.warn('Failed to parse offline farmer record:', key, error);
      }
    }

    return records;
  } catch (error) {
    console.error('Error reading offline farmer records:', error);
    return [];
  }
}

export const offlineStorage = {
  saveUserOffline: async (user: OfflineUser) => {
    try {
      await AsyncStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(user));
    } catch (error) {
      console.error('Error saving user offline:', error);
    }
  },

  saveCredentials: async (email: string, password: string) => {
    try {
      await AsyncStorage.setItem(
        OFFLINE_CREDENTIALS_KEY,
        JSON.stringify({ email, password })
      );
    } catch (error) {
      console.error('Error saving credentials:', error);
    }
  },

  getOfflineUser: async (): Promise<OfflineUser | null> => {
    try {
      const user = await AsyncStorage.getItem(OFFLINE_USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch (error) {
      console.error('Error retrieving offline user:', error);
      return null;
    }
  },

  getCredentials: async (): Promise<{ email: string; password: string } | null> => {
    try {
      const creds = await AsyncStorage.getItem(OFFLINE_CREDENTIALS_KEY);
      return creds ? JSON.parse(creds) : null;
    } catch (error) {
      console.error('Error retrieving credentials:', error);
      return null;
    }
  },

  clearOfflineData: async () => {
    try {
      await AsyncStorage.multiRemove([OFFLINE_USER_KEY, OFFLINE_CREDENTIALS_KEY]);
    } catch (error) {
      console.error('Error clearing offline data:', error);
    }
  },

  getOfflineFarmerKey: (tempId: string) => `${OFFLINE_FARMER_PREFIX}${tempId}`,

  saveFarmerOffline: async (farmerData: Record<string, any>) => {
    try {
      const tempId = `temp_${Date.now()}`;
      const key = `${OFFLINE_FARMER_PREFIX}${tempId}`;
      const offlineFarmer = {
        ...farmerData,
        id: tempId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      await AsyncStorage.setItem(key, JSON.stringify(offlineFarmer));
      return tempId;
    } catch (error) {
      console.error('Error saving offline farmer:', error);
      throw error;
    }
  },

  getOfflineFarmerKeys: async (): Promise<string[]> => {
    return getOfflineFarmerKeysInternal();
  },

  getOfflineFarmerRecords: async (): Promise<OfflineFarmerRecord[]> => {
    return getOfflineFarmerRecordsInternal();
  },

  getOfflineFarmers: async (): Promise<Record<string, any>[]> => {
    try {
      const records = await getOfflineFarmerRecordsInternal();
      return records.map(record => record.data);
    } catch (error) {
      console.error('Error reading offline farmers:', error);
      return [];
    }
  },

  removeOfflineFarmer: async (tempId: string) => {
    try {
      const key = `${OFFLINE_FARMER_PREFIX}${tempId}`;
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error('Error removing offline farmer:', error);
    }
  },

  removeOfflineFarmers: async (tempIds: string[]) => {
    try {
      const keys = tempIds.map(id => `${OFFLINE_FARMER_PREFIX}${id}`);
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(keys);
      }
    } catch (error) {
      console.error('Error removing offline farmers:', error);
    }
  },

  clearOfflineFarmers: async () => {
    try {
      const keys = await getOfflineFarmerKeysInternal();
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(keys);
      }
    } catch (error) {
      console.error('Error clearing offline farmers:', error);
    }
  },
};

export const STORAGE_KEYS = {
  PENDING_FARMERS: '@pending_farmers',
  LAST_SYNC: '@last_sync',
};
