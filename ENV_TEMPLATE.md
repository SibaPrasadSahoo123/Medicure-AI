# Environment Variables Template for Vercel Deployment

## 📋 Frontend Environment Variables
*Add these in Vercel → Your Frontend Project → Settings → Environment Variables*

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_API_BASE=
VITE_RAZORPAY_KEY_ID=
```

---

## 📋 Backend Environment Variables
*Add these in Vercel → Your Backend Project → Settings → Environment Variables*

```
NODE_ENV=production
CLIENT_URL=
MONGODB_URI=
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
FIREBASE_API_KEY=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
AI_PROVIDER=mock
```

---

## 🔍 Where to Get These Values

### Frontend Variables

| Variable | Where to Find |
|----------|---------------|
| `VITE_FIREBASE_API_KEY` | Firebase Console → Settings → Your Web App → Config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Same as above |
| `VITE_FIREBASE_PROJECT_ID` | Same as above |
| `VITE_FIREBASE_STORAGE_BUCKET` | Same as above |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Same as above |
| `VITE_FIREBASE_APP_ID` | Same as above |
| `VITE_API_BASE` | Your backend URL + `/api` (e.g., `https://backend.vercel.app/api`) |
| `VITE_RAZORPAY_KEY_ID` | Razorpay Dashboard → Settings → API Keys |

### Backend Variables

| Variable | Where to Find |
|----------|---------------|
| `NODE_ENV` | Set to `production` |
| `CLIENT_URL` | Your frontend URL (e.g., `https://frontend.vercel.app`) |
| `MONGODB_URI` | MongoDB Atlas → Databases → Connect → Connection String |
| `FIREBASE_PROJECT_ID` | Firebase Console → Settings → Project ID |
| `FIREBASE_CLIENT_EMAIL` | Firebase Console → Service Accounts → Downloaded JSON → `client_email` |
| `FIREBASE_PRIVATE_KEY` | Same JSON file → `private_key` (keep it on ONE line with `\n`) |
| `FIREBASE_API_KEY` | Same as `VITE_FIREBASE_API_KEY` |
| `RAZORPAY_KEY_ID` | Razorpay Dashboard → Settings → API Keys → Key ID |
| `RAZORPAY_KEY_SECRET` | Same place → Key Secret (keep it secret!) |

---

## 📝 Example Values (DO NOT USE - Replace with yours!)

### Frontend Example:
```
VITE_FIREBASE_API_KEY=AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234567
VITE_FIREBASE_AUTH_DOMAIN=my-medicure-app.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=my-medicure-app
VITE_FIREBASE_STORAGE_BUCKET=my-medicure-app.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abc123def456ghi789
VITE_API_BASE=https://medicure-api.vercel.app/api
VITE_RAZORPAY_KEY_ID=rzp_live_AbCdEfGhIjKlMnOp
```

### Backend Example:
```
NODE_ENV=production
CLIENT_URL=https://medicure-app.vercel.app
MONGODB_URI=mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/medicure_ai?retryWrites=true&w=majority
FIREBASE_PROJECT_ID=my-medicure-app
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@my-medicure-app.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQE...\n-----END PRIVATE KEY-----
FIREBASE_API_KEY=AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234567
RAZORPAY_KEY_ID=rzp_live_AbCdEfGhIjKlMnOp
RAZORPAY_KEY_SECRET=YourSecretKeyHere123456789
AI_PROVIDER=mock
```

---

## ⚠️ Important Notes

1. **FIREBASE_PRIVATE_KEY**: Must be on ONE line with `\n` as literal text characters
2. **CLIENT_URL**: Must match your frontend URL exactly (including `https://`)
3. **VITE_API_BASE**: Must end with `/api`
4. **MONGODB_URI**: Whitelist `0.0.0.0/0` in MongoDB Atlas
5. **Razorpay**: Use test keys for testing, live keys for production

---

## 🧪 Quick Test

After setting all variables:

1. **Frontend Health**: Visit `https://your-frontend.vercel.app` - Should load app
2. **Backend Health**: Visit `https://your-backend.vercel.app/api/health` - Should return JSON
3. **Auth Test**: Try to register/login - Should work

---

## 📞 Having Issues?

Check:
- All variables are set (no empty values)
- No extra spaces before/after values
- Private key format is correct (one line with `\n`)
- MongoDB IP whitelist includes `0.0.0.0/0`
- URLs don't have trailing slashes

See `DEPLOY_FIREBASE.md` for detailed troubleshooting guide.
