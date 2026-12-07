import React from 'react';import {Stack} from 'expo-router';import {AuthProvider} from '../src/auth';import {StatusBar} from 'expo-status-bar';
export default function Layout(){return <AuthProvider><StatusBar style="dark"/><Stack screenOptions={{headerShown:false}}/></AuthProvider>}
