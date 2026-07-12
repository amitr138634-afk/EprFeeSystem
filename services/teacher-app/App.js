import React from 'react'
import { View, ActivityIndicator } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

import { AuthProvider, useAuth } from './src/store/auth'
import LoginScreen from './src/screens/LoginScreen'
import MainScreen from './src/screens/MainScreen'

const Stack = createNativeStackNavigator()

function Root() {
  const { loading, authed } = useAuth()

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    )
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {authed
        ? <Stack.Screen name="Main" component={MainScreen} />
        : <Stack.Screen name="Login" component={LoginScreen} />}
    </Stack.Navigator>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Root />
      </NavigationContainer>
    </AuthProvider>
  )
}
