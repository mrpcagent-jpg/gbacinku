import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Modal,
  Alert,
  FlatList,
  Dimensions,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { showToast } from '../../utils/toast';
import { useFocusEffect } from '@react-navigation/native';

const { width } = Dimensions.get('window');

interface Agent {
  id: string;
  displayName?: string;
  email: string;
  role: 'admin' | 'agent';
  phone?: string;
  status?: 'active' | 'inactive' | 'pending';
  lastActive?: string;
  createdAt?: string;
  updatedAt?: string;
  agentId?: string;
  region?: string;
  assignedFarmers?: number;
  completedVisits?: number;
  pendingVisits?: number;
  // Additional fields from API
  uid?: string;
  bio?: string;
  location?: string;
  profileImage?: string;
}

export default function AdminAgentsScreen({ navigation }: any) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [filteredAgents, setFilteredAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [filterBy, setFilterBy] = useState<'all' | 'admin' | 'agent'>('all');
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    admins: 0,
    agents: 0,
  });

  const loadAgents = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const data = await api.getAdminUsers();
      const users = Array.isArray(data) ? data : [];
      
      // Filter and map agent data without mock data
      const agentsData = users
        .filter((user) => user.role === 'agent' || user.role === 'admin')
        .map((user) => ({
          id: user.id || user.uid,
          displayName: user.displayName || user.name || user.email?.split('@')[0],
          email: user.email || '',
          role: user.role || 'agent',
          phone: user.phone || user.phoneNumber || '',
          status: user.status || (user.isActive ? 'active' : 'inactive'),
          lastActive: user.lastActive || user.updatedAt || user.createdAt,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          agentId: user.agentId || user.id || user.uid,
          region: user.region || user.location || '',
          assignedFarmers: user.assignedFarmers || 0,
          completedVisits: user.completedVisits || 0,
          pendingVisits: user.pendingVisits || 0,
          bio: user.bio || '',
          profileImage: user.profileImage || '',
        }));

      setAgents(agentsData);
      setFilteredAgents(agentsData);

      // Calculate stats from real data
      const total = agentsData.length;
      const active = agentsData.filter(a => a.status !== 'inactive' && a.status !== 'pending').length;
      const admins = agentsData.filter(a => a.role === 'admin').length;
      const agentsCount = agentsData.filter(a => a.role === 'agent').length;
      setStats({ total, active, admins, agents: agentsCount });

    } catch (error) {
      console.error('Failed to load agents', error);
      showToast.error('Failed to load agents');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  useFocusEffect(
    useCallback(() => {
      loadAgents();
      return () => {};
    }, [loadAgents])
  );

  // Filter agents based on search and role filter
  useEffect(() => {
    let filtered = [...agents];

    // Apply role filter
    if (filterBy !== 'all') {
      filtered = filtered.filter(agent => agent.role === filterBy);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(agent =>
        agent.displayName?.toLowerCase().includes(query) ||
        agent.email.toLowerCase().includes(query) ||
        agent.region?.toLowerCase().includes(query) ||
        agent.agentId?.toLowerCase().includes(query) ||
        agent.phone?.includes(query)
      );
    }

    setFilteredAgents(filtered);
  }, [searchQuery, filterBy, agents]);

  const handleRefresh = useCallback(() => {
    loadAgents(true);
  }, [loadAgents]);

  const handleAgentPress = useCallback((agent: Agent) => {
    setSelectedAgent(agent);
    setShowAgentModal(true);
  }, []);

  const handleEditAgent = useCallback((agent: Agent) => {
    setShowAgentModal(false);
    navigation.navigate('AdminEditAgent', { agentId: agent.id });
  }, [navigation]);

  const handleDeactivateAgent = useCallback((agent: Agent) => {
    Alert.alert(
      'Deactivate Agent',
      `Are you sure you want to deactivate ${agent.displayName || agent.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.updateAdminUser(agent.id, { status: 'inactive' });
              showToast.success('Agent deactivated successfully');
              loadAgents();
            } catch (error: any) {
              console.error('Deactivate error:', error);
              showToast.error(error?.message || 'Failed to deactivate agent');
            }
          }
        }
      ]
    );
  }, [loadAgents]);

  const handleActivateAgent = useCallback((agent: Agent) => {
    Alert.alert(
      'Activate Agent',
      `Are you sure you want to activate ${agent.displayName || agent.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Activate',
          onPress: async () => {
            try {
              await api.updateAdminUser(agent.id, { status: 'active' });
              showToast.success('Agent activated successfully');
              loadAgents();
            } catch (error: any) {
              console.error('Activate error:', error);
              showToast.error(error?.message || 'Failed to activate agent');
            }
          }
        }
      ]
    );
  }, [loadAgents]);

  const handleDeleteAgent = useCallback((agent: Agent) => {
    Alert.alert(
      'Delete Agent',
      `Are you sure you want to delete ${agent.displayName || agent.email}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteAdminUser(agent.id);
              showToast.success('Agent deleted successfully');
              loadAgents();
            } catch (error: any) {
              console.error('Delete error:', error);
              showToast.error(error?.message || 'Failed to delete agent');
            }
          }
        }
      ]
    );
  }, [loadAgents]);

  const formatDate = useCallback((dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diff = Math.floor((now.getTime() - date.getTime()) / 1000 / 60 / 60);
      
      if (diff < 1) return 'Just now';
      if (diff < 24) return `${diff}h ago`;
      if (diff < 48) return 'Yesterday';
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateString;
    }
  }, []);

  const renderAgentCard = useCallback(({ item }: { item: Agent }) => {
    const statusColors = {
      active: { bg: '#E8F5E9', text: '#2E7D32', dot: '#4CAF50' },
      inactive: { bg: '#FFEBEE', text: '#D32F2F', dot: '#F44336' },
      pending: { bg: '#FFF3E0', text: '#F57C00', dot: '#FF9800' },
    };
    const status = item.status || 'pending';
    const colors = statusColors[status as keyof typeof statusColors] || statusColors.pending;

    return (
      <TouchableOpacity
        style={styles.agentCard}
        onPress={() => handleAgentPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.agentCardHeader}>
          <View style={styles.agentInfo}>
            <View style={styles.agentAvatar}>
              {item.profileImage ? (
                <Image source={{ uri: item.profileImage }} style={styles.agentAvatarImage} />
              ) : (
                <Text style={styles.agentAvatarText}>
                  {(item.displayName || item.email).charAt(0).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.agentDetails}>
              <Text style={styles.agentName} numberOfLines={1}>
                {item.displayName || 'Unknown Agent'}
              </Text>
              <Text style={styles.agentEmail} numberOfLines={1}>
                {item.email}
              </Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: colors.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: colors.dot }]} />
            <Text style={[styles.statusText, { color: colors.text }]}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.agentStats}>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="account-group" size={16} color="#666" />
            <Text style={styles.statLabel}>Farmers</Text>
            <Text style={styles.statValue}>{item.assignedFarmers || 0}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="check-circle" size={16} color="#4CAF50" />
            <Text style={styles.statLabel}>Completed</Text>
            <Text style={styles.statValue}>{item.completedVisits || 0}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="clock" size={16} color="#FF9800" />
            <Text style={styles.statLabel}>Pending</Text>
            <Text style={styles.statValue}>{item.pendingVisits || 0}</Text>
          </View>
        </View>

        <View style={styles.agentFooter}>
          <View style={styles.agentRegion}>
            <MaterialCommunityIcons name="map-marker" size={14} color="#999" />
            <Text style={styles.regionText} numberOfLines={1}>
              {item.region || 'No region assigned'}
            </Text>
          </View>
          <View style={styles.agentLastActive}>
            <MaterialCommunityIcons name="clock-outline" size={14} color="#999" />
            <Text style={styles.lastActiveText}>{formatDate(item.lastActive)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [handleAgentPress, formatDate]);

  const renderAgentModal = useCallback(() => {
    if (!selectedAgent) return null;

    const statusColors = {
      active: { bg: '#E8F5E9', text: '#2E7D32', dot: '#4CAF50' },
      inactive: { bg: '#FFEBEE', text: '#D32F2F', dot: '#F44336' },
      pending: { bg: '#FFF3E0', text: '#F57C00', dot: '#FF9800' },
    };
    const status = selectedAgent.status || 'pending';
    const colors = statusColors[status as keyof typeof statusColors] || statusColors.pending;

    return (
      <Modal
        visible={showAgentModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowAgentModal(false);
          setSelectedAgent(null);
        }}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowAgentModal(false);
            setSelectedAgent(null);
          }}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Agent Details</Text>
              <TouchableOpacity onPress={() => {
                setShowAgentModal(false);
                setSelectedAgent(null);
              }}>
                <MaterialCommunityIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalAgentInfo}>
              <View style={styles.modalAgentAvatar}>
                {selectedAgent.profileImage ? (
                  <Image source={{ uri: selectedAgent.profileImage }} style={styles.modalAgentAvatarImage} />
                ) : (
                  <Text style={styles.modalAgentAvatarText}>
                    {(selectedAgent.displayName || selectedAgent.email).charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.modalAgentDetails}>
                <Text style={styles.modalAgentName}>{selectedAgent.displayName || 'Unknown Agent'}</Text>
                <Text style={styles.modalAgentEmail}>{selectedAgent.email}</Text>
                <View style={[styles.modalStatusBadge, { backgroundColor: colors.bg }]}>
                  <View style={[styles.statusDot, { backgroundColor: colors.dot }]} />
                  <Text style={[styles.modalStatusText, { color: colors.text }]}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Text>
                </View>
              </View>
            </View>

            {selectedAgent.bio && (
              <Text style={styles.modalBio}>{selectedAgent.bio}</Text>
            )}

            <View style={styles.modalStats}>
              <View style={styles.modalStatItem}>
                <MaterialCommunityIcons name="account-group" size={20} color="#2E7D32" />
                <Text style={styles.modalStatLabel}>Assigned Farmers</Text>
                <Text style={styles.modalStatValue}>{selectedAgent.assignedFarmers || 0}</Text>
              </View>
              <View style={styles.modalStatItem}>
                <MaterialCommunityIcons name="check-circle" size={20} color="#4CAF50" />
                <Text style={styles.modalStatLabel}>Completed Visits</Text>
                <Text style={styles.modalStatValue}>{selectedAgent.completedVisits || 0}</Text>
              </View>
              <View style={styles.modalStatItem}>
                <MaterialCommunityIcons name="clock" size={20} color="#FF9800" />
                <Text style={styles.modalStatLabel}>Pending Visits</Text>
                <Text style={styles.modalStatValue}>{selectedAgent.pendingVisits || 0}</Text>
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalActionButton, styles.modalEditButton]}
                onPress={() => handleEditAgent(selectedAgent)}
              >
                <MaterialCommunityIcons name="pencil" size={20} color="#FFFFFF" />
                <Text style={styles.modalActionText}>Edit</Text>
              </TouchableOpacity>
              
              {selectedAgent.status === 'inactive' ? (
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.modalActivateButton]}
                  onPress={() => {
                    setShowAgentModal(false);
                    handleActivateAgent(selectedAgent);
                  }}
                >
                  <MaterialCommunityIcons name="account-check" size={20} color="#FFFFFF" />
                  <Text style={styles.modalActionText}>Activate</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.modalDeactivateButton]}
                  onPress={() => {
                    setShowAgentModal(false);
                    handleDeactivateAgent(selectedAgent);
                  }}
                >
                  <MaterialCommunityIcons name="account-off" size={20} color="#FFFFFF" />
                  <Text style={styles.modalActionText}>Deactivate</Text>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity
                style={[styles.modalActionButton, styles.modalDeleteButton]}
                onPress={() => {
                  setShowAgentModal(false);
                  handleDeleteAgent(selectedAgent);
                }}
              >
                <MaterialCommunityIcons name="delete" size={20} color="#FFFFFF" />
                <Text style={styles.modalActionText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    );
  }, [showAgentModal, selectedAgent, handleEditAgent, handleDeactivateAgent, handleActivateAgent, handleDeleteAgent]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>Agent Oversight</Text>
          <Text style={styles.subtitle}>Monitor field agents and assignments</Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('AdminAddAgent')}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statCardNumber}>{stats.total}</Text>
          <Text style={styles.statCardLabel}>Total Agents</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statCardNumber, { color: '#4CAF50' }]}>{stats.active}</Text>
          <Text style={styles.statCardLabel}>Active</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statCardNumber, { color: '#1976D2' }]}>{stats.admins}</Text>
          <Text style={styles.statCardLabel}>Admins</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statCardNumber, { color: '#F57C00' }]}>{stats.agents}</Text>
          <Text style={styles.statCardLabel}>Agents</Text>
        </View>
      </View>

      {/* Search and Filter */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search agents..."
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

        <View style={styles.filterContainer}>
          {(['all', 'admin', 'agent'] as const).map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterButton,
                filterBy === filter && styles.filterButtonActive,
              ]}
              onPress={() => setFilterBy(filter)}
            >
              <Text style={[
                styles.filterButtonText,
                filterBy === filter && styles.filterButtonTextActive,
              ]}>
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Agent List */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={styles.loadingText}>Loading agents...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAgents}
          renderItem={renderAgentCard}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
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
              <MaterialCommunityIcons name="account-off" size={64} color="#CCC" />
              <Text style={styles.emptyTitle}>No Agents Found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery ? 'Try adjusting your search' : 'No agents registered yet'}
              </Text>
            </View>
          }
        />
      )}

      {/* Agent Detail Modal */}
      {renderAgentModal()}
    </View>
  );
}

// Add Image import
import { Image } from 'react-native';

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
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2E7D32',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  statCardNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  statCardLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
    fontWeight: '500',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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
  filterContainer: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  filterButtonActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  filterButtonText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#2E7D32',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
  },
  agentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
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
  agentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  agentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  agentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  agentAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  agentAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2E7D32',
  },
  agentDetails: {
    flex: 1,
  },
  agentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  agentEmail: {
    fontSize: 13,
    color: '#666',
    marginTop: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
  },
  agentStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E8E8E8',
    marginHorizontal: 8,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginLeft: 2,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginLeft: 'auto',
  },
  agentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  agentRegion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  regionText: {
    fontSize: 12,
    color: '#999',
    flex: 1,
  },
  agentLastActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lastActiveText: {
    fontSize: 12,
    color: '#999',
  },
  loadingContainer: {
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
  modalAgentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalAgentAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  modalAgentAvatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  modalAgentAvatarText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2E7D32',
  },
  modalAgentDetails: {
    flex: 1,
  },
  modalAgentName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  modalAgentEmail: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  modalStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  modalStatusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  modalBio: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    lineHeight: 20,
  },
  modalStats: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  modalStatItem: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  modalStatLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
  },
  modalStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    paddingTop: 16,
  },
  modalActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  modalEditButton: {
    backgroundColor: '#1976D2',
  },
  modalActivateButton: {
    backgroundColor: '#4CAF50',
  },
  modalDeactivateButton: {
    backgroundColor: '#FF9800',
  },
  modalDeleteButton: {
    backgroundColor: '#D32F2F',
  },
  modalActionText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});