# 🚀 Deploy to Vercel with Firebase - Complete Guide

## ✅ Your Setup
- ✅ Using Firebase Authentication
- ✅ Code pushed to GitHub
- ✅ Ready for deployment

---

## 📋 Required: Firebase Configuration

### Get Your Firebase Credentials

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project (or create new one)
3. **For Client (Web SDK)**:
   - Settings (⚙️) → Project Settings → Your apps → Web app
   - Copy all config values

4. **For Server (Service Account)**:
   - Settings (⚙️) → Project Settings → Service Accounts
   - Click "Generate New Private Key"
   - Download JSON file (keep it secure!)

---

## 🚀 Deployment Steps

### Step 1: Deploy Frontend (Client)

1. Go to: https://vercel.com/new
2. Import repository: **Medicure-AI**
3. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

4. **Add Environment Variables**:

```bash
# Firebase Client SDK (from Firebase Console → Project Settings → Web App)
VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef1234567890

# API Endpoint (update after backend is deployed)
VITE_API_BASE=https://YOUR_BACKEND_URL.vercel.app/api

# Razorpay
VITE_RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX
```

5. Click **Deploy**
6. **Copy frontend URL** (e.g., `https://medicure-ai.vercel.app`)

---

### Step 2: Deploy Backend (Server)

1. Go to: https://vercel.com/new
2. Import **Medicure-AI** again
3. Configure:
   - **Root Directory**: `server`
   - **Framework Preset**: Other
   - **Build Command**: Leave empty
   - **Output Directory**: `.`

4. **Add Environment Variables**:

```bash
# Environment
NODE_ENV=production

# CORS - Your frontend URL
CLIENT_URL=https://YOUR_FRONTEND_URL.vercel.app

# MongoDB Atlas
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/medicure_ai?retryWrites=true&w=majority

# Firebase Server (Service Account) - From downloaded JSON file
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANB...your_private_key...\n-----END PRIVATE KEY-----

# Firebase API Key (same as client VITE_FIREBASE_API_KEY)
FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX

# Razorpay
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX
RAZORPAY_KEY_SECRET=your_razorpay_secret_key

# AI Provider (optional - for AI features)
AI_PROVIDER=mock
# OPENAI_API_KEY=sk-...
# GEMINI_API_KEY=...
```

**⚠️ Important Notes:**
- For `FIREBASE_PRIVATE_KEY`: Copy the entire key including `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----`
- Keep the `\n` characters in the private key
- The key should be on ONE LINE with `\n` as literal characters

5. Click **Deploy**
6. **Copy backend URL** (e.g., `https://medicure-ai-api.vercel.app`)

---

### Step 3: Update Frontend API URL

1. Go to **frontend project** in Vercel
2. Settings → Environment Variables
3. Edit `VITE_API_BASE`
4. Update to: `https://YOUR_BACKEND_URL.vercel.app/api`
5. **Save** and **Redeploy**

---

### Step 4: Setup MongoDB Atlas

1. Go to: https://www.mongodb.com/cloud/atlas/register
2. Create **Free M0 Cluster**
3. Database Access → Add Database User:
   - Username: `medicure_admin`
   - Password: Generate secure password
   - Database User Privileges: **Read and write to any database**

4. Network Access → IP Access List:
   - Click **Add IP Address**
   - Choose **Allow Access from Anywhere** (`0.0.0.0/0`)
   - This is required for Vercel serverless functions

5. Get connection string:
   - Databases → Connect → Connect your application
   - Copy connection string
   - Replace `<password>` with your database user password
   - Replace `<dbname>` with `medicure_ai`

Example:
```
mongodb+srv://medicure_admin:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/medicure_ai?retryWrites=true&w=majority
```

---

## 🔥 Firebase Setup Steps

### Enable Authentication

1. Firebase Console → Authentication → Sign-in method
2. Enable **Email/Password**
3. Enable **Google** (if you want Google Sign-In)

### Setup Firestore (Optional)

1. Firebase Console → Firestore Database
2. Create database
3. Start in **production mode**
4. Choose region closest to your users

### Add Web App (if not done)

1. Firebase Console → Project Settings
2. Your apps → Add app → Web (</> icon)
3. Register app: `Medicure AI Web`
4. Copy the config (you need this for frontend env vars)

---

## 🧪 Testing After Deployment

### 1. Test Frontend
Visit: `https://your-frontend-url.vercel.app`
- ✅ App loads without white screen
- ✅ Login page appears
- ✅ No Firebase errors in console

### 2. Test Backend Health
Visit: `https://your-backend-url.vercel.app/api/health`

Should return:
```json
{"success":true,"status":"ok","service":"medicure-ai-api"}
```

### 3. Test Authentication

**Register New Account:**
1. Go to Register page
2. Fill in details
3. Submit
4. Should create account successfully

**Login:**
1. Use registered account
2. Should login successfully
3. Dashboard loads

### 4. Test Firebase Auth
Check Firebase Console → Authentication → Users
- New users should appear here after registration

---

## 🔑 Environment Variables Checklist

### Frontend (Vercel)
- [ ] `VITE_FIREBASE_API_KEY`
- [ ] `VITE_FIREBASE_AUTH_DOMAIN`
- [ ] `VITE_FIREBASE_PROJECT_ID`
- [ ] `VITE_FIREBASE_STORAGE_BUCKET`
- [ ] `VITE_FIREBASE_MESSAGING_SENDER_ID`
- [ ] `VITE_FIREBASE_APP_ID`
- [ ] `VITE_API_BASE`
- [ ] `VITE_RAZORPAY_KEY_ID`

### Backend (Vercel)
- [ ] `NODE_ENV=production`
- [ ] `CLIENT_URL` (your frontend URL)
- [ ] `MONGODB_URI`
- [ ] `FIREBASE_PROJECT_ID`
- [ ] `FIREBASE_CLIENT_EMAIL`
- [ ] `FIREBASE_PRIVATE_KEY`
- [ ] `FIREBASE_API_KEY`
- [ ] `RAZORPAY_KEY_ID`
- [ ] `RAZORPAY_KEY_SECRET`

---

## 🐛 Troubleshooting

### Firebase Auth Errors

**Error: "Firebase not configured"**
- Check all VITE_FIREBASE_* variables are set in frontend
- Verify values match Firebase Console

**Error: "Invalid credentials"**
- Backend: Check FIREBASE_PRIVATE_KEY is complete
- Backend: Verify FIREBASE_CLIENT_EMAIL is correct
- Backend: Ensure FIREBASE_PROJECT_ID matches your project

**Error: "User not found"**
- User needs to register first
- Check Firebase Console → Authentication for user list

### MongoDB Connection Errors

**Error: "MongoNetworkError"**
- Verify IP whitelist includes `0.0.0.0/0`
- Check MONGODB_URI is correct
- Ensure database user has correct password

### CORS Errors

**Error: "CORS policy"**
- Backend: Verify CLIENT_URL matches frontend URL exactly
- Include `https://` in CLIENT_URL
- No trailing slash in CLIENT_URL

### Private Key Issues

**Error: "Invalid key format"**
```bash
# Private key should be on ONE LINE with \n as literal text:
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----

# NOT multiple lines like:
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----
MIIEvQ...
-----END PRIVATE KEY-----
```

To convert multi-line key to single line:
```bash
# In terminal (macOS/Linux)
cat key.json | jq -r '.private_key' | awk '{printf "%s\\n", $0}'

# Or manually: Replace each newline with literal \n
```

---

## 💳 Razorpay Production Setup

### For Testing (Use test keys):
```
VITE_RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXX
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXX
RAZORPAY_KEY_SECRET=test_secret_XXXXXXXXXX
```

### For Production:
1. Go to: https://dashboard.razorpay.com
2. Complete KYC verification
3. Switch to **Live Mode**
4. Settings → API Keys → Generate Live Keys
5. Update environment variables with live keys:
   ```
   VITE_RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX
   RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX
   RAZORPAY_KEY_SECRET=live_secret_XXXXXXXXXX
   ```

---

## 🔄 Deploy Updates

Future code updates:
```bash
git add .
git commit -m "your changes"
git push origin main
```

Vercel automatically redeploys! ✨

---

## 📱 Final URLs

After deployment, you'll have:
- **Frontend**: `https://your-app-name.vercel.app`
- **Backend**: `https://your-api-name.vercel.app`
- **Health Check**: `https://your-api-name.vercel.app/api/health`

---

## 📞 Support Resources

- **Vercel Docs**: https://vercel.com/docs
- **Firebase Docs**: https://firebase.google.com/docs
- **MongoDB Atlas**: https://docs.atlas.mongodb.com
- **Razorpay Docs**: https://razorpay.com/docs

---

**🎉 You're ready to deploy! Follow the steps above and your app will be live!**
