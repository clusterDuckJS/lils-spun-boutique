import React, { createContext, useContext, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';

const AdminAuthContext = createContext(null);

export const ADMIN_EMAILS = ['lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'];
export const ADMIN_EMAIL = ADMIN_EMAILS[0];

export function isAdminEmail(email) {
  return ADMIN_EMAILS.includes((email || '').trim().toLowerCase());
}

export function AdminAuthProvider({ children }) {
  const { user, session, loading, signOut } = useAuth();

  // In Supabase mode, require a real authenticated Supabase session for an authorized admin email
  const hasVerifiedSession = isSupabaseConfigured ? Boolean(session && user) : Boolean(user);
  const isAdmin = Boolean(hasVerifiedSession && isAdminEmail(user?.email));

  const adminUser = isAdmin
    ? {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.full_name || 'Boutique Administrator',
        role: 'admin'
      }
    : null;

  const loginAdmin = useCallback(async ({ email, password }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPass = password || '';

    if (!isAdminEmail(cleanEmail)) {
      return {
        success: false,
        error: 'Access restricted. Only the authorized boutique administrator email can enter the Admin Console.'
      };
    }

    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Authentication service is not configured. Please contact your developer.'
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass
      });

      if (error || !data?.user || !isAdminEmail(data.user.email)) {
        return {
          success: false,
          error: error?.message || 'Invalid administrator credentials. Please verify your email and password.'
        };
      }

      return {
        success: true,
        user: {
          id: data.user.id,
          email: data.user.email,
          name: data.user.user_metadata?.full_name || 'Boutique Administrator',
          role: 'admin'
        }
      };
    } catch (err) {
      return {
        success: false,
        error: err.message || 'Unable to authenticate. Please try again.'
      };
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    await signOut();
  }, [signOut]);

  return (
    <AdminAuthContext.Provider
      value={{
        isAdmin,
        adminUser,
        loading,
        loginAdmin,
        logoutAdmin
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
}
