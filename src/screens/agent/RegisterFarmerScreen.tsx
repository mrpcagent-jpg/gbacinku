import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import { Input } from '../../components/common/Input';
import { FarmerService } from '../../services/FarmerService';
import { useAuth } from '../../hooks/useAuth';
import { showToast } from '../../utils/toast';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

const { width } = Dimensions.get('window');

const initialFormState = {
  fullName: '',
  phoneNumber: '',
  location: '',
  crops: '',
  farmType: 'mixed',
  farmSize: '',
  address: '',
  email: '',
  notes: '',
};

type FormErrors = {
  [K in keyof typeof initialFormState]?: string;
};

export const RegisterFarmerScreen = ({ navigation }: any) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState(initialFormState);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const scrollViewRef = useRef<ScrollView>(null);

  // Reset form when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      return () => {
        // Optional: Reset form when navigating away
        // setFormData(initialFormState);
        // setErrors({});
        // setTouched({});
      };
    }, [])
  );

  const validateField = useCallback((name: string, value: string): string | undefined => {
    switch (name) {
      case 'fullName':
        if (!value.trim()) return 'Full name is required';
        if (value.trim().length < 2) return 'Name must be at least 2 characters';
        return undefined;
      
      case 'phoneNumber':
        if (!value.trim()) return 'Phone number is required';
        const phoneRegex = /^[0-9+\-\s()]{10,15}$/;
        if (!phoneRegex.test(value.trim())) return 'Invalid phone number format';
        return undefined;
      
      case 'location':
        if (!value.trim()) return 'Location is required';
        return undefined;
      
      case 'email':
        if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return 'Invalid email format';
        }
        return undefined;
      
      case 'farmSize':
        if (value && isNaN(Number(value))) return 'Farm size must be a number';
        return undefined;
      
      default:
        return undefined;
    }
  }, []);

  const validateForm = useCallback((): boolean => {
    const newErrors: FormErrors = {};
    let isValid = true;

    // Required fields
    ['fullName', 'phoneNumber', 'location'].forEach(field => {
      const error = validateField(field, formData[field as keyof typeof formData]);
      if (error) {
        newErrors[field as keyof FormErrors] = error;
        isValid = false;
      }
    });

    // Optional fields with validation
    if (formData.email) {
      const emailError = validateField('email', formData.email);
      if (emailError) {
        newErrors.email = emailError;
        isValid = false;
      }
    }

    if (formData.farmSize) {
      const sizeError = validateField('farmSize', formData.farmSize);
      if (sizeError) {
        newErrors.farmSize = sizeError;
        isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  }, [formData, validateField]);

  const handleFieldChange = useCallback((field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setTouched(prev => ({ ...prev, [field]: true }));
    
    // Validate on change
    const error = validateField(field, value);
    setErrors(prev => ({ ...prev, [field]: error }));
  }, [validateField]);

  const handleFieldBlur = useCallback((field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const error = validateField(field, formData[field as keyof typeof formData]);
    setErrors(prev => ({ ...prev, [field]: error }));
  }, [formData, validateField]);

  const handleSubmit = useCallback(async () => {
    // Validate all fields
    if (!validateForm()) {
      // Scroll to first error
      const firstErrorField = Object.keys(errors)[0];
      if (firstErrorField) {
        // You could scroll to the field here
        showToast.error('Please fix all errors before submitting');
      }
      return;
    }

    const payload = {
      biodata: {
        name: formData.fullName.trim(),
        phone: formData.phoneNumber.trim(),
        email: formData.email.trim() || undefined,
        address: formData.address.trim() || undefined,
        location: formData.location.trim(),
      },
      farm: {
        type: formData.farmType || 'mixed',
        size: formData.farmSize ? parseFloat(formData.farmSize) : 0,
        sizeUnit: 'hectares',
        location: formData.location.trim(),
      },
      photos: {},
      meta: {
        notes: formData.notes.trim() || undefined,
        registeredBy: user?.uid || 'unknown',
        registeredAt: new Date().toISOString(),
      },
      crops: formData.crops ? formData.crops.split(',').map(s => s.trim()).filter(Boolean) : [],
    };

    try {
      setLoading(true);
      const id = await FarmerService.registerFarmer(payload as any);
      
      setLoading(false);
      setFormData(initialFormState);
      setErrors({});
      setTouched({});
      
      showToast.success('Farmer registered successfully');
      
      Alert.alert(
        'Registration Successful',
        `Farmer registered successfully!\nID: ${id}`,
        [
          { 
            text: 'OK', 
            onPress: () => navigation.goBack?.() 
          }
        ]
      );
    } catch (error: any) {
      setLoading(false);
      console.error('Register error:', error);
      
      const errorMessage = error?.message || 'Failed to register farmer';
      showToast.error(errorMessage);
      Alert.alert('Registration Failed', errorMessage);
    }
  }, [formData, validateForm, errors, user, navigation]);

  const renderField = (
    label: string,
    field: keyof typeof formData,
    placeholder: string = '',
    options: any = {}
  ) => {
    const hasError = touched[field] && errors[field];
    const value = formData[field];

    return (
      <View style={styles.fieldContainer}>
        <Input
          label={label}
          placeholder={placeholder}
          value={value}
          onChangeText={(text) => handleFieldChange(field, text)}
          onBlur={() => handleFieldBlur(field)}
          error={hasError ? errors[field] : undefined}
          {...options}
        />
        {touched[field] && !errors[field] && value && (
          <View style={styles.fieldSuccess}>
            <MaterialCommunityIcons name="check-circle" size={16} color="#4CAF50" />
          </View>
        )}
      </View>
    );
  };

  const isFormValid = useCallback(() => {
    return (
      formData.fullName.trim() !== '' &&
      formData.phoneNumber.trim() !== '' &&
      formData.location.trim() !== '' &&
      Object.keys(errors).every(key => !errors[key as keyof FormErrors])
    );
  }, [formData, errors]);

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
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Register New Farmer</Text>
          <Text style={styles.headerSubtitle}>
            Enter the farmer's details to create a new profile
          </Text>
        </View>

        <View style={styles.form}>
          {/* Required Fields */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            <View style={styles.sectionDivider} />
            
            {renderField(
              "Farmer's Full Name",
              'fullName',
              'Enter full name',
              { required: true }
            )}
            
            {renderField(
              'Phone Number',
              'phoneNumber',
              'Enter phone number',
              { 
                keyboardType: 'phone-pad',
                required: true
              }
            )}
            
            {renderField(
              'Email Address',
              'email',
              'Enter email (optional)',
              { 
                keyboardType: 'email-address',
                autoCapitalize: 'none'
              }
            )}
            
            {renderField(
              'Location',
              'location',
              'Enter location',
              { required: true }
            )}
            
            {renderField(
              'Address',
              'address',
              'Enter full address (optional)'
            )}
          </View>

          {/* Farm Details */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Farm Details</Text>
            <View style={styles.sectionDivider} />
            
            <View style={styles.rowContainer}>
              <View style={styles.halfField}>
                <Text style={styles.label}>Farm Type</Text>
                <View style={styles.farmTypeContainer}>
                  {['mixed', 'crop', 'livestock', 'poultry'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.farmTypeButton,
                        formData.farmType === type && styles.farmTypeButtonActive
                      ]}
                      onPress={() => handleFieldChange('farmType', type)}
                    >
                      <Text
                        style={[
                          styles.farmTypeText,
                          formData.farmType === type && styles.farmTypeTextActive
                        ]}
                      >
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.halfField}>
                {renderField(
                  'Farm Size (ha)',
                  'farmSize',
                  'Enter size in hectares',
                  { keyboardType: 'numeric' }
                )}
              </View>
            </View>

            {renderField(
              'Crops',
              'crops',
              'Enter crops (comma separated)'
            )}
          </View>

          {/* Additional Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Additional Notes</Text>
            <View style={styles.sectionDivider} />
            <View style={styles.notesContainer}>
              <Input
                label="Notes"
                placeholder="Enter any additional notes (optional)"
                value={formData.notes}
                onChangeText={(text) => handleFieldChange('notes', text)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.notesInput}
              />
            </View>
          </View>

          {/* Submit Button */}
          <View style={styles.submitContainer}>
            <TouchableOpacity
              style={[
                styles.submitButton,
                (!isFormValid() || loading) && styles.submitButtonDisabled
              ]}
              onPress={handleSubmit}
              disabled={!isFormValid() || loading}
              activeOpacity={0.7}
            >
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.submitButtonText}>Registering...</Text>
                </View>
              ) : (
                <>
                  <MaterialCommunityIcons name="account-plus" size={20} color="#FFFFFF" />
                  <Text style={styles.submitButtonText}>Register Farmer</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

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
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    fontWeight: '400',
  },
  form: {
    paddingHorizontal: 16,
  },
  section: {
    marginBottom: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
    marginBottom: 4,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E8E8E8',
    marginBottom: 16,
    marginTop: 8,
  },
  fieldContainer: {
    marginBottom: 4,
    position: 'relative',
  },
  fieldSuccess: {
    position: 'absolute',
    right: 12,
    top: 32,
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  farmTypeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  farmTypeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F0F0F0',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  farmTypeButtonActive: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  farmTypeText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  farmTypeTextActive: {
    color: '#FFFFFF',
  },
  notesContainer: {
    marginTop: 4,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  submitContainer: {
    marginTop: 8,
    paddingHorizontal: 16,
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
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});

export default RegisterFarmerScreen;