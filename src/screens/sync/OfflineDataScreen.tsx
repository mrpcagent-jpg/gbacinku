import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { showToast } from '../../utils/toast';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../../services/api';
import { offlineStorage } from '../../utils/offlineStorage';
import { syncManager } from '../../utils/syncManager';

const { width } = Dimensions.get('window');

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

interface SyncProgress {
  current: number;
  total: number;
  status: 'idle' | 'syncing' | 'completed' | 'failed';
  message: string;
}

export default function OfflineDataScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineFarmers, setOfflineFarmers] = useState<OfflineFarmer[]>([]);
  const [selectedFarmers, setSelectedFarmers] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress>({
    current: 0,
    total: 0,
    status: 'idle',
    message: '',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFarmers, setFilteredFarmers] = useState<OfflineFarmer[]>([]);

  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadOfflineData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const records = await offlineStorage.getOfflineFarmerRecords();
      const farmers = records.map(record => ({
        ...record.data,
        tempId: record.tempId,
      })) as OfflineFarmer[];

      const sortedFarmers = farmers.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setOfflineFarmers(sortedFarmers);
      setFilteredFarmers(sortedFarmers);
    } catch (err) {
      console.error('Load offline data error:', err);
      showToast.error('Failed to load offline data');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Load on focus
  useFocusEffect(
    useCallback(() => {
      loadOfflineData();
      return () => {};
    }, [loadOfflineData])
  );

  // Filter farmers based on search
  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const filtered = offlineFarmers.filter(farmer => 
        farmer.name.toLowerCase().includes(query) ||
        farmer.phone?.includes(query) ||
        farmer.tempId.toLowerCase().includes(query)
      );
      setFilteredFarmers(filtered);
    } else {
      setFilteredFarmers(offlineFarmers);
    }
  }, [searchQuery, offlineFarmers]);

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
    if (selectedFarmers.length === filteredFarmers.length) {
      setSelectedFarmers([]);
    } else {
      setSelectedFarmers(filteredFarmers.map(f => f.tempId));
    }
  }, [selectedFarmers, filteredFarmers]);

  const handleSyncSelected = useCallback(async () => {
    if (selectedFarmers.length === 0) {
      showToast.warning('Please select farmers to sync');
      return;
    }
    setShowConfirmModal(true);
  }, [selectedFarmers]);

  const confirmSync = useCallback(async () => {
    setShowConfirmModal(false);
    setIsSyncing(true);
    setSyncProgress({
      current: 0,
      total: selectedFarmers.length,
      status: 'syncing',
      message: 'Preparing to sync...',
    });

    let successCount = 0;
    let failedCount = 0;
    const failedItems: string[] = [];

    try {
      const offlineRecords = await offlineStorage.getOfflineFarmerRecords();
      for (let i = 0; i < selectedFarmers.length; i++) {
        const tempId = selectedFarmers[i];
        const farmer = offlineFarmers.find(f => f.tempId === tempId);
        
        if (!farmer) {
          failedItems.push(tempId);
          failedCount++;
          continue;
        }

        setSyncProgress(prev => ({
          ...prev,
          current: i + 1,
          message: `Syncing ${farmer.name}...`,
        }));

        try {
          const farmerRecord = offlineRecords.find(r => r.tempId === tempId);
          if (!farmerRecord) {
            failedItems.push(tempId);
            failedCount++;
            continue;
          }

          await api.createFarmer(farmerRecord.data);
          await offlineStorage.removeOfflineFarmer(tempId);
          successCount++;
        } catch (err) {
          console.error(`Failed to sync farmer ${farmer.name}:`, err);
          failedItems.push(tempId);
          failedCount++;
        }
      }

      // Update sync status
      setSyncProgress(prev => ({
        ...prev,
        status: failedCount > 0 ? 'failed' : 'completed',
        message: failedCount > 0 
          ? `Synced ${successCount}, ${failedCount} failed`
          : `Successfully synced ${successCount} farmers`,
      }));

      // Show result toast
      if (failedCount > 0) {
        showToast.warning(`Synced ${successCount} farmers, ${failedCount} failed`);
      } else {
        showToast.success(`Successfully synced ${successCount} farmers`);
      }

      // Clear selection and reload data
      setSelectedFarmers([]);
      setTimeout(() => {
        loadOfflineData();
        setSyncProgress(prev => ({
          ...prev,
          status: 'idle',
          current: 0,
          total: 0,
        }));
      }, 2000);
      
    } catch (error) {
      console.error('Sync error:', error);
      showToast.error('Failed to sync data');
      setSyncProgress({
        current: 0,
        total: 0,
        status: 'failed',
        message: 'Sync failed. Please try again.',
      });
    } finally {
      setIsSyncing(false);
    }
  }, [selectedFarmers, offlineFarmers, loadOfflineData]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedFarmers.length === 0) {
      showToast.warning('Please select farmers to delete');
      return;
    }

    Alert.alert(
      'Delete Offline Data',
      `Are you sure you want to delete ${selectedFarmers.length} offline farmer records? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await offlineStorage.removeOfflineFarmers(selectedFarmers);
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
      `Are you sure you want to delete all ${offlineFarmers.length} offline farmer records? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            try {
              await offlineStorage.clearOfflineFarmers();
              showToast.success(`Deleted ${offlineFarmers.length} records`);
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
                <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />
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
            <MaterialCommunityIcons name="phone" size={16} color="#666" />
            <Text style={styles.detailText}>{item.phone}</Text>
          </View>
        )}
        
        {item.location && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="map-marker" size={16} color="#666" />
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

  const renderSyncProgress = useCallback(() => {
    if (syncProgress.status === 'idle') return null;

    const progress = syncProgress.total > 0 
      ? (syncProgress.current / syncProgress.total) * 100 
      : 0;

    return (
      <View style={styles.syncProgressContainer}>
        <View style={styles.syncProgressHeader}>
          <Text style={styles.syncProgressText}>{syncProgress.message}</Text>
          <Text style={styles.syncProgressText}>
            {syncProgress.current}/{syncProgress.total}
          </Text>
        </View>
        <View style={styles.syncProgressBar}>
          <View 
            style={[
              styles.syncProgressFill,
              {
                width: `${Math.min(progress, 100)}%`,
                backgroundColor: syncProgress.status === 'failed' ? '#D32F2F' : '#2E7D32'
              }
            ]} 
          />
        </View>
        {syncProgress.status === 'completed' && (
          <View style={styles.syncCompleteIcon}>
            <MaterialCommunityIcons name="check-circle" size={24} color="#4CAF50" />
          </View>
        )}
        {syncProgress.status === 'failed' && (
          <View style={styles.syncCompleteIcon}>
            <MaterialCommunityIcons name="alert-circle" size={24} color="#D32F2F" />
          </View>
        )}
      </View>
    );
  }, [syncProgress]);

  const renderEmptyState = useCallback(() => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="cloud-off" size={64} color="#CCC" />
      <Text style={styles.emptyTitle}>No Offline Data</Text>
      <Text style={styles.emptySubtitle}>
        All your data has been synced to the server
      </Text>
    </View>
  ), []);

  return (
    <View style={styles.container}>
      {/* Header */}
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
          onPress={loadOfflineData}
          disabled={loading || isSyncing}
        >
          <MaterialCommunityIcons 
            name="refresh" 
            size={24} 
            color={loading || isSyncing ? '#CCC' : '#2E7D32'} 
          />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search farmers..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Stats and Actions */}
      {!loading && (
        <View style={styles.statsBar}>
          <Text style={styles.count}>
            {filteredFarmers.length} farmers pending sync
          </Text>
          <View style={styles.actionButtons}>
            {filteredFarmers.length > 0 && (
              <TouchableOpacity
                style={styles.selectAllButton}
                onPress={toggleSelectAll}
              >
                <Text style={styles.selectAllText}>
                  {selectedFarmers.length === filteredFarmers.length ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Sync Progress */}
      {renderSyncProgress()}

      {/* Main List */}
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={styles.loadingText}>Loading offline data...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredFarmers}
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
          ListEmptyComponent={renderEmptyState}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Bottom Actions */}
      {!loading && filteredFarmers.length > 0 && (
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

      {/* Confirm Sync Modal */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="cloud-sync" size={48} color="#2E7D32" />
            </View>
            <Text style={styles.modalTitle}>Sync Offline Data</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to sync {selectedFarmers.length} offline farmer records to the server?
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => setShowConfirmModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalConfirmButton]}
                onPress={confirmSync}
              >
                <Text style={styles.modalConfirmText}>Sync Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Add TextInput import
import { TextInput } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1A1A1A',
    padding: 0,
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
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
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
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  syncProgressContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  syncProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  syncProgressText: {
    fontSize: 13,
    color: '#666',
  },
  syncProgressBar: {
    height: 6,
    backgroundColor: '#E8E8E8',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  syncProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  syncCompleteIcon: {
    position: 'absolute',
    right: 16,
    top: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: width * 0.85,
    alignItems: 'center',
  },
  modalIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalCancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  modalConfirmButton: {
    backgroundColor: '#2E7D32',
  },
  modalCancelText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  modalConfirmText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});