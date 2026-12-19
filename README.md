# Econota

Seu assistente de compras: lê notas fiscais de mercado (QR Code da NFC-e ou foto do cupom), organiza os itens e acompanha o histórico de preços.

## Como testar no celular (Android)

1. Abra **Releases** neste repositório pelo navegador do celular (logado no GitHub).
2. Baixe o arquivo `Econota-0.9.X.apk` da versão mais recente.
3. Toque no arquivo para instalar. Na primeira vez, permita "instalar apps desta fonte".
4. Versões novas instalam por cima e mantêm os seus dados.

Cada envio para a branch `main` gera um APK novo automaticamente (aba **Actions**, cerca de 10 minutos).

## Estrutura

- `www/index.html` — o app inteiro (telas, leitura, histórico, gastos).
- `src/native.js` — ponte para os recursos nativos: câmera, ML Kit (texto e QR Code), HTTP nativo para a SEFAZ, compartilhar arquivo, botão voltar.
- `android/` — projeto Android gerado pelo Capacitor.
- `.github/workflows/android.yml` — compila e publica o APK.

## Desenvolvimento local

```bash
npm install
npm run sync          # gera www/native.js e copia para o Android
npx cap open android  # abre no Android Studio (emulador ou celular via USB)
```

Requer Node 24 e JDK 21.

## Assinatura

Os APKs de teste usam a chave `android/app/econota-test.jks` (senha no `build.gradle`) para que as atualizações instalem por cima. **Antes de publicar na Play Store, gere uma chave própria e guarde-a como segredo do GitHub.**
