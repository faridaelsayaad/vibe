# Vibe - AI Code Generator

An AI-powered web application that generates and executes code based on natural language descriptions.

## Prerequisites

- **Node.js** (v18 or higher)
- **npm** (comes with Node.js)

## Quick Setup

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd vibe
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
# Database
DATABASE_URL="file:./prisma/dev.db"

# Clerk Authentication (get from https://clerk.com)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

# OpenAI API (or compatible API)
OPENCODE_API_KEY=your_openai_api_key
OPENCODE_BASE_URL=https://api.openai.com/v1
OPENCODE_MODEL=gpt-4o-mini

# E2B Code Interpreter (get from https://e2b.dev)
E2B_API_KEY=your_e2b_api_key

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000



### 4. Set Up the Database

```bash
npx prisma generate
npx prisma migrate deploy
```

### 5. Run the Development Servers

You need to run **two servers** - the Next.js app and Inngest (for background jobs).

**Terminal 1 - Next.js App:**
```bash
npm run dev
```

**Terminal 2 - Inngest Dev Server:**
```bash
npx inngest-cli@latest dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The Inngest dev server will run on [http://localhost:8288](http://localhost:8288) where you can see background jobs.

## How to Get API Keys

### Clerk (Authentication)
1. Go to [https://clerk.com](https://clerk.com)
2. Create a free account
3. Create a new application
4. Copy the API keys from the dashboard

### OpenAI (AI Model)
1. Go to [https://platform.openai.com](https://platform.openai.com)
2. Create an account
3. Go to API Keys section
4. Create a new API key

### E2B (Code Execution)
1. Go to [https://e2b.dev](https://e2b.dev)
2. Sign up for an account
3. Get your API key from the dashboard

## Available Scripts

```bash
npm run dev                    # Start Next.js development server
npx inngest-cli@latest dev     # Start Inngest dev server (run in separate terminal)
npm run build                  # Build for production
npm run start                  # Start production server
npm run lint                   # Run linter
```

## Tech Stack

- **Framework**: Next.js 15
- **Database**: SQLite with Prisma ORM
- **Authentication**: Clerk
- **AI**: OpenAI API
- **Code Execution**: E2B Code Interpreter
- **Background Jobs**: Inngest
- **Styling**: Tailwind CSS
- **UI Components**: Radix UI

## Troubleshooting

### Database Issues
```bash
# Reset the database
rm -rf prisma/dev.db
npx prisma migrate deploy
```

### Port Already in Use
If port 3000 is already in use, you can specify a different port:
```bash
npm run dev -- -p 3001
```

### Prisma Generate Issues
```bash
npx prisma generate --force
```

## License

MIT
