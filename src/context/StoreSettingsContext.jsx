import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  DEFAULT_SHIPPING_SETTINGS,
  getLocalSettings,
  getStoreSettings,
  updateShippingSettings as apiUpdateShippingSettings
} from '../services/settingsService';

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => getLocalSettings());
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const latest = await getStoreSettings();
      setSettings(latest);
    } catch (err) {
      console.warn('Failed to refresh store settings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const updateShippingSettings = useCallback(async (newValues) => {
    const res = await apiUpdateShippingSettings(newValues);
    if (res.success && res.settings) {
      setSettings(res.settings);
    }
    return res;
  }, []);

  const resetShippingDefaults = useCallback(async () => {
    return updateShippingSettings(DEFAULT_SHIPPING_SETTINGS);
  }, [updateShippingSettings]);

  return (
    <StoreSettingsContext.Provider
      value={{
        flatShippingRate: settings.flatShippingRate,
        freeShippingThreshold: settings.freeShippingThreshold,
        shippingSettings: settings,
        loading,
        refreshSettings,
        updateShippingSettings,
        resetShippingDefaults
      }}
    >
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  const context = useContext(StoreSettingsContext);
  if (!context) {
    throw new Error('useStoreSettings must be used within a StoreSettingsProvider');
  }
  return context;
}
