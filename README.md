# Timber Manufacturing System

A comprehensive web application for managing timber manufacturing operations, connecting customers with operators, and streamlining the entire workflow from job requests to permit management.

## 🚀 Features

### Admin Dashboard
- **Overview**: Real-time statistics and analytics
- **User Management**: Manage operators, customers, and admin accounts
- **Job Management**: View, approve, and manage all job requests
- **Permit Management**: Create, issue, and manage operation permits
- **Timber Categories**: Manage timber types and categories
- **Reports**: Generate comprehensive reports and analytics
- **Messages**: Communicate with operators and customers
- **Notifications**: System-wide notification management

### Operator Portal
- **Dashboard**: View assigned jobs and pending requests
- **Job Management**: Accept, update, and complete jobs
- **Permits**: View and download operation permits
- **Availability**: Manage availability calendar
- **Profile**: Update profile, certifications, and portfolio
- **Reviews**: View customer reviews and ratings
- **Messages**: Communicate with customers and admin

### Customer Portal
- **Dashboard**: View job requests and status
- **Operator Search**: Browse and select operators
- **Job Requests**: Create and manage timber job requests
- **Timber Catalog**: Browse available timber categories
- **Profile**: Manage company profile and settings
- **Messages**: Communicate with operators and admin

## 🛠️ Tech Stack

- **Framework**: Next.js 14.2.16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4.1.9
- **UI Components**: Radix UI + Shadcn UI
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Real-time**: Supabase Realtime
- **PDF Generation**: jsPDF
- **Charts**: Recharts
- **Forms**: React Hook Form + Zod
- **Icons**: Lucide React

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18.x or higher ([Download](https://nodejs.org/))
- **npm** or **yarn** package manager
- **Git** ([Download](https://git-scm.com/))
- **Supabase Account** ([Sign up](https://supabase.com/))

## 📥 Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/timber-manufacturing-system.git
cd timber-manufacturing-system
```

### 2. Install Dependencies

```bash
npm install
```

or

```bash
yarn install
```

### 3. Environment Variables Setup

Create a `.env.local` file in the root directory:

```bash
cp .env.example .env.local
```

Add your Supabase credentials to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

**How to get your Supabase credentials:**
1. Go to your [Supabase Dashboard](https://app.supabase.com/)
2. Select your project
3. Go to **Settings** → **API**
4. Copy the **Project URL** and **anon/public key**
5. Copy the **service_role key** (keep this secret!)

### 4. Database Setup

#### Option A: Using Supabase SQL Editor (Recommended)

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Open the file `scripts/001_create_tables.sql`
4. Copy and paste the entire SQL script into the SQL Editor
5. Click **Run** to execute the script
6. (Optional) Run `scripts/029_complete_rls_fix_all_tables.sql` if you need RLS policies

#### Option B: Using Supabase CLI

```bash
# Install Supabase CLI
npm install -g supabase

# Link your project
supabase link --project-ref your-project-ref

# Run migrations
supabase db push
```

### 5. Enable Realtime (Optional)

If you want real-time updates for job requests, permits, messages, and operators:

1. Go to **Database** → **Replication** in Supabase Dashboard
2. Enable replication for the following tables:
   - `job_requests`
   - `permits`
   - `messages`
   - `operator_profiles`

### 6. Run the Development Server

```bash
npm run dev
```

or

```bash
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🏗️ Project Structure

```
timber-manufacturing-system/
├── app/                      # Next.js App Router pages
│   ├── admin/               # Admin dashboard pages
│   ├── operator/            # Operator portal pages
│   ├── customer/            # Customer portal pages
│   ├── api/                 # API routes
│   ├── login/               # Authentication pages
│   └── register/            # Registration pages
├── components/              # React components
│   ├── admin/              # Admin-specific components
│   ├── ui/                 # Reusable UI components (Shadcn)
│   └── ...                 # Other shared components
├── contexts/               # React contexts (Auth, etc.)
├── hooks/                  # Custom React hooks
├── lib/                    # Utility functions and helpers
│   ├── actions/           # Server actions
│   ├── supabase/          # Supabase client configuration
│   └── ...                # Other utilities
├── public/                 # Static assets
├── scripts/                # Database SQL scripts
├── middleware.ts           # Next.js middleware
└── package.json           # Dependencies and scripts
```

## 👥 User Roles

### Admin
- **Email**: admin@timber.com (default - change after first login)
- **Access**: Full system access, user management, permit creation

### Operator
- **Registration**: Self-register or admin-created
- **Access**: Job management, permit viewing, profile management

### Customer
- **Registration**: Self-register
- **Access**: Job requests, operator search, profile management

## 🧭 Navigation Guide

### Admin Dashboard (`/admin`)
- **Overview Tab**: System statistics and quick actions
- **Users Tab**: Manage all users (operators, customers, admins)
- **Jobs Tab**: View and manage all job requests
- **Permits Tab**: Create and manage operation permits
- **Timber Tab**: Manage timber categories
- **Reports Tab**: View analytics and reports
- **Messages Tab**: System-wide messaging
- **Notifications Tab**: Manage notifications

### Operator Dashboard (`/operator`)
- **Dashboard**: Overview of assigned jobs
- **Jobs**: View and manage job requests
- **Permits**: View and download permits
- **Availability**: Manage availability calendar
- **Profile**: Update profile information
- **Reviews**: View customer reviews
- **Settings**: Account settings

### Customer Dashboard (`/customer`)
- **Dashboard**: Overview of job requests
- **Operators**: Browse and select operators
- **Timber**: Browse timber categories
- **Profile**: Manage company profile
- **Settings**: Account settings

## 🔐 Authentication

The application uses Supabase Authentication. Users can:
- Register with email and password
- Login with credentials
- Access role-based dashboards automatically

**Default Admin Account:**
- Create your admin account through Supabase Auth or the registration page
- Update the role to "admin" in the database after registration

## 📝 Available Scripts

```bash
# Development server
npm run dev

# Production build
npm run build

# Start production server
npm start

# Lint code
npm run lint
```

## 🗄️ Database Schema

The application uses the following main tables:

- `users` - User accounts and profiles
- `operator_profiles` - Operator-specific data
- `customer_profiles` - Customer-specific data
- `job_requests` - Timber job requests
- `job_operators` - Many-to-many relationship between jobs and operators
- `permits` - Operation permits
- `timber_categories` - Timber types and categories
- `messages` - In-app messaging
- `notifications` - System notifications
- `reviews` - Customer reviews and ratings

See `scripts/001_create_tables.sql` for the complete schema.

## 🔧 Configuration

### Supabase Configuration

Ensure your Supabase project has:
- **Authentication** enabled
- **Row Level Security (RLS)** configured (or disabled for development)
- **Storage** buckets created (if using file uploads)
- **Realtime** enabled for relevant tables (optional)

### Next.js Configuration

The project is configured with:
- TypeScript strict mode
- ESLint (can be ignored during builds)
- Image optimization disabled (can be enabled for production)
- SWC minification enabled

## 🚢 Deployment

### Deploy to Vercel (Recommended)

1. Push your code to GitHub
2. Import your repository in [Vercel](https://vercel.com/)
3. Add environment variables in Vercel dashboard
4. Deploy!

### Deploy to Other Platforms

The application can be deployed to any platform that supports Next.js:
- **Netlify**
- **Railway**
- **AWS Amplify**
- **DigitalOcean App Platform**

Make sure to set all environment variables in your deployment platform.

## 🐛 Troubleshooting

### Common Issues

**Issue**: Cannot connect to Supabase
- **Solution**: Check your `.env.local` file and ensure credentials are correct

**Issue**: Database errors
- **Solution**: Ensure you've run the SQL scripts in `scripts/001_create_tables.sql`

**Issue**: Authentication not working
- **Solution**: Verify Supabase Auth is enabled and RLS policies are configured

**Issue**: Real-time updates not working
- **Solution**: Enable replication for tables in Supabase Dashboard → Database → Replication

## 📚 Additional Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Shadcn UI Documentation](https://ui.shadcn.com/)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is private and proprietary.

## 👤 Author

Your Name / Your Organization

## 🙏 Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- UI components from [Shadcn UI](https://ui.shadcn.com/)
- Database powered by [Supabase](https://supabase.com/)

---

**Note**: Remember to change default credentials and configure security settings before deploying to production!

