import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FormField } from '../../components/common/FormField';
import DateTimePicker from '@react-native-community/datetimepicker';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

type VisitType = 'inspection' | 'training' | 'support' | 'follow-up' | 'other';
type VisitPriority = 'low' | 'medium' | 'high' | 'urgent';
type VisitStatus = 'scheduled' | 'completed' | 'cancelled' | 'rescheduled';

interface VisitTypeConfig {
  value: VisitType;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
  description: string;
}

interface Visit {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerPhone?: string;
  date: Date;
  time: Date;
  type: VisitType;
  priority: VisitPriority;
  status: VisitStatus;
  notes?: string;
  duration: number;
  reminder: boolean;
  reminderTime: number;
  createdAt: string;
  updatedAt: string;
  location?: string;
}

interface Farmer {
  id: string;
  biodata?: {
    name?: string;
    phone?: string;
    location?: string;
    town?: string;
    state?: string;
  };
  name?: string;
  fullName?: string;
  phone?: string;
  location?: string;
}

const VISIT_TYPES: VisitTypeConfig[] = [
  { 
    value: 'inspection', 
    label: 'Inspection', 
    icon: 'clipboard-check', 
    color: '#1976D2', 
    bgColor: '#E3F2FD',
    description: 'Farm inspection and assessment'
  },
  { 
    value: 'training', 
    label: 'Training', 
    icon: 'school', 
    color: '#2E7D32', 
    bgColor: '#E8F5E9',
    description: 'Farmer training and education'
  },
  { 
    value: 'support', 
    label: 'Support', 
    icon: 'hand-heart', 
    color: '#F57C00', 
    bgColor: '#FFF3E0',
    description: 'Technical support and assistance'
  },
  { 
    value: 'follow-up', 
    label: 'Follow-up', 
    icon: 'refresh', 
    color: '#7B1FA2', 
    bgColor: '#F3E5F5',
    description: 'Follow-up visit'
  },
  { 
    value: 'other', 
    label: 'Other', 
    icon: 'dots-horizontal', 
    color: '#757575', 
    bgColor: '#F5F5F5',
    description: 'Other type of visit'
  },
];

const PRIORITY_CONFIGS = [
  { value: 'low', label: 'Low', color: '#4CAF50', icon: 'arrow-down' },
  { value: 'medium', label: 'Medium', color: '#FF9800', icon: 'minus' },
  { value: 'high', label: 'High', color: '#F44336', icon: 'arrow-up' },
  { value: 'urgent', label: 'Urgent', color: '#D32F2F', icon: 'alert' },
];

const STATUS_CONFIGS = [
  { value: 'scheduled', label: 'Scheduled', color: '#1976D2', icon: 'calendar-clock' },
  { value: 'completed', label: 'Completed', color: '#4CAF50', icon: 'check-circle' },
  { value: 'cancelled', label: 'Cancelled', color: '#F44336', icon: 'close-circle' },
  { value: 'rescheduled', label: 'Rescheduled', color: '#FF9800', icon: 'calendar-refresh' },
];

export default function ScheduleVisitScreen({ navigation, route }: any) {
  const [activeTab, setActiveTab] = useState<'schedule' | 'list'>('schedule');
  const [visit, setVisit] = useState({
    farmerId: route?.params?.farmerId || '',
    farmerName: route?.params?.farmerName || '',
    date: new Date(),
    time: new Date(),
    type: 'inspection' as VisitType,
    priority: 'medium' as VisitPriority,
    notes: '',
    duration: 60,
    status: 'scheduled' as VisitStatus,
    reminder: true,
    reminderTime: 60,
  });
  
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showFarmerSearch, setShowFarmerSearch] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [filteredFarmers, setFilteredFarmers] = useState<Farmer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoadingVisits, setIsLoadingVisits] = useState(false);
  
  const searchInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  // Load farmers on focus
  useFocusEffect(
    useCallback(() => {
      loadFarmers();
      loadVisits();
      return () => {};
    }, [])
  );

  // Load farmers for search
  useEffect(() => {
    if (showFarmerSearch && farmers.length === 0) {
      loadFarmers();
    }
  }, [showFarmerSearch]);

  // Filter farmers based on search query
  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const filtered = farmers.filter(farmer => {
        const name = getFarmerName(farmer).toLowerCase();
        const phone = getFarmerPhone(farmer).toLowerCase();
        const location = getFarmerLocation(farmer).toLowerCase();
        return name.includes(query) || phone.includes(query) || location.includes(query);
      });
      setFilteredFarmers(filtered);
    } else {
      setFilteredFarmers(farmers);
    }
  }, [searchQuery, farmers]);

  const getFarmerName = useCallback((farmer: Farmer): string => {
    return farmer?.biodata?.name || farmer?.name || farmer?.fullName || 'Unknown Farmer';
  }, []);

  const getFarmerPhone = useCallback((farmer: Farmer): string => {
    return farmer?.biodata?.phone || farmer?.phone || '';
  }, []);

  const getFarmerLocation = useCallback((farmer: Farmer): string => {
    return farmer?.biodata?.location || 
           farmer?.biodata?.town || 
           farmer?.biodata?.state ||
           farmer?.location || 
           '';
  }, []);

  const loadFarmers = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      
      const data = await api.getFarmers();
      let farmersData = Array.isArray(data) ? data : [];
      farmersData = farmersData.map((farmer: any) => ({
        id: farmer.id || farmer._id || String(Math.random()),
        ...farmer
      }));
      
      setFarmers(farmersData);
      setFilteredFarmers(farmersData);
      
      // Cache farmers data
      await AsyncStorage.setItem('@farmers_data', JSON.stringify(farmersData));
    } catch (error) {
      console.error('Error loading farmers:', error);
      // Try to load from cache
      try {
        const cached = await AsyncStorage.getItem('@farmers_data');
        if (cached) {
          const cachedData = JSON.parse(cached);
          setFarmers(cachedData);
          setFilteredFarmers(cachedData);
        }
      } catch (cacheError) {
        console.error('Cache error:', cacheError);
      }
      showToast.error('Failed to load farmers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadVisits = async () => {
    try {
      setIsLoadingVisits(true);
      
      // Try to load from API
      let visitsData = [];
      try {
        if (typeof api.getVisits === 'function') {
          const response = await api.getVisits();
          if (response && Array.isArray(response)) {
            visitsData = response;
          }
        }
      } catch (apiError) {
        console.warn('API fetch failed for visits:', apiError);
      }

      // If API failed or returned no data, try cache
      if (visitsData.length === 0) {
        try {
          const cached = await AsyncStorage.getItem('@visits_data');
          if (cached) {
            const parsed = JSON.parse(cached);
            visitsData = parsed.map((v: any) => ({
              ...v,
              date: new Date(v.date),
              time: new Date(v.time),
            }));
          }
        } catch (cacheError) {
          console.error('Cache error for visits:', cacheError);
        }
      }

      setVisits(visitsData);
      
    } catch (error) {
      console.error('Error loading visits:', error);
      // Don't show error toast to avoid annoying user
    } finally {
      setIsLoadingVisits(false);
    }
  };

  const saveVisitsToCache = useCallback(async (visitsData: Visit[]) => {
    try {
      const serialized = visitsData.map(v => ({
        ...v,
        date: v.date.toISOString(),
        time: v.time.toISOString(),
      }));
      await AsyncStorage.setItem('@visits_data', JSON.stringify(serialized));
    } catch (error) {
      console.error('Error saving visits to cache:', error);
    }
  }, []);

  const validateForm = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    if (!visit.farmerId) {
      newErrors.farmer = 'Please select a farmer';
      isValid = false;
    }

    if (!visit.date) {
      newErrors.date = 'Please select a date';
      isValid = false;
    }

    if (!visit.time) {
      newErrors.time = 'Please select a time';
      isValid = false;
    }

    const now = new Date();
    const visitDateTime = new Date(visit.date);
    visitDateTime.setHours(visit.time.getHours());
    visitDateTime.setMinutes(visit.time.getMinutes());
    
    if (visitDateTime < now) {
      newErrors.date = 'Please select a future date and time';
      isValid = false;
    }

    setErrors(newErrors);
    
    if (!isValid) {
      showToast.error('Please fix all errors before submitting');
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
    
    return isValid;
  }, [visit]);

  const handleSubmit = useCallback(async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      
      const visitDateTime = new Date(visit.date);
      visitDateTime.setHours(visit.time.getHours());
      visitDateTime.setMinutes(visit.time.getMinutes());
      
      const visitData: Visit = {
        id: Date.now().toString(),
        farmerId: visit.farmerId,
        farmerName: visit.farmerName,
        date: visit.date,
        time: visit.time,
        type: visit.type,
        priority: visit.priority,
        status: visit.status,
        notes: visit.notes,
        duration: visit.duration,
        reminder: visit.reminder,
        reminderTime: visit.reminderTime,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Try to save to API
      let saved = false;
      try {
        if (typeof api.createVisit === 'function') {
          await api.createVisit(visitData);
          saved = true;
        }
      } catch (apiError) {
        console.warn('API save failed for visit:', apiError);
      }

      // Save locally regardless of API success
      const updatedVisits = [visitData, ...visits];
      setVisits(updatedVisits);
      await saveVisitsToCache(updatedVisits);
      
      showToast.success('Visit scheduled successfully');
      
      // Reset form
      setVisit({
        farmerId: '',
        farmerName: '',
        date: new Date(),
        time: new Date(),
        type: 'inspection',
        priority: 'medium',
        notes: '',
        duration: 60,
        status: 'scheduled',
        reminder: true,
        reminderTime: 60,
      });
      
      // Switch to list view
      setActiveTab('list');
      
    } catch (error: any) {
      console.error('Submit error:', error);
      showToast.error(error.message || 'Failed to schedule visit');
    } finally {
      setSubmitting(false);
    }
  }, [visit, validateForm, visits, saveVisitsToCache]);

  const handleUpdateStatus = useCallback(async (visitId: string, newStatus: VisitStatus) => {
    try {
      const updatedVisits = visits.map(v =>
        v.id === visitId
          ? { ...v, status: newStatus, updatedAt: new Date().toISOString() }
          : v
      );
      
      setVisits(updatedVisits);
      await saveVisitsToCache(updatedVisits);
      
      // Try to update on API
      try {
        if (typeof api.updateVisit === 'function') {
          await api.updateVisit(visitId, { status: newStatus });
        }
      } catch (apiError) {
        console.warn('API update failed for status:', apiError);
      }
      
      showToast.success(`Visit ${newStatus} successfully`);
      setShowStatusModal(false);
      setSelectedVisit(null);
    } catch (error) {
      console.error('Update status error:', error);
      showToast.error('Failed to update visit status');
    }
  }, [visits, saveVisitsToCache]);

  const handleDeleteVisit = useCallback((visitId: string) => {
    Alert.alert(
      'Delete Visit',
      'Are you sure you want to delete this visit?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedVisits = visits.filter(v => v.id !== visitId);
              setVisits(updatedVisits);
              await saveVisitsToCache(updatedVisits);
              
              // Try to delete from API
              try {
                if (typeof api.deleteVisit === 'function') {
                  await api.deleteVisit(visitId);
                }
              } catch (apiError) {
                console.warn('API delete failed:', apiError);
              }
              
              showToast.success('Visit deleted');
            } catch (error) {
              console.error('Delete error:', error);
              showToast.error('Failed to delete visit');
            }
          }
        }
      ]
    );
  }, [visits, saveVisitsToCache]);

  const getStatusColor = useCallback((status: VisitStatus) => {
    const config = STATUS_CONFIGS.find(s => s.value === status);
    return config?.color || '#666';
  }, []);

  const getStatusIcon = useCallback((status: VisitStatus) => {
    const config = STATUS_CONFIGS.find(s => s.value === status);
    return config?.icon || 'calendar-clock';
  }, []);

  const getPriorityColor = useCallback((priority: VisitPriority) => {
    const config = PRIORITY_CONFIGS.find(p => p.value === priority);
    return config?.color || '#666';
  }, []);

  const formatDate = useCallback((date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  const formatTime = useCallback((date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  const getMinDate = useCallback(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }, []);

  const renderFarmerItem = useCallback(({ item }: { item: Farmer }) => {
    const name = getFarmerName(item);
    const phone = getFarmerPhone(item);
    const location = getFarmerLocation(item);

    return (
      <TouchableOpacity
        style={styles.farmerItem}
        onPress={() => {
          setVisit(prev => ({
            ...prev,
            farmerId: item.id,
            farmerName: name,
          }));
          setShowFarmerSearch(false);
          setSearchQuery('');
          setErrors(prev => ({ ...prev, farmer: '' }));
        }}
        activeOpacity={0.7}
      >
        <View style={styles.farmerItemAvatar}>
          <MaterialCommunityIcons name="account" size={24} color="#2E7D32" />
        </View>
        <View style={styles.farmerItemInfo}>
          <Text style={styles.farmerItemName} numberOfLines={1}>{name}</Text>
          {phone && (
            <Text style={styles.farmerItemDetail} numberOfLines={1}>
              <MaterialCommunityIcons name="phone" size={12} color="#666" />
              {' '}{phone}
            </Text>
          )}
          {location && (
            <Text style={styles.farmerItemDetail} numberOfLines={1}>
              <MaterialCommunityIcons name="map-marker" size={12} color="#666" />
              {' '}{location}
            </Text>
          )}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
      </TouchableOpacity>
    );
  }, [getFarmerName, getFarmerPhone, getFarmerLocation]);

  const renderVisitItem = useCallback(({ item }: { item: Visit }) => {
    const statusColor = getStatusColor(item.status);
    const priorityColor = getPriorityColor(item.priority);
    const visitType = VISIT_TYPES.find(t => t.value === item.type);

    return (
      <TouchableOpacity
        style={styles.visitCard}
        activeOpacity={0.7}
        onPress={() => {
          setSelectedVisit(item);
          setShowStatusModal(true);
        }}
      >
        <View style={styles.visitCardHeader}>
          <View style={styles.visitCardLeft}>
            <View style={[styles.visitTypeIcon, { backgroundColor: visitType?.color + '20' }]}>
              <MaterialCommunityIcons name={visitType?.icon || 'calendar'} size={20} color={visitType?.color} />
            </View>
            <View>
              <Text style={styles.visitFarmerName}>{item.farmerName}</Text>
              {item.farmerPhone && (
                <Text style={styles.visitFarmerPhone}>
                  <MaterialCommunityIcons name="phone" size={12} color="#666" />
                  {' '}{item.farmerPhone}
                </Text>
              )}
            </View>
          </View>
          <View style={[styles.visitStatusBadge, { backgroundColor: statusColor + '20' }]}>
            <MaterialCommunityIcons name={getStatusIcon(item.status)} size={12} color={statusColor} />
            <Text style={[styles.visitStatusText, { color: statusColor }]}>
              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.visitCardBody}>
          <View style={styles.visitDetail}>
            <MaterialCommunityIcons name="calendar" size={16} color="#666" />
            <Text style={styles.visitDetailText}>{formatDate(item.date)}</Text>
          </View>
          <View style={styles.visitDetail}>
            <MaterialCommunityIcons name="clock" size={16} color="#666" />
            <Text style={styles.visitDetailText}>{formatTime(item.time)}</Text>
          </View>
          <View style={styles.visitDetail}>
            <MaterialCommunityIcons name="clock-outline" size={16} color="#666" />
            <Text style={styles.visitDetailText}>{item.duration} min</Text>
          </View>
        </View>

        <View style={styles.visitCardFooter}>
          <View style={[styles.priorityBadge, { borderColor: priorityColor }]}>
            <View style={[styles.priorityDot, { backgroundColor: priorityColor }]} />
            <Text style={[styles.priorityText, { color: priorityColor }]}>
              {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)}
            </Text>
          </View>
          <View style={styles.visitTypeBadge}>
            <Text style={styles.visitTypeText}>{visitType?.label || 'Other'}</Text>
          </View>
        </View>

        {item.notes && (
          <Text style={styles.visitNotes} numberOfLines={2}>
            {item.notes}
          </Text>
        )}
      </TouchableOpacity>
    );
  }, [getStatusColor, getPriorityColor, getStatusIcon, formatDate, formatTime]);

  const renderStatusModal = () => (
    <Modal
      visible={showStatusModal}
      transparent
      animationType="fade"
      onRequestClose={() => {
        setShowStatusModal(false);
        setSelectedVisit(null);
      }}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => {
          setShowStatusModal(false);
          setSelectedVisit(null);
        }}
      >
        <View style={styles.statusModalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Update Visit Status</Text>
            <TouchableOpacity onPress={() => {
              setShowStatusModal(false);
              setSelectedVisit(null);
            }}>
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {selectedVisit && (
            <>
              <View style={styles.statusVisitInfo}>
                <Text style={styles.statusVisitName}>{selectedVisit.farmerName}</Text>
                <Text style={styles.statusVisitDetail}>
                  {formatDate(selectedVisit.date)} at {formatTime(selectedVisit.time)}
                </Text>
                <Text style={styles.statusVisitDetail}>
                  Type: {VISIT_TYPES.find(t => t.value === selectedVisit.type)?.label || 'Other'}
                </Text>
              </View>

              <View style={styles.statusOptions}>
                {STATUS_CONFIGS.map(status => (
                  <TouchableOpacity
                    key={status.value}
                    style={[
                      styles.statusOption,
                      selectedVisit.status === status.value && styles.statusOptionActive,
                    ]}
                    onPress={() => handleUpdateStatus(selectedVisit.id, status.value)}
                  >
                    <View style={[styles.statusOptionIcon, { backgroundColor: status.color + '20' }]}>
                      <MaterialCommunityIcons name={status.icon} size={20} color={status.color} />
                    </View>
                    <View style={styles.statusOptionContent}>
                      <Text style={styles.statusOptionLabel}>{status.label}</Text>
                    </View>
                    {selectedVisit.status === status.value && (
                      <MaterialCommunityIcons name="check-circle" size={20} color={status.color} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.deleteVisitButton}
                onPress={() => {
                  setShowStatusModal(false);
                  handleDeleteVisit(selectedVisit.id);
                }}
              >
                <MaterialCommunityIcons name="delete" size={20} color="#D32F2F" />
                <Text style={styles.deleteVisitText}>Delete Visit</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );

  const renderScheduleForm = () => (
    <ScrollView
      ref={scrollViewRef}
      style={styles.scrollView}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadFarmers(true)}
          colors={['#2E7D32']}
          tintColor="#2E7D32"
        />
      }
    >
      <View style={styles.form}>
        <View style={styles.farmerField}>
          <Text style={styles.label}>Farmer *</Text>
          <TouchableOpacity
            style={[styles.farmerSelector, errors.farmer && styles.fieldError]}
            onPress={() => setShowFarmerSearch(true)}
            activeOpacity={0.7}
          >
            {visit.farmerName ? (
              <View style={styles.selectedFarmer}>
                <MaterialCommunityIcons name="account" size={20} color="#2E7D32" />
                <Text style={styles.selectedFarmerName} numberOfLines={1}>
                  {visit.farmerName}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setVisit(prev => ({ ...prev, farmerId: '', farmerName: '' }));
                    setErrors(prev => ({ ...prev, farmer: 'Please select a farmer' }));
                  }}
                  style={styles.clearFarmer}
                >
                  <MaterialCommunityIcons name="close-circle" size={18} color="#999" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.farmerSelectorPlaceholder}>
                <MaterialCommunityIcons name="account-plus" size={20} color="#999" />
                <Text style={styles.farmerSelectorText}>Select a farmer</Text>
              </View>
            )}
            <MaterialCommunityIcons name="chevron-down" size={24} color="#999" />
          </TouchableOpacity>
          {errors.farmer && <Text style={styles.errorText}>{errors.farmer}</Text>}
        </View>

        <View style={styles.rowFields}>
          <View style={styles.halfField}>
            <Text style={styles.label}>Date *</Text>
            <TouchableOpacity
              style={[styles.dateTimeField, errors.date && styles.fieldError]}
              onPress={() => setShowDatePicker(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="calendar" size={20} color="#2E7D32" />
              <Text style={styles.dateTimeText}>{formatDate(visit.date)}</Text>
            </TouchableOpacity>
            {errors.date && <Text style={styles.errorText}>{errors.date}</Text>}
          </View>
          <View style={styles.halfField}>
            <Text style={styles.label}>Time *</Text>
            <TouchableOpacity
              style={[styles.dateTimeField, errors.time && styles.fieldError]}
              onPress={() => setShowTimePicker(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="clock" size={20} color="#2E7D32" />
              <Text style={styles.dateTimeText}>{formatTime(visit.time)}</Text>
            </TouchableOpacity>
            {errors.time && <Text style={styles.errorText}>{errors.time}</Text>}
          </View>
        </View>

        <View style={styles.durationContainer}>
          <Text style={styles.label}>Duration (minutes)</Text>
          <View style={styles.durationSelector}>
            {[30, 60, 90, 120].map(duration => (
              <TouchableOpacity
                key={duration}
                style={[
                  styles.durationButton,
                  visit.duration === duration && styles.durationButtonActive,
                ]}
                onPress={() => setVisit(prev => ({ ...prev, duration }))}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.durationText,
                  visit.duration === duration && styles.durationTextActive,
                ]}>
                  {duration}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.priorityContainer}>
          <Text style={styles.label}>Priority</Text>
          <View style={styles.prioritySelector}>
            {PRIORITY_CONFIGS.map(priority => (
              <TouchableOpacity
                key={priority.value}
                style={[
                  styles.priorityButton,
                  visit.priority === priority.value && styles.priorityButtonActive,
                  { borderColor: visit.priority === priority.value ? priority.color : '#E0E0E0' }
                ]}
                onPress={() => setVisit(prev => ({ ...prev, priority: priority.value as VisitPriority }))}
                activeOpacity={0.7}
              >
                <View style={[styles.priorityDot, { backgroundColor: priority.color }]} />
                <Text style={[
                  styles.priorityText,
                  visit.priority === priority.value && styles.priorityTextActive
                ]}>
                  {priority.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.typeContainer}>
          <Text style={styles.label}>Visit Type *</Text>
          <View style={styles.typeGrid}>
            {VISIT_TYPES.map(type => (
              <TouchableOpacity
                key={type.value}
                style={[
                  styles.typeButton,
                  visit.type === type.value && styles.typeButtonActive,
                  { backgroundColor: visit.type === type.value ? type.color : type.bgColor }
                ]}
                onPress={() => setVisit(prev => ({ ...prev, type: type.value }))}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons 
                  name={type.icon} 
                  size={20} 
                  color={visit.type === type.value ? '#FFFFFF' : type.color} 
                />
                <Text style={[
                  styles.typeText,
                  visit.type === type.value && styles.typeTextActive
                ]}>
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <FormField
          label="Notes (Optional)"
          value={visit.notes}
          onChangeText={notes => setVisit(prev => ({ ...prev, notes }))}
          multiline
          numberOfLines={4}
          placeholder="Add any additional notes about this visit..."
          style={styles.notesInput}
        />

        <TouchableOpacity
          style={[styles.submitButton, (submitting || !visit.farmerName) && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={submitting || !visit.farmerName}
          activeOpacity={0.7}
        >
          {submitting ? (
            <View style={styles.submitLoading}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.submitButtonText}>Scheduling...</Text>
            </View>
          ) : (
            <>
              <MaterialCommunityIcons name="calendar-plus" size={20} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>Schedule Visit</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderVisitList = () => (
    <FlatList
      data={visits}
      renderItem={renderVisitItem}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.visitList}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadVisits()}
          colors={['#2E7D32']}
          tintColor="#2E7D32"
        />
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="calendar-blank" size={64} color="#CCC" />
          <Text style={styles.emptyTitle}>No Visits Scheduled</Text>
          <Text style={styles.emptySubtitle}>
            Schedule your first visit by switching to the Schedule tab
          </Text>
        </View>
      }
    />
  );

  if (isLoadingVisits && visits.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading visits...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <View style={styles.headerContainer}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Schedule Visit</Text>
          <Text style={styles.headerSubtitle}>
            {activeTab === 'schedule' ? 'Schedule a visit with a farmer' : `${visits.length} visits scheduled`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.headerAction}
          onPress={() => setActiveTab(activeTab === 'schedule' ? 'list' : 'schedule')}
        >
          <MaterialCommunityIcons 
            name={activeTab === 'schedule' ? 'format-list-bulleted' : 'calendar-plus'} 
            size={24} 
            color="#2E7D32" 
          />
        </TouchableOpacity>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'schedule' && styles.tabActive]}
          onPress={() => setActiveTab('schedule')}
        >
          <MaterialCommunityIcons name="calendar-plus" size={18} color={activeTab === 'schedule' ? '#2E7D32' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'schedule' && styles.tabTextActive]}>Schedule</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'list' && styles.tabActive]}
          onPress={() => setActiveTab('list')}
        >
          <MaterialCommunityIcons name="format-list-bulleted" size={18} color={activeTab === 'list' ? '#2E7D32' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'list' && styles.tabTextActive]}>
            Visits ({visits.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'schedule' ? renderScheduleForm() : renderVisitList()}

      {showDatePicker && (
        <DateTimePicker
          value={visit.date}
          mode="date"
          onChange={(event, selectedDate) => {
            setShowDatePicker(false);
            if (selectedDate) {
              const currentTime = new Date(visit.time);
              selectedDate.setHours(currentTime.getHours());
              selectedDate.setMinutes(currentTime.getMinutes());
              setVisit(prev => ({ ...prev, date: selectedDate }));
              setErrors(prev => ({ ...prev, date: '' }));
            }
          }}
          minimumDate={getMinDate()}
        />
      )}

      {showTimePicker && (
        <DateTimePicker
          value={visit.time}
          mode="time"
          onChange={(event, selectedTime) => {
            setShowTimePicker(false);
            if (selectedTime) {
              const currentDate = new Date(visit.date);
              selectedTime.setFullYear(currentDate.getFullYear());
              selectedTime.setMonth(currentDate.getMonth());
              selectedTime.setDate(currentDate.getDate());
              setVisit(prev => ({ ...prev, time: selectedTime }));
              setErrors(prev => ({ ...prev, time: '' }));
            }
          }}
        />
      )}

      <Modal
        visible={showFarmerSearch}
        animationType="slide"
        onRequestClose={() => setShowFarmerSearch(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Farmer</Text>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowFarmerSearch(false)}
            >
              <MaterialCommunityIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearch}>
            <View style={styles.modalSearchBar}>
              <MaterialCommunityIcons name="magnify" size={20} color="#999" />
              <TextInput
                ref={searchInputRef}
                style={styles.modalSearchInput}
                placeholder="Search by name, phone, or location..."
                placeholderTextColor="#999"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <MaterialCommunityIcons name="close-circle" size={18} color="#999" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {loading ? (
            <View style={styles.modalLoading}>
              <ActivityIndicator size="large" color="#2E7D32" />
              <Text style={styles.modalLoadingText}>Loading farmers...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredFarmers}
              renderItem={renderFarmerItem}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.modalList}
              ListEmptyComponent={
                <View style={styles.modalEmpty}>
                  <MaterialCommunityIcons name="account-off" size={48} color="#CCC" />
                  <Text style={styles.modalEmptyText}>
                    {searchQuery ? 'No farmers found' : 'No farmers available'}
                  </Text>
                  {searchQuery && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Text style={styles.modalEmptyAction}>Clear search</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
          )}
        </View>
      </Modal>

      {renderStatusModal()}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  headerContainer: {
    flexDirection: 'row',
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
  headerContent: {
    flex: 1,
  },
  headerRight: {
    width: 40,
  },
  headerAction: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#F5F5F5',
    gap: 6,
  },
  tabActive: {
    backgroundColor: '#E8F5E9',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#2E7D32',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  farmerField: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  farmerSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  fieldError: {
    borderColor: '#D32F2F',
  },
  errorText: {
    fontSize: 12,
    color: '#D32F2F',
    marginTop: 4,
  },
  selectedFarmer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  selectedFarmerName: {
    fontSize: 16,
    color: '#1A1A1A',
    marginLeft: 8,
    flex: 1,
  },
  clearFarmer: {
    padding: 4,
  },
  farmerSelectorPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  farmerSelectorText: {
    fontSize: 16,
    color: '#999',
    marginLeft: 8,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  dateTimeField: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    gap: 10,
  },
  dateTimeText: {
    fontSize: 16,
    color: '#1A1A1A',
    flex: 1,
  },
  durationContainer: {
    marginTop: 16,
  },
  durationSelector: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  durationButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  durationButtonActive: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  durationText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  durationTextActive: {
    color: '#FFFFFF',
  },
  priorityContainer: {
    marginTop: 16,
  },
  prioritySelector: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  priorityButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 6,
  },
  priorityButtonActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  priorityTextActive: {
    color: '#1A1A1A',
  },
  typeContainer: {
    marginTop: 16,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    flex: 1,
    minWidth: '45%',
    justifyContent: 'center',
  },
  typeButtonActive: {
    borderColor: '#2E7D32',
  },
  typeText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  typeTextActive: {
    color: '#FFFFFF',
  },
  notesInput: {
    minHeight: 80,
  },
  submitButton: {
    flexDirection: 'row',
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 24,
    elevation: 3,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#A5D6A7',
    elevation: 0,
    shadowOpacity: 0,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  submitLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  visitList: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
  },
  visitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  visitCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  visitCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  visitTypeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  visitFarmerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  visitFarmerPhone: {
    fontSize: 12,
    color: '#666',
    marginTop: 1,
  },
  visitStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  visitStatusText: {
    fontSize: 11,
    fontWeight: '500',
  },
  visitCardBody: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 10,
  },
  visitDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  visitDetailText: {
    fontSize: 13,
    color: '#666',
  },
  visitCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '500',
  },
  visitTypeBadge: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  visitTypeText: {
    fontSize: 11,
    color: '#666',
  },
  visitNotes: {
    fontSize: 13,
    color: '#666',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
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
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  modalHeader: {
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
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalSearch: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  modalSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1A1A1A',
    padding: 0,
  },
  modalList: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
  },
  farmerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  farmerItemAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  farmerItemInfo: {
    flex: 1,
  },
  farmerItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  farmerItemDetail: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  modalLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalLoadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  modalEmpty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  modalEmptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 8,
  },
  modalEmptyAction: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: width * 0.9,
    maxHeight: '80%',
  },
  statusVisitInfo: {
    backgroundColor: '#F5F7FA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  statusVisitName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  statusVisitDetail: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  statusOptions: {
    gap: 8,
  },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  statusOptionActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  statusOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statusOptionContent: {
    flex: 1,
  },
  statusOptionLabel: {
    fontSize: 15,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  deleteVisitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    gap: 8,
  },
  deleteVisitText: {
    fontSize: 15,
    color: '#D32F2F',
    fontWeight: '500',
  },
});