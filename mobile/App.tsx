import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AppProvider, useApp } from './src/context/AppContext';
import { colors } from './src/theme';
import type { MobileTab } from './src/types';
import { ServerSetupScreen } from './src/screens/ServerSetupScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PhotosScreen } from './src/screens/PhotosScreen';
import { FilesScreen } from './src/screens/FilesScreen';
import { AlbumsScreen } from './src/screens/AlbumsScreen';
import { BackupScreen } from './src/screens/BackupScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const TABS: Array<{ id: MobileTab; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { id: 'photos', label: 'Photos', icon: 'images-outline' },
  { id: 'files', label: 'Files', icon: 'folder-outline' },
  { id: 'albums', label: 'Albums', icon: 'albums-outline' },
  { id: 'backup', label: 'Backup', icon: 'cloud-upload-outline' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline' },
];

const RootNavigator: React.FC = () => {
  const { ready, serverUrl, session } = useApp();
  const [editingServer, setEditingServer] = useState(false);
  const [activeTab, setActiveTab] = useState<MobileTab>('photos');

  if (!ready) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    );
  }

  if (!serverUrl || editingServer) {
    return <ServerSetupScreen onConfigured={() => setEditingServer(false)} />;
  }

  if (!session) {
    return <LoginScreen onChangeServer={() => setEditingServer(true)} />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {activeTab === 'photos' && <PhotosScreen />}
        {activeTab === 'files' && <FilesScreen />}
        {activeTab === 'albums' && <AlbumsScreen />}
        {activeTab === 'backup' && <BackupScreen />}
        {activeTab === 'settings' && (
          <SettingsScreen onChangeServer={() => setEditingServer(true)} />
        )}
      </View>

      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable key={tab.id} onPress={() => setActiveTab(tab.id)} style={styles.tabItem}>
              <Ionicons
                name={tab.icon}
                size={21}
                color={active ? colors.gold : colors.textDim}
              />
              <Text style={[styles.tabLabel, active && { color: colors.gold }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={colors.bg} />
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textDim,
  },
});
