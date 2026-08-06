import React from 'react'
import { View, ActivityIndicator, Text, TextInput } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins'

import { AuthProvider, useAuth } from './src/store/auth'
import LoginScreen from './src/screens/LoginScreen'
import MainScreen from './src/screens/MainScreen'

const Stack = createNativeStackNavigator()

// Poppins app-wide, applied once here instead of touching every screen's
// style object. `defaultProps.style` does NOT work for this — every screen
// already passes an explicit `style` prop, which always wins over
// defaultProps. Text/TextInput are React.forwardRef components, so their
// `.render` function can be wrapped to inject fontFamily into the FINAL
// merged style, after each screen's own style is applied (their fontWeight/
// fontSize/color etc. are untouched — only the font family is added).
const patchDefaultFont = (Component) => {
  const original = Component.render
  Component.render = (props, ref) => original({ ...props, style: [{ fontFamily: 'Poppins_400Regular' }, props.style] }, ref)
}
patchDefaultFont(Text)
patchDefaultFont(TextInput)

function Root() {
  const { loading, authed } = useAuth()

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' }}>
        <ActivityIndicator size="large" color="#16a34a" />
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
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  })

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' }}>
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    )
  }

  return (
    <AuthProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Root />
      </NavigationContainer>
    </AuthProvider>
  )
}
