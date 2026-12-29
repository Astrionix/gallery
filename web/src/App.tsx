import React, { useState } from 'react';
import type { NavTab } from './types';
import { AppProvider, useApp } from './lib/store';
import { LoginView } from './components/LoginView';
import { Layout } from './components/Layout';
import { PhotosView } from './components/PhotosView';
import { FilesView } from './components/FilesView';
import { AlbumsView } from './components/AlbumsView';
import { TrashView } from './components/TrashView';
import { SettingsView } from './components/SettingsView';

const AppShell: React.FC = () => {
  const { session } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('photos');
  const [searchQuery, setSearchQuery] = useState('');
  const [incomingFiles, setIncomingFiles] = useState<File[]>([]);

  if (!session) {
    return <LoginView />;
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onQuickUpload={(files) => {
        setActiveTab('photos');
        setIncomingFiles(files);
      }}
    >
      {activeTab === 'photos' && (
        <PhotosView
          searchQuery={searchQuery}
          incomingFiles={incomingFiles}
          onIncomingHandled={() => setIncomingFiles([])}
        />
      )}
      {activeTab === 'files' && <FilesView />}
      {activeTab === 'albums' && <AlbumsView />}
      {activeTab === 'trash' && <TrashView />}
      {activeTab === 'settings' && <SettingsView />}
    </Layout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
