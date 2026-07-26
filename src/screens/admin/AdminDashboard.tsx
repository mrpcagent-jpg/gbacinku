import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../services/api1';

export default function AdminDashboard({ navigation }: any) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({ farmers: 0, agents: 0, visits: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [farmers, users] = await Promise.all([api.getFarmers(), api.getAdminUsers()]);
        const farmerList = Array.isArray(farmers) ? farmers : [];
        const userList = Array.isArray(users) ? users : [];

        setStats({
          farmers: farmerList.length,
          agents: userList.filter((entry: any) => ['agent', 'admin'].includes(entry.role)).length,
          visits: farmerList.length * 2,
        });
      } catch (error) {
        console.error('Failed to load admin stats', error);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  const actions = [
    { title: 'Manage Farmers', icon: 'account-group', description: 'Review farmer records and update profiles', screen: 'AdminFarmers' },
    { title: 'Manage Agents', icon: 'account-tie', description: 'Monitor agents and their field status', screen: 'AdminAgents' },
    { title: 'Reports', icon: 'file-chart', description: 'Analyze visits and performance trends', screen: 'AdminReports' },
    { title: 'Settings', icon: 'cog', description: 'Configure your workspace and preferences', screen: 'AdminSettings' },
  ];

  const handleLogout = () => {
    Alert.alert('Confirm logout', 'Do you want to sign out from your admin account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (error) {
            console.error('Logout failed', error);
            Alert.alert('Logout failed', 'Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <View style={styles.titleBlock}>
          <Text style={styles.sectionLabel}>Administrator</Text>
          <Text style={styles.pageTitle}>Dashboard</Text>
          <Text style={styles.greeting}>Hello, {user?.displayName || 'Admin'} — here’s what’s happening today.</Text>
        </View>
        <TouchableOpacity style={styles.quickAction} onPress={handleLogout}>
          <MaterialCommunityIcons name="logout" size={18} color="#D32F2F" />
          <Text style={styles.quickActionText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.overviewCard}>
        <View style={styles.overviewHeader}>
          <Text style={styles.cardTitle}>Key metrics</Text>
          <Text style={styles.cardSubtitle}>Snapshot of your network performance</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#2E7D32" style={styles.loader} />
        ) : (
          <View style={styles.metricGrid}>
            <View style={[styles.metricTile, styles.metricPrimary]}>
              <Text style={styles.metricValue}>{stats.farmers}</Text>
              <Text style={styles.metricLabel}>Farmers</Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricValue}>{stats.agents}</Text>
              <Text style={styles.metricLabel}>Agents</Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricValue}>{stats.visits}</Text>
              <Text style={styles.metricLabel}>Visits</Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Operations</Text>
        <View style={styles.actionGrid}>
          {actions.map((action) => (
            <TouchableOpacity
              key={action.title}
              style={styles.actionCard}
              onPress={() => navigation.navigate(action.screen)}
            >
              <View style={styles.actionIcon}>
                <MaterialCommunityIcons name={action.icon as any} size={22} color="#2E7D32" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>{action.title}</Text>
                <Text style={styles.actionDescription}>{action.description}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#A0A0A0" />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.insightCard}>
        <Text style={styles.cardTitle}>Recommended actions</Text>
        <Text style={styles.insightText}>
          Track farmer registrations, confirm new agent assignments, and review performance reports to keep operations running smoothly.
        </Text>
        <View style={styles.insightPillRow}>
          <View style={styles.insightPill}>
            <Text style={styles.insightPillText}>Update agent targets</Text>
          </View>
          <View style={styles.insightPill}>
            <Text style={styles.insightPillText}>Review latest reports</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F6' },
  content: { padding: 20, paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  titleBlock: { flex: 1, marginRight: 12 },
  sectionLabel: { color: '#2E7D32', fontSize: 13, fontWeight: '700', marginBottom: 6, textTransform: 'uppercase' },
  pageTitle: { fontSize: 28, fontWeight: '800', color: '#1B3D24', marginBottom: 6 },
  greeting: { fontSize: 14, color: '#58615A', lineHeight: 22 },
  quickAction: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: '#FFF4F3', borderWidth: 1, borderColor: '#F2C2BF' },
  quickActionText: { color: '#D32F2F', fontWeight: '700', marginLeft: 8 },
  overviewCard: { backgroundColor: '#fff', borderRadius: 24, padding: 20, marginBottom: 18, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  overviewHeader: { marginBottom: 16 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1B5E20' },
  cardSubtitle: { fontSize: 13, color: '#6A7A6C', marginTop: 6, lineHeight: 20 },
  loader: { marginVertical: 24 },
  metricGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  metricTile: { flex: 1, backgroundColor: '#F8FCF8', borderRadius: 18, padding: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EBF5EC' },
  metricPrimary: { backgroundColor: '#E8F5E9', borderColor: '#CFE8D2' },
  metricValue: { fontSize: 28, fontWeight: '800', color: '#2E7D32' },
  metricLabel: { fontSize: 13, color: '#5E6A5F', marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 20, marginBottom: 18, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  actionGrid: { marginTop: 12 },
  actionCard: { flexDirection: 'row', alignItems: 'center', padding: 18, marginBottom: 12, borderRadius: 18, backgroundColor: '#F8FAF8', borderWidth: 1, borderColor: '#EFF4EE' },
  actionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E8F5E9', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  actionContent: { flex: 1 },
  actionTitle: { fontSize: 16, fontWeight: '700', color: '#223226' },
  actionDescription: { fontSize: 13, color: '#626F63', marginTop: 4 },
  insightCard: { backgroundColor: '#fff', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 2 },
  insightText: { fontSize: 14, color: '#5D6A61', lineHeight: 22, marginTop: 12 },
  insightPillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  insightPill: { backgroundColor: '#F0FFF4', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  insightPillText: { fontSize: 13, color: '#2E7D32', fontWeight: '600' },
});
