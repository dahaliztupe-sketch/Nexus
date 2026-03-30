import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BarCodeScanner } from 'expo-barcode-scanner';
import * as Notifications from 'expo-notifications';
import { ShoppingCart, Package, Calendar, User, LogIn } from 'lucide-react-native';

// Basic Mobile App for Nexus
export default function App() {
  const [hasPermission, setHasPermission] = useState(null);
  const [scanned, setScanned] = useState(false);
  const [view, setView] = useState('login'); // login, dashboard, pos, scheduler

  useEffect(() => {
    (async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(status === 'granted');
      
      const { status: notifyStatus } = await Notifications.requestPermissionsAsync();
      if (notifyStatus !== 'granted') {
        console.log('Notification permissions not granted');
      }
    })();
  }, []);

  const handleBarCodeScanned = ({ type, data }) => {
    setScanned(true);
    alert(`تم مسح الباركود: ${data}`);
  };

  if (view === 'login') {
    return (
      <View style={styles.container}>
        <View style={styles.loginBox}>
          <Text style={styles.title}>Nexus Mobile</Text>
          <Text style={styles.subtitle}>نظام إدارة الصيدلية الذكي</Text>
          <TouchableOpacity style={styles.button} onPress={() => setView('dashboard')}>
            <Text style={styles.buttonText}>تسجيل الدخول</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="auto" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Nexus Dashboard</Text>
        <TouchableOpacity onPress={() => setView('login')}>
          <User color="#006c49" size={24} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {view === 'dashboard' && (
          <View style={styles.grid}>
            <TouchableOpacity style={styles.card} onPress={() => setView('pos')}>
              <ShoppingCart color="#006c49" size={32} />
              <Text style={styles.cardText}>نقطة البيع</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.card}>
              <Package color="#006c49" size={32} />
              <Text style={styles.cardText}>المخزون</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.card}>
              <Calendar color="#006c49" size={32} />
              <Text style={styles.cardText}>الجدولة</Text>
            </TouchableOpacity>
          </View>
        )}

        {view === 'pos' && (
          <View style={styles.posContainer}>
            <Text style={styles.sectionTitle}>ماسح الباركود</Text>
            <View style={styles.scannerBox}>
              {hasPermission === null ? (
                <Text>جاري طلب إذن الكاميرا...</Text>
              ) : hasPermission === false ? (
                <Text>لا يوجد إذن للوصول للكاميرا</Text>
              ) : (
                <BarCodeScanner
                  onBarCodeScanned={scanned ? undefined : handleBarCodeScanned}
                  style={StyleSheet.absoluteFillObject}
                />
              )}
            </View>
            {scanned && (
              <TouchableOpacity style={styles.button} onPress={() => setScanned(false)}>
                <Text style={styles.buttonText}>مسح مرة أخرى</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.button, {marginTop: 10, backgroundColor: '#666'}]} onPress={() => setView('dashboard')}>
              <Text style={styles.buttonText}>العودة للوحة التحكم</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  container: {
    flex: 1,
    backgroundColor: '#006c49',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loginBox: {
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 20,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#006c49',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: '#fff',
    width: '48%',
    padding: 20,
    borderRadius: 15,
    alignItems: 'center',
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardText: {
    marginTop: 10,
    fontWeight: 'bold',
    color: '#333',
  },
  posContainer: {
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  scannerBox: {
    width: '100%',
    height: 300,
    backgroundColor: '#000',
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#006c49',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
