import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '../../hooks/useAuth';

const metricData = [
  { label: 'Active Listings', value: '5' },
  { label: 'Pending Orders', value: '2' },
  { label: 'Total Revenue', value: '₦15,000' },
];

const actionItems = [
  { title: 'Add Produce', key: 'add' },
  { title: 'View Orders', key: 'orders' },
  { title: 'Market Prices', key: 'market' },
  { title: 'My Profile', key: 'profile' },
];

export default function FarmerDashboard() {
  const { user, logout } = useAuth();

  const confirmLogout = () => {
    Alert.alert('Logout', 'Do you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (err) {
            console.error('Logout failed', err);
            Alert.alert('Error', 'Unable to logout. Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.heroCard}>
        <Text style={styles.helloText}>Good day,</Text>
        <Text style={styles.userName}>{user?.displayName || 'Farmer'}</Text>
        <Text style={styles.heroSubtitle}>Your farm summary is ready for review.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Farm Performance</Text>
        <View style={styles.statsRow}>
          {metricData.map((metric) => (
            <View key={metric.label} style={styles.metricCard}>
              <Text style={styles.metricValue}>{metric.value}</Text>
              <Text style={styles.metricLabel}>{metric.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today’s Focus</Text>
        <View style={styles.featureCard}>
          <Text style={styles.featureTitle}>Update your farm profile</Text>
          <Text style={styles.featureText}>Keep your farm details current to receive better matching and local market alerts.</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {actionItems.map((action) => (
            <TouchableOpacity key={action.key} style={styles.actionButton} onPress={() => {}}>
              <Text style={styles.actionButtonText}>{action.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.logoutSection}>
        <TouchableOpacity style={styles.logoutLink} onPress={confirmLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EFF5EF',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: '#2E7D32',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  helloText: {
    color: '#D8EBD8',
    fontSize: 16,
    marginBottom: 8,
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  heroSubtitle: {
    color: '#E8F3E7',
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C5F2F',
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  metricValue: {
    fontSize: 26,
    fontWeight: '700',
    color: '#2E7D32',
    marginBottom: 8,
  },
  metricLabel: {
    color: '#5A5A5A',
    fontSize: 14,
    lineHeight: 20,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    color: '#1B5E20',
  },
  featureText: {
    fontSize: 14,
    color: '#5A5A5A',
    lineHeight: 20,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionButton: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  actionButtonText: {
    color: '#2E7D32',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  logoutSection: {
    marginTop: 18,
    alignItems: 'center',
  },
  logoutLink: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D32F2F',
  },
  logoutText: {
    color: '#D32F2F',
    fontSize: 15,
    fontWeight: '700',
  },
});
