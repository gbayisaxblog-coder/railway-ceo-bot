# Railway CEO Bot

A Telegram bot that helps you find CEO names for companies in your Google Sheets. The bot automatically scans your Google Sheets for companies with "NOT_FOUND" CEO names and asks you one by one to provide the correct CEO names.

## How It Works

1. **Google Sheets → Railway**: Bot scans your Google Sheets every 30 minutes for "NOT_FOUND" CEOs
2. **Railway → Telegram**: Bot adds found CEOs to a queue and asks you via Telegram
3. **Telegram → Google Sheets**: You provide CEO names, bot updates your Google Sheets automatically

## Features

- 🔍 **Automatic Scanning**: Scans all your Google Sheets for NOT_FOUND CEOs
- 📱 **Telegram Interface**: Simple chat interface for CEO name input
- 📊 **Queue Management**: Handles multiple CEOs across multiple sheets
- ⚡ **Real-time Updates**: Updates Google Sheets immediately
- 👥 **Multi-user Support**: Multiple people can work simultaneously
- 📈 **Status Tracking**: Check queue status and progress

## Setup Instructions

### 1. Create Telegram Bot

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Send `/newbot` and follow instructions
3. Save the bot token

### 2. Setup Google Sheets API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google Sheets API
4. Create a Service Account
5. Download the JSON credentials file
6. Share your Google Sheets with the service account email

### 3. Deploy to Railway

1. Push this code to GitHub
2. Connect Railway to your GitHub repo
3. Add environment variables (see env.example)
4. Deploy!

### 4. Configure Google Sheets

1. Add your Google Sheets IDs to `services/googleSheetsService.js`
2. Make sure your sheets have columns: CEO_Name, Company, Full_Name, Domain

## Environment Variables

```bash
# Telegram Bot Token
TELEGRAM_BOT_TOKEN=your_bot_token

# Google Sheets API (Service Account)
GOOGLE_PROJECT_ID=your_project_id
GOOGLE_PRIVATE_KEY_ID=your_private_key_id
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
GOOGLE_CLIENT_EMAIL=service_account@project.iam.gserviceaccount.com
GOOGLE_CLIENT_ID=your_client_id

# Database (Railway provides this)
DATABASE_URL=postgresql://...
```

## Telegram Commands

- `/start` - Start CEO lookup session
- `/next` - Get next CEO to lookup
- `/status` - Check queue status
- `/skip` - Skip current CEO
- `/pause` - Pause current session
- `/help` - Show help message

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/scan-now` - Manual scan trigger
- `GET /api/queue-status` - Queue status

## Architecture

```
Google Sheets → Railway Service → Telegram Bot → Google Sheets
     ↑                                              ↓
     └─────────── Updates CEO Names ←──────────────┘
```

## Database Schema

- `ceo_queue` - Stores NOT_FOUND CEOs waiting for names
- `user_sessions` - Tracks active user sessions

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm start
```

The bot will automatically start scanning your Google Sheets and asking for CEO names via Telegram!
