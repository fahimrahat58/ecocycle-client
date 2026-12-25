 <div align="center">

# ♻️ EcoCycle
### Smart Waste Collection & Recycling Management Platform

A modern role-based platform that connects customers, collection operators, and administrators to simplify waste collection, payment management, and recycling operations.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-EcoCycle-16a34a?style=for-the-badge&logo=vercel&logoColor=white)](https://ecocycle-client-jet.vercel.app/)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/fahimrahat58/ecocycle-client)

</div>

---

## 📸 Screenshots

<!-- Add your screenshots inside the screenshots folder -->

| Landing Page | Customer Dashboard |
|:---:|:---:|
| ![Homepage](./screenshots/homepage.png) | ![Customer Dashboard](./screenshots/customer-dashboard.png) |

| Admin Dashboard | Operator Dashboard |
|:---:|:---:|
| ![Admin Dashboard](./screenshots/admin-dashboard.png) | ![Operator Dashboard](./screenshots/operator-dashboard.png) |

| Collection Request | Recycling Results |
|:---:|:---:|
| ![Create Request](./screenshots/create-request.png) | ![Recycling Results](./screenshots/recycling-results.png) |

---

## 🌱 About The Project

EcoCycle is a smart waste collection and recycling management platform designed to make waste management more organized, transparent, and efficient.

The platform allows customers to request waste collection, track their requests, manage payments, and view recycling results.

Operators can manage assigned collection requests and record collected waste quantities, while administrators manage the complete platform.

### 🔄 Complete Workflow

**Request → Review → Assignment → Collection → Payment → Processing → Recycling Results**

---

## ✨ Key Features

### 👤 Customer Features
- User registration and secure authentication.
- Browse available waste categories.
- Submit multi-category waste collection requests.
- Select service areas and preferred pickup details.
- Track collection request status.
- View request history and details.
- View payment information and transaction status.
- Access recycling results.
- View dashboard analytics and statistics.
- Receive in-app notifications.
- Upload and manage documents.
- Access EcoCycle AI Assistant.
- Manage personal profile.

### 🚚 Operator Features
- Dedicated operator dashboard.
- View assigned collection requests.
- Manage pickup assignments.
- Update collection progress.
- Record actual collected waste quantities.
- Add collection information and notes.
- View collection analytics.
- Monitor assignment status.
- Manage profile and notifications.

### 🛠️ Admin Features
- Dedicated admin dashboard.
- Manage customers and operators.
- Create, update, and manage waste categories.
- Manage service areas.
- Manage recycling centers.
- Review and manage collection requests.
- Assign operators to collection requests.
- Monitor payment activities.
- View platform analytics.
- Manage notifications.
- View detailed collection information.

### 📊 Additional Features
- Role-based access control.
- Interactive dashboard analytics.
- Request and payment status tracking.
- Responsive user interface.
- Light and dark theme support.
- Form validation and error handling.
- Loading skeletons and empty states.
- Toast notifications and confirmation dialogs.
- Stripe payment integration (when configured).

---

## 🧰 Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Frontend Framework |
| React 19 | UI Library |
| TypeScript | Type Safety |
| Tailwind CSS 4 | Styling |
| Better Auth | Authentication |
| MongoDB | Authentication Data Storage |
| Recharts | Dashboard Charts |
| Stripe | Payment Integration |
| Vercel | Deployment |

---

## 🏗️ Project Architecture

```text
src/
├── app/
│   ├── admin/
│   │   └── dashboard/
│   ├── dashboard/
│   ├── operator/
│   │   └── dashboard/
│   ├── login/
│   ├── register/
│   ├── services/
│   ├── waste-categories/
│   └── payment/
│
├── components/
│   ├── admin/
│   ├── charts/
│   ├── customer/
│   ├── operator/
│   ├── profile/
│   ├── layout/
│   └── ui/
│
├── hooks/
│
└── lib/

public/
screenshots/
```

---

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/fahimrahat58/ecocycle-client.git
```

### 2. Navigate to the Project

```bash
cd ecocycle-client
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the root directory.

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api

BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000

BETTER_AUTH_SECRET=your_better_auth_secret

MONGODB_URI=your_mongodb_connection_string

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Important:**
- Configure the separate EcoCycle backend API.
- Set up MongoDB and Better Auth credentials.
- Google OAuth credentials are optional.
- Configure Stripe credentials and webhook handling on the backend for payment functionality.
- Never expose secret environment variables publicly.

### 5. Run Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 6. Build for Production

```bash
npm run build
```

### 7. Run Production Server

```bash
npm start
```

### 8. Run ESLint

```bash
npm run lint
```

---

## 🔐 User Roles & Dashboard Routes

| Role | Dashboard Route |
|---|---|
| Customer | `/dashboard` |
| Operator | `/operator/dashboard` |
| Admin | `/admin/dashboard` |

Each role has its own dashboard and permission-based functionality.

---

## 🔄 How EcoCycle Works

1. **Customer Request:** Customers submit waste collection requests by selecting waste categories and pickup information.
2. **Admin Review:** Administrators review requests and assign available operators.
3. **Waste Collection:** Operators collect waste and record actual collected quantities.
4. **Payment:** Customers complete payment based on the recorded collection information.
5. **Processing:** Collected waste is processed and categorized.
6. **Recycling Results:** Customers can view recycling results and collection information through their dashboard.

---

## 🚀 Live Demo

**Live Website:**  
https://ecocycle-client-jet.vercel.app/

**GitHub Repository:**  
https://github.com/fahimrahat58/ecocycle-client

---

## 📸 Screenshot Setup

To display your actual project screenshots:

1. Create a `screenshots` folder in the project root.
2. Capture screenshots from your live application.
3. Save them using the following filenames:

```text
screenshots/
├── homepage.png
├── customer-dashboard.png
├── admin-dashboard.png
├── operator-dashboard.png
├── create-request.png
└── recycling-results.png
```

4. Push the screenshots folder to GitHub.

The README will automatically display them.

---

## 👨‍💻 Author

**Fahim Muntasir Rahat**

Full Stack Developer | MERN Stack Developer

- GitHub: https://github.com/fahimrahat58
- Project: https://ecocycle-client-jet.vercel.app/

---

<div align="center">

### ♻️ Building Cleaner Communities Through Smarter Recycling.

**EcoCycle — Making Waste Management Smarter, Easier, and More Sustainable.**

</div>
