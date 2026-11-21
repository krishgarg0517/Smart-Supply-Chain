import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, businessAPI } from '../api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);

  const initAuth = async () => {
    const token = localStorage.getItem('supplyai_token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const res = await authAPI.getMe();
      setUser(res.data.user);
      setBusinesses(res.data.businesses || []);

      const savedBizId = localStorage.getItem('supplyai_business_id');
      if (res.data.businesses && res.data.businesses.length > 0) {
        const found = res.data.businesses.find(b => String(b.id) === String(savedBizId));
        const active = found || res.data.businesses[0];
        setBusiness(active);
        localStorage.setItem('supplyai_business_id', active.id);
      } else {
        setBusiness(null);
      }
    } catch (err) {
      console.error('Auth verification failed', err);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initAuth();
  }, []);

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password });
    localStorage.setItem('supplyai_token', res.data.access_token);
    await initAuth();
    return res.data;
  };

  const register = async (email, fullName, password) => {
    const res = await authAPI.register({ email, full_name: fullName, password });
    localStorage.setItem('supplyai_token', res.data.access_token);
    await initAuth();
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('supplyai_token');
    localStorage.removeItem('supplyai_business_id');
    setUser(null);
    setBusiness(null);
    setBusinesses([]);
  };

  const switchBusiness = (bizId) => {
    const found = businesses.find(b => String(b.id) === String(bizId));
    if (found) {
      setBusiness(found);
      localStorage.setItem('supplyai_business_id', found.id);
      window.location.reload();
    }
  };

  const createBusiness = async (bizData) => {
    const res = await businessAPI.createBusiness(bizData);
    const newBiz = res.data;
    setBusinesses(prev => [...prev, newBiz]);
    setBusiness(newBiz);
    localStorage.setItem('supplyai_business_id', newBiz.id);
    return newBiz;
  };

  const refreshBusiness = async () => {
    try {
      const res = await authAPI.getMe();
      setBusinesses(res.data.businesses || []);
      const savedBizId = localStorage.getItem('supplyai_business_id');
      if (res.data.businesses && res.data.businesses.length > 0) {
        const found = res.data.businesses.find(b => String(b.id) === String(savedBizId));
        setBusiness(found || res.data.businesses[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        business,
        businesses,
        loading,
        login,
        register,
        logout,
        switchBusiness,
        createBusiness,
        refreshBusiness,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
