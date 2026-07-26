import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  Image,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { FarmerService } from '../../services/FarmerService';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api1';
import NetInfo from '@react-native-community/netinfo';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { offlineStorage, OFFLINE_SYNC_KEYS } from '../../utils/offlineStorage';
import { syncManager } from '../../utils/syncManager';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

const { width } = Dimensions.get('window');

interface SyncStatus {
  pendingCount: number;
  lastSync: string | null;
  lastAttempt: string | null;
  lastError: string | null;
  isSyncing: boolean;
}

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuth();
  const uid = user?.id ?? user?.uid ?? null;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [town, setTown] = useState('');
  const [state, setState] = useState('');
  const [role, setRole] = useState(user?.role ?? 'agent');
  const [isOnline, setIsOnline] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    pendingCount: 0,
    lastSync: null,
    lastAttempt: null,
    lastError: null,
    isSyncing: false,
  });
  const [showEditModal, setShowEditModal] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);

  // Network connectivity
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(!!state.isConnected);
    });
    return () => unsubscribe();
  }, []);

  // Load profile data
  const loadProfile = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const profile = await api.getFarmers();
      const agentProfile = Array.isArray(profile)
        ? profile.find((item: any) => item?.agentId === uid || item?.id === uid)
        : null;
      if (agentProfile) {
        if (agentProfile.biodata?.name) setDisplayName(agentProfile.biodata.name);
        if (agentProfile.biodata?.phone) setPhone(agentProfile.biodata.phone);
        if (agentProfile.biodata?.email) setEmail(agentProfile.biodata.email);
        if (agentProfile.biodata?.town) setTown(agentProfile.biodata.town);
        if (agentProfile.biodata?.state) setState(agentProfile.biodata.state);
        if (agentProfile.role) setRole(agentProfile.role);
        if (agentProfile.photos?.profile) setProfileImage(agentProfile.photos.profile);
      }
    } catch (err) {
      console.warn('Failed to load agent profile', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [uid]);

  // Load offline and sync info
  const loadOfflineInfo = useCallback(async () => {
    try {
      const offlineKeys = await offlineStorage.getOfflineFarmerKeys();
      const ls = await AsyncStorage.getItem(OFFLINE_SYNC_KEYS.LAST_SYNC);
      const lastError = await AsyncStorage.getItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ERROR);
      const lastAttempt = await AsyncStorage.getItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ATTEMPT);

      setSyncStatus(prev => ({
        ...prev,
        pendingCount: offlineKeys.length,
        lastSync: ls,
        lastError: lastError,
        lastAttempt: lastAttempt,
      }));
    } catch (err) {
      console.warn('Failed to load offline info', err);
    }
  }, []);

  // Load on mount and focus
  useEffect(() => {
    loadProfile();
    loadOfflineInfo();
  }, [loadProfile, loadOfflineInfo]);

  useFocusEffect(
    useCallback(() => {
      loadOfflineInfo();
      return () => {};
    }, [loadOfflineInfo])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadProfile();
    await loadOfflineInfo();
  }, [loadProfile, loadOfflineInfo]);

  const handleSaveProfile = useCallback(async () => {
    if (!uid) {
      showToast.error('Not authenticated');
      return;
    }

    if (!displayName.trim()) {
      showToast.error('Name is required');
      return;
    }

    setSaving(true);
    try {
      const profileData = {
        id: uid,
        biodata: {
          name: displayName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          town: town.trim(),
          state: state.trim(),
        },
        role,
        photos: profileImage ? { profile: profileImage } : {},
        updatedAt: new Date().toISOString(),
      };

      await api.createFarmer(profileData);
      showToast.success('Profile saved successfully');
      setShowEditModal(false);
    } catch (err: any) {
      console.error('Save profile error', err);
      showToast.error(err?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  }, [uid, displayName, phone, email, town, state, role, profileImage]);

  const handlePickImage = useCallback(async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please grant camera roll permissions to upload a profile image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setIsUploadingImage(true);
        const imageUri = result.assets[0].uri;
        setProfileImage(imageUri);
        showToast.success('Profile image updated');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      showToast.error('Failed to select image');
    } finally {
      setIsUploadingImage(false);
    }
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!isOnline) {
      showToast.error('No internet connection. Please connect to sync.');
      return;
    }

    if (syncStatus.isSyncing) {
      return;
    }

    setSyncStatus(prev => ({ ...prev, isSyncing: true, lastError: null }));
    const attemptTime = new Date().toISOString();

    try {
      await AsyncStorage.setItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ATTEMPT, attemptTime);
      setSyncStatus(prev => ({ ...prev, lastAttempt: attemptTime }));

      const result = await syncManager.processSyncQueue();
      const now = new Date().toISOString();
      await AsyncStorage.setItem(OFFLINE_SYNC_KEYS.LAST_SYNC, now);

      const remainingKeys = await offlineStorage.getOfflineFarmerKeys();
      const pendingCount = remainingKeys.length;

      if (result.syncedCount > 0 && pendingCount === 0) {
        await AsyncStorage.removeItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ERROR);
        setSyncStatus(prev => ({
          ...prev,
          pendingCount,
          lastSync: now,
          lastError: null,
          isSyncing: false,
        }));
        showToast.success(`Successfully synced ${result.syncedCount} item${result.syncedCount > 1 ? 's' : ''}`);
      } else if (result.syncedCount > 0 && pendingCount > 0) {
        const errorMessage = `Synced ${result.syncedCount}, ${pendingCount} remaining`;
        await AsyncStorage.setItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ERROR, errorMessage);
        setSyncStatus(prev => ({
          ...prev,
          pendingCount,
          lastSync: now,
          lastError: errorMessage,
          isSyncing: false,
        }));
        showToast.warning(errorMessage);
      } else if (result.syncedCount === 0 && pendingCount > 0) {
        const errorMessage = 'No offline items were synced. Please try again later.';
        await AsyncStorage.setItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ERROR, errorMessage);
        setSyncStatus(prev => ({
          ...prev,
          pendingCount,
          lastSync: now,
          lastError: errorMessage,
          isSyncing: false,
        }));
        showToast.warning(errorMessage);
      } else {
        setSyncStatus(prev => ({
          ...prev,
          pendingCount,
          lastSync: now,
          lastError: null,
          isSyncing: false,
        }));
        showToast.success('No offline data to sync');
      }
    } catch (err: any) {
      const errorMessage = err?.message || 'Sync failed. Please try again later.';
      console.error('SyncNow error:', errorMessage);
      await AsyncStorage.setItem(OFFLINE_SYNC_KEYS.LAST_SYNC_ERROR, errorMessage);
      setSyncStatus(prev => ({
        ...prev,
        lastError: errorMessage,
        isSyncing: false,
      }));
      showToast.error(errorMessage);
    } finally {
      setSyncStatus(prev => ({ ...prev, isSyncing: false }));
    }
  }, [isOnline, syncStatus.isSyncing]);

  const confirmLogout = useCallback(() => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch (err) {
              console.warn('Logout failed', err);
              showToast.error('Logout failed');
            }
          },
        },
      ]
    );
  }, [logout]);

  const formatDate = useCallback((dateString: string | null) => {
    if (!dateString) return 'Never';
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return 'Invalid date';
    }
  }, []);

  const renderSyncStatus = useCallback(() => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="cloud-sync" size={24} color="#2E7D32" />
        <Text style={styles.sectionTitle}>Sync Status</Text>
      </View>

      <View style={styles.syncStatusGrid}>
        <View style={styles.syncStatusItem}>
          <Text style={styles.syncStatusLabel}>Pending Items</Text>
          <View style={styles.syncStatusBadge}>
            <Text style={[
              styles.syncStatusValue,
              syncStatus.pendingCount > 0 && styles.syncStatusValueWarning
            ]}>
              {syncStatus.pendingCount}
            </Text>
          </View>
        </View>

        <View style={styles.syncStatusItem}>
          <Text style={styles.syncStatusLabel}>Last Sync</Text>
          <Text style={styles.syncStatusValue}>
            {formatDate(syncStatus.lastSync)}
          </Text>
        </View>

        {syncStatus.lastAttempt && (
          <View style={styles.syncStatusItem}>
            <Text style={styles.syncStatusLabel}>Last Attempt</Text>
            <Text style={styles.syncStatusValue}>
              {formatDate(syncStatus.lastAttempt)}
            </Text>
          </View>
        )}

        {syncStatus.lastError && (
          <View style={[styles.syncStatusItem, styles.syncStatusError]}>
            <MaterialCommunityIcons name="alert-circle" size={16} color="#D32F2F" />
            <Text style={styles.syncStatusErrorText}>
              {syncStatus.lastError}
            </Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.syncButton,
          (!isOnline || syncStatus.isSyncing) && styles.syncButtonDisabled,
        ]}
        onPress={handleSyncNow}
        disabled={!isOnline || syncStatus.isSyncing}
        activeOpacity={0.7}
      >
        {syncStatus.isSyncing ? (
          <View style={styles.syncButtonContent}>
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={styles.syncButtonText}>Syncing...</Text>
          </View>
        ) : (
          <View style={styles.syncButtonContent}>
            <MaterialCommunityIcons 
              name={isOnline ? 'cloud-sync' : 'cloud-off' as any} 
              size={20} 
              color="#FFFFFF" 
            />
            <Text style={styles.syncButtonText}>
              {isOnline ? 'Sync Now' : 'Offline'}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.networkStatus}>
        <View style={[
          styles.networkDot,
          { backgroundColor: isOnline ? '#4CAF50' : '#F44336' }
        ]} />
        <Text style={styles.networkText}>
          {isOnline ? 'Connected' : 'Offline'}
        </Text>
      </View>
    </View>
  ), [syncStatus, isOnline, handleSyncNow, formatDate]);

  const renderEditModal = () => (
    <Modal
      visible={showEditModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowEditModal(false)}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TouchableOpacity
              onPress={() => setShowEditModal(false)}
              style={styles.modalClose}
            >
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.profileImageContainer}>
              <TouchableOpacity
                style={styles.profileImageWrapper}
                onPress={handlePickImage}
                disabled={isUploadingImage}
              >
                {profileImage ? (
                  <Image 
                    source={{ uri: profileImage }} 
                    style={styles.profileImage} 
                  />
                ) : (
                  <View style={styles.profileImagePlaceholder}>
                    <MaterialCommunityIcons name="account" size={48} color="#2E7D32" />
                  </View>
                )}
                {isUploadingImage && (
                  <View style={styles.imageUploadOverlay}>
                    <ActivityIndicator color="#FFFFFF" />
                  </View>
                )}
                <View style={styles.imageEditBadge}>
                  <MaterialCommunityIcons name="camera" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Full Name *</Text>
              <TextInput
                style={styles.modalInput}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter your full name"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Phone Number</Text>
              <TextInput
                style={styles.modalInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter your phone number"
                placeholderTextColor="#999"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Email</Text>
              <TextInput
                style={styles.modalInput}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor="#999"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Town/Village</Text>
              <TextInput
                style={styles.modalInput}
                value={town}
                onChangeText={setTown}
                placeholder="Enter your town or village"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>State</Text>
              <TextInput
                style={styles.modalInput}
                value={state}
                onChangeText={setState}
                placeholder="Enter your state"
                placeholderTextColor="#999"
              />
            </View>

            <TouchableOpacity
              style={[styles.modalSaveButton, saving && styles.modalSaveButtonDisabled]}
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.modalSaveButtonText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  return (
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#2E7D32']}
          tintColor="#2E7D32"
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.avatarContainer}
          onPress={handlePickImage}
          activeOpacity={0.7}
        >
          {profileImage ? (
            <Image source={{ uri: profileImage }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <MaterialCommunityIcons name="account" size={56} color="#FFFFFF" />
            </View>
          )}
          <View style={styles.avatarBadge}>
            <MaterialCommunityIcons name="camera" size={14} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
        <Text style={styles.userName}>{displayName || 'Agent'}</Text>
        <Text style={styles.userRole}>{role?.toUpperCase() || 'AGENT'}</Text>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => setShowEditModal(true)}
        >
          <MaterialCommunityIcons name="pencil" size={16} color="#FFFFFF" />
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Profile Info */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="account-details" size={24} color="#2E7D32" />
          <Text style={styles.sectionTitle}>Profile Information</Text>
        </View>

        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="account" size={20} color="#666" />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Name</Text>
            <Text style={styles.infoValue}>{displayName || 'Not set'}</Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="phone" size={20} color="#666" />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{phone || 'Not set'}</Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="email" size={20} color="#666" />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{email || 'Not set'}</Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="map-marker" size={20} color="#666" />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoValue}>
              {town || state ? `${town}${town && state ? ', ' : ''}${state}` : 'Not set'}
            </Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="badge-account" size={20} color="#666" />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={styles.infoValue}>{role?.toUpperCase() || 'AGENT'}</Text>
          </View>
        </View>
      </View>

      {/* Sync Status */}
      {renderSyncStatus()}

      {/* Account Actions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="account-settings" size={24} color="#2E7D32" />
          <Text style={styles.sectionTitle}>Account</Text>
        </View>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => navigation.navigate('ChangePassword')}
        >
          <MaterialCommunityIcons name="lock" size={20} color="#2E7D32" />
          <View style={styles.settingContent}>
            <Text style={styles.settingTitle}>Change Password</Text>
            <Text style={styles.settingSubtitle}>Update your account password</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => navigation.navigate('Notifications')}
        >
          <MaterialCommunityIcons name="bell" size={20} color="#2E7D32" />
          <View style={styles.settingContent}>
            <Text style={styles.settingTitle}>Notifications</Text>
            <Text style={styles.settingSubtitle}>Manage your notification preferences</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={confirmLogout}
        >
          <MaterialCommunityIcons name="logout" size={20} color="#D32F2F" />
          <View style={styles.settingContent}>
            <Text style={[styles.settingTitle, { color: '#D32F2F' }]}>Logout</Text>
            <Text style={styles.settingSubtitle}>Sign out of your account</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
        </TouchableOpacity>
      </View>

      {/* Version Info */}
      <View style={styles.versionContainer}>
        <Text style={styles.versionText}>Version 2.0.0</Text>
        <Text style={styles.versionText}>•</Text>
        <Text style={styles.versionText}>© 2024 GBACINKU</Text>
      </View>

      {/* Edit Profile Modal */}
      {renderEditModal()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  contentContainer: {
    paddingBottom: 32,
  },
  header: {
    backgroundColor: '#2E7D32',
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#1976D2',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  userRole: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
    gap: 6,
  },
  editButtonText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 15,
    color: '#1A1A1A',
    fontWeight: '500',
    marginTop: 1,
  },
  syncStatusGrid: {
    gap: 10,
  },
  syncStatusItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  syncStatusLabel: {
    fontSize: 14,
    color: '#666',
  },
  syncStatusValue: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  syncStatusValueWarning: {
    color: '#F57C00',
  },
  syncStatusBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 12,
  },
  syncStatusError: {
    backgroundColor: '#FFEBEE',
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  syncStatusErrorText: {
    flex: 1,
    fontSize: 13,
    color: '#D32F2F',
    marginLeft: 8,
  },
  syncButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 12,
    alignItems: 'center',
  },
  syncButtonDisabled: {
    backgroundColor: '#A5D6A7',
  },
  syncButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  networkStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  networkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  networkText: {
    fontSize: 13,
    color: '#666',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  settingContent: {
    flex: 1,
    marginLeft: 12,
  },
  settingTitle: {
    fontSize: 15,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  settingSubtitle: {
    fontSize: 12,
    color: '#999',
    marginTop: 1,
  },
  versionContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 8,
  },
  versionText: {
    fontSize: 12,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    maxHeight: '90%',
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
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  modalClose: {
    padding: 4,
  },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  profileImageWrapper: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#2E7D32',
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#2E7D32',
  },
  imageUploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 50,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#2E7D32',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  modalField: {
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  modalSaveButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  modalSaveButtonDisabled: {
    backgroundColor: '#A5D6A7',
  },
  modalSaveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export { ProfileScreen };