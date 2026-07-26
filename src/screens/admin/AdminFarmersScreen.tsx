import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { showToast } from '../../utils/toast';
import { useFocusEffect } from '@react-navigation/native';

const { width } = Dimensions.get('window');

interface FarmerRecord {
  id: string;
  phone?: string;
  agent_id?: string;
  payload?: any;
  biodata?: any;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  meta?: {
    createdAt?: string;
    updatedAt?: string;
    syncStatus?: string;
  };
}

type FilterOption = 'all' | 'active' | 'pending' | 'inactive';
type SortOption = 'newest' | 'oldest' | 'name' | 'location';

export default function AdminFarmersScreen({ navigation }: any) {
  const [farmers, setFarmers] = useState<FarmerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedFarmer, setSelectedFarmer] = useState<FarmerRecord | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const loadFarmers = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      
      const data = await api.getFarmers();
      const farmersData = Array.isArray(data) ? data : [];
      
      // Sort by creation date (newest first)
      farmersData.sort((a, b) => {
        const dateA = new Date(a?.meta?.createdAt || a?.createdAt || 0);
        const dateB = new Date(b?.meta?.createdAt || b?.createdAt || 0);
        return dateB.getTime() - dateA.getTime();
      });
      
      setFarmers(farmersData);
    } catch (error) {
      console.error('Failed to load farmers', error);
      showToast.error('Failed to load farmers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFarmers();
  }, [loadFarmers]);

  useFocusEffect(
    useCallback(() => {
      loadFarmers();
      return () => {};
    }, [loadFarmers])
  );

  const getFarmerName = useCallback((farmer: FarmerRecord) => {
    return farmer?.biodata?.name || 
           farmer?.payload?.biodata?.name || 
           farmer?.name || 
           'Unknown Farmer';
  }, []);

  const getFarmerLocation = useCallback((farmer: FarmerRecord) => {
    return farmer?.biodata?.town || 
           farmer?.biodata?.address ||
           farmer?.payload?.biodata?.town || 
           farmer?.payload?.location || 
           'No location';
  }, []);

  const getFarmerPhone = useCallback((farmer: FarmerRecord) => {
    return farmer?.biodata?.phone || 
           farmer?.phone || 
           farmer?.payload?.biodata?.phone || 
           'N/A';
  }, []);

  const getFarmerStatus = useCallback((farmer: FarmerRecord) => {
    return farmer?.status || 
           farmer?.payload?.status || 
           farmer?.meta?.syncStatus ||
           'Active';
  }, []);

  const getFarmerAgent = useCallback((farmer: FarmerRecord) => {
    return farmer?.agent_id || farmer?.payload?.agent_id || 'Unassigned';
  }, []);

  const getFarmerDate = useCallback((farmer: FarmerRecord) => {
    const date = farmer?.meta?.createdAt || farmer?.createdAt;
    if (!date) return 'N/A';
    try {
      return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  }, []);

  const getStatusStyle = useCallback((status: string) => {
    const normalized = status.toLowerCase();
    if (normalized.includes('pending') || normalized.includes('unsynced')) return styles.badgePending;
    if (normalized.includes('inactive') || normalized.includes('blocked')) return styles.badgeInactive;
    return styles.badgeActive;
  }, []);

  const getStatusIcon = useCallback((status: string) => {
    const normalized = status.toLowerCase();
    if (normalized.includes('pending') || normalized.includes('unsynced')) return 'clock-outline';
    if (normalized.includes('inactive') || normalized.includes('blocked')) return 'close-circle';
    return 'check-circle';
  }, []);

  const filteredAndSortedFarmers = useMemo(() => {
    let result = [...farmers];

    // Apply search filter
    if (query.trim()) {
      const normalizedQuery = query.trim().toLowerCase();
      result = result.filter((farmer) => {
        const name = getFarmerName(farmer).toLowerCase();
        const location = getFarmerLocation(farmer).toLowerCase();
        const phone = getFarmerPhone(farmer).toLowerCase();
        return name.includes(normalizedQuery) || 
               location.includes(normalizedQuery) || 
               phone.includes(normalizedQuery);
      });
    }

    // Apply status filter
    if (filterBy !== 'all') {
      result = result.filter((farmer) => {
        const status = getFarmerStatus(farmer).toLowerCase();
        if (filterBy === 'active') return status === 'active';
        if (filterBy === 'pending') return status === 'pending' || status === 'unsynced';
        if (filterBy === 'inactive') return status === 'inactive' || status === 'blocked';
        return true;
      });
    }

    // Apply sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          const dateA = new Date(a?.meta?.createdAt || a?.createdAt || 0);
          const dateB = new Date(b?.meta?.createdAt || b?.createdAt || 0);
          return dateB.getTime() - dateA.getTime();
        case 'oldest':
          const dateC = new Date(a?.meta?.createdAt || a?.createdAt || 0);
          const dateD = new Date(b?.meta?.createdAt || b?.createdAt || 0);
          return dateC.getTime() - dateD.getTime();
        case 'name':
          return getFarmerName(a).localeCompare(getFarmerName(b));
        case 'location':
          return getFarmerLocation(a).localeCompare(getFarmerLocation(b));
        default:
          return 0;
      }
    });

    return result;
  }, [farmers, query, filterBy, sortBy, getFarmerName, getFarmerLocation, getFarmerPhone, getFarmerStatus]);

  const stats = useMemo(() => {
    const total = farmers.length;
    const active = farmers.filter(f => getFarmerStatus(f).toLowerCase() === 'active').length;
    const pending = farmers.filter(f => {
      const status = getFarmerStatus(f).toLowerCase();
      return status === 'pending' || status === 'unsynced';
    }).length;
    const inactive = farmers.filter(f => {
      const status = getFarmerStatus(f).toLowerCase();
      return status === 'inactive' || status === 'blocked';
    }).length;
    return { total, active, pending, inactive };
  }, [farmers, getFarmerStatus]);

  const handleDeleteFarmer = useCallback((farmerId: string) => {
    setSelectedFarmer(farmers.find(f => f.id === farmerId) || null);
    setShowDeleteModal(true);
  }, [farmers]);

  const confirmDelete = useCallback(async () => {
    if (!selectedFarmer) return;
    
    try {
      await api.deleteFarmer(selectedFarmer.id);
      setFarmers((prev) => prev.filter((farmer) => farmer.id !== selectedFarmer.id));
      showToast.success('Farmer deleted successfully');
      setShowDeleteModal(false);
      setSelectedFarmer(null);
    } catch (error) {
      console.error('Delete farmer failed', error);
      showToast.error('Failed to delete farmer');
    }
  }, [selectedFarmer]);

  const renderFarmerCard = useCallback(({ item }: { item: FarmerRecord }) => {
    const status = getFarmerStatus(item);
    const statusStyle = getStatusStyle(status);
    const statusIcon = getStatusIcon(status);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getFarmerName(item).charAt(0).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {getFarmerName(item)}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {getFarmerLocation(item)}
              </Text>
            </View>
          </View>
          <View style={[styles.statusBadge, statusStyle]}>
            <MaterialCommunityIcons name={statusIcon} size={12} color={statusStyle === styles.badgeActive ? '#2E7D32' : statusStyle === styles.badgePending ? '#F57C00' : '#D32F2F'} />
            <Text style={[styles.statusText, { color: statusStyle === styles.badgeActive ? '#2E7D32' : statusStyle === styles.badgePending ? '#F57C00' : '#D32F2F' }]}>
              {status}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.detailBlock}>
            <Text style={styles.detailLabel}>Phone</Text>
            <Text style={styles.detailValue}>{getFarmerPhone(item)}</Text>
          </View>
          <View style={styles.detailBlock}>
            <Text style={styles.detailLabel}>Agent</Text>
            <Text style={styles.detailValue}>{getFarmerAgent(item)}</Text>
          </View>
          <View style={styles.detailBlock}>
            <Text style={styles.detailLabel}>Registered</Text>
            <Text style={styles.detailValue}>{getFarmerDate(item)}</Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.outlineButton}
            onPress={() => navigation.navigate('FarmerDetails', { farmerId: item.id })}
          >
            <MaterialCommunityIcons name="eye" size={16} color="#2E7D32" />
            <Text style={styles.outlineLabel}>View</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('AddFarmer', { farmerId: item.id, mode: 'edit' })}
          >
            <MaterialCommunityIcons name="pencil" size={16} color="#1976D2" />
            <Text style={styles.editLabel}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.dangerButton}
            onPress={() => handleDeleteFarmer(item.id)}
          >
            <MaterialCommunityIcons name="delete" size={16} color="#D32F2F" />
            <Text style={styles.dangerLabel}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [navigation, getFarmerName, getFarmerLocation, getFarmerPhone, getFarmerStatus, getFarmerAgent, getFarmerDate, getStatusStyle, getStatusIcon, handleDeleteFarmer]);

  const renderFilterModal = () => (
    <Modal
      visible={showFilterModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowFilterModal(false)}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowFilterModal(false)}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filter & Sort</Text>
            <TouchableOpacity onPress={() => setShowFilterModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalSectionTitle}>Status</Text>
          <View style={styles.filterOptions}>
            {(['all', 'active', 'pending', 'inactive'] as FilterOption[]).map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[
                  styles.filterOption,
                  filterBy === filter && styles.filterOptionActive,
                ]}
                onPress={() => setFilterBy(filter)}
              >
                <Text style={[
                  styles.filterOptionText,
                  filterBy === filter && styles.filterOptionTextActive,
                ]}>
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </Text>
                {filterBy === filter && (
                  <MaterialCommunityIcons name="check" size={16} color="#2E7D32" />
                )}
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.modalSectionTitle}>Sort By</Text>
          <View style={styles.filterOptions}>
            {(['newest', 'oldest', 'name', 'location'] as SortOption[]).map((sort) => (
              <TouchableOpacity
                key={sort}
                style={[
                  styles.filterOption,
                  sortBy === sort && styles.filterOptionActive,
                ]}
                onPress={() => setSortBy(sort)}
              >
                <Text style={[
                  styles.filterOptionText,
                  sortBy === sort && styles.filterOptionTextActive,
                ]}>
                  {sort.charAt(0).toUpperCase() + sort.slice(1)}
                </Text>
                {sortBy === sort && (
                  <MaterialCommunityIcons name="check" size={16} color="#2E7D32" />
                )}
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.modalApplyButton}
            onPress={() => setShowFilterModal(false)}
          >
            <Text style={styles.modalApplyText}>Apply</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  const renderDeleteModal = () => (
    <Modal
      visible={showDeleteModal}
      transparent
      animationType="fade"
      onRequestClose={() => {
        setShowDeleteModal(false);
        setSelectedFarmer(null);
      }}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.deleteModalContent}>
          <View style={styles.deleteModalIcon}>
            <MaterialCommunityIcons name="alert-circle" size={48} color="#D32F2F" />
          </View>
          <Text style={styles.deleteModalTitle}>Delete Farmer</Text>
          <Text style={styles.deleteModalMessage}>
            Are you sure you want to delete "{selectedFarmer ? getFarmerName(selectedFarmer) : ''}"? 
            This action cannot be undone.
          </Text>
          <View style={styles.deleteModalActions}>
            <TouchableOpacity
              style={[styles.deleteModalButton, styles.deleteModalCancel]}
              onPress={() => {
                setShowDeleteModal(false);
                setSelectedFarmer(null);
              }}
            >
              <Text style={styles.deleteModalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteModalButton, styles.deleteModalConfirm]}
              onPress={confirmDelete}
            >
              <Text style={styles.deleteModalConfirmText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>Farmer Management</Text>
          <Text style={styles.subtitle}>Manage registered farmers and review their latest details.</Text>
        </View>
        <TouchableOpacity style={styles.actionButton} onPress={() => loadFarmers(true)}>
          <MaterialCommunityIcons name="refresh" size={20} color="#2E7D32" />
          <Text style={styles.actionLabel}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={22} color="#8B9194" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, location or phone"
          value={query}
          onChangeText={setQuery}
          placeholderTextColor="#8B9194"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color="#8B9194" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilterModal(true)}
        >
          <MaterialCommunityIcons name="filter-variant" size={22} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.summaryPrimary]}>
          <Text style={styles.summaryNumber}>{stats.total}</Text>
          <Text style={styles.summaryText}>Total</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryActive]}>
          <Text style={[styles.summaryNumber, { color: '#2E7D32' }]}>{stats.active}</Text>
          <Text style={styles.summaryText}>Active</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryPending]}>
          <Text style={[styles.summaryNumber, { color: '#F57C00' }]}>{stats.pending}</Text>
          <Text style={styles.summaryText}>Pending</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryInactive]}>
          <Text style={[styles.summaryNumber, { color: '#D32F2F' }]}>{stats.inactive}</Text>
          <Text style={styles.summaryText}>Inactive</Text>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={styles.loadingText}>Loading farmers...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAndSortedFarmers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={renderFarmerCard}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="account-off" size={64} color="#CCC" />
              <Text style={styles.emptyTitle}>No farmers found</Text>
              <Text style={styles.emptySubtitle}>
                {query.trim() ? 'Try adjusting your search' : 'No farmers registered yet'}
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadFarmers(true)}
              colors={['#2E7D32']}
              tintColor="#2E7D32"
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {renderFilterModal()}
      {renderDeleteModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F6' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 12,
  },
  titleBlock: { flex: 1, paddingRight: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#1B3D24', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#5C6C5F', lineHeight: 20 },
  actionButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#E8F5E9', 
    paddingVertical: 8, 
    paddingHorizontal: 12, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#D7ECD9' 
  },
  actionLabel: { marginLeft: 6, color: '#2E7D32', fontWeight: '700', fontSize: 13 },
  searchContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginHorizontal: 20, 
    backgroundColor: '#fff', 
    borderRadius: 14, 
    paddingVertical: 10, 
    paddingHorizontal: 16, 
    elevation: 1, 
    shadowColor: '#000', 
    shadowOpacity: 0.03, 
    shadowRadius: 8, 
    shadowOffset: { width: 0, height: 4 }, 
    marginBottom: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: '#1F2C28' },
  filterButton: { padding: 4 },
  summaryRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    marginBottom: 12,
    gap: 8,
  },
  summaryCard: { 
    flex: 1, 
    backgroundColor: '#fff', 
    borderRadius: 16, 
    padding: 12, 
    borderWidth: 1, 
    borderColor: '#E8F3EA',
    alignItems: 'center',
  },
  summaryPrimary: { backgroundColor: '#E8F5E9', borderColor: '#CFE8D2' },
  summaryActive: { backgroundColor: '#EEF7EE', borderColor: '#CFE8D2' },
  summaryPending: { backgroundColor: '#FFF6E6', borderColor: '#FFE8D0' },
  summaryInactive: { backgroundColor: '#FBEAEA', borderColor: '#F5D0D0' },
  summaryNumber: { fontSize: 20, fontWeight: '800', color: '#2E7D32' },
  summaryText: { fontSize: 11, color: '#5C6C5F', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666' },
  listContent: { paddingHorizontal: 20, paddingBottom: 24 },
  card: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 18, 
    padding: 16, 
    marginBottom: 12, 
    elevation: 2, 
    shadowColor: '#000', 
    shadowOpacity: 0.04, 
    shadowRadius: 12, 
    shadowOffset: { width: 0, height: 8 },
    borderWidth: 1,
    borderColor: '#E8F3EA',
  },
  cardHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    marginBottom: 12,
  },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2E7D32',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1F2C28' },
  cardSubtitle: { fontSize: 13, color: '#67786E', marginTop: 2 },
  statusBadge: { 
    borderRadius: 999, 
    paddingVertical: 4, 
    paddingHorizontal: 10, 
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  badgeActive: { backgroundColor: '#EEF7EE' },
  badgePending: { backgroundColor: '#FFF6E6' },
  badgeInactive: { backgroundColor: '#FBEAEA' },
  cardBody: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginBottom: 14,
    gap: 8,
  },
  detailBlock: { flex: 1 },
  detailLabel: { fontSize: 11, color: '#78857B', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { fontSize: 13, color: '#2A3A33', fontWeight: '600' },
  cardActions: { 
    flexDirection: 'row', 
    gap: 8,
  },
  outlineButton: { 
    flex: 1, 
    flexDirection: 'row',
    paddingVertical: 8, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#D7ECD9', 
    backgroundColor: '#F8FAF8',
    gap: 4,
  },
  outlineLabel: { color: '#2E7D32', fontWeight: '600', fontSize: 13 },
  editButton: { 
    flex: 1, 
    flexDirection: 'row',
    paddingVertical: 8, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#BBDEFB', 
    backgroundColor: '#E3F2FD',
    gap: 4,
  },
  editLabel: { color: '#1976D2', fontWeight: '600', fontSize: 13 },
  dangerButton: { 
    flex: 1, 
    flexDirection: 'row',
    paddingVertical: 8, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 12, 
    backgroundColor: '#FBEAEA',
    gap: 4,
  },
  dangerLabel: { color: '#D32F2F', fontWeight: '600', fontSize: 13 },
  emptyState: { alignItems: 'center', marginTop: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#2E3A33', marginTop: 12 },
  emptySubtitle: { fontSize: 14, color: '#69756C', marginTop: 4, textAlign: 'center', lineHeight: 20 },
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
    width: width * 0.9,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
    paddingBottom: 12,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    marginTop: 12,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    gap: 6,
  },
  filterOptionActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  filterOptionText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  filterOptionTextActive: {
    color: '#2E7D32',
  },
  modalApplyButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  modalApplyText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: width * 0.85,
    alignItems: 'center',
  },
  deleteModalIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  deleteModalMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  deleteModalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  deleteModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  deleteModalCancel: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  deleteModalConfirm: {
    backgroundColor: '#D32F2F',
  },
  deleteModalCancelText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  deleteModalConfirmText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});