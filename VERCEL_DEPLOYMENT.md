# Vercel Deployment Guide - Medicure AI

## 🚀 Deployment Steps

### Option 1: Deploy via Vercel Dashboard (Recommended)

#### Step 1: Prepare Your Repository

1. **Commit all changes:**
   ```bash
   git add .
   git commit -m "feat: Add Razorpay payment integration and Firebase optional auth"
   ```

2. **Push to GitHub:**
   ```bash
   git push origin main
   ```

#### Step 2: Deploy Frontend (Client) to Vercel

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click **"Add New Project"**
3. **Import your GitHub repository**
4. Configure the project:
   
   **Framework Preset:** Vite
   
   **Root Directory:** `client`
   
   **Build Command:** `npm run build`
   
   **Output Directory:** `dist`
   
   **Install Command:** `npm install`

5. **Add Environment Variables** (click "Environment Variables"):
   ```
   VITE_FIREBASE_API_KEY=your_firebase_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
   VITE_FIREBASE_APP_ID=1:123456:web:abc123
   VITE_API_BASE=https://your-backend-url.vercel.app/api
   VITE_RAZORPAY_KEY_ID=rzp_live_your_key_id
   ```

6. Click **"Deploy"**

#### Step 3: Deploy Backend (Server) to Vercel

1. Click **"Add New Project"** again
2. Import the **same repository**
3. Configure:
   
   **Framework Preset:** Other
   
   **Root Directory:** `server`
   
   **Build Command:** Leave empty or `npm install`
   
   **Output Directory:** `.`
   
   **Install Command:** `npm install`

4. **Add Environment Variables**:
   ```
   NODE_ENV=production
   PORT=5000
   CLIENT_URL=https://your-frontend-url.vercel.app
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/medicure_ai
   JWT_ACCESS_SECRET=your_secure_access_secret_min_32_chars
   JWT_REFRESH_SECRET=your_secure_refresh_secret_min_32_chars
   RAZORPAY_KEY_ID=rzp_live_your_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_secret
   ```

5. Click **"Deploy"**

#### Step 4: Update Frontend API URL

1. After backend deploys, **copy the backend URL**
2. Go to your **frontend project** → Settings → Environment Variables
3. Update `VITE_API_BASE` to: `https://your-backend-url.vercel.app/api`
4. **Redeploy** the frontend

---

### Option 2: Deploy via Vercel CLI

#### Install Vercel CLI

```bash
npm install -g vercel
```

#### Login to Vercel

```bash
vercel login
```

#### Deploy Frontend

```bash
cd client
vercel --prod
```

Follow prompts:
- Set up and deploy? **Y**
- Which scope? Choose your account
- Link to existing project? **N**
- Project name? `medicure-ai-frontend`
- Directory? `./` (current directory is already client)
- Override settings? **Y**
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Development Command: `npm run dev`

#### Deploy Backend

```bash
cd ../server
vercel --prod
```

Follow prompts:
- Project name? `medicure-ai-backend`
- Directory? `./`
- Override settings? **N** (or Y to customize)

#### Add Environment Variables via CLI

```bash
# Frontend
cd client
vercel env add VITE_FIREBASE_API_KEY production
vercel env add VITE_API_BASE production
vercel env add VITE_RAZORPAY_KEY_ID production

# Backend
cd ../server
vercel env add MONGODB_URI production
vercel env add JWT_ACCESS_SECRET production
vercel env add RAZORPAY_KEY_SECRET production
```

---

## ⚙️ Environment Variables Reference

### Frontend Environment Variables

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_FIREBASE_API_KEY` | No* | Firebase API key | `AIzaSy...` |
| `VITE_FIREBASE_AUTH_DOMAIN` | No* | Firebase auth domain | `project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | No* | Firebase project ID | `my-project-123` |
| `VITE_FIREBASE_STORAGE_BUCKET` | No* | Firebase storage | `project.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | No* | Firebase messaging ID | `123456789` |
| `VITE_FIREBASE_APP_ID` | No* | Firebase app ID | `1:123:web:abc` |
| `VITE_API_BASE` | Yes | Backend API URL | `https://backend.vercel.app/api` |
| `VITE_RAZORPAY_KEY_ID` | Yes** | Razorpay public key | `rzp_live_...` |

\* Firebase is optional - app works with legacy JWT authentication without it
\*\* Required for payment features

### Backend Environment Variables

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `NODE_ENV` | Yes | Environment | `production` |
| `PORT` | No | Server port (Vercel handles this) | `5000` |
| `CLIENT_URL` | Yes | Frontend URL for CORS | `https://app.vercel.app` |
| `MONGODB_URI` | Yes | MongoDB connection string | `mongodb+srv://...` |
| `JWT_ACCESS_SECRET` | Yes | JWT access token secret (min 32 chars) | `your_long_secret_string` |
| `JWT_REFRESH_SECRET` | Yes | JWT refresh token secret (min 32 chars) | `your_other_secret` |
| `RAZORPAY_KEY_ID` | Yes** | Razorpay key ID | `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Yes** | Razorpay secret key | `your_secret` |

\*\* Required for payment features

---

## 🗄️ Database Setup (MongoDB Atlas)

Since Vercel is serverless, you need a cloud MongoDB:

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a **free cluster**
3. Create a **database user**
4. **Whitelist all IPs**: `0.0.0.0/0` (for Vercel serverless functions)
5. Get your **connection string**
6. Add it to backend environment variables as `MONGODB_URI`

---

## 🔒 Security Considerations

### Production Secrets

**Generate secure secrets:**
```bash
# For JWT secrets (Node.js)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### CORS Configuration

The backend is already configured to accept requests from your frontend URL via the `CLIENT_URL` environment variable.

### Environment Variables

- ✅ **Never commit** `.env` files
- ✅ Use Vercel's environment variables UI
- ✅ Use different secrets for production vs development
- ✅ Use Razorpay **live keys** in production (not test keys)

---

## 🧪 Testing After Deployment

### 1. Test Frontend

Visit your Vercel frontend URL and check:
- ✅ App loads without white screen
- ✅ Login page appears
- ✅ Firebase warning in console (if not configured)
- ✅ Demo login works

### 2. Test Backend

```bash
curl https://your-backend-url.vercel.app/api/health
```

Should return:
```json
{"success":true,"status":"ok","service":"medicure-ai-api"}
```

### 3. Test Authentication

- Login with demo account
- Check if dashboard loads
- Verify API calls work (check Network tab)

### 4. Test Payments (if configured)

- Book an appointment with consultation fee
- Check if Razorpay checkout opens
- Use test card to complete payment

---

## 🐛 Common Issues & Solutions

### Issue 1: White Screen on Deployment

**Solution:**
- Check browser console for errors
- Verify `VITE_API_BASE` environment variable is set correctly
- Ensure frontend can reach backend (check CORS)

### Issue 2: API Calls Fail (Network Error)

**Solution:**
- Verify backend is deployed and running
- Check `CLIENT_URL` in backend env vars matches frontend URL
- Add `/api` to end of backend URL in `VITE_API_BASE`

### Issue 3: MongoDB Connection Failed

**Solution:**
- Verify MongoDB Atlas IP whitelist includes `0.0.0.0/0`
- Check `MONGODB_URI` connection string is correct
- Ensure database user has proper permissions

### Issue 4: Firebase Errors

**Solution:**
- Firebase is **optional** - app works without it
- If you see Firebase warnings, that's normal
- To enable Firebase, add all Firebase env vars

### Issue 5: Razorpay Not Working

**Solution:**
- Verify `VITE_RAZORPAY_KEY_ID` is set in frontend
- Check if using live keys (not test) in production
- Ensure `RAZORPAY_KEY_SECRET` is set in backend

### Issue 6: 404 on API Routes

**Solution:**
- Check vercel.json routing configuration
- Ensure backend `server.js` exports the app properly
- Verify build succeeded without errors

---

## 📱 Custom Domain (Optional)

1. Go to your Vercel project → Settings → Domains
2. Add your custom domain
3. Update DNS records as instructed
4. Update `CLIENT_URL` in backend if using custom domain

---

## 🔄 Continuous Deployment

Vercel automatically deploys when you push to GitHub:

```bash
git add .
git commit -m "your changes"
git push origin main
```

Vercel will:
1. Detect the push
2. Build both frontend and backend
3. Deploy automatically
4. Provide preview URLs

---

## 📊 Monitoring

Access Vercel dashboard to monitor:
- Build logs
- Runtime logs
- Performance metrics
- Error tracking

---

## 🎯 Deployment Checklist

Before deploying to production:

**Frontend:**
- [ ] Environment variables set
- [ ] `VITE_API_BASE` points to production backend
- [ ] Firebase config (if using Firebase)
- [ ] Razorpay live keys (if using payments)

**Backend:**
- [ ] MongoDB Atlas configured and accessible
- [ ] JWT secrets are strong and unique
- [ ] `CLIENT_URL` matches frontend URL
- [ ] Razorpay secrets configured
- [ ] All environment variables set

**Testing:**
- [ ] Frontend loads without errors
- [ ] Authentication works
- [ ] API calls succeed
- [ ] Payments work (if configured)
- [ ] Database operations work

---

## 📞 Support

If you encounter issues:
- Check Vercel build logs
- Review browser console errors
- Check Vercel function logs for backend errors
- Verify all environment variables are set

---

## 🚀 Quick Deploy Commands

```bash
# 1. Commit and push
git add .
git commit -m "deploy: Ready for Vercel deployment"
git push origin main

# 2. Deploy via Vercel CLI (optional)
cd client && vercel --prod
cd ../server && vercel --prod

# 3. Set environment variables
vercel env add VARIABLE_NAME production
```

Done! Your Medicure AI app will be live on Vercel! 🎉
