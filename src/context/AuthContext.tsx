"use client";

import * as React from 'react';
import { supabase } from '../lib/supabase';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithPhone: (phone: string, password: string, isSignUp?: boolean, name?: string, address?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);

  const fetchUserData = React.useCallback(async (userId: string, metadata: any) => {
    try {
      const { data } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (data) {
        setUser({ 
          id: userId, 
          name: data.name || metadata?.full_name || 'User', 
          phone: data.phone || metadata?.phone || '',
          address: data.address || metadata?.address || '',
          role: data.role || 'user'
        });
      }
    } catch (err) {
      console.error('Error fetching user data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;

      if (session?.user) {
        // Optimistically set user from metadata to stop loading spinner immediately
        const metadata = session.user.user_metadata;
        setUser({ 
          id: session.user.id, 
          name: metadata?.full_name || 'User', 
          phone: metadata?.phone || '',
          address: metadata?.address || '',
          role: 'user'
        });
        setLoading(false);
        
        // Fetch full profile data in background
        fetchUserData(session.user.id, metadata);
      } else {
        setLoading(false);
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const metadata = session.user.user_metadata;
        // If we don't have a user yet, set it optimistically
        setUser(prev => prev ? prev : { 
          id: session.user.id, 
          name: metadata?.full_name || 'User', 
          phone: metadata?.phone || '',
          address: metadata?.address || '',
          role: 'user'
        });
        fetchUserData(session.user.id, metadata);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserData]);

  const signInWithPhone = React.useCallback(async (phone: string, password: string, isSignUp: boolean = false, name?: string, address?: string) => {
    const internalEmail = `${phone.replace(/\D/g, '')}@flashbite.user`;
    
    if (isSignUp) {
      const { data: authData, error } = await supabase.auth.signUp({ 
        email: internalEmail, 
        password,
        options: {
          data: {
            full_name: name,
            address: address,
            phone: phone
          }
        }
      });
      if (error) throw error;

      if (authData.user) {
        await supabase.from('users').insert([{
          id: authData.user.id,
          name: name,
          phone: phone,
          address: address,
          role: 'user'
        }]);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ 
        email: internalEmail, 
        password 
      });
      if (error) throw error;
    }
  }, []);

  const signOut = React.useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const contextValue = React.useMemo(() => ({
    user,
    loading,
    signInWithPhone,
    signOut
  }), [user, loading, signInWithPhone, signOut]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
