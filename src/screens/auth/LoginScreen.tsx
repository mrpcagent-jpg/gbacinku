import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  Image,
  StatusBar,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '../../hooks/useAuth';
import { FormField } from '../../components/common/FormField';
import { showToast } from '../../utils/toast';
import { api } from '../../services/api';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isFormValid, setIsFormValid] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockTimer, setLockTimer] = useState(0);
  const { login } = useAuth();

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const demoAdminCredentials = {
    email: 'admin@gbacinku.com',
    password: 'admin123',
  };

  // Check network status
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected ?? false);
    });
    return () => unsubscribe();
  }, []);

  // Animation on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Validate form
  useEffect(() => {
    const isValid = email.trim().length > 0 && password.trim().length >= 6;
    setIsFormValid(isValid);
  }, [email, password]);

  // Load saved credentials
  useEffect(() => {
    const loadCredentials = async () => {
      try {
        const saved = await AsyncStorage.getItem('@saved_credentials');
        if (saved) {
          const { email: savedEmail, remember } = JSON.parse(saved);
          if (remember) {
            setEmail(savedEmail);
            setRememberMe(true);
          }
        }
        // Load login attempts
        const attempts = await AsyncStorage.getItem('@login_attempts');
        if (attempts) {
          setLoginAttempts(parseInt(attempts, 10));
        }
      } catch (error) {
        console.error('Error loading saved credentials:', error);
      }
    };
    loadCredentials();
  }, []);

  // Handle lock timer
  useEffect(() => {
    if (isLocked && lockTimer > 0) {
      const interval = setInterval(() => {
        setLockTimer(prev => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else if (lockTimer === 0 && isLocked) {
      setIsLocked(false);
      setLoginAttempts(0);
      AsyncStorage.setItem('@login_attempts', '0');
    }
  }, [isLocked, lockTimer]);

  const shakeAnimation = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: -10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, [shakeAnim]);

  const handleLogin = useCallback(async (providedEmail = email, providedPassword = password) => {
    // Check if locked
    if (isLocked) {
      showToast.warning(`Account locked. Please wait ${lockTimer} seconds.`);
      return;
    }

    const trimmedEmail = providedEmail.trim();
    const trimmedPassword = providedPassword.trim();

    if (!trimmedEmail || !trimmedPassword) {
      showToast.warning('Please enter email and password');
      shakeAnimation();
      return;
    }

    if (trimmedPassword.length < 6) {
      showToast.warning('Password must be at least 6 characters');
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      showToast.warning('Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const signedInUser = await login(trimmedEmail, trimmedPassword);
      const role = (signedInUser as { role?: string } | null | undefined)?.role?.toLowerCase() || 'farmer';

      // Reset login attempts on success
      setLoginAttempts(0);
      await AsyncStorage.setItem('@login_attempts', '0');

      // Save credentials if remember me is checked
      if (rememberMe) {
        await AsyncStorage.setItem('@saved_credentials', JSON.stringify({
          email: trimmedEmail,
          remember: true,
        }));
      } else {
        await AsyncStorage.removeItem('@saved_credentials');
      }

      // Role-specific welcome messages
      const welcomeMessages = {
        admin: 'Welcome back, Administrator!',
        agent: 'Welcome back, Agent!',
        farmer: 'Welcome back, Farmer!',
      };
      showToast.success(welcomeMessages[role as keyof typeof welcomeMessages] || 'Welcome back!');

    } catch (error: any) {
      // Increment login attempts
      const newAttempts = loginAttempts + 1;
      setLoginAttempts(newAttempts);
      await AsyncStorage.setItem('@login_attempts', String(newAttempts));

      // Lock after 5 failed attempts
      if (newAttempts >= 5) {
        setIsLocked(true);
        setLockTimer(30); // Lock for 30 seconds
        showToast.error('Too many failed attempts. Account locked for 30 seconds.');
        shakeAnimation();
        return;
      }

      const isDemoAdmin =
        trimmedEmail.toLowerCase() === demoAdminCredentials.email &&
        trimmedPassword === demoAdminCredentials.password;

      if (isDemoAdmin) {
        try {
          await api.register(trimmedEmail, trimmedPassword, 'Admin', 'admin');
          await login(trimmedEmail, trimmedPassword);
          showToast.success('Admin account ready. Welcome back!');
          return;
        } catch (registerError: any) {
          showToast.error(registerError?.message || 'Unable to create admin account');
          return;
        }
      }

      // Handle specific error cases
      if (error?.message?.toLowerCase().includes('user not found')) {
        showToast.error('No account found with this email address');
      } else if (error?.message?.toLowerCase().includes('invalid password')) {
        showToast.error(`Incorrect password. ${5 - newAttempts} attempts remaining.`);
      } else if (error?.message?.toLowerCase().includes('network')) {
        showToast.error('Network error. Please check your connection.');
      } else {
        showToast.error(error?.message || 'Login failed. Please try again.');
      }
      shakeAnimation();
    } finally {
      setLoading(false);
    }
  }, [email, password, login, isOnline, rememberMe, loginAttempts, isLocked, lockTimer, shakeAnimation]);

  const handleDemoAdminLogin = useCallback(() => {
    setEmail(demoAdminCredentials.email);
    setPassword(demoAdminCredentials.password);
    handleLogin(demoAdminCredentials.email, demoAdminCredentials.password);
  }, [handleLogin]);

  const handleForgotPassword = useCallback(() => {
    navigation.navigate('ForgotPassword');
  }, [navigation]);

  const togglePasswordVisibility = useCallback(() => {
    setShowPassword(prev => !prev);
  }, []);

  const toggleRememberMe = useCallback(() => {
    setRememberMe(prev => !prev);
  }, []);

  const handleClearCredentials = useCallback(() => {
    Alert.alert(
      'Clear Saved Credentials',
      'Are you sure you want to clear saved credentials?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('@saved_credentials');
            setEmail('');
            setPassword('');
            setRememberMe(false);
            showToast.success('Credentials cleared');
          }
        }
      ]
    );
  }, []);

  const renderSocialButtons = useMemo(() => (
    <View style={styles.socialContainer}>
      <TouchableOpacity style={styles.socialButton} activeOpacity={0.7}>
        <MaterialCommunityIcons name="google" size={24} color="#DB4437" />
      </TouchableOpacity>
      <TouchableOpacity style={styles.socialButton} activeOpacity={0.7}>
        <MaterialCommunityIcons name="facebook" size={24} color="#4267B2" />
      </TouchableOpacity>
      <TouchableOpacity style={styles.socialButton} activeOpacity={0.7}>
        <MaterialCommunityIcons name="apple" size={24} color="#000" />
      </TouchableOpacity>
    </View>
  ), []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {!isOnline && (
            <View style={styles.offlineBanner}>
              <MaterialCommunityIcons name="wifi-off" size={16} color="white" />
              <Text style={styles.offlineText}>Offline Mode - Limited Functionality</Text>
            </View>
          )}

          <Animated.View
            style={[
              styles.container,
              {
                opacity: fadeAnim,
                transform: [
                  { translateY: slideAnim },
                  { translateX: shakeAnim },
                ],
              },
            ]}
          >
            {/* Header Section */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <View style={styles.iconContainer}>
                  <MaterialCommunityIcons name="tractor" size={56} color="white" />
                </View>
              </View>
              <Text style={styles.title}>Gbacinku Farmers</Text>
              <Text style={styles.subtitle}>Farm Management Platform</Text>
            </View>

            {/* Form Section */}
            <View style={styles.formContainer}>
              <Text style={styles.formTitle}>Sign In</Text>
              <Text style={styles.formDescription}>
                Enter your credentials to access your account
              </Text>

              {/* Email Field */}
              <View style={styles.fieldWrapper}>
                <View style={styles.labelRow}>
                  <MaterialCommunityIcons name="email-outline" size={18} color="#1B5E20" />
                  <Text style={styles.fieldLabel}>Email Address</Text>
                </View>
                <FormField
                  name="email"
                  label=""
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="your.email@example.com"
                  icon="email-outline"
                />
              </View>

              {/* Password Field */}
              <View style={styles.fieldWrapper}>
                <View style={styles.labelRow}>
                  <MaterialCommunityIcons name="lock-outline" size={18} color="#1B5E20" />
                  <Text style={styles.fieldLabel}>Password</Text>
                </View>
                <FormField
                  name="password"
                  label=""
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder="••••••••"
                  icon="lock-outline"
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={togglePasswordVisibility}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={22}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>

              {/* Remember Me & Forgot Password */}
              <View style={styles.optionsRow}>
                <TouchableOpacity
                  style={styles.rememberMeContainer}
                  onPress={toggleRememberMe}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                    {rememberMe && (
                      <MaterialCommunityIcons name="check" size={14} color="white" />
                    )}
                  </View>
                  <Text style={styles.rememberMeText}>Remember me</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleForgotPassword}
                  activeOpacity={0.7}
                >
                  <Text style={styles.forgotPasswordText}>Forgot password?</Text>
                </TouchableOpacity>
              </View>

              {loginAttempts > 0 && loginAttempts < 5 && (
                <Text style={styles.attemptsText}>
                  {5 - loginAttempts} attempts remaining
                </Text>
              )}

              {isLocked && (
                <View style={styles.lockContainer}>
                  <MaterialCommunityIcons name="lock" size={20} color="#D32F2F" />
                  <Text style={styles.lockText}>
                    Account locked. Wait {lockTimer}s
                  </Text>
                </View>
              )}

              {/* Login Button */}
              <TouchableOpacity
                style={[
                  styles.loginButton,
                  (!isFormValid || loading || isLocked) && styles.loginButtonDisabled,
                ]}
                onPress={() => handleLogin(email, password)}
                disabled={!isFormValid || loading || isLocked}
                activeOpacity={0.8}
              >
                {loading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="white" />
                    <Text style={styles.loginButtonText}>Signing in...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonContent}>
                    <MaterialCommunityIcons name="login" size={20} color="white" />
                    <Text style={styles.loginButtonText}>Sign In</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Demo Admin Button */}
              <TouchableOpacity
                style={styles.demoAdminButton}
                onPress={handleDemoAdminLogin}
                disabled={loading || isLocked}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="shield-account" size={18} color="white" />
                <Text style={styles.demoAdminButtonText}>Use demo admin access</Text>
              </TouchableOpacity>

              {rememberMe && email && (
                <TouchableOpacity
                  style={styles.clearCredentialsButton}
                  onPress={handleClearCredentials}
                >
                  <Text style={styles.clearCredentialsText}>Clear saved credentials</Text>
                </TouchableOpacity>
              )}

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Social Login */}
              {renderSocialButtons}

              {/* Register Link */}
              <View style={styles.registerContainer}>
                <Text style={styles.registerPrompt}>Don't have an account? </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Register')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.registerLink}>Create one now</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>© 2024 Gbacinku Farmers. All rights reserved.</Text>
              <Text style={styles.versionText}>Version 2.0.0</Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
  },
  offlineBanner: {
    backgroundColor: '#D32F2F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
    marginBottom: 16,
  },
  offlineText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  /* Header Styles */
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 16,
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#2E7D32',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1B5E20',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '400',
    letterSpacing: 0.3,
  },

  /* Form Styles */
  formContainer: {
    backgroundColor: '#FAFAFA',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 28,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1B5E20',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  formDescription: {
    fontSize: 14,
    color: '#888888',
    fontWeight: '400',
    marginBottom: 24,
    lineHeight: 20,
  },

  /* Field Styles */
  fieldWrapper: {
    marginBottom: 16,
    position: 'relative',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1B5E20',
    letterSpacing: 0.2,
  },
  eyeIcon: {
    position: 'absolute',
    right: 12,
    top: 44,
    padding: 4,
  },

  /* Options Row */
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#999',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  rememberMeText: {
    fontSize: 14,
    color: '#666',
  },
  forgotPasswordText: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '600',
  },

  attemptsText: {
    fontSize: 13,
    color: '#F57C00',
    textAlign: 'right',
    marginBottom: 8,
  },

  lockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  lockText: {
    fontSize: 14,
    color: '#D32F2F',
    fontWeight: '600',
  },

  /* Button Styles */
  loginButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    flexDirection: 'row',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loginButtonDisabled: {
    opacity: 0.5,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  demoAdminButton: {
    backgroundColor: '#1565C0',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    flexDirection: 'row',
    gap: 8,
  },
  demoAdminButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  clearCredentialsButton: {
    alignItems: 'center',
    marginTop: 8,
  },
  clearCredentialsText: {
    fontSize: 13,
    color: '#999',
    textDecorationLine: 'underline',
  },

  /* Divider */
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E0E0E0',
  },
  dividerText: {
    paddingHorizontal: 16,
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },

  /* Social Login */
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 16,
  },
  socialButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },

  /* Register Section */
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  registerPrompt: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '400',
  },
  registerLink: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '700',
  },

  /* Footer */
  footer: {
    alignItems: 'center',
    paddingTop: 16,
    gap: 4,
  },
  footerText: {
    fontSize: 12,
    color: '#AAAAAA',
    fontWeight: '400',
    letterSpacing: 0.3,
  },
  versionText: {
    fontSize: 11,
    color: '#CCCCCC',
  },
});