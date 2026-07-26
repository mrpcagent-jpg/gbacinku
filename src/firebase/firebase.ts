import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore, collection } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAIkx9ZjFc3Le1HVScl2McrpLEPltjOyuU',
  authDomain: 'gbacinku-farmers.firebaseapp.com',
  projectId: 'gbacinku-farmers',
  storageBucket: 'gbacinku-farmers.firebasestorage.app',
  messagingSenderId: '941049513629',
  appId: '1:941049513629:web:954c2f0d39d2e380c47674',
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage),
});
const firestore = getFirestore(app);
const farmersCollection = collection(firestore, 'farmers');

export { app, auth, firestore, farmersCollection };
