// Ponte entre o app (www/index.html) e os recursos nativos do celular.
// Gerado para www/native.js pelo "npm run build" (esbuild).
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { TextRecognition } from '@capacitor-mlkit/text-recognition';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

const isNative = Capacitor.isNativePlatform();

// Foto do cupom pela câmera ou pela galeria. Devolve o caminho do arquivo e um endereço para exibir.
async function photo(source) {
  const p = await Camera.getPhoto({
    source: source === 'gallery' ? CameraSource.Photos : CameraSource.Camera,
    resultType: CameraResultType.Uri,
    quality: 92,
    correctOrientation: true,
    saveToGallery: false,
    width: 2400,
  });
  return { path: p.path, webPath: p.webPath };
}

// Leitura do texto com o ML Kit. Remonta as linhas do cupom pela altura de cada trecho,
// porque o ML Kit costuma separar descrição e coluna de valores em blocos diferentes.
async function ocr(path) {
  const r = await TextRecognition.processImage({ path });
  const lines = [];
  for (const b of r.blocks || []) for (const l of b.lines || []) {
    const bb = l.boundingBox;
    if (!bb) { lines.push({ text: l.text, top: 1e9, bottom: 1e9, left: 0 }); continue; }
    lines.push({ text: l.text, top: bb.top, bottom: bb.bottom, left: bb.left });
  }
  lines.sort((a, b) => (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
  const rows = [];
  for (const l of lines) {
    const cy = (l.top + l.bottom) / 2, h = Math.max(1, l.bottom - l.top);
    const row = rows.find(r => Math.abs(r.cy - cy) < Math.min(h, r.h) * 0.55);
    if (row) { row.items.push(l); row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length; }
    else rows.push({ cy, h, items: [l] });
  }
  rows.sort((a, b) => a.cy - b.cy);
  const text = rows.map(r => r.items.sort((a, b) => a.left - b.left).map(i => i.text).join(' ')).join('\n');
  return { text, raw: r.text };
}

// QR Code da NFC-e: abre o leitor do Google Play Services (instala o módulo na primeira vez).
async function scanQR() {
  if (Capacitor.getPlatform() === 'android') {
    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      await BarcodeScanner.installGoogleBarcodeScannerModule();
      throw new Error('instalando o leitor de QR Code do Google. Tente de novo em alguns segundos');
    }
  }
  const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
  return barcodes && barcodes[0] ? barcodes[0].rawValue : null;
}

// Busca a página da nota na SEFAZ pelo HTTP nativo (sem bloqueio de CORS).
async function getPage(url) {
  const r = await CapacitorHttp.get({ url, responseType: 'text', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36', Accept: 'text/html' } });
  if (r.status >= 400) throw new Error('a SEFAZ respondeu com erro ' + r.status);
  return typeof r.data === 'string' ? r.data : String(r.data || '');
}

// Salva um arquivo e abre o menu de compartilhar (WhatsApp, Drive, e-mail...).
async function saveShare(name, text) {
  const w = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, files: [w.uri], dialogTitle: 'Salvar ou enviar backup' });
}

// Arquivo de dados do app (pasta privada, entra no backup automático do Android).
// Grava numa cópia temporária e só depois troca, para nunca corromper o arquivo principal.
async function fsRead(path) {
  try { const r = await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 }); return typeof r.data === 'string' ? r.data : null; }
  catch (e) { return null; }
}
async function fsWrite(path, data) {
  await Filesystem.writeFile({ path: path + '.tmp', data, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
  try { await Filesystem.deleteFile({ path, directory: Directory.Data }); } catch (e) {}
  await Filesystem.rename({ from: path + '.tmp', to: path, directory: Directory.Data, toDirectory: Directory.Data });
}
async function fsList(dir) {
  try { const r = await Filesystem.readdir({ path: dir, directory: Directory.Data }); return r.files.map(f => typeof f === 'string' ? f : f.name); }
  catch (e) { return []; }
}
async function fsDel(path) { try { await Filesystem.deleteFile({ path, directory: Directory.Data }); } catch (e) {} }

function onBack(fn) { App.addListener('backButton', fn); }
function onPause(fn) { App.addListener('pause', fn); }
function exit() { App.exitApp(); }

async function ready(dark) {
  try { await StatusBar.setStyle({ style: Style.Dark }); await StatusBar.setBackgroundColor({ color: dark ? '#06311c' : '#075f34' }); } catch (e) {}
  try { await SplashScreen.hide(); } catch (e) {}
}

window.Native = { isNative, platform: Capacitor.getPlatform(), photo, ocr, scanQR, getPage, saveShare, onBack, onPause, exit, ready, fs: { read: fsRead, write: fsWrite, list: fsList, del: fsDel }, src: p => Capacitor.convertFileSrc(p) };
