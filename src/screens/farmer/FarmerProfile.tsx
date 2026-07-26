import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Image, Alert, ActivityIndicator, Text } from 'react-native';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../services/api1.ts';
import { useAuth } from '../../hooks/useAuth';
import { validateFarmerData } from '../../utils/validators';

const initialForm = {
  fullName: '',
  phoneNumber: '',
  location: '',
  primaryCrop: '',
  coordinates: null,
  farmPhotos: [] as string[],
  farmSize: '',
  secondaryCrops: '',
  cooperativeName: '',
};

export const FarmerProfile = () => {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadLocalData();
    requestPermissions();
  }, []);

  const loadLocalData = async () => {
    try {
      const savedData = await AsyncStorage.getItem(`farmer_${user?.id}`);
      if (savedData) {
        setFormData(JSON.parse(savedData));
      }
    } catch (error) {
      console.error('Error loading local data:', error);
    }
  };

  const requestPermissions = async () => {
    await Location.requestForegroundPermissionsAsync();
    await ImagePicker.requestMediaLibraryPermissionsAsync();
  };

  const captureLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({});
      setFormData((prev) => ({
        ...prev,
        coordinates: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        },
      }));
    } catch (error) {
      Alert.alert('Error', 'Unable to capture location. Please try again.');
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled) {
        setFormData((prev) => ({
          ...prev,
          farmPhotos: [...prev.farmPhotos, result.assets[0].uri],
        }));
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to add farm photo. Please try again.');
    }
  };

  const handleUpdate = async () => {
    const { isValid, errors } = validateFarmerData(formData);
    setErrors(errors);

    if (!isValid) {
      Alert.alert('Validation Error', 'Please review the highlighted fields.');
      return;
    }

    try {
      setLoading(true);
      await AsyncStorage.setItem(`farmer_${user?.id}`, JSON.stringify(formData));
      await api.createFarmer({
        id: user?.id,
        email: user?.email,
        ...formData,
      });
      Alert.alert('Success', 'Your profile has been updated successfully.');
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to save profile. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Logout', 'Do you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (err) {
            console.error('Logout failed', err);
            Alert.alert('Error', 'Unable to logout right now. Please try again.');
          }
        },
      },
    ]);
  };

  if (loading) {
    return <ActivityIndicator size="large" style={styles.loader} />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Farm Profile</Text>
        <Text style={styles.subtitle}>Keep your farm details up to date for better recommendations.</Text>
      </View>

      <View style={styles.profileCard}>
        <Text style={styles.cardTitle}>Farmer information</Text>
        <Input
          label="Full Name"
          value={formData.fullName}
          onChangeText={(text) => setFormData({ ...formData, fullName: text })}
          placeholder="Enter your full name"
          error={errors.fullName}
        />
        <Input
          label="Phone Number"
          value={formData.phoneNumber}
          onChangeText={(text) => setFormData({ ...formData, phoneNumber: text })}
          placeholder="Enter phone number"
          keyboardType="phone-pad"
          error={errors.phoneNumber}
        />
      </View>

      <View style={styles.profileCard}>
        <Text style={styles.cardTitle}>Farm details</Text>
        <Input
          label="Location"
          value={formData.location}
          onChangeText={(text) => setFormData({ ...formData, location: text })}
          placeholder="Farm location"
          error={errors.location}
        />
        <Input
          label="Primary Crop"
          value={formData.primaryCrop}
          onChangeText={(text) => setFormData({ ...formData, primaryCrop: text })}
          placeholder="Primary crop grown"
          error={errors.primaryCrop}
        />
        <Input
          label="Farm Size (hectares)"
          value={formData.farmSize}
          onChangeText={(text) => setFormData({ ...formData, farmSize: text })}
          placeholder="e.g. 3.2"
          keyboardType="numeric"
          error={errors.farmSize}
        />
        <Input
          label="Secondary Crops"
          value={formData.secondaryCrops}
          onChangeText={(text) => setFormData({ ...formData, secondaryCrops: text })}
          placeholder="Optional"
          multiline
          numberOfLines={3}
        />
        <Input
          label="Cooperative Name"
          value={formData.cooperativeName}
          onChangeText={(text) => setFormData({ ...formData, cooperativeName: text })}
          placeholder="Cooperative or group name"
        />
      </View>

      <View style={styles.photoSection}>
        <Text style={styles.cardTitle}>Farm photos</Text>
        <View style={styles.photoActions}>
          <Button title="Add Farm Photo" onPress={pickImage} variant="secondary" />
          <Button title="Capture Location" onPress={captureLocation} variant="ghost" />
        </View>
        {formData.farmPhotos.length > 0 && (
          <View style={styles.photoPreviewList}>
            {formData.farmPhotos.map((photo, index) => (
              <Image key={index} source={{ uri: photo }} style={styles.photoPreview} />
            ))}
          </View>
        )}
      </View>

      <Button title="Save Profile" onPress={handleUpdate} disabled={loading} />
      <Button title="Logout" onPress={confirmLogout} variant="ghost" />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F7F2',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  headerSection: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1B5E20',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#556B55',
    lineHeight: 20,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2E7D32',
    marginBottom: 14,
  },
  photoSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  photoActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  photoPreviewList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoPreview: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    marginBottom: 12,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
