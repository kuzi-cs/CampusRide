import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
export const key='campusride_token';
export const api=axios.create({baseURL:process.env.EXPO_PUBLIC_API_URL,timeout:30000});
api.interceptors.request.use(async c=>{if(!process.env.EXPO_PUBLIC_API_URL) throw new Error('Set EXPO_PUBLIC_API_URL in .env'); const t=await SecureStore.getItemAsync(key);if(t)c.headers.Authorization=`Bearer ${t}`;return c;});
export const message=e=>e.response?.data?.error || (e.request?'Cannot connect to backend. Check Wi-Fi and API URL.':e.message);
