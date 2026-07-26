import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api1.ts';

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export default function ChangePasswordScreen({ navigation }: any) {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<PasswordErrors>({});

  const validateForm = useCallback((): boolean => {
    const newErrors: PasswordErrors = {};
    let isValid = true;

    // Current password validation
    if (!currentPassword) {
      newErrors.currentPassword = 'Current password is required';
      isValid = false;
    } else if (currentPassword.length < 6) {
      newErrors.currentPassword = 'Password must be at least 6 characters';
      isValid = false;
    }

    // New password validation
    if (!newPassword) {
      newErrors.newPassword = 'New password is required';
      isValid = false;
    } else if (newPassword.length < 6) {
      newErrors.newPassword = 'Password must be at least 6 characters';
      isValid = false;
    } else if (!/[A-Z]/.test(newPassword)) {
      newErrors.newPassword = 'Password must contain at least one uppercase letter';
      isValid = false;
    } else if (!/[a-z]/.test(newPassword)) {
      newErrors.newPassword = 'Password must contain at least one lowercase letter';
      isValid = false;
    } else if (!/[0-9]/.test(newPassword)) {
      newErrors.newPassword = 'Password must contain at least one number';
      isValid = false;
    }

    // Confirm password validation
    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
      isValid = false;
    } else if (confirmPassword !== newPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  }, [currentPassword, newPassword, confirmPassword]);

  const handleSubmit = useCallback(async () => {
    if (!validateForm()) {
      showToast.error('Please fix all errors');
      return;
    }

    try {
      setLoading(true);
      
      // Replace with actual API call
      // await api.changePassword({
      //   userId: user?.id,
      //   currentPassword,
      //   newPassword,
      // });

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));

      showToast.success('Password changed successfully');
      navigation.goBack();
    } catch (error: any) {
      console.error('Password change error:', error);
      
      if (error?.message?.includes('current password')) {
        setErrors(prev => ({
          ...prev,
          currentPassword: 'Current password is incorrect',
        }));
        showToast.error('Current password is incorrect');
      } else {
        showToast.error(error?.message || 'Failed to change password');
      }
    } finally {
      setLoading(false);
    }
  }, [currentPassword, newPassword, validateForm, navigation, user]);

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    error?: string,
    showPassword?: boolean,
    onToggleShow?: () => void,
    autoFocus?: boolean
  ) => (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={[styles.inputWrapper, error && styles.inputWrapperError]}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#999"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoFocus={autoFocus}
        />
        {onToggleShow && (
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={onToggleShow}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name={showPassword ? 'eye-off' : 'eye'}
              size={20}
              color="#666"
            />
          </TouchableOpacity>
        )}
      </View>
      {error && (
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={16} color="#D32F2F" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Change Password</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="shield-check" size={32} color="#2E7D32" />
          <Text style={styles.infoTitle}>Password Requirements</Text>
          <View style={styles.infoList}>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons 
                name="check-circle" 
                size={16} 
                color={newPassword.length >= 6 ? '#4CAF50' : '#999'} 
              />
              <Text style={[
                styles.infoText,
                newPassword.length >= 6 && styles.infoTextValid
              ]}>
                At least 6 characters
              </Text>
            </View>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons 
                name="check-circle" 
                size={16} 
                color={/[A-Z]/.test(newPassword) ? '#4CAF50' : '#999'} 
              />
              <Text style={[
                styles.infoText,
                /[A-Z]/.test(newPassword) && styles.infoTextValid
              ]}>
                One uppercase letter
              </Text>
            </View>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons 
                name="check-circle" 
                size={16} 
                color={/[a-z]/.test(newPassword) ? '#4CAF50' : '#999'} 
              />
              <Text style={[
                styles.infoText,
                /[a-z]/.test(newPassword) && styles.infoTextValid
              ]}>
                One lowercase letter
              </Text>
            </View>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons 
                name="check-circle" 
                size={16} 
                color={/[0-9]/.test(newPassword) ? '#4CAF50' : '#999'} 
              />
              <Text style={[
                styles.infoText,
                /[0-9]/.test(newPassword) && styles.infoTextValid
              ]}>
                One number
              </Text>
            </View>
          </View>
        </View>

        {renderInput(
          'Current Password',
          currentPassword,
          setCurrentPassword,
          'Enter your current password',
          errors.currentPassword,
          showCurrentPassword,
          () => setShowCurrentPassword(!showCurrentPassword),
          true
        )}

        {renderInput(
          'New Password',
          newPassword,
          setNewPassword,
          'Enter your new password',
          errors.newPassword,
          showNewPassword,
          () => setShowNewPassword(!showNewPassword)
        )}

        {renderInput(
          'Confirm Password',
          confirmPassword,
          setConfirmPassword,
          'Confirm your new password',
          errors.confirmPassword,
          showConfirmPassword,
          () => setShowConfirmPassword(!showConfirmPassword)
        )}

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.7}
        >
          {loading ? (
            <View style={styles.submitLoading}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.submitButtonText}>Changing Password...</Text>
            </View>
          ) : (
            <>
              <MaterialCommunityIcons name="lock-reset" size={20} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>Change Password</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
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
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 8,
    marginBottom: 12,
  },
  infoList: {
    width: '100%',
    gap: 6,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#999',
  },
  infoTextValid: {
    color: '#4CAF50',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  inputWrapperError: {
    borderColor: '#D32F2F',
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1A1A1A',
  },
  eyeButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  errorText: {
    fontSize: 13,
    color: '#D32F2F',
  },
  submitButton: {
    flexDirection: 'row',
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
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
});