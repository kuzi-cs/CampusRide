import React,{createContext,useContext,useEffect,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
import {api,key} from './api';
const Context=createContext(null);
export function AuthProvider({children}){const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
const refresh=async()=>{const {data}=await api.get('/users/me');setUser(data);return data;};
const logout=async()=>{await SecureStore.deleteItemAsync(key);setUser(null);};
useEffect(()=>{(async()=>{try{if(await SecureStore.getItemAsync(key))await refresh();}catch(e){if(e.response?.status===401)await SecureStore.deleteItemAsync(key);}finally{setLoading(false);}})();},[]);
useEffect(()=>{const id=api.interceptors.response.use(r=>r,async e=>{if(e.response?.status===401&&!e.config?.url?.startsWith('/auth/')&&!e.config?.url?.endsWith('/password')){await SecureStore.deleteItemAsync(key);setUser(null);}return Promise.reject(e);});return()=>api.interceptors.response.eject(id);},[]);
const authenticate=async(path,body)=>{const {data}=await api.post(path,body);await SecureStore.setItemAsync(key,data.token);setUser(data.user);};
return <Context.Provider value={{user,loading,refresh,logout,login:(body)=>authenticate('/auth/login',body),register:(body)=>authenticate('/auth/register',body)}}>{children}</Context.Provider>}
export const useAuth=()=>useContext(Context);
