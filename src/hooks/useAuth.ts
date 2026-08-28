import { useState, useEffect } from 'react';
import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signInAnonymously, 
  fbSignOut, 
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateAuthProfile,
  User 
} from '../lib/firebase';
import { storageService } from '../services/storageService';
import { UserProfile } from '../types';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setLoading(true);
      if (currentUser) {
        setUser(currentUser);
        try {
          const userProfile = await storageService.getUserProfile(currentUser.uid);
          let needsUpdate = false;

          if (currentUser.displayName && (userProfile.displayName === 'Curious Learner' || !userProfile.displayName)) {
            userProfile.displayName = currentUser.displayName;
            needsUpdate = true;
          }
          if (currentUser.email && userProfile.email !== currentUser.email) {
            userProfile.email = currentUser.email;
            needsUpdate = true;
          }
          if (currentUser.photoURL && userProfile.photoURL !== currentUser.photoURL) {
            userProfile.photoURL = currentUser.photoURL;
            needsUpdate = true;
          }
          if (userProfile.isAnonymous !== currentUser.isAnonymous) {
            userProfile.isAnonymous = currentUser.isAnonymous;
            needsUpdate = true;
          }

          if (needsUpdate) {
            await storageService.saveUserProfile(userProfile);
          }

          setProfile(userProfile);
        } catch (err: any) {
          console.error('Error loading user profile:', err);
        }
      } else {
        // Auto sign-in anonymously for instant friction-free access if desired
        try {
          const cred = await signInAnonymously(auth);
          setUser(cred.user);
          const p = await storageService.getUserProfile(cred.user.uid);
          setProfile(p);
        } catch (anonErr) {
          // If anonymous is disabled, create local fallback profile
          const mockUid = 'local_user_' + (localStorage.getItem('eduflow_guest_id') || Math.random().toString(36).substring(2, 9));
          localStorage.setItem('eduflow_guest_id', mockUid);
          const p = await storageService.getUserProfile(mockUid);
          setProfile(p);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const googleUser = result.user;
      
      // Load Google user profile from Firestore or local cache
      const userProfile = await storageService.getUserProfile(googleUser.uid);
      
      // If user had guest progress before logging in, preserve and merge it
      if (profile && profile.isAnonymous && (profile.xp > userProfile.xp || profile.streakDays > userProfile.streakDays)) {
        userProfile.xp = Math.max(userProfile.xp, profile.xp);
        userProfile.level = Math.floor(userProfile.xp / 200) + 1;
        userProfile.streakDays = Math.max(userProfile.streakDays, profile.streakDays);
        userProfile.streakFreezeCount = Math.max(userProfile.streakFreezeCount, profile.streakFreezeCount);
      }

      if (googleUser.displayName) {
        userProfile.displayName = googleUser.displayName;
      }
      if (googleUser.email) {
        userProfile.email = googleUser.email;
      }
      if (googleUser.photoURL) {
        userProfile.photoURL = googleUser.photoURL;
      }
      userProfile.isAnonymous = false;

      await storageService.saveUserProfile(userProfile);
      setUser(googleUser);
      setProfile(userProfile);
      return googleUser;
    } catch (err: any) {
      console.error('Google Sign-in failed:', err);
      setAuthError(err.message || 'Google sign-in was closed or failed.');
      throw err;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setAuthError(null);
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
      const emailUser = result.user;
      const userProfile = await storageService.getUserProfile(emailUser.uid);
      
      if (profile && profile.isAnonymous && (profile.xp > userProfile.xp || profile.streakDays > userProfile.streakDays)) {
        userProfile.xp = Math.max(userProfile.xp, profile.xp);
        userProfile.level = Math.floor(userProfile.xp / 200) + 1;
        userProfile.streakDays = Math.max(userProfile.streakDays, profile.streakDays);
        userProfile.streakFreezeCount = Math.max(userProfile.streakFreezeCount, profile.streakFreezeCount);
      }

      userProfile.email = emailUser.email;
      userProfile.isAnonymous = false;
      if (emailUser.displayName) {
        userProfile.displayName = emailUser.displayName;
      }
      await storageService.saveUserProfile(userProfile);
      setUser(emailUser);
      setProfile(userProfile);
      return emailUser;
    } catch (err: any) {
      console.error('Email sign in error:', err);
      let msg = err.message || 'Failed to sign in.';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        msg = 'Invalid email or password. Please check your credentials or create a new account.';
      } else if (err.code === 'auth/wrong-password') {
        msg = 'Incorrect password. Please try again.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      }
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signupWithEmail = async (email: string, pass: string, name: string) => {
    setAuthError(null);
    try {
      const result = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      const emailUser = result.user;

      if (name.trim()) {
        try {
          await updateAuthProfile(emailUser, { displayName: name.trim() });
        } catch (nameErr) {
          console.warn('Could not update display name on auth user:', nameErr);
        }
      }

      const userProfile = await storageService.getUserProfile(emailUser.uid);
      userProfile.displayName = name.trim() || 'Scholar';
      userProfile.email = emailUser.email;
      userProfile.isAnonymous = false;

      // Transfer guest progress if any
      if (profile && profile.isAnonymous) {
        userProfile.xp = Math.max(userProfile.xp, profile.xp);
        userProfile.level = Math.floor(userProfile.xp / 200) + 1;
        userProfile.streakDays = Math.max(userProfile.streakDays, profile.streakDays);
      }

      await storageService.saveUserProfile(userProfile);
      setUser(emailUser);
      setProfile(userProfile);
      return emailUser;
    } catch (err: any) {
      console.error('Email signup error:', err);
      let msg = err.message || 'Failed to create account.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'An account with this email already exists. Please sign in instead.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'Password should be at least 6 characters long.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      }
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await fbSignOut(auth);
      // Re-sign in anonymously for seamless continuous usage
      const cred = await signInAnonymously(auth);
      setUser(cred.user);
      const p = await storageService.getUserProfile(cred.user.uid);
      setProfile(p);
    } catch (err: any) {
      console.error('Sign out error:', err);
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!profile) return;
    const updated = { ...profile, ...updates };
    setProfile(updated);
    await storageService.saveUserProfile(updated);
  };

  const awardXP = async (amount: number, minutesStudied: number = 2) => {
    if (!profile) return;
    const updated = await storageService.recordActivity(profile, amount, minutesStudied);
    setProfile(updated);
    return updated;
  };

  return {
    user,
    profile,
    loading,
    authError,
    setAuthError,
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
    logout,
    updateProfile,
    awardXP,
  };
}

