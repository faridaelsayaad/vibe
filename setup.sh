#!/bin/bash

# Vibe Project Setup Script
# This script helps you set up the Vibe project with all required dependencies

set -e  # Exit on any error

echo "🚀 Setting up Vibe project..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    
    print_success "Node.js $(node --version) is installed"
}

# Check if npm is installed
check_npm() {
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed. Please install npm first."
        exit 1
    fi
    print_success "npm $(npm --version) is installed"
}

# Install dependencies
install_dependencies() {
    print_status "Installing dependencies..."
    npm install
    print_success "Dependencies installed"
}

# Generate Prisma client
setup_prisma() {
    print_status "Setting up Prisma..."
    npx prisma generate
    print_success "Prisma client generated"
}

# Create environment file if it doesn't exist
create_env_file() {
    if [ ! -f ".env.local" ]; then
        print_status "Creating .env.local file..."
        cat > .env.local << 'EOF'
# ===========================================
# DATABASE CONFIGURATION
# ===========================================
DATABASE_URL="file:./prisma/dev.db"

# ===========================================
# APPLICATION CONFIGURATION
# ===========================================
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# ===========================================
# CLERK AUTHENTICATION
# ===========================================
# Get these from https://clerk.com/dashboard
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_your_publishable_key_here"
CLERK_SECRET_KEY="sk_test_your_secret_key_here"
CLERK_WEBHOOK_SECRET="whsec_your_webhook_secret_here"

# ===========================================
# OPENCODE AI CONFIGURATION
# ===========================================
OPENCODE_API_KEY="sk-your-openai-api-key-here"
OPENCODE_BASE_URL="https://api.openai.com/v1"
OPENCODE_MODEL="gpt-4o-mini"

# ===========================================
# E2B SANDBOX CONFIGURATION
# ===========================================
E2B_API_KEY="your-e2b-api-key-here"

# ===========================================
# INNGEST CONFIGURATION
# ===========================================
INNGEST_EVENT_KEY="your-inngest-event-key-here"
INNGEST_SIGNING_KEY="your-inngest-signing-key-here"

# ===========================================
# USAGE LIMITS CONFIGURATION
# ===========================================
FREE_POINTS="9999"
PRO_POINTS="100000"
EOF
        print_success ".env.local file created"
        print_warning "Please edit .env.local and add your API keys!"
    else
        print_success ".env.local file already exists"
    fi
}

# Setup database
setup_database() {
    print_status "Setting up database..."
    npx prisma db push
    print_success "Database setup complete"
}

# Check environment variables
check_env_vars() {
    print_status "Checking environment variables..."
    
    if [ ! -f ".env.local" ]; then
        print_error ".env.local file not found. Please run the setup script first."
        exit 1
    fi
    
    # Source the environment file
    source .env.local
    
    # Check critical variables
    missing_vars=()
    
    if [ "$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" = "pk_test_your_publishable_key_here" ]; then
        missing_vars+=("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY")
    fi
    
    if [ "$CLERK_SECRET_KEY" = "sk_test_your_secret_key_here" ]; then
        missing_vars+=("CLERK_SECRET_KEY")
    fi
    
    if [ "$OPENCODE_API_KEY" = "sk-your-openai-api-key-here" ]; then
        missing_vars+=("OPENCODE_API_KEY")
    fi
    
    if [ "$E2B_API_KEY" = "your-e2b-api-key-here" ]; then
        missing_vars+=("E2B_API_KEY")
    fi
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        print_warning "The following environment variables need to be configured:"
        for var in "${missing_vars[@]}"; do
            echo "  - $var"
        done
        print_warning "Please edit .env.local and add your API keys before running the app."
    else
        print_success "All environment variables are configured"
    fi
}

# Main setup function
main() {
    echo "🔧 Vibe Project Setup"
    echo "===================="
    echo ""
    
    # Check prerequisites
    check_node
    check_npm
    
    # Install dependencies
    install_dependencies
    
    # Setup Prisma
    setup_prisma
    
    # Create environment file
    create_env_file
    
    # Setup database
    setup_database
    
    # Check environment variables
    check_env_vars
    
    echo ""
    echo "🎉 Setup complete!"
    echo ""
    echo "Next steps:"
    echo "1. Edit .env.local and add your API keys"
    echo "2. Run 'npm run dev' to start the development server"
    echo "3. Open http://localhost:3000 in your browser"
    echo ""
    echo "For detailed setup instructions, see ENV_SETUP_GUIDE.md"
}

# Run main function
main "$@"

