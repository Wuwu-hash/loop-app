# Loop

**Find your people, one interest at a time.**
Loop is a social app built around interests: you follow food, film, lifestyle and the rest, share the good stuff, and keep a streak going with friends. Designed and built end to end by [Wuraola Olaibi](https://wuraolaolaibi.com).

![Loop: onboarding, home feed, a streak and a sticker unlock](docs/screens.png)

- **Try it:** [loop-lilac-pi.vercel.app](https://loop-lilac-pi.vercel.app) (the app running in a phone frame in your browser)
- **Case study:** [wuraolaolaibi.com/projects/loop](https://wuraolaolaibi.com/projects/loop)

## What's in it

- **Splash and onboarding**: a handwritten "loop" wordmark, then sign up or log in over a photo collage.
- **Profile setup**: nickname, profile picture and the interests you care about.
- **Home feed**: stories, interest tabs ("For you", Food, Lifestyle, Film & TV) and posts.
- **Posts**: post details, comment threads and creating your own post.
- **Streaks and stickers**: keep a streak with a friend and unlock stickers for what you post.
- **Search, inbox and chat, profile, collections and settings.**

## Stack

- [Expo](https://expo.dev) SDK 57 with React Native 0.86 and React 19, in TypeScript
- React Native Reanimated and Worklets for motion, react-native-svg for the wordmark and icons
- expo-blur and expo-linear-gradient for the glassy surfaces
- react-native-web for the browser version

## Run it

You'll need Node and, for iOS, Xcode with a simulator.

```bash
npm install
npx expo start --ios     # iOS simulator
npm run web              # in the browser
```

Loop is designed for iOS first. The browser build (`npm run build:web`) wraps the app in a phone mockup, which is what the live link above shows.

## Project layout

```
App.tsx              screens and navigation
src/screens/         one file per screen (Onboarding, Home, PostDetail, Inbox, ...)
src/components/      shared pieces, including the handwritten wordmark
src/constants/       content and timing (feed, interests, streaks, onboarding images)
src/state/           threads and collections
src/theme/           colours and type
assets/              fonts, images and Figma exports
```

`src/dev/flags.ts` sets where the app starts (`START_AT`), which is handy for jumping straight to a screen while working on it.
