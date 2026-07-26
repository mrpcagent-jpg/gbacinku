import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { showToast } from '../../utils/toast';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../../services/api';

interface OfflineFarmer {
  id: string;
  name: string;
  phone?: string;
  location?: string;
  farmType?: string;
  farmSize?: number;
  createdAt: string;
  tempId: string;
  status?: 'pending' | 'synced' | 'failed';
}

export default function OfflineDataScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineFarmers, setOfflineFarmers] = useState<OfflineFarmer[]>([]);
  const [selectedFarmers, setSelectedFarmers] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadOfflineData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const keys = await AsyncStorage.getAllKeys();
      const offlineKeys = keys.filter(k => k?.startsWith('@offline_farmers_'));
      
      const farmers: OfflineFarmer[] = [];
      for (const key of offlineKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const farmer = JSON.parse(data);
          farmers.push({
            ...farmer,
            tempId: key.replace('@offline_farmers_', ''),
          });
        }
      }
      
      const sortedFarmers = farmers.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      
      setOfflineFarmers(sortedFarmers);
    } catch (err) {
      console.error('Load offline data error:', err);
      showToast.error('Failed to load offline data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadOfflineData();
      return () => {};
    }, [loadOfflineData])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadOfflineData(false);
  }, [loadOfflineData]);

  const toggleSelect = useCallback((tempId: string) => {
    setSelectedFarmers(prev => {
      if (prev.includes(tempId)) {
        return prev.filter(id => id !== tempId);
      } else {
        return [...prev, tempId];
      }
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedFarmers.length === offlineFarmers.length) {
      setSelectedFarmers([]);
    } else {
      setSelectedFarmers(offlineFarmers.map(f => f.tempId));
    }
  }, [selectedFarmers, offlineFarmers]);

  const handleSyncSelected = useCallback(async () => {
    if (selectedFarmers.length === 0) {
      showToast.warning('Please select farmers to sync');
      return;
    }

    Alert.alert(
      'Sync Offline Data',
      `Are you sure you want to sync ${selectedFarmers.length} offline records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sync Now',
          onPress: async () => {
            setIsSyncing(true);
            let successCount = 0;
            let failedCount = 0;

            try {
              for (const tempId of selectedFarmers) {
                const farmer = offlineFarmers.find(f => f.tempId === tempId);
                if (!farmer) continue;

                const key = `@offline_farmers_${tempId}`;
                const data = await AsyncStorage.getItem(key);
                if (!data) continue;

                try {
                  const farmerData = JSON.parse(data);
                  await api.createFarmer(farmerData);
                  await AsyncStorage.removeItem(key);
                  successCount++;
                } catch (err) {
                  console.error(`Failed to sync farmer ${farmer.name}:`, err);
                  failedCount++;
                }
              }

              if (failedCount > 0) {
                showToast.warning(`Synced ${successCount}, ${failedCount} failed`);
              } else {
                showToast.success(`Successfully synced ${successCount} farmers`);
              }

              setSelectedFarmers([]);
              loadOfflineData();
            } catch (error) {
              console.error('Sync error:', error);
              showToast.error('Failed to sync data');
            } finally {
              setIsSyncing(false);
            }
          }
        }
      ]
    );
  }, [selectedFarmers, offlineFarmers, loadOfflineData]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedFarmers.length === 0) {
      showToast.warning('Please select farmers to delete');
      return;
    }

    Alert.alert(
      'Delete Offline Data',
      `Are you sure you want to delete ${selectedFarmers.length} offline records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              for (const tempId of selectedFarmers) {
                const key = `@offline_farmers_${tempId}`;
                await AsyncStorage.removeItem(key);
              }
              showToast.success(`Deleted ${selectedFarmers.length} records`);
              setSelectedFarmers([]);
              loadOfflineData();
            } catch (error) {
              console.error('Delete error:', error);
              showToast.error('Failed to delete records');
            }
          }
        }
      ]
    );
  }, [selectedFarmers, loadOfflineData]);

  const handleDeleteAll = useCallback(() => {
    if (offlineFarmers.length === 0) {
      showToast.warning('No offline data to delete');
      return;
    }

    Alert.alert(
      'Delete All Offline Data',
      `Are you sure you want to delete all ${offlineFarmers.length} offline records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            try {
              const keys = await AsyncStorage.getAllKeys();
              const offlineKeys = keys.filter(k => k?.startsWith('@offline_farmers_'));
              for (const key of offlineKeys) {
                await AsyncStorage.removeItem(key);
              }
              showToast.success(`Deleted ${offlineKeys.length} records`);
              setSelectedFarmers([]);
              loadOfflineData();
            } catch (error) {
              console.error('Delete all error:', error);
              showToast.error('Failed to delete records');
            }
          }
        }
      ]
    );
  }, [offlineFarmers, loadOfflineData]);

  const formatDate = useCallback((dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  }, []);

  const renderItem = useCallback(({ item }: { item: OfflineFarmer }) => {
    const isSelected = selectedFarmers.includes(item.tempId);
    
    return (
      <TouchableOpacity
        style={[styles.card, isSelected && styles.cardSelected]}
        onPress={() => toggleSelect(item.tempId)}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
              {isSelected && (
                <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
              )}
            </View>
            <Text style={styles.farmerName}>{item.name}</Text>
          </View>
          <View style={styles.statusBadge}>
            <View style={[styles.statusDot, { backgroundColor: '#FF9800' }]} />
            <Text style={styles.statusText}>Pending</Text>
          </View>
        </View>
        
        {item.phone && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="phone" size={14} color="#666" />
            <Text style={styles.detailText}>{item.phone}</Text>
          </View>
        )}
        
        {item.location && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="map-marker" size={14} color="#666" />
            <Text style={styles.detailText}>{item.location}</Text>
          </View>
        )}
        
        <View style={styles.cardFooter}>
          <Text style={styles.tempId}>ID: {item.tempId.substring(0, 8)}</Text>
          <Text style={styles.timestamp}>{formatDate(item.createdAt)}</Text>
        </View>
      </TouchableOpacity>
    );
  }, [selectedFarmers, toggleSelect, formatDate]);

  if (loading) {
    return (
      <View style={styles.centerContent}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading offline data...</Text>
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
        <Text style={styles.title}>Offline Data</Text>
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={() => loadOfflineData()}
          disabled={loading}
        >
          <MaterialCommunityIcons 
            name="refresh" 
            size={24} 
            color={loading ? '#CCC' : '#2E7D32'} 
          />
        </TouchableOpacity>
      </View>

      <View style={styles.statsBar}>
        <Text style={styles.count}>
          {offlineFarmers.length} farmers pending sync
        </Text>
        {offlineFarmers.length > 0 && (
          <TouchableOpacity
            style={styles.selectAllButton}
            onPress={toggleSelectAll}
          >
            <Text style={styles.selectAllText}>
              {selectedFarmers.length === offlineFarmers.length ? 'Deselect All' : 'Select All'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={offlineFarmers}
        renderItem={renderItem}
        keyExtractor={item => item.tempId}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#2E7D32']}
            tintColor="#2E7D32"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="cloud-off" size={64} color="#CCC" />
            <Text style={styles.emptyTitle}>No Offline Data</Text>
            <Text style={styles.emptySubtitle}>
              All your data has been synced to the server
            </Text>
          </View>
        }
      />

      {offlineFarmers.length > 0 && (
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.deleteButton]}
            onPress={handleDeleteSelected}
            disabled={selectedFarmers.length === 0 || isSyncing}
          >
            <MaterialCommunityIcons 
              name="delete" 
              size={20} 
              color={selectedFarmers.length === 0 || isSyncing ? '#CCC' : '#FFFFFF'} 
            />
            <Text style={[
              styles.actionButtonText,
              (selectedFarmers.length === 0 || isSyncing) && styles.actionButtonTextDisabled
            ]}>
              Delete
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.syncButton]}
            onPress={handleSyncSelected}
            disabled={selectedFarmers.length === 0 || isSyncing}
          >
            <MaterialCommunityIcons 
              name="cloud-sync" 
              size={20} 
              color={selectedFarmers.length === 0 || isSyncing ? '#CCC' : '#FFFFFF'} 
            />
            <Text style={[
              styles.actionButtonText,
              (selectedFarmers.length === 0 || isSyncing) && styles.actionButtonTextDisabled
            ]}>
              Sync {selectedFarmers.length > 0 ? `(${selectedFarmers.length})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.deleteAllButton]}
            onPress={handleDeleteAll}
            disabled={offlineFarmers.length === 0 || isSyncing}
          >
            <MaterialCommunityIcons 
              name="delete-sweep" 
              size={20} 
              color={offlineFarmers.length === 0 || isSyncing ? '#CCC' : '#666'} 
            />
          </TouchableOpacity>
        </View>
      )}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  refreshButton: {
    padding: 8,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  count: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  selectAllButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  selectAllText: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '500',
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 80,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  cardSelected: {
    borderColor: '#2E7D32',
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#CCC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    backgroundColor: '#FFFFFF',
  },
  checkboxSelected: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  farmerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  statusText: {
    fontSize: 11,
    color: '#FF9800',
    fontWeight: '500',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 6,
  },
  detailText: {
    fontSize: 13,
    color: '#666',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
  },
  tempId: {
    fontSize: 11,
    color: '#999',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  timestamp: {
    fontSize: 11,
    color: '#999',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  bottomActions: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    gap: 10,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    flex: 1,
    gap: 6,
  },
  syncButton: {
    backgroundColor: '#2E7D32',
    flex: 2,
  },
  deleteButton: {
    backgroundColor: '#D32F2F',
  },
  deleteAllButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flex: 0.5,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  actionButtonTextDisabled: {
    color: '#CCC',
  },
});