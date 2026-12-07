import React,{useState,useCallback} from 'react';
import {View,Text,TextInput,Pressable,ScrollView,StyleSheet,ActivityIndicator,Alert as RNAlert,Platform,RefreshControl} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from 'expo-router';
import {message} from './api';
const Alert = Platform.OS === 'web' ? {
  alert: (title, msg, buttons) => {
    const text = [title, msg].filter(Boolean).join('\n\n');
    if (!buttons || buttons.length < 2) { window.alert(text); return; }
    const action = buttons.find(b => b.style !== 'cancel');
    if (window.confirm(text) && action && action.onPress) action.onPress();
  }
} : RNAlert;
export const C={blue:'#2563eb',dark:'#0f172a',muted:'#64748b',bg:'#f8fafc',border:'#e2e8f0',green:'#15803d',red:'#b91c1c'};
export const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const directionLabel=d=>d==='morning'?'To campus':'From campus';
export const tripTime=r=>`${r.selectedTime || `${r.earliestTime}–${r.latestTime}`} · ${r.direction==='morning'?'Campus arrival':'Campus departure'}`;
export function Page({title,subtitle,children,onRefresh,refreshing=false}){return <SafeAreaView style={s.safe} edges={['top']}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page} refreshControl={onRefresh?<RefreshControl refreshing={refreshing} onRefresh={onRefresh}/>:undefined}><Text style={s.title}>{title}</Text>{subtitle?<Text style={s.muted}>{subtitle}</Text>:null}{children}</ScrollView></SafeAreaView>}
export function Card({children}){return <View style={s.card}>{children}</View>}
export function Heading({children}){return <Text style={s.heading}>{children}</Text>}
export function Muted({children}){return <Text style={s.muted}>{children}</Text>}
export function Field({label,...props}){return <View style={{gap:5}}><Text style={s.label}>{label}</Text><TextInput placeholderTextColor={C.muted} style={s.input} {...props}/></View>}
export function Button({title,onPress,busy=false,disabled=false,secondary=false,danger=false}){return <Pressable accessibilityRole="button" disabled={busy||disabled} onPress={onPress} style={[s.button,secondary&&{backgroundColor:'#eff6ff'},danger&&{backgroundColor:C.red},(busy||disabled)&&{opacity:.5}]}>{busy?<ActivityIndicator color={secondary?C.blue:'white'}/>:<Text style={{fontWeight:'700',color:secondary?C.blue:'white',textAlign:'center'}}>{title}</Text>}</Pressable>}
export function Choices({options,value,onChange}){return <View style={s.row}>{options.map(o=>{const x=typeof o==='string'?{label:o,value:o}:o;return <Pressable key={x.value} onPress={()=>onChange(x.value)} style={[s.choice,value===x.value&&{backgroundColor:'#dbeafe',borderColor:C.blue}]}><Text style={{color:value===x.value?C.blue:C.dark}}>{x.label}</Text></Pressable>})}</View>}
export function ErrorText({error}){const text=typeof error==='string'?error:(error&&error.message)||(error?JSON.stringify(error):'');return text?<Text style={{color:C.red}}>{text}</Text>:null}
export function useLoad(fn){const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const load=useCallback(async()=>{setBusy(true);setError('');try{setData(await fn());}catch(e){setError(message(e));}finally{setBusy(false);}},[fn]);useFocusEffect(useCallback(()=>{load();},[load]));return {data,busy,error,load};}
export function useAction(){const [busy,setBusy]=useState(false);const run=async fn=>{if(busy)return;setBusy(true);try{await fn();}catch(e){Alert.alert('CampusRide',message(e));}finally{setBusy(false);}};return {busy,run};}
export const confirm=(title,fn)=>Alert.alert(title,'Are you sure?',[{text:'Cancel',style:'cancel'},{text:'Continue',style:'destructive',onPress:fn}]);
export const s=StyleSheet.create({safe:{flex:1,backgroundColor:C.bg},page:{padding:20,gap:14,paddingBottom:40},title:{fontSize:29,fontWeight:'800',color:C.dark},heading:{fontSize:18,fontWeight:'700',color:C.dark},muted:{color:C.muted,lineHeight:20},label:{fontWeight:'600',color:C.dark},card:{backgroundColor:'white',borderWidth:1,borderColor:C.border,borderRadius:16,padding:16,gap:12},input:{backgroundColor:'white',borderColor:C.border,borderWidth:1,borderRadius:10,padding:13,color:C.dark,fontSize:16},button:{padding:15,borderRadius:12,backgroundColor:C.blue,alignItems:'center'},row:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{padding:10,borderWidth:1,borderColor:C.border,borderRadius:10,backgroundColor:'white'}});
