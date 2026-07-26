import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
  Animated,
  Modal,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../services/api1.ts';
import { useFocusEffect } from '@react-navigation/native';
import { showToast } from '../../utils/toast';

const { width } = Dimensions.get('window');

type SortOption = 'name' | 'location' | 'status' | 'date';
type FilterOption = 'all' | 'active' | 'pending' | 'synced' | 'unsynced';

interface Farmer {
  id: string;
  biodata?: {
    name?: string;
    phone?: string;
    town?: string;
    state?: string;
    lga?: string;
  };
  status?: string;
  meta?: {
    syncStatus?: string;
    createdAt?: string;
  };
  name?: string;
  firstName?: string;
  lastName?: string;
  location?: string;
  state?: string;
  lga?: string;
}

export default function FarmersList({ navigation }: any) {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [filteredFarmers, setFilteredFarmers] = useState<Farmer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');
  const [showSortModal, setShowSortModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedFarmer, setSelectedFarmer] = useState<Farmer | null>(null);
  
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scrollY = useRef(new Animated.Value(0)).current;

  const loadFarmers = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const data = await api.getFarmers();
      const farmersData = Array.isArray(data) ? data : [];
      setFarmers(farmersData);
    } catch (error) {
      console.error('Farmers fetch error:', error);
      showToast.error('Failed to load farmers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load on focus
  useFocusEffect(
    useCallback(() => {
      loadFarmers(true);
      return () => {};
    }, [loadFarmers])
  );

  // Apply filters and sorting
  useEffect(() => {
    let result = [...farmers];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter((farmer) => {
        const name = getFarmerName(farmer).toLowerCase();
        const location = getFarmerLocation(farmer).toLowerCase();
        const phone = farmer?.biodata?.phone || '';
        return name.includes(query) || location.includes(query) || phone.includes(query);
      });
    }

    // Apply status filter
    if (filterBy !== 'all') {
      result = result.filter((farmer) => {
        const status = getFarmerStatus(farmer).toLowerCase();
        if (filterBy === 'active') return status === 'active';
        if (filterBy === 'pending') return status === 'pending';
        if (filterBy === 'synced') return status === 'synced';
        if (filterBy === 'unsynced') return status === 'pending' || status === 'unsynced';
        return true;
      });
    }

    // Apply sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return getFarmerName(a).localeCompare(getFarmerName(b));
        case 'location':
          return getFarmerLocation(a).localeCompare(getFarmerLocation(b));
        case 'status':
          return getFarmerStatus(a).localeCompare(getFarmerStatus(b));
        case 'date':
          const dateA = a?.meta?.createdAt || '';
          const dateB = b?.meta?.createdAt || '';
          return dateB.localeCompare(dateA);
        default:
          return 0;
      }
    });

    setFilteredFarmers(result);
  }, [farmers, searchQuery, filterBy, sortBy]);

  const getFarmerName = useCallback((farmer: any) => {
    return (
      farmer?.biodata?.name ||
      farmer?.name ||
      [farmer?.firstName, farmer?.lastName].filter(Boolean).join(' ') ||
      'Unknown Farmer'
    );
  }, []);

  const getFarmerLocation = useCallback((farmer: any) => {
    return (
      farmer?.biodata?.town ||
      farmer?.biodata?.state ||
      farmer?.biodata?.lga ||
      farmer?.location ||
      farmer?.state ||
      farmer?.lga ||
      'No location'
    );
  }, []);

  const getFarmerStatus = useCallback((farmer: any) => {
    return farmer?.status || farmer?.meta?.syncStatus || 'Active';
  }, []);

  const getStatusColor = useCallback((status: string) => {
    const lowerStatus = status.toLowerCase();
    if (lowerStatus === 'active' || lowerStatus === 'synced') return '#4CAF50';
    if (lowerStatus === 'pending' || lowerStatus === 'unsynced') return '#FF9800';
    if (lowerStatus === 'inactive') return '#F44336';
    return '#757575';
  }, []);

  const getStatusBgColor = useCallback((status: string) => {
    const lowerStatus = status.toLowerCase();
    if (lowerStatus === 'active' || lowerStatus === 'synced') return '#E8F5E9';
    if (lowerStatus === 'pending' || lowerStatus === 'unsynced') return '#FFF3E0';
    if (lowerStatus === 'inactive') return '#FFEBEE';
    return '#F5F5F5';
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadFarmers(false);
  }, [loadFarmers]);

  const handleFarmerPress = useCallback((farmer: Farmer) => {
    setSelectedFarmer(farmer);
    // Animate card press
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 0.8,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start(() => {
      navigation.navigate('FarmerDetails', { farmerId: farmer.id });
    });
  }, [navigation, fadeAnim]);

  const getSortIcon = useCallback((option: SortOption) => {
    return sortBy === option ? (
      <MaterialCommunityIcons name="check" size={20} color="#2E7D32" />
    ) : null;
  }, [sortBy]);

  const getFilterIcon = useCallback((option: FilterOption) => {
    return filterBy === option ? (
      <MaterialCommunityIcons name="check" size={20} color="#2E7D32" />
    ) : null;
  }, [filterBy]);

  const renderFarmerItem = useCallback(({ item, index }: { item: Farmer; index: number }) => {
    const status = getFarmerStatus(item);
    const statusColor = getStatusColor(status);
    const statusBgColor = getStatusBgColor(status);

    return (
      <Animated.View
        style={[
          styles.farmerCard,
          {
            opacity: fadeAnim,
            transform: [
              {
                scale: fadeAnim.interpolate({
                  inputRange: [0.8, 1],
                  outputRange: [0.98, 1],
                }),
              },
            ],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.farmerCardContent}
          onPress={() => handleFarmerPress(item)}
          activeOpacity={0.7}
        >
          <View style={styles.farmerAvatar}>
            <MaterialCommunityIcons name="account" size={32} color="#2E7D32" />
          </View>
          
          <View style={styles.farmerInfo}>
            <Text style={styles.farmerName} numberOfLines={1}>
              {getFarmerName(item)}
            </Text>
            <View style={styles.farmerDetails}>
              <MaterialCommunityIcons name="map-marker" size={14} color="#999" />
              <Text style={styles.farmerLocation} numberOfLines={1}>
                {getFarmerLocation(item)}
              </Text>
            </View>
            {item?.biodata?.phone && (
              <View style={styles.farmerDetails}>
                <MaterialCommunityIcons name="phone" size={14} color="#999" />
                <Text style={styles.farmerPhone}>{item.biodata.phone}</Text>
              </View>
            )}
          </View>

          <View style={styles.farmerRight}>
            <View style={[styles.statusBadge, { backgroundColor: statusBgColor }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {status}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }, [getFarmerName, getFarmerLocation, getFarmerStatus, getStatusColor, getStatusBgColor, handleFarmerPress, fadeAnim]);

  const renderEmptyState = useCallback(() => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="account-off" size={64} color="#CCC" />
      <Text style={styles.emptyTitle}>No Farmers Found</Text>
      <Text style={styles.emptySubtitle}>
        {searchQuery.trim() 
          ? 'Try adjusting your search or filters'
          : 'Start by adding your first farmer'}
      </Text>
      <TouchableOpacity
        style={styles.emptyButton}
        onPress={() => navigation.navigate('AddFarmer')}
      >
        <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
        <Text style={styles.emptyButtonText}>Add Farmer</Text>
      </TouchableOpacity>
    </View>
  ), [searchQuery, navigation]);

  const renderSortModal = () => (
    <Modal
      visible={showSortModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowSortModal(false)}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowSortModal(false)}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Sort By</Text>
            <TouchableOpacity onPress={() => setShowSortModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          {(['name', 'location', 'status', 'date'] as SortOption[]).map((option) => (
            <TouchableOpacity
              key={option}
              style={styles.modalOption}
              onPress={() => {
                setSortBy(option);
                setShowSortModal(false);
              }}
            >
              <Text style={styles.modalOptionText}>
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </Text>
              {getSortIcon(option)}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
  );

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
            <Text style={styles.modalTitle}>Filter By</Text>
            <TouchableOpacity onPress={() => setShowFilterModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          {(['all', 'active', 'pending', 'synced', 'unsynced'] as FilterOption[]).map((option) => (
            <TouchableOpacity
              key={option}
              style={styles.modalOption}
              onPress={() => {
                setFilterBy(option);
                setShowFilterModal(false);
              }}
            >
              <Text style={styles.modalOptionText}>
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </Text>
              {getFilterIcon(option)}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Farmers</Text>
          <Text style={styles.headerCount}>{filteredFarmers.length} farmers</Text>
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.navigate('AddFarmer')}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      {/* Search and Filters */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={24} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, location, or phone..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterContainer}>
          <TouchableOpacity
            style={[styles.filterButton, sortBy !== 'name' && styles.filterButtonActive]}
            onPress={() => setShowSortModal(true)}
          >
            <MaterialCommunityIcons name="sort" size={18} color="#666" />
            <Text style={styles.filterButtonText}>Sort</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterButton, filterBy !== 'all' && styles.filterButtonActive]}
            onPress={() => setShowFilterModal(true)}
          >
            <MaterialCommunityIcons name="filter" size={18} color="#666" />
            <Text style={styles.filterButtonText}>
              {filterBy === 'all' ? 'Filter' : filterBy.charAt(0).toUpperCase() + filterBy.slice(1)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Farmers List */}
      {loading && farmers.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={styles.loadingText}>Loading farmers...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredFarmers}
          renderItem={renderFarmerItem}
          keyExtractor={(item, index) => item.id || `farmer-${index}`}
          contentContainerStyle={[
            styles.listContainer,
            filteredFarmers.length === 0 && styles.emptyList,
          ]}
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
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: false }
          )}
        />
      )}

      {/* FAB Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddFarmer')}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons name="plus" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Modals */}
      {renderSortModal()}
      {renderFilterModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerCount: {
    fontSize: 14,
    color: '#999',
    marginTop: 2,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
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
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#1A1A1A',
    padding: 0,
  },
  filterContainer: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  filterButtonActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 80,
  },
  emptyList: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  farmerCard: {
    marginBottom: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  farmerCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  farmerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  farmerInfo: {
    flex: 1,
  },
  farmerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 2,
  },
  farmerDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  farmerLocation: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  farmerPhone: {
    fontSize: 13,
    color: '#666',
  },
  farmerRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    backgroundColor: '#2E7D32',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2E7D32',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  emptyButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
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
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#1A1A1A',
  },
});

export { FarmersList };