import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Modal,
  FlatList,
  TextInput,
} from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FarmerService } from '../../services/FarmerService';
import { api } from '../../services/api';
import { showToast } from '../../utils/toast';
import { FarmerProfile, FarmType } from '../../types/FarmerTypes';
import PhotoCapture from '../../components/farmers/PhotoCapture';
import LocationPicker from '../../components/farmers/LocationPicker';
import { FormField } from '../../components/common/FormField';
import { useFocusEffect } from '@react-navigation/native';
import { states, getLGAs } from '../../data/nigeria';

const { width, height } = Dimensions.get('window');

type FormStep = 'biodata' | 'farm' | 'photos' | 'review';

interface StepConfig {
  id: FormStep;
  title: string;
  icon: string;
  description: string;
}

const STEPS: StepConfig[] = [
  { id: 'biodata', title: 'Personal Info', icon: 'account', description: 'Enter farmer details' },
  { id: 'farm', title: 'Farm Details', icon: 'tractor', description: 'Farm information' },
  { id: 'photos', title: 'Photos', icon: 'camera', description: 'Capture documentation' },
  { id: 'review', title: 'Review', icon: 'clipboard-check', description: 'Confirm details' },
];

const GENDER_OPTIONS = [
  { label: 'Male', value: 'male', icon: 'gender-male' },
  { label: 'Female', value: 'female', icon: 'gender-female' },
  { label: 'Other', value: 'other', icon: 'account' },
];

export default function AddFarmerScreen({ navigation, route }: any) {
  const editMode = route?.params?.mode === 'edit';
  const initialFarmerId = route?.params?.farmerId ?? null;
  const incomingFarmerData = route?.params?.farmerData ?? null;
  const returnSource = route?.params?.source ?? null;

  const [currentStep, setCurrentStep] = useState<FormStep>('biodata');
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [farmerId, setFarmerId] = useState<string | null>(initialFarmerId);
  const [showStatePicker, setShowStatePicker] = useState(false);
  const [showLGAPicker, setShowLGAPicker] = useState(false);
  const [availableLGAs, setAvailableLGAs] = useState<string[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);

  const [farmer, setFarmer] = useState<Partial<FarmerProfile>>({
    biodata: { 
      name: '', 
      age: 0, 
      gender: 'male', 
      phone: '',
      email: '',
      address: '',
      state: '',
      lga: '',
      town: '',
    },
    farm: { 
      type: 'mixed', 
      size: 0, 
      sizeUnit: 'hectares', 
      coordinates: null,
      location: '',
    },
    photos: {},
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    },
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Initialize edit form when route params change
  useEffect(() => {
    const loadFarmerData = async () => {
      if (!editMode) return;

      if (incomingFarmerData) {
        setFarmer(prev => ({
          ...prev,
          ...(incomingFarmerData as Partial<FarmerProfile>),
        }));
        return;
      }

      if (initialFarmerId) {
        setLoading(true);
        try {
          const record = await api.getFarmerById(initialFarmerId);
          setFarmer(prev => ({
            ...prev,
            ...(record as Partial<FarmerProfile>),
          }));
        } catch (error) {
          console.error('Failed to load farmer for edit:', error);
          showToast.error('Could not load farmer details for editing');
        } finally {
          setLoading(false);
        }
      }
    };

    loadFarmerData();
  }, [editMode, incomingFarmerData, initialFarmerId]);

  // Update LGAs when state changes
  useEffect(() => {
    if (farmer.biodata?.state) {
      const lgas = getLGAs(farmer.biodata.state);
      setAvailableLGAs(lgas);
      // Clear LGA if current LGA is not in the new state
      if (farmer.biodata?.lga && !lgas.includes(farmer.biodata.lga)) {
        handleFieldChange('biodata', 'lga', '');
      }
    } else {
      setAvailableLGAs([]);
    }
  }, [farmer.biodata?.state]);

  const validateField = useCallback((field: string, value: any): string | undefined => {
    switch (field) {
      case 'name':
        if (!value?.trim()) return 'Name is required';
        if (value.trim().length < 2) return 'Name must be at least 2 characters';
        if (value.trim().length > 100) return 'Name must be less than 100 characters';
        return undefined;
      
      case 'phone':
        if (!value?.trim()) return 'Phone number is required';
        const phoneRegex = /^[0-9+\-\s()]{10,15}$/;
        if (!phoneRegex.test(value.trim())) return 'Invalid phone number format';
        return undefined;
      
      case 'email':
        if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return 'Invalid email format';
        }
        return undefined;
      
      case 'age':
        if (value && (isNaN(value) || value < 0 || value > 150)) {
          return 'Please enter a valid age (0-150)';
        }
        return undefined;
      
      case 'farmSize':
        if (value && (isNaN(value) || value < 0)) {
          return 'Farm size must be a positive number';
        }
        if (value && value > 10000) {
          return 'Farm size seems too large';
        }
        return undefined;

      case 'state':
        if (!value?.trim()) return 'Please select a state';
        return undefined;

      case 'lga':
        if (!value?.trim()) return 'Please select an LGA';
        return undefined;
      
      default:
        return undefined;
    }
  }, []);

  const validateStep = useCallback((step: FormStep): boolean => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    switch (step) {
      case 'biodata':
        ['name', 'phone', 'state', 'lga'].forEach(field => {
          const error = validateField(field, farmer.biodata?.[field as keyof typeof farmer.biodata]);
          if (error) {
            newErrors[field] = error;
            isValid = false;
          }
        });
        if (farmer.biodata?.email) {
          const emailError = validateField('email', farmer.biodata.email);
          if (emailError) {
            newErrors.email = emailError;
            isValid = false;
          }
        }
        break;
      
      case 'farm':
        if (!farmer.farm?.coordinates) {
          newErrors.location = 'Please capture farm location';
          isValid = false;
        }
        break;
      
      case 'photos':
        if (!farmer.photos?.farmer) {
          newErrors.photos = 'Please take a farmer photo';
          isValid = false;
        }
        break;
      
      default:
        break;
    }

    setErrors(newErrors);
    return isValid;
  }, [farmer, validateField]);

  const handleFieldChange = useCallback((section: string, field: string, value: any) => {
    setFarmer(prev => ({
      ...prev,
      [section]: {
        ...prev[section as keyof typeof prev],
        [field]: value,
      },
    }));
    setTouched(prev => ({ ...prev, [`${section}.${field}`]: true }));
    
    const error = validateField(field, value);
    setErrors(prev => ({ ...prev, [field]: error || '' }));
  }, [validateField]);

  const captureLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied', 
          'Location permission is required to capture farm location. Please enable it in settings.'
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      
      handleFieldChange('farm', 'coordinates', {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
      });
      
      showToast.success('Location captured successfully');
    } catch (error) {
      console.error('Location error:', error);
      Alert.alert('Error', 'Failed to get location. Please try again.');
    }
  };

  const handlePhotoCapture = useCallback((type: string, uri: string) => {
    setFarmer(prev => ({
      ...prev,
      photos: {
        ...prev.photos,
        [type]: type === 'farm' 
          ? [...(prev.photos?.[type] || []), uri]
          : uri,
      },
    }));
    
    // Clear photo error if it exists
    if (type === 'farmer') {
      setErrors(prev => ({ ...prev, photos: '' }));
    }
  }, []);

  const handlePhotoRemove = useCallback((type: string, index?: number) => {
    setFarmer(prev => {
      const photos = { ...prev.photos };
      if (type === 'farm' && index !== undefined) {
        const farmPhotos = [...(photos.farm || [])];
        farmPhotos.splice(index, 1);
        photos.farm = farmPhotos;
      } else {
        delete photos[type as keyof typeof photos];
      }
      return { ...prev, photos };
    });
  }, []);

  const validateForm = useCallback((): boolean => {
    const allErrors: Record<string, string> = {};
    let isValid = true;

    // Validate all required fields
    if (!farmer.biodata?.name?.trim()) {
      allErrors.name = 'Name is required';
      isValid = false;
    }
    if (!farmer.biodata?.phone?.trim()) {
      allErrors.phone = 'Phone number is required';
      isValid = false;
    }
    if (!farmer.biodata?.state?.trim()) {
      allErrors.state = 'State is required';
      isValid = false;
    }
    if (!farmer.biodata?.lga?.trim()) {
      allErrors.lga = 'LGA is required';
      isValid = false;
    }
    if (!farmer.farm?.coordinates) {
      allErrors.location = 'Please capture farm location';
      isValid = false;
    }
    if (!farmer.photos?.farmer) {
      allErrors.photos = 'Please take a farmer photo';
      isValid = false;
    }

    setErrors(allErrors);
    
    if (!isValid) {
      showToast.error('Please fill in all required fields');
    }
    
    return isValid;
  }, [farmer]);

  const handleUpdate = async () => {
    if (!farmerId) {
      showToast.error('Farmer ID not available for update');
      return;
    }

    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const farmerData = {
        ...farmer,
        meta: {
          ...farmer.meta,
          updatedAt: new Date().toISOString(),
        },
      };

      await api.updateFarmer(farmerId, farmerData);
      showToast.success('Farmer updated successfully');
      if (returnSource === 'FarmerDetails') {
        navigation.goBack();
      } else {
        navigation.navigate('FarmerDetails', { farmerId });
      }
    } catch (error: any) {
      console.error('Update error:', error);
      showToast.error(error.message || 'Failed to update farmer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (editMode) {
      await handleUpdate();
      return;
    }

    if (!validateForm()) return;
    
    try {
      setIsSubmitting(true);
      
      const farmerData = {
        ...farmer,
        meta: {
          ...farmer.meta,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          syncStatus: 'pending',
        },
      };

      const id = await FarmerService.registerFarmer(farmerData as any);
      setFarmerId(id);
      setShowSuccessModal(true);
      
      showToast.success('Farmer registered successfully');
    } catch (error: any) {
      console.error('Submit error:', error);
      showToast.error(error.message || 'Failed to register farmer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = useCallback(() => {
    const currentIndex = STEPS.findIndex(s => s.id === currentStep);
    
    // Validate current step before proceeding
    if (!validateStep(currentStep)) {
      // Scroll to top to show errors
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    
    if (currentIndex < STEPS.length - 1) {
      setCurrentStep(STEPS[currentIndex + 1].id);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [currentStep, validateStep]);

  const handleBack = useCallback(() => {
    const currentIndex = STEPS.findIndex(s => s.id === currentStep);
    if (currentIndex > 0) {
      setCurrentStep(STEPS[currentIndex - 1].id);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [currentStep]);

  const renderPickerModal = (
    visible: boolean,
    onClose: () => void,
    data: string[],
    onSelect: (value: string) => void,
    title: string,
    searchPlaceholder: string
  ) => {
    const [searchQuery, setSearchQuery] = useState('');
    const filteredData = data.filter(item => 
      item.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.pickerModalOverlay}>
          <View style={styles.pickerModalContent}>
            <View style={styles.pickerModalHeader}>
              <Text style={styles.pickerModalTitle}>{title}</Text>
              <TouchableOpacity onPress={onClose}>
                <MaterialCommunityIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.pickerSearchBar}>
              <MaterialCommunityIcons name="magnify" size={20} color="#999" />
              <TextInput
                style={styles.pickerSearchInput}
                placeholder={searchPlaceholder}
                placeholderTextColor="#999"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            <FlatList
              data={filteredData}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                >
                  <Text style={styles.pickerItemText}>{item}</Text>
                </TouchableOpacity>
              )}
              showsVerticalScrollIndicator={false}
              style={styles.pickerList}
            />
          </View>
        </View>
      </Modal>
    );
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicatorContainer}>
      {STEPS.map((step, index) => {
        const isActive = currentStep === step.id;
        const isCompleted = STEPS.findIndex(s => s.id === currentStep) > index;
        
        return (
          <TouchableOpacity
            key={step.id}
            style={styles.stepItem}
            onPress={() => {
              if (index <= STEPS.findIndex(s => s.id === currentStep)) {
                setCurrentStep(step.id);
              }
            }}
            disabled={index > STEPS.findIndex(s => s.id === currentStep)}
          >
            <View style={[
              styles.stepDot,
              isActive && styles.stepDotActive,
              isCompleted && styles.stepDotCompleted,
            ]}>
              {isCompleted ? (
                <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
              ) : (
                <Text style={[
                  styles.stepNumber,
                  isActive && styles.stepNumberActive,
                ]}>
                  {index + 1}
                </Text>
              )}
            </View>
            <Text style={[
              styles.stepLabel,
              isActive && styles.stepLabelActive,
            ]}>
              {step.title}
            </Text>
            {index < STEPS.length - 1 && (
              <View style={[
                styles.stepLine,
                isCompleted && styles.stepLineCompleted,
              ]} />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderBiodataForm = () => (
    <View style={styles.formSection}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="account-details" size={24} color="#2E7D32" />
        <Text style={styles.sectionTitle}>Personal Information</Text>
      </View>
      
      <FormField
        label="Full Name *"
        name="name"
        value={farmer.biodata?.name || ''}
        onChangeText={(text) => handleFieldChange('biodata', 'name', text)}
        error={errors.name}
        required
      />
      
      <FormField
        label="Phone Number *"
        name="phone"
        value={farmer.biodata?.phone || ''}
        keyboardType="phone-pad"
        onChangeText={(text) => handleFieldChange('biodata', 'phone', text)}
        error={errors.phone}
        required
      />

      <FormField
        label="Email (Optional)"
        name="email"
        value={farmer.biodata?.email || ''}
        keyboardType="email-address"
        autoCapitalize="none"
        onChangeText={(text) => handleFieldChange('biodata', 'email', text)}
        error={errors.email}
      />

      <FormField
        label="Age"
        name="age"
        value={farmer.biodata?.age?.toString() || ''}
        keyboardType="numeric"
        onChangeText={(text) => handleFieldChange('biodata', 'age', parseInt(text) || 0)}
        error={errors.age}
      />

      <View style={styles.genderContainer}>
        <Text style={styles.label}>Gender</Text>
        <View style={styles.genderOptions}>
          {GENDER_OPTIONS.map(gender => (
            <TouchableOpacity
              key={gender.value}
              style={[
                styles.genderButton,
                farmer.biodata?.gender === gender.value && styles.genderButtonActive,
              ]}
              onPress={() => handleFieldChange('biodata', 'gender', gender.value)}
            >
              <MaterialCommunityIcons 
                name={gender.icon}
                size={20} 
                color={farmer.biodata?.gender === gender.value ? '#FFFFFF' : '#666'} 
              />
              <Text style={[
                styles.genderText,
                farmer.biodata?.gender === gender.value && styles.genderTextActive,
              ]}>
                {gender.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FormField
        label="Home Address"
        name="address"
        value={farmer.biodata?.address || ''}
        multiline
        numberOfLines={2}
        onChangeText={(text) => handleFieldChange('biodata', 'address', text)}
      />

      <View style={styles.rowFields}>
        <View style={styles.halfField}>
          <TouchableOpacity
            style={styles.pickerField}
            onPress={() => setShowStatePicker(true)}
          >
            <Text style={styles.pickerLabel}>State *</Text>
            <View style={styles.pickerFieldContainer}>
              <Text style={[
                styles.pickerFieldText,
                !farmer.biodata?.state && styles.pickerFieldPlaceholder
              ]}>
                {farmer.biodata?.state || 'Select State'}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={24} color="#666" />
            </View>
            {errors.state && <Text style={styles.errorText}>{errors.state}</Text>}
          </TouchableOpacity>
        </View>
        <View style={styles.halfField}>
          <TouchableOpacity
            style={styles.pickerField}
            onPress={() => {
              if (farmer.biodata?.state) {
                setShowLGAPicker(true);
              } else {
                showToast.warning('Please select a state first');
              }
            }}
          >
            <Text style={styles.pickerLabel}>LGA *</Text>
            <View style={styles.pickerFieldContainer}>
              <Text style={[
                styles.pickerFieldText,
                !farmer.biodata?.lga && styles.pickerFieldPlaceholder
              ]}>
                {farmer.biodata?.lga || 'Select LGA'}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={24} color="#666" />
            </View>
            {errors.lga && <Text style={styles.errorText}>{errors.lga}</Text>}
          </TouchableOpacity>
        </View>
      </View>

      <FormField
        label="Town/Village"
        name="town"
        value={farmer.biodata?.town || ''}
        onChangeText={(text) => handleFieldChange('biodata', 'town', text)}
      />
    </View>
  );

  const renderFarmDetails = () => (
    <View style={styles.formSection}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="tractor" size={24} color="#2E7D32" />
        <Text style={styles.sectionTitle}>Farm Details</Text>
      </View>

      <View style={styles.farmTypeContainer}>
        <Text style={styles.label}>Farm Type</Text>
        <View style={styles.farmTypeGrid}>
          {(['crop', 'livestock', 'mixed', 'poultry'] as FarmType[]).map(type => (
            <TouchableOpacity
              key={type}
              style={[
                styles.farmTypeButton,
                farmer.farm?.type === type && styles.farmTypeButtonActive,
              ]}
              onPress={() => handleFieldChange('farm', 'type', type)}
            >
              <MaterialCommunityIcons 
                name={type === 'crop' ? 'sprout' : type === 'livestock' ? 'cow' : type === 'poultry' ? 'duck' : 'farm'}
                size={24}
                color={farmer.farm?.type === type ? '#2E7D32' : '#666'}
              />
              <Text style={[
                styles.farmTypeText,
                farmer.farm?.type === type && styles.farmTypeTextActive,
              ]}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FormField
        label="Farm Size (hectares)"
        name="farmSize"
        value={farmer.farm?.size?.toString() || ''}
        keyboardType="numeric"
        onChangeText={(text) => handleFieldChange('farm', 'size', parseFloat(text) || 0)}
        error={errors.farmSize}
      />

      <View style={styles.locationContainer}>
        <Text style={styles.label}>Farm Location *</Text>
        <View style={styles.locationContent}>
          {farmer.farm?.coordinates ? (
            <View style={styles.locationInfo}>
              <MaterialCommunityIcons name="map-marker-check" size={24} color="#2E7D32" />
              <Text style={styles.locationText}>
                {farmer.farm.coordinates.latitude.toFixed(6)}° N, {'\n'}
                {farmer.farm.coordinates.longitude.toFixed(6)}° E
              </Text>
              <TouchableOpacity
                style={styles.removeLocationButton}
                onPress={() => handleFieldChange('farm', 'coordinates', null)}
              >
                <MaterialCommunityIcons name="close-circle" size={20} color="#D32F2F" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.captureLocationButton}
              onPress={captureLocation}
            >
              <MaterialCommunityIcons name="crosshairs-gps" size={24} color="#2E7D32" />
              <Text style={styles.captureLocationText}>Capture Location</Text>
            </TouchableOpacity>
          )}
          {errors.location && (
            <Text style={styles.errorText}>{errors.location}</Text>
          )}
        </View>
      </View>
    </View>
  );

  const renderPhotosStep = () => (
    <View style={styles.formSection}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="camera" size={24} color="#2E7D32" />
        <Text style={styles.sectionTitle}>Photos & Documentation</Text>
      </View>
      
      <PhotoCapture
        photos={farmer.photos || {}}
        onPhotoCapture={handlePhotoCapture}
        onPhotoRemove={handlePhotoRemove}
      />
      
      {errors.photos && (
        <Text style={styles.errorText}>{errors.photos}</Text>
      )}
    </View>
  );

  const renderReviewStep = () => (
    <View style={styles.reviewContainer}>
      <View style={styles.reviewHeader}>
        <MaterialCommunityIcons name="clipboard-check" size={32} color="#2E7D32" />
        <Text style={styles.reviewTitle}>Review Information</Text>
        <Text style={styles.reviewSubtitle}>
          Please verify all information before submitting
        </Text>
      </View>

      {farmer.photos?.farmer && (
        <View style={styles.reviewPhotoContainer}>
          <Image 
            source={{ uri: farmer.photos.farmer }}
            style={styles.reviewPhoto}
          />
        </View>
      )}
      
      <View style={styles.reviewCard}>
        <View style={styles.reviewCardHeader}>
          <MaterialCommunityIcons name="account" size={20} color="#2E7D32" />
          <Text style={styles.reviewCardTitle}>Personal Information</Text>
        </View>
        {Object.entries(farmer.biodata || {}).map(([key, value]) => {
          if (value && typeof value === 'string' && key !== 'gender') {
            const label = key === 'lga' ? 'LGA' : key.charAt(0).toUpperCase() + key.slice(1);
            return (
              <View key={key} style={styles.reviewItem}>
                <Text style={styles.reviewItemLabel}>{label}:</Text>
                <Text style={styles.reviewItemValue}>{value}</Text>
              </View>
            );
          }
          if (key === 'gender' && value) {
            const genderLabel = GENDER_OPTIONS.find(g => g.value === value)?.label || value;
            return (
              <View key={key} style={styles.reviewItem}>
                <Text style={styles.reviewItemLabel}>Gender:</Text>
                <Text style={styles.reviewItemValue}>{genderLabel}</Text>
              </View>
            );
          }
          return null;
        })}
      </View>

      <View style={styles.reviewCard}>
        <View style={styles.reviewCardHeader}>
          <MaterialCommunityIcons name="tractor" size={20} color="#2E7D32" />
          <Text style={styles.reviewCardTitle}>Farm Details</Text>
        </View>
        <View style={styles.reviewItem}>
          <Text style={styles.reviewItemLabel}>Type:</Text>
          <Text style={styles.reviewItemValue}>
            {farmer.farm?.type ? farmer.farm.type.charAt(0).toUpperCase() + farmer.farm.type.slice(1) : 'N/A'}
          </Text>
        </View>
        <View style={styles.reviewItem}>
          <Text style={styles.reviewItemLabel}>Size:</Text>
          <Text style={styles.reviewItemValue}>
            {farmer.farm?.size || 0} {farmer.farm?.sizeUnit || 'hectares'}
          </Text>
        </View>
        {farmer.farm?.coordinates && (
          <View style={styles.reviewItem}>
            <Text style={styles.reviewItemLabel}>Location:</Text>
            <Text style={styles.reviewItemValue}>
              {farmer.farm.coordinates.latitude.toFixed(6)}°, {'\n'}
              {farmer.farm.coordinates.longitude.toFixed(6)}°
            </Text>
          </View>
        )}
      </View>

      <View style={styles.reviewCard}>
        <View style={styles.reviewCardHeader}>
          <MaterialCommunityIcons name="image" size={20} color="#2E7D32" />
          <Text style={styles.reviewCardTitle}>Photos</Text>
        </View>
        <View style={styles.reviewItem}>
          <Text style={styles.reviewItemLabel}>Farmer Photo:</Text>
          <Text style={[
            styles.reviewItemValue,
            farmer.photos?.farmer ? styles.successText : styles.errorText,
          ]}>
            {farmer.photos?.farmer ? '✓ Uploaded' : '✗ Missing'}
          </Text>
        </View>
        <View style={styles.reviewItem}>
          <Text style={styles.reviewItemLabel}>Farm Photos:</Text>
          <Text style={styles.reviewItemValue}>
            {farmer.photos?.farm?.length || 0} uploaded
          </Text>
        </View>
        <View style={styles.reviewItem}>
          <Text style={styles.reviewItemLabel}>ID Proof:</Text>
          <Text style={[
            styles.reviewItemValue,
            farmer.photos?.idProof ? styles.successText : styles.warningText,
          ]}>
            {farmer.photos?.idProof ? '✓ Uploaded' : '⚠ Optional'}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.submitButton, (isSubmitting || loading) && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={isSubmitting || loading}
      >
        {isSubmitting ? (
          <View style={styles.submitLoading}>
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={styles.submitButtonText}>Submitting...</Text>
          </View>
        ) : (
          <>
            <MaterialCommunityIcons name="check-circle" size={24} color="#FFFFFF" />
            <Text style={styles.submitButtonText}>
              {editMode ? 'Update Farmer' : 'Submit Registration'}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderStepIndicator()}

        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>
            {STEPS.find(s => s.id === currentStep)?.title}
          </Text>
          <Text style={styles.stepDescription}>
            {STEPS.find(s => s.id === currentStep)?.description}
          </Text>

          {currentStep === 'biodata' && renderBiodataForm()}
          {currentStep === 'farm' && renderFarmDetails()}
          {currentStep === 'photos' && renderPhotosStep()}
          {currentStep === 'review' && renderReviewStep()}
        </View>

        {currentStep !== 'review' && (
          <View style={styles.navigationContainer}>
            {currentStep !== 'biodata' && (
              <TouchableOpacity
                style={[styles.navButton, styles.backButton]}
                onPress={handleBack}
              >
                <MaterialCommunityIcons name="arrow-left" size={20} color="#2E7D32" />
                <Text style={styles.backButtonText}>Back</Text>
              </TouchableOpacity>
            )}
            
            <TouchableOpacity
              style={[styles.navButton, styles.nextButton]}
              onPress={handleNext}
            >
              <Text style={styles.nextButtonText}>Next</Text>
              <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* State Picker Modal */}
      {renderPickerModal(
        showStatePicker,
        () => setShowStatePicker(false),
        states,
        (value) => handleFieldChange('biodata', 'state', value),
        'Select State',
        'Search for a state...'
      )}

      {/* LGA Picker Modal */}
      {renderPickerModal(
        showLGAPicker,
        () => setShowLGAPicker(false),
        availableLGAs,
        (value) => handleFieldChange('biodata', 'lga', value),
        'Select LGA',
        'Search for an LGA...'
      )}

      {/* Success Modal */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSuccessModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="check-circle" size={64} color="#4CAF50" />
            </View>
            <Text style={styles.modalTitle}>Registration Successful!</Text>
            <Text style={styles.modalMessage}>
              Farmer has been registered successfully.
            </Text>
            {farmerId && (
              <Text style={styles.modalId}>ID: {farmerId}</Text>
            )}
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => {
                setShowSuccessModal(false);
                navigation.goBack();
              }}
            >
              <Text style={styles.modalButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  stepIndicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E8E8E8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotActive: {
    backgroundColor: '#2E7D32',
  },
  stepDotCompleted: {
    backgroundColor: '#4CAF50',
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  stepNumberActive: {
    color: '#FFFFFF',
  },
  stepLabel: {
    fontSize: 10,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
  stepLabelActive: {
    color: '#2E7D32',
    fontWeight: '600',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E8E8E8',
    marginHorizontal: 8,
  },
  stepLineCompleted: {
    backgroundColor: '#4CAF50',
  },
  stepContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  formSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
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
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
    marginLeft: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  genderContainer: {
    marginBottom: 16,
  },
  genderOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  genderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F0F0F0',
    gap: 6,
  },
  genderButtonActive: {
    backgroundColor: '#2E7D32',
  },
  genderText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  genderTextActive: {
    color: '#FFFFFF',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  pickerField: {
    marginBottom: 12,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  pickerFieldContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  pickerFieldText: {
    fontSize: 16,
    color: '#1A1A1A',
  },
  pickerFieldPlaceholder: {
    color: '#999',
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
    maxHeight: height * 0.7,
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  pickerModalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  pickerSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  pickerSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1A1A1A',
    padding: 0,
  },
  pickerList: {
    maxHeight: height * 0.5,
  },
  pickerItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  pickerItemText: {
    fontSize: 16,
    color: '#1A1A1A',
  },
  farmTypeContainer: {
    marginBottom: 16,
  },
  farmTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  farmTypeButton: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 4,
  },
  farmTypeButtonActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  farmTypeText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  farmTypeTextActive: {
    color: '#2E7D32',
  },
  locationContainer: {
    marginTop: 8,
  },
  locationContent: {
    marginTop: 4,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    gap: 12,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  removeLocationButton: {
    padding: 4,
  },
  captureLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  captureLocationText: {
    fontSize: 16,
    color: '#2E7D32',
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    color: '#D32F2F',
    marginTop: 4,
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 8,
    gap: 12,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    flex: 1,
    gap: 8,
  },
  backButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  backButtonText: {
    fontSize: 16,
    color: '#2E7D32',
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: '#2E7D32',
  },
  nextButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  reviewContainer: {
    paddingBottom: 16,
  },
  reviewHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  reviewTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 8,
  },
  reviewSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  reviewPhotoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  reviewPhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#2E7D32',
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  reviewCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 8,
  },
  reviewCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
  },
  reviewItem: {
    flexDirection: 'row',
    paddingVertical: 4,
    alignItems: 'flex-start',
  },
  reviewItemLabel: {
    fontSize: 14,
    color: '#666',
    width: 80,
    fontWeight: '500',
  },
  reviewItemValue: {
    flex: 1,
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  successText: {
    color: '#4CAF50',
  },
  warningText: {
    color: '#FF9800',
  },
  submitButton: {
    flexDirection: 'row',
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    width: width * 0.85,
    alignItems: 'center',
  },
  modalIconContainer: {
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
    marginBottom: 8,
  },
  modalId: {
    fontSize: 12,
    color: '#999',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 12,
    paddingHorizontal: 48,
    borderRadius: 10,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});