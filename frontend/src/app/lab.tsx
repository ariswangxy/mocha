import { Platform } from 'react-native';
import { Redirect } from 'expo-router';
import { KittenLab } from '@/components/lab/KittenLab';

/**
 * The kitten lab: the GSAP kitten and the Rive + GSAP hybrid side by side (an experiment; the
 * landing page doesn't use it). Only in a web build made with EXPO_PUBLIC_LAB=1; anywhere else
 * this address goes home.
 */
export default function Lab() {
  if (process.env.EXPO_PUBLIC_LAB !== '1' || Platform.OS !== 'web') return <Redirect href="/" />;
  return <KittenLab />;
}
