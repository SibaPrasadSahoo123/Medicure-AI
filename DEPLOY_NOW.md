# 🚀 Deploy to Vercel NOW - Quick Guide

Your code is now on GitHub! Follow these steps to deploy:

## ✅ Code Status
- ✅ Code pushed to GitHub
- ✅ Vercel configuration ready
- ✅ Environment variables documented

## 📋 Deployment Steps (5 minutes)

### Step 1: Deploy Frontend (Client)

1. Go to: https://vercel.com/new
2. Click "Import" next to your repository: **Medicure-AI**
3. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

4. **Add Environment Variables** (click "Environment Variables"):
   ```
   VITE_API_BASE=https://YOUR_BACKEND_URL.vercel.app/api
   VITE_RAZORPAY_KEY_ID=rzp_test_RYtAGR76DXVmPm
   ```
   
   *Note: We'll update VITE_API_BASE after backend is deployed*

5. Click **Deploy**
6. **Copy the frontend URL** (e.g., https://medicure-ai-123.vercel.app)

---

### Step 2: Deploy Backend (Server)

1. Go to: https://vercel.com/new
2. Click "Import" next to **Medicure-AI** again
3. Configure:
   - **Root Directory**: `server`
   - **Framework Preset**: Other
   - **Build Command**: Leave empty
   - **Output Directory**: `.`

4. **Add Environment Variables**:
   ```
   NODE_ENV=production
   CLIENT_URL=https://YOUR_FRONTEND_URL.vercel.app
   MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/medicure_ai
   JWT_ACCESS_SECRET=your_32_char_secret_min_change_this_in_prod
   JWT_REFRESH_SECRET=your_32_char_secret_min_change_this_too
   RAZORPAY_KEY_ID=rzp_test_RYtAGR76DXVmPm
   RAZORPAY_KEY_SECRET=your_razorpay_secret
   ```

5. Click **Deploy**
6. **Copy the backend URL** (e.g., https://medicure-ai-api.vercel.app)

---

### Step 3: Update Frontend API URL

1. Go to your **frontend project** in Vercel
2. Settings → Environment Variables
3. Edit `VITE_API_BASE`
4. Change to: `https://YOUR_BACKEND_URL.vercel.app/api`
5. Save
6. Go to Deployments tab
7. Click **Redeploy** (use latest deployment)

---

### Step 4: Setup MongoDB Atlas (If not done)

1. Go to: https://www.mongodb.com/cloud/atlas/register
2. Create a **free M0 cluster**
3. Create database user (username & password)
4. Network Access → Add IP: `0.0.0.0/0` (allow from anywhere)
5. Copy connection string
6. Update `MONGODB_URI` in backend Vercel project

---

## 🎯 Test Your Deployment

### 1. Test Frontend
Visit: `https://your-frontend-url.vercel.app`
- ✅ Should load without white screen
- ✅ Login page appears
- ✅ No critical errors in console

### 2. Test Backend
Visit: `https://your-backend-url.vercel.app/api/health`
- ✅ Should return: `{"success":true,"status":"ok"}`

### 3. Test Login
- Use demo account: `patient@example.com` / `Demo@1234`
- ✅ Should login successfully
- ✅ Dashboard loads

---

## 🔑 Generate Secure JWT Secrets

For production, generate new secrets:

```bash
# Run this in terminal
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy output and use as `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`

---

## ⚡ Optional: Firebase Setup

Firebase is **optional**. App works without it using JWT auth.

To enable Firebase (for Google Sign-In):
1. Go to: https://console.firebase.google.com
2. Create project
3. Add web app
4. Copy config values
5. Add to frontend Vercel environment variables:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

---

## 💳 Razorpay Payment Setup

### For Testing:
- Using test key: `rzp_test_RYtAGR76DXVmPm`
- Test Card: `4111 1111 1111 1111`
- CVV: Any 3 digits

### For Production:
1. Go to: https://dashboard.razorpay.com
2. Complete KYC verification
3. Switch to Live Mode
4. Generate Live API keys
5. Update environment variables:
   - `VITE_RAZORPAY_KEY_ID` (frontend)
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (backend)

---

## 🐛 Troubleshooting

**White Screen:**
- Check browser console for errors
- Verify `VITE_API_BASE` is correct
- Ensure it ends with `/api`

**API Errors:**
- Verify backend is running (check health endpoint)
- Check CORS: `CLIENT_URL` must match frontend URL
- Check MongoDB connection

**Login Fails:**
- Check backend logs in Vercel dashboard
- Verify MongoDB is accessible (IP whitelist)
- Check JWT secrets are set

---

## 📱 URLs After Deployment

Your app will be live at:
- **Frontend**: https://your-frontend.vercel.app
- **Backend API**: https://your-backend.vercel.app/api
- **Health Check**: https://your-backend.vercel.app/api/health

---

## 🔄 Future Updates

To deploy updates:
```bash
git add .
git commit -m "your changes"
git push origin main
```

Vercel automatically redeploys on push! ✨

---

## 📞 Need Help?

- Check full guide: `VERCEL_DEPLOYMENT.md`
- Vercel docs: https://vercel.com/docs
- MongoDB Atlas: https://docs.atlas.mongodb.com

---

**You're almost there! 🎉**

Just follow the 4 steps above and your Medicure AI app will be live on Vercel!
