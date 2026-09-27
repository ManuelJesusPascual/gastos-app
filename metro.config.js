const http = require('http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite en web (solo para previsualizar en el navegador) necesita los archivos .wasm y
// las cabeceras que permiten SharedArrayBuffer. El HTML lo sirve un middleware de Expo anterior
// a enhanceMiddleware, así que las cabeceras se añaden a todas las respuestas del servidor de desarrollo.
config.resolver.assetExts.push('wasm');

const writeHead = http.ServerResponse.prototype.writeHead;
http.ServerResponse.prototype.writeHead = function (...args) {
  if (!this.headersSent) {
    this.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    this.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  }
  return writeHead.apply(this, args);
};

module.exports = config;
