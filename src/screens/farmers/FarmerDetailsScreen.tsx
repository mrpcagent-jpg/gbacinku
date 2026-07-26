import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Platform,
  Share,
  Linking,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { Card } from '../../components/common/Card';
import MapView, { Marker, PROVIDER_GOOGLE, Callout } from 'react-native-maps';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { FarmerProfile } from '../../types/FarmerTypes';
import { showToast } from '../../utils/toast';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Props = NativeStackScreenProps<any, 'FarmerDetails'>;

export default function FarmerDetailsScreen({ route, navigation }: Props) {
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapType, setMapType] = useState<'standard' | 'satellite' | 'hybrid'>('satellite');
  const [mapLoading, setMapLoading] = useState(true);
  const mapRef = useRef<MapView>(null);
  const farmerId = route.params?.farmerId;

  const fetchFarmer = useCallback(
    async (showLoading = true) => {
      if (!farmerId) {
        setError('Farmer ID not provided');
        setLoading(false);
        return;
      }

      if (showLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        const farmerData = await api.getFarmerById(farmerId);
        setFarmer(farmerData as FarmerProfile);
      } catch (err) {
        console.error('Error fetching farmer:', err);
        setError('Failed to load farmer data. Please try again.');
        showToast.error('Failed to load farmer details');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [farmerId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchFarmer();
    }, [fetchFarmer])
  );

  const handleUpdate = useCallback(() => {
    navigation.navigate('AddFarmer', {
      farmerId: farmerId,
      farmerData: farmer,
      mode: 'edit',
      source: 'FarmerDetails',
    });
  }, [navigation, farmerId, farmer]);

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Delete Farmer',
      "Are you sure you want to delete this farmer's record? This action cannot be undone.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteFarmer(farmerId);
              showToast.success('Farmer deleted successfully');
              navigation.goBack();
            } catch (err) {
              console.error('Delete error:', err);
              showToast.error('Failed to delete farmer');
              Alert.alert('Error', 'Failed to delete farmer. Please try again.');
            }
          },
        },
      ]
    );
  }, [farmerId, navigation]);

  const handleShare = useCallback(async () => {
    if (!farmer) return;
    
    try {
      const message = `
Farmer Profile
Name: ${farmer.biodata?.name || 'N/A'}
Phone: ${farmer.biodata?.phone || 'N/A'}
Farm Type: ${farmer.farm?.type || 'N/A'}
Location: ${farmer.biodata?.address || farmer.biodata?.town || 'N/A'}
      `.trim();
      
      await Share.share({
        message,
        title: `Farmer: ${farmer.biodata?.name || 'Farmer'}`,
      });
    } catch (error) {
      console.error('Share error:', error);
      showToast.error('Failed to share profile');
    }
  }, [farmer]);

  const handleCall = useCallback(() => {
    if (!farmer?.biodata?.phone) {
      showToast.warning('No phone number available');
      return;
    }
    
    Linking.openURL(`tel:${farmer.biodata.phone}`).catch(() => {
      showToast.error('Failed to open phone dialer');
    });
  }, [farmer]);

  const handlePullToRefresh = useCallback(() => {
    setRefreshing(true);
    fetchFarmer(false);
  }, [fetchFarmer]);

  const handleMapReady = useCallback(() => {
    setMapLoading(false);
    // Center map after it's ready
    if (mapRef.current && farmer?.farm?.coordinates) {
      setTimeout(() => {
        mapRef.current?.animateToRegion(
          {
            latitude: farmer.farm.coordinates.latitude,
            longitude: farmer.farm.coordinates.longitude,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          },
          500
        );
      }, 100);
    }
  }, [farmer]);

  const centerMapOnLocation = useCallback(() => {
    if (mapRef.current && farmer?.farm?.coordinates) {
      mapRef.current.animateToRegion(
        {
          latitude: farmer.farm.coordinates.latitude,
          longitude: farmer.farm.coordinates.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        },
        500
      );
      showToast.info('Centered on farm location');
    }
  }, [farmer]);

  const openInGoogleMaps = useCallback(() => {
    if (!farmer?.farm?.coordinates) {
      showToast.warning('No location coordinates available');
      return;
    }

    const { latitude, longitude } = farmer.farm.coordinates;
    const label = farmer.biodata?.name || 'Farm Location';
    
    const url = Platform.OS === 'ios'
      ? `https://maps.google.com/?q=${latitude},${longitude}&ll=${latitude},${longitude}&z=15`
      : `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps?q=${latitude},${longitude}`);
    });
  }, [farmer]);

  const openInGoogleMapsDirections = useCallback(() => {
    if (!farmer?.farm?.coordinates) {
      showToast.warning('No location coordinates available');
      return;
    }

    const { latitude, longitude } = farmer.farm.coordinates;
    const url = Platform.OS === 'ios'
      ? `https://maps.google.com/?daddr=${latitude},${longitude}&directionsmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps?q=${latitude},${longitude}`);
    });
  }, [farmer]);

  const toggleMapType = useCallback(() => {
    setMapType(prev => {
      if (prev === 'satellite') return 'hybrid';
      if (prev === 'hybrid') return 'standard';
      return 'satellite';
    });
  }, []);

  const getMapTypeLabel = () => {
    switch (mapType) {
      case 'satellite': return 'Satellite';
      case 'hybrid': return 'Hybrid';
      case 'standard': return 'Standard';
      default: return 'Satellite';
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const renderLoadingState = () => (
    <View style={[styles.container, styles.centerContent]}>
      <ActivityIndicator size="large" color="#2E7D32" />
      <Text style={styles.loadingText}>Loading farmer details...</Text>
    </View>
  );

  const renderErrorState = () => (
    <View style={[styles.container, styles.centerContent]}>
      <MaterialCommunityIcons name="alert-circle" size={48} color="#D32F2F" />
      <Text style={styles.errorText}>{error || 'Farmer data not found'}</Text>
      <TouchableOpacity style={styles.retryButton} onPress={() => fetchFarmer()}>
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  const renderSection = (title: string, icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'], content: React.ReactNode) => (
    <Card style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIconContainer}>
          <MaterialCommunityIcons name={icon as any} size={22} color="#FFFFFF" />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {content}
    </Card>
  );

  const renderFarmerContent = () => {
    if (!farmer) return null;

    const hasCoordinates = farmer?.farm?.coordinates?.latitude && farmer?.farm?.coordinates?.longitude;
    const isActive = farmer?.status !== 'inactive';

    return (
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handlePullToRefresh}
            colors={['#2E7D32']}
            tintColor="#2E7D32"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.photoContainer}>
            {farmer?.photos?.farmer ? (
              <Image source={{ uri: farmer.photos.farmer }} style={styles.farmerPhoto} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <MaterialCommunityIcons name="account" size={56} color="#2E7D32" />
              </View>
            )}
            <View style={[styles.statusBadge, isActive ? styles.activeBadge : styles.inactiveBadge]}>
              <View style={[styles.statusDot, isActive ? styles.activeDot : styles.inactiveDot]} />
              <Text style={styles.statusText}>{isActive ? 'Active' : 'Inactive'}</Text>
            </View>
          </View>
          <Text style={styles.farmerName}>{farmer?.biodata?.name || 'Unknown Farmer'}</Text>
          <Text style={styles.farmerSubtitle}>
            {farmer?.farm?.type ? farmer.farm.type.charAt(0).toUpperCase() + farmer.farm.type.slice(1) : 'Farmer'} • 
            {farmer?.biodata?.town || farmer?.biodata?.address || 'Location not specified'}
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.updateButton]}
              onPress={handleUpdate}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="pencil" size={18} color="#FFFFFF" />
              <Text style={styles.buttonText}>Update</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.callButton]}
              onPress={handleCall}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="phone" size={18} color="#FFFFFF" />
              <Text style={styles.buttonText}>Call</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.deleteButton]}
              onPress={handleDelete}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="delete" size={18} color="#FFFFFF" />
              <Text style={styles.buttonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>

        {renderSection(
          'Personal Information',
          'account-details',
          <View style={styles.detailContainer}>
            <DetailItem icon="phone" label="Phone" value={farmer?.biodata?.phone} onPress={handleCall} />
            <DetailItem icon="email" label="Email" value={farmer?.biodata?.email} />
            <DetailItem icon="calendar" label="Age" value={farmer?.biodata?.age} />
            <DetailItem icon="gender-male-female" label="Gender" value={farmer?.biodata?.gender} />
            <DetailItem icon="map-marker" label="Address" value={farmer?.biodata?.address} />
            <DetailItem icon="city" label="Town" value={farmer?.biodata?.town} />
            <DetailItem icon="map-marker" label="State" value={farmer?.biodata?.state} />
            <DetailItem icon="clock" label="Registered" value={formatDate(farmer?.meta?.createdAt)} />
          </View>
        )}

        {renderSection(
          'Farm Details',
          'tractor',
          <View style={styles.detailContainer}>
            <DetailItem icon="store" label="Farm Type" value={farmer?.farm?.type} />
            <DetailItem
              icon="ruler"
              label="Size"
              value={farmer?.farm?.size ? `${farmer.farm.size} ${farmer.farm.sizeUnit || 'ha'}` : 'N/A'}
            />
            {hasCoordinates ? (
              <>
                <View style={styles.mapSection}>
                  <View style={styles.mapHeader}>
                    <View style={styles.mapHeaderLeft}>
                      <MaterialCommunityIcons name="map-marker" size={16} color="#2E7D32" />
                      <Text style={styles.mapHeaderText}>Farm Location</Text>
                    </View>
                    <View style={styles.mapHeaderRight}>
                      <TouchableOpacity
                        style={styles.mapTypeButton}
                        onPress={toggleMapType}
                      >
                        <MaterialCommunityIcons name="layers" size={14} color="#2E7D32" />
                        <Text style={styles.mapTypeText}>{getMapTypeLabel()}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.centerMapButton}
                        onPress={centerMapOnLocation}
                      >
                        <MaterialCommunityIcons name="crosshairs-gps" size={14} color="#2E7D32" />
                        <Text style={styles.centerMapText}>Center</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.mapContainer}>
                    {mapLoading ? (
                      <View style={styles.mapLoadingContainer}>
                        <ActivityIndicator size="large" color="#2E7D32" />
                        <Text style={styles.mapLoadingText}>Loading map...</Text>
                      </View>
                    ) : (
                      <MapView
                        ref={mapRef}
                        provider={Platform.OS === 'ios' ? undefined : PROVIDER_GOOGLE}
                        style={styles.map}
                        initialRegion={{
                          latitude: farmer.farm.coordinates.latitude,
                          longitude: farmer.farm.coordinates.longitude,
                          latitudeDelta: 0.01,
                          longitudeDelta: 0.01,
                        }}
                        zoomEnabled={true}
                        scrollEnabled={true}
                        rotateEnabled={true}
                        pitchEnabled={true}
                        showsUserLocation={false}
                        showsMyLocationButton={false}
                        showsCompass={true}
                        showsScale={true}
                        toolbarEnabled={false}
                        mapType={mapType}
                        loadingEnabled={true}
                        loadingIndicatorColor="#2E7D32"
                        loadingBackgroundColor="#FFFFFF"
                        minZoomLevel={15}
                        maxZoomLevel={20}
                      >
                        <Marker
                          coordinate={{
                            latitude: farmer.farm.coordinates.latitude,
                            longitude: farmer.farm.coordinates.longitude,
                          }}
                          title={farmer.biodata?.name || 'Farm'}
                          description="Farm Location"
                          pinColor="#2E7D32"
                        >
                          <Callout>
                            <View style={styles.calloutContainer}>
                              <Text style={styles.calloutTitle}>{farmer.biodata?.name || 'Farm'}</Text>
                              <Text style={styles.calloutDescription}>Farm Location</Text>
                              <Text style={styles.calloutCoordinates}>
                                {farmer.farm.coordinates.latitude.toFixed(6)}, {farmer.farm.coordinates.longitude.toFixed(6)}
                              </Text>
                              <TouchableOpacity 
                                style={styles.calloutButton}
                                onPress={openInGoogleMaps}
                              >
                                <Text style={styles.calloutButtonText}>Open in Google Maps</Text>
                              </TouchableOpacity>
                            </View>
                          </Callout>
                        </Marker>
                      </MapView>
                    )}
                    <View style={styles.mapOverlay}>
                      <View style={styles.mapOverlayBadge}>
                        <MaterialCommunityIcons name="map-marker-radius" size={14} color="#FFFFFF" />
                        <Text style={styles.mapOverlayText}>
                          {mapType === 'satellite' ? 'Satellite View' : 
                           mapType === 'hybrid' ? 'Hybrid View' : 'Standard View'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.mapActionsContainer}>
                    <TouchableOpacity
                      style={styles.mapActionButton}
                      onPress={openInGoogleMaps}
                    >
                      <MaterialCommunityIcons name="google-maps" size={20} color="#2E7D32" />
                      <Text style={styles.mapActionText}>Open Maps</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.mapActionButton}
                      onPress={openInGoogleMapsDirections}
                    >
                      <MaterialCommunityIcons name="directions" size={20} color="#1976D2" />
                      <Text style={styles.mapActionText}>Directions</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.coordinatesContainer}>
                    <MaterialCommunityIcons name="map-marker" size={14} color="#666" />
                    <Text style={styles.coordinatesText}>
                      {farmer.farm.coordinates.latitude.toFixed(6)}° N, {farmer.farm.coordinates.longitude.toFixed(6)}° E
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.noLocationContainer}>
                <MaterialCommunityIcons name="map-marker-off" size={40} color="#999" />
                <Text style={styles.noLocationText}>No location data available</Text>
              </View>
            )}
          </View>
        )}

        {farmer?.photos?.farm && farmer.photos.farm.length > 0 && (
          renderSection(
            'Farm Photos',
            'image',
            <View style={styles.farmPhotosContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {farmer.photos.farm.map((photo, index) => (
                  <TouchableOpacity 
                    key={index} 
                    style={styles.farmPhotoItem}
                    onPress={() => {
                      showToast.info('Viewing farm photo');
                    }}
                  >
                    <Image source={{ uri: photo }} style={styles.farmPhoto} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )
        )}

        <View style={styles.footer}>
          <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
            <MaterialCommunityIcons name="share-variant" size={20} color="#2E7D32" />
            <Text style={styles.shareButtonText}>Share Profile</Text>
          </TouchableOpacity>
          <Text style={styles.footerText}>
            Last updated: {formatDate(farmer?.meta?.updatedAt)}
          </Text>
        </View>
      </ScrollView>
    );
  };

  if (loading) {
    return renderLoadingState();
  }

  if (error || !farmer) {
    return renderErrorState();
  }

  return renderFarmerContent();
}

const DetailItem = ({ 
  icon, 
  label, 
  value, 
  onPress 
}: { 
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; 
  label: string; 
  value?: string | number;
  onPress?: () => void;
}) => {
  const displayValue = value !== undefined && value !== null && value !== '' ? String(value) : 'N/A';
  
  return (
    <TouchableOpacity 
      style={styles.detailRow} 
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <View style={styles.detailIconContainer}>
        <MaterialCommunityIcons name={icon as any} size={18} color="#2E7D32" />
      </View>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, onPress && styles.detailValueLink]}>{displayValue}</Text>
      {onPress && (
        <MaterialCommunityIcons name="chevron-right" size={16} color="#CCC" />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    backgroundColor: '#2E7D32',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  photoContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  farmerPhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  photoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  statusBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  activeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  inactiveBadge: {
    backgroundColor: 'rgba(255, 235, 235, 0.95)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  activeDot: {
    backgroundColor: '#4CAF50',
  },
  inactiveDot: {
    backgroundColor: '#F44336',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  farmerName: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
  },
  farmerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginBottom: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    minWidth: 70,
    justifyContent: 'center',
  },
  updateButton: {
    backgroundColor: '#1976D2',
  },
  callButton: {
    backgroundColor: '#4CAF50',
  },
  deleteButton: {
    backgroundColor: '#D32F2F',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  section: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  sectionIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#2E7D32',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  detailContainer: {
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  detailIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    width: 80,
  },
  detailValue: {
    fontSize: 14,
    color: '#1A1A1A',
    flex: 1,
    fontWeight: '500',
  },
  detailValueLink: {
    color: '#1976D2',
  },
  mapSection: {
    marginTop: 4,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  mapHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mapHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mapHeaderText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  mapTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
  },
  mapTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
  },
  centerMapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
  },
  centerMapText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
  },
  mapContainer: {
    height: 320,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    backgroundColor: '#F5F5F5',
    position: 'relative',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  mapLoadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    height: 320,
  },
  mapLoadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  mapOverlayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  mapOverlayText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  mapActionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    justifyContent: 'center',
  },
  mapActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    gap: 8,
  },
  mapActionText: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  coordinatesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    gap: 6,
    paddingVertical: 4,
  },
  coordinatesText: {
    fontSize: 12,
    color: '#666',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  calloutContainer: {
    padding: 12,
    minWidth: 160,
  },
  calloutTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  calloutDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  calloutCoordinates: {
    fontSize: 12,
    color: '#999',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginBottom: 8,
  },
  calloutButton: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  calloutButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#D32F2F',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  noLocationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  noLocationText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  farmPhotosContainer: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  farmPhotoItem: {
    marginRight: 8,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  farmPhoto: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
    gap: 8,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  shareButtonText: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
  },
});