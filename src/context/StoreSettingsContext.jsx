import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  DEFAULT_SHIPPING_SETTINGS,
  DEFAULT_HERO_IMAGE_URL,
  getLocalSettings,
  getLocalHeroImage,
  getStoreSettings,
  updateShippingSettings as apiUpdateShippingSettings,
  updateHeroImage as apiUpdateHeroImage
} from '../services/settingsService';

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => ({
    ...getLocalSettings(),
    heroImageUrl: getLocalHeroImage(),
    heroColumnMissing: false
  }));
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
      setSettings((prev) => ({
        ...prev,
        flatShippingRate: res.settings.flatShippingRate,
        freeShippingThreshold: res.settings.freeShippingThreshold
      }));
    }
    return res;
  }, []);

  const resetShippingDefaults = useCallback(async () => {
    return updateShippingSettings(DEFAULT_SHIPPING_SETTINGS);
  }, [updateShippingSettings]);

  const updateHeroImage = useCallback(
    async (payload) => {
      const res = await apiUpdateHeroImage({
        ...payload,
        previousHeroUrl: settings.heroImageUrl
      });
      if (res.success) {
        setSettings((prev) => ({
          ...prev,
          heroImageUrl: res.heroImageUrl ?? null,
          heroColumnMissing: Boolean(res.heroColumnMissing)
        }));
      }
      return res;
    },
    [settings.heroImageUrl]
  );

  const resetHeroImage = useCallback(async () => {
    return updateHeroImage({ resetToDefault: true });
  }, [updateHeroImage]);

  const heroImageUrl = settings.heroImageUrl || null;
  const resolvedHeroImageUrl = heroImageUrl || DEFAULT_HERO_IMAGE_URL;

  return (
    <StoreSettingsContext.Provider
      value={{
        flatShippingRate: settings.flatShippingRate,
        freeShippingThreshold: settings.freeShippingThreshold,
        heroImageUrl,
        resolvedHeroImageUrl,
        heroColumnMissing: Boolean(settings.heroColumnMissing),
        shippingSettings: settings,
        loading,
        refreshSettings,
        updateShippingSettings,
        resetShippingDefaults,
        updateHeroImage,
        resetHeroImage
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
