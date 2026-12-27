import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';
import { Tables } from '@/integrations/supabase/types';

export type Profile = Tables<"profiles">;

/**
 * A reusable hook to fetch the authenticated user and their corresponding public profile.
 * It centralizes the data fetching logic and provides a consistent data contract.
 */
export const useProfile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfileData = useCallback(async () => {
    setLoading(true);

    const {
      data: { user: currentUser },
      error: sessionError,
    } = await supabase.auth.getUser();

    if (sessionError || !currentUser) {
      setLoading(false);
      setUser(null);
      setSession(null);
      setProfile(null);
      setUserRole(null);
      return;
    }

    const { data: { session: currentSession } } = await supabase.auth.getSession();
    setUser(currentUser);
    setSession(currentSession);

    // Fetch profile
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .single();

    if (profileError) {
      console.error('Error fetching profile:', profileError.message);
      setProfile(null);
    } else if (profileData) {
      setProfile(profileData);
    }

    // Fetch role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', currentSession.user.id)
      .maybeSingle();

    if (roleData) {
      setUserRole(roleData.role);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProfileData();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        setUser(session?.user ?? null);
        setSession(session);
        fetchProfileData();
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setSession(null);
        setProfile(null);
        setUserRole(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [fetchProfileData]);

  return { user, session, profile, userRole, loading, refreshProfile: fetchProfileData };
};
