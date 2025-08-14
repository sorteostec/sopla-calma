# Sopla y Calma (PWA)

Este proyecto ya trae todo para que lo ejecutes y lo agrupes como app instalable (PWA).

## Ejecutar
```bash
npm i
npm run dev
```
Abre la URL que te muestre (puedes usar `--host` para verlo en el móvil).

## Compilar
```bash
npm run build
npm run preview
```

## HTTPS y micrófono
El micrófono solo funciona en HTTPS (o `http://localhost`). Para probar en el móvil con HTTPS rápido, puedes usar un túnel como `localtunnel` o desplegar en Netlify/Vercel.

## Instalar como App (PWA)
Cuando abras la versión en HTTPS, usa “Agregar a pantalla de inicio”.

## Convertir a APK (2 alternativas)
### A) Trusted Web Activity (Bubblewrap)
1. Despliega tu PWA en HTTPS.
2. Sigue https://github.com/GoogleChromeLabs/bubblewrap para generar la APK firmada que abre tu PWA.

### B) Capacitor (WebView nativa)
1. Añade Capacitor:
```bash
npm i @capacitor/core @capacitor/cli
npx cap init sopla-calma com.tuapp.soplacalma
npm run build
npx cap add android
npx cap copy
npx cap open android
```
2. En Android Studio, compila y genera el APK (app-release.apk).

> Nota: generar un APK requiere firmarlo y usar Android Studio o herramientas de línea de comandos.
